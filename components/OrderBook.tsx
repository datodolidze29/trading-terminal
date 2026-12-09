"use client";

import { useEffect, useState } from "react";
import { subscribe } from "@/lib/hyperliquid";

// One price level of the order book.
type Level = {
    px: string; // price of this level
    sz: string; // total size waiting at this price
    n: number; // how many separate orders make up that size
};

// NEW: what one l2Book message looks like: [bids, asks]
type Book = { coin: string; levels: [Level[], Level[]] };

// Digits after the dot: "97250.5" -> 1, "0.0123" -> 4, "97250" -> 0
function decimals(price: string) {
    return (price.split(".")[1] || "").length;
}

export default function OrderBook({ coin }: { coin: string }) {
    const [bids, setBids] = useState<Level[]>([]);
    const [asks, setAsks] = useState<Level[]>([]);

    // Resubscribes when `coin` changes; the key in page.tsx gives us fresh empty state per coin
    useEffect(() => {
        return subscribe<Book>({ type: "l2Book", coin }, (data) => {
            // NEW: <Book>
            setBids(data.levels[0].slice(0, 10)); // top 10 bids
            setAsks(data.levels[1].slice(0, 10)); // top 10 asks
        });
    }, [coin]);

    // Before the first message the lists are empty, and bids[0] would crash the math
    if (bids.length === 0 || asks.length === 0) {
        return <p>Loading order book...</p>;
    }

    const bestBid = parseFloat(bids[0].px);
    const bestAsk = parseFloat(asks[0].px);
    const spread = bestAsk - bestBid;
    const mid = (bestAsk + bestBid) / 2;
    const bps = (spread / mid) * 10000; // 1 bps = 0.01%
    const count = Math.max(decimals(bids[0].px), decimals(asks[0].px));

    return (
        <div>
            {/* Asks arrive lowest first; reverse a COPY so the lowest sits just above the spread */}
            {[...asks].reverse().map((level) => (
                <div key={level.px} className="text-red-500">
                    {level.px} | {level.sz} | {level.n} orders
                </div>
            ))}

            <div className="font-bold my-1">
                Spread: {spread.toFixed(count)} ({bps.toFixed(2)} bps)
            </div>

            {/* Bids are already highest first */}
            {bids.map((level) => (
                <div key={level.px} className="text-green-500">
                    {level.px} | {level.sz} | {level.n} orders
                </div>
            ))}
        </div>
    );
}
