"use client";

import { useEffect, useState } from "react";
import { subscribe } from "@/lib/hyperliquid";

// One price level of the order book.
type Level = {
    px: string; // price of this level
    sz: string; // total size waiting at this price
    n: number; // how many separate orders make up that size
};

// What one l2Book message looks like: [bids, asks]
type Book = { coin: string; levels: [Level[], Level[]] };

// Digits after the dot: "97250.5" -> 1, "0.0123" -> 4, "97250" -> 0
function decimals(price: string) {
    return (price.split(".")[1] || "").length;
}

// One book row with a depth bar behind it, sized by how big this level is
function Row({ level, side, max }: { level: Level; side: "bid" | "ask"; max: number }) {
    const pct = (parseFloat(level.sz) / max) * 100;
    const color = side === "bid" ? "text-emerald-400" : "text-rose-400";
    const bar = side === "bid" ? "bg-emerald-500/10" : "bg-rose-500/10";

    return (
        <div className="relative grid grid-cols-3 py-0.5">
            {/* Runtime width, so it goes in style, not a Tailwind class */}
            <div className={`absolute inset-y-0 right-0 ${bar}`} style={{ width: `${pct}%` }} />
            <span className={`relative ${color}`}>{level.px}</span>
            <span className="relative text-right text-zinc-300">{level.sz}</span>
            <span className="relative text-right text-zinc-500">{level.n}</span>
        </div>
    );
}

export default function OrderBook({ coin }: { coin: string }) {
    const [bids, setBids] = useState<Level[]>([]);
    const [asks, setAsks] = useState<Level[]>([]);

    // Resubscribes when `coin` changes; the key in page.tsx gives fresh empty state per coin
    useEffect(() => {
        return subscribe<Book>({ type: "l2Book", coin }, (data) => {
            setBids(data.levels[0].slice(0, 10)); // top 10 bids
            setAsks(data.levels[1].slice(0, 10)); // top 10 asks
        });
    }, [coin]);

    // Before the first message the lists are empty, and bids[0] would crash the math
    if (bids.length === 0 || asks.length === 0) {
        return <p className="text-xs text-zinc-500">Loading order book...</p>;
    }

    const bestBid = parseFloat(bids[0].px);
    const bestAsk = parseFloat(asks[0].px);
    const spread = bestAsk - bestBid;
    const mid = (bestAsk + bestBid) / 2;
    const bps = (spread / mid) * 10000; // 1 bps = 0.01%
    const count = Math.max(decimals(bids[0].px), decimals(asks[0].px));
    const max = Math.max(...[...bids, ...asks].map((l) => parseFloat(l.sz))); // biggest level = 100% bar

    return (
        <div className="text-xs tabular-nums">
            <div className="grid grid-cols-3 pb-2 text-zinc-500">
                <span>Price</span>
                <span className="text-right">Size</span>
                <span className="text-right">Orders</span>
            </div>

            {/* Asks arrive lowest first; reverse a COPY so the lowest sits just above the spread */}
            {[...asks].reverse().map((level) => (
                <Row key={level.px} level={level} side="ask" max={max} />
            ))}

            <div className="my-1 flex items-center justify-between border-y border-white/5 py-1.5">
                <span className="text-sm font-semibold text-white">{mid.toFixed(count)}</span>
                <span className="text-zinc-500">
                    Spread {spread.toFixed(count)} ({bps.toFixed(2)} bps)
                </span>
            </div>

            {/* Bids are already highest first */}
            {bids.map((level) => (
                <Row key={level.px} level={level} side="bid" max={max} />
            ))}
        </div>
    );
}
