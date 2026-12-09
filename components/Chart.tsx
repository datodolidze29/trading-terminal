"use client";
// Runs in the browser: the chart draws on a real HTML element, which only exists there.

import { useEffect, useRef } from "react";
import { createChart, CandlestickSeries, UTCTimestamp } from "lightweight-charts";
import { subscribe } from "@/lib/hyperliquid";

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

// Converts a Hyperliquid candle into what Lightweight Charts wants:
// time in SECONDS (Hyperliquid gives ms) and prices as NUMBERS.
function toChart(c: HLCandle) {
    return {
        time: (c.t / 1000) as UTCTimestamp,
        open: parseFloat(c.o),
        high: parseFloat(c.h),
        low: parseFloat(c.l),
        close: parseFloat(c.c),
    };
}

export default function Chart({ coin }: { coin: string }) {
    // Direct handle on the <div> below; the chart library draws into it.
    const containerRef = useRef<HTMLDivElement>(null);

    // Runs on mount AND every time `coin` changes.
    useEffect(() => {
        if (!containerRef.current) return;

        // NEW: lets the cleanup cancel the history fetch if the coin changes mid-request
        const controller = new AbortController();

        // 1. Create the empty chart, 400px tall.
        const chart = createChart(containerRef.current, {
            autoSize: true, // fills its container and resizes with the window
            layout: { background: { color: "transparent" }, textColor: "#71717a" },
            grid: { vertLines: { color: "rgba(255,255,255,0.04)" }, horzLines: { color: "rgba(255,255,255,0.04)" } },
            rightPriceScale: { borderColor: "rgba(255,255,255,0.08)" },
            timeScale: { borderColor: "rgba(255,255,255,0.08)", timeVisible: true },
        });

        const series = chart.addSeries(CandlestickSeries, {
            upColor: "#10b981",
            downColor: "#f43f5e",
            wickUpColor: "#10b981",
            wickDownColor: "#f43f5e",
            borderVisible: false,
        });

        // 3. Load HISTORY: the last 24 hours of 15-minute candles over HTTP.
        async function loadCandles() {
            const endTime = Date.now();
            const startTime = endTime - 24 * 60 * 60 * 1000;

            const res = await fetch("https://api.hyperliquid.xyz/info", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal, // NEW: fetch stops when controller.abort() is called
                body: JSON.stringify({
                    type: "candleSnapshot",
                    req: { coin, interval: "15m", startTime, endTime },
                }),
            });

            const data: HLCandle[] = await res.json();

            // setData REPLACES everything, so we use it once, for history.
            series.setData(data.map(toChart));
        }

        // NEW: a cancelled fetch throws "AbortError". That's expected, so ignore it.
        loadCandles().catch((err) => {
            if (err.name === "AbortError") return;
            console.error("Failed to load candles", err);
        });

        // 4. Stream LIVE candles through the shared socket.
        const unsubscribe = subscribe<HLCandle>({ type: "candle", coin, interval: "15m" }, (data) => {
            // NEW: <HLCandle>
            series.update(toChart(data));
        });

        // 5. Cleanup (on unmount or before the next coin):
        return () => {
            controller.abort(); // NEW: cancel the old coin's history fetch
            unsubscribe(); // stop listening to live candles
            chart.remove(); // destroy the chart so it doesn't leak memory
        };
    }, [coin]);

    // The empty div the chart gets drawn into.
    return <div ref={containerRef} className="w-full" />;
}
