"use client";

import { useEffect, useState } from "react";
import { subscribe } from "@/lib/hyperliquid";

// The shape of ONE trade Hyperliquid sends (price and size arrive as strings)
type Trade = {
    coin: string; // e.g. "BTC"
    side: string; // "B" = aggressive buyer (green), "A" = aggressive seller (red)
    px: string; // price
    sz: string; // size
    time: number; // ms since 1970
    tid: number; // unique trade id, used as React's key
};

export default function Trades({ coin }: { coin: string }) {
    const [trades, setTrades] = useState<Trade[]>([]);

    useEffect(() => {
        // NEW: <Trade[]> = "each message is an array of Trade", so data is typed, not unknown
        return subscribe<Trade[]>({ type: "trades", coin }, (data) => {
            setTrades((prev) => [...data, ...prev].slice(0, 50));
        });
    }, [coin]);

    return (
        <ul>
            {trades.map((trade) => (
                <li key={trade.tid} className={trade.side === "B" ? "text-green-500" : "text-red-500"}>
                    {new Date(trade.time).toLocaleTimeString()} | {trade.px} | {trade.sz}
                </li>
            ))}
        </ul>
    );
}
