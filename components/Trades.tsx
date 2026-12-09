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
            setTrades((prev) => {
                const seen = new Set(prev.map((t) => t.tid)); // NEW: tids already on screen
                const fresh = data.filter((t) => !seen.has(t.tid)); // NEW: keep only new trades
                return [...fresh, ...prev].slice(0, 50);
            });
        });
    }, [coin]);

    return (
        <div className="flex h-full flex-col text-xs tabular-nums">
            <div className="grid grid-cols-3 pb-2 text-zinc-500">
                <span>Price</span>
                <span className="text-right">Size</span>
                <span className="text-right">Time</span>
            </div>
            {trades.length === 0 && <p className="text-zinc-500">Waiting for trades...</p>}
            <ul className="min-h-0 flex-1 overflow-y-auto">
                {trades.map((t) => (
                    <li key={t.tid} className="grid grid-cols-3 py-0.5">
                        <span className={t.side === "B" ? "text-emerald-400" : "text-rose-400"}>{t.px}</span>
                        <span className="text-right text-zinc-300">{t.sz}</span>
                        <span className="text-right text-zinc-500">
                            {new Date(t.time).toLocaleTimeString([], { hour12: false })}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
