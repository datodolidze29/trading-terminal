"use client";
// "use client" tells Next.js to run this component in the BROWSER.
// We need the browser because WebSocket, useState and useEffect only exist there.

import { useEffect, useState } from "react";
import { subscribe } from "@/lib/hyperliquid";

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

export default function Trades({ coin }: { coin: string }) {
    // trades    = the list we show on screen
    // setTrades = the ONLY correct way to change that list (it tells React to redraw)
    // <Trade[]> means "an array of Trade objects". It starts empty: []
    const [trades, setTrades] = useState<Trade[]>([]);

    // useEffect runs code AFTER the component appears on screen.
    // The empty [] at the bottom means: run this only ONCE, not on every redraw.
    useEffect(() => {
        setTrades([]); // clear the old coin's trades
        return subscribe({ type: "trades", coin }, (data) => {
            setTrades((prev) => [...data, ...prev].slice(0, 50));
        });
    }, [coin]);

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
