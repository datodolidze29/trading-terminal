"use client";
// "use client" tells Next.js to run this component in the BROWSER.
// We need the browser because WebSocket, useState and useEffect only exist there.

import { useEffect, useState } from "react";

// A TypeScript "type" describes the shape of ONE trade that Hyperliquid sends us.
// Note: price and size arrive as strings like "97250.5", not numbers.
type Trade = {
    coin: string; // which market, e.g. "BTC"
    side: string; // "B" = buyer was aggressive (green), "A" = seller was aggressive (red)
    px: string; // price
    sz: string; // size, how many coins were traded
    time: number; // when it happened, in milliseconds since Jan 1 1970
    tid: number; // unique trade id, we use it as React's key
};

export default function Trades() {
    // trades    = the list we show on screen
    // setTrades = the ONLY correct way to change that list (it tells React to redraw)
    // <Trade[]> means "an array of Trade objects". It starts empty: []
    const [trades, setTrades] = useState<Trade[]>([]);

    // useEffect runs code AFTER the component appears on screen.
    // The empty [] at the bottom means: run this only ONCE, not on every redraw.
    useEffect(() => {
        // 1. Open a live connection to Hyperliquid.
        const socket = new WebSocket("wss://api.hyperliquid.xyz/ws");

        // 2. When the connection is ready, tell the server what we want.
        socket.onopen = () => {
            socket.send(
                // The server only understands text, so we turn the object into a JSON string.
                JSON.stringify({
                    method: "subscribe",
                    subscription: { type: "trades", coin: "BTC" },
                }),
            );
        };

        // 3. This runs EVERY time the server sends us a message.
        socket.onmessage = (event) => {
            const msg = JSON.parse(event.data); // text -> JavaScript object

            // The first message is a "subscriptionResponse" (just a confirmation).
            // If the message isn't trades, ignore it and stop here.
            if (msg.channel !== "trades") return;

            // msg.data is an ARRAY of new trades.
            // prev = the list we currently have.
            // We build a NEW array: new trades first, then the old ones,
            // then .slice(0, 50) keeps only the newest 50 so the list never grows forever.
            // We never edit prev directly; React only notices a change when it gets a new array.
            setTrades((prev) => [...msg.data, ...prev].slice(0, 50));
        };

        // 4. Cleanup: React runs this when the component is removed from the screen.
        // Without it, the old connection keeps running hidden in the background.
        return () => socket.close();
    }, []);

    return (
        <ul>
            {/* .map turns every trade object into one <li> row */}
            {trades.map((trade) => (
                <li
                    key={trade.tid} // React needs a unique key per row to update the list efficiently
                    className={trade.side === "B" ? "text-green-500" : "text-red-500"} // buy = green, sell = red
                >
                    {/* new Date(ms) turns the millisecond number into a readable time */}
                    {new Date(trade.time).toLocaleTimeString()} | {trade.px} | {trade.sz}
                </li>
            ))}
        </ul>
    );
}
