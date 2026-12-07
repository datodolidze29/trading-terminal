"use client";
// Runs in the browser: the chart draws on a real HTML element, which only exists there.

import { useEffect, useRef } from "react";
import { createChart, CandlestickSeries, UTCTimestamp } from "lightweight-charts";

// Shape of one candle as Hyperliquid sends it (prices are strings).
type HLCandle = {
    t: number; // candle OPEN time, in milliseconds
    T: number; // candle CLOSE time, in milliseconds
    s: string; // coin, e.g. "BTC"
    i: string; // interval, e.g. "15m"
    o: string; // open price
    c: string; // close price (the latest price while the candle is still live)
    h: string; // highest price in this candle
    l: string; // lowest price in this candle
    v: string; // volume traded
    n: number; // number of trades
};

// Helper: converts a Hyperliquid candle into the format Lightweight Charts wants.
// Two differences: the chart wants time in SECONDS (Hyperliquid gives ms, so /1000),
// and it wants prices as NUMBERS (so parseFloat).
// "as UTCTimestamp" just tells TypeScript "trust me, this number is a timestamp in seconds".
function toChart(c: HLCandle) {
    return {
        time: (c.t / 1000) as UTCTimestamp,
        open: parseFloat(c.o),
        high: parseFloat(c.h),
        low: parseFloat(c.l),
        close: parseFloat(c.c),
    };
}

export default function Chart() {
    // useRef gives us a direct handle on the <div> below, once React puts it on the page.
    // The chart library needs a real DOM element to draw into.
    const containerRef = useRef<HTMLDivElement>(null);

    // Run once after the component appears.
    useEffect(() => {
        // Safety check: if the div isn't on the page for some reason, do nothing.
        if (!containerRef.current) return;

        // 1. Create the empty chart inside our div, 400px tall.
        const chart = createChart(containerRef.current, { height: 400 });

        // 2. Add a candlestick series to it. "series" is the thing we feed candles into.
        const series = chart.addSeries(CandlestickSeries);

        // 3. Load HISTORY: the last 24 hours of 15-minute candles, over normal HTTP.
        // async/await lets us wait for the server's answer without freezing the page.
        async function loadCandles() {
            const endTime = Date.now(); // now, in ms
            const startTime = endTime - 24 * 60 * 60 * 1000; // 24 hours ago, in ms

            const res = await fetch("https://api.hyperliquid.xyz/info", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    type: "candleSnapshot",
                    req: { coin: "BTC", interval: "15m", startTime, endTime },
                }),
            });

            const data: HLCandle[] = await res.json(); // ~97 candles

            // .map(toChart) converts every candle, then setData draws them all at once.
            // setData REPLACES everything, so we only use it once, for history.
            series.setData(data.map(toChart));
        }
        loadCandles();

        // 4. LIVE updates over WebSocket.
        const socket = new WebSocket("wss://api.hyperliquid.xyz/ws");

        socket.onopen = () => {
            socket.send(
                JSON.stringify({
                    method: "subscribe",
                    subscription: { type: "candle", coin: "BTC", interval: "15m" },
                }),
            );
        };

        socket.onmessage = (event) => {
            const msg = JSON.parse(event.data);
            if (msg.channel !== "candle") return;

            // msg.data is ONE candle object, not an array.
            // update() is smart: if a candle with the same time exists, it redraws it
            // (the live candle moving); if the time is new, it adds a new candle.
            // We use update, not setData, because setData would wipe the history.
            series.update(toChart(msg.data));
        };

        // 5. Cleanup when the component is removed: close the connection
        // and destroy the chart so it doesn't leak memory.
        return () => {
            socket.close();
            chart.remove();
        };
    }, []);

    // The empty div the chart gets drawn into. ref connects it to containerRef above.
    return <div ref={containerRef} className="w-full" />;
}
