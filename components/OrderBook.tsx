"use client";
// Runs in the browser, because we need WebSocket + React state.

import { useEffect, useState } from "react";

// One price level of the order book.
type Level = {
    px: string; // price of this level
    sz: string; // total size waiting at this price
    n: number; // how many separate orders make up that size
};

// Helper: counts how many digits a price has after the dot.
// "97250.5" -> 1, "0.0123" -> 4, "97250" -> 0
// We use it so the spread is shown with the same precision as the prices.
function decimals(price: string) {
    // split(".") breaks "97250.5" into ["97250", "5"].
    // [1] is the part after the dot. If there is no dot, use "" so length is 0.
    return (price.split(".")[1] || "").length;
}

export default function OrderBook() {
    // bids = buyers (people wanting to buy), asks = sellers (people wanting to sell)
    const [bids, setBids] = useState<Level[]>([]);
    const [asks, setAsks] = useState<Level[]>([]);

    // Run once when the component appears (empty [] at the bottom).
    useEffect(() => {
        const socket = new WebSocket("wss://api.hyperliquid.xyz/ws");

        // Subscribe to "l2Book" = the order book for BTC.
        socket.onopen = () => {
            socket.send(
                JSON.stringify({
                    method: "subscribe",
                    subscription: { type: "l2Book", coin: "BTC" },
                }),
            );
        };

        socket.onmessage = (event) => {
            const msg = JSON.parse(event.data);

            // Ignore the subscriptionResponse and anything else that isn't the book.
            if (msg.channel !== "l2Book") return;

            // Every l2Book message is a FULL snapshot of the book, so we just replace our state.
            // levels[0] = bids, highest price first
            // levels[1] = asks, lowest price first
            // .slice(0, 10) keeps only the 10 closest levels to the current price.
            setBids(msg.data.levels[0].slice(0, 10));
            setAsks(msg.data.levels[1].slice(0, 10));
        };

        // Close the connection when the component is removed.
        return () => socket.close();
    }, []);

    // Loading guard: before the first message arrives the lists are empty,
    // and bids[0] would be undefined and crash the math below.
    if (bids.length === 0 || asks.length === 0) {
        return <p>Loading order book...</p>;
    }

    // Best bid = highest price a buyer pays. Best ask = lowest price a seller accepts.
    // parseFloat turns the price strings into numbers so we can do math.
    const bestBid = parseFloat(bids[0].px);
    const bestAsk = parseFloat(asks[0].px);

    // The spread is the gap between best ask and best bid.
    const spread = bestAsk - bestBid;

    // Mid price = exactly halfway between them.
    const mid = (bestAsk + bestBid) / 2;

    // Spread in basis points (bps). 1 bps = 0.01%.
    // It lets you compare spreads across coins with very different prices.
    const bps = (spread / mid) * 10000;

    // Use the larger number of decimals of the two prices, so we never round away real digits.
    const count = Math.max(decimals(bids[0].px), decimals(asks[0].px));

    return (
        <div>
            {/* ASKS: Hyperliquid sends lowest first, but on screen the lowest ask must sit
          just above the spread, so we reverse them.
          [...asks] makes a COPY first, because .reverse() would change the original
          state array, and we must never mutate state directly. */}
            {[...asks].reverse().map((level) => (
                <div key={level.px} className="text-red-500">
                    {level.px} | {level.sz} | {level.n} orders
                </div>
            ))}

            {/* SPREAD in the middle. The parentheses matter: (spread).toFixed applies to the
          whole result. toFixed(count) rounds away floating-point noise like 0.99999997 */}
            <div className="font-bold my-1">
                Spread: {spread.toFixed(count)} ({bps.toFixed(2)} bps)
            </div>

            {/* BIDS: already highest first, which is exactly how they should appear under the spread. */}
            {bids.map((level) => (
                <div key={level.px} className="text-green-500">
                    {level.px} | {level.sz} | {level.n} orders
                </div>
            ))}
        </div>
    );
}
