"use client";

import { useEffect, useRef, useState } from "react";

type Price = { coin: string; price: number; time: number };

export default function BackendTicker() {
    const [prices, setPrices] = useState<Record<string, number>>({});
    const prevRef = useRef<Record<string, number>>({});
    const [dir, setDir] = useState<Record<string, "up" | "down">>({});

    useEffect(() => {
        const es = new EventSource(`${process.env.NEXT_PUBLIC_API_URL}/api/stream`);

        es.onmessage = (event) => {
            const p: Price = JSON.parse(event.data);
            const old = prevRef.current[p.coin];

            // Only the DIRECTION depends on the comparison
            if (old !== undefined && p.price !== old) {
                const d = p.price > old ? "up" : "down"; // NEW
                setDir((prev) => ({ ...prev, [p.coin]: d })); // NEW
                setTimeout(
                    () =>
                        setDir((prev) => {
                            const copy = { ...prev };
                            delete copy[p.coin];
                            return copy;
                        }),
                    300,
                );
            }

            prevRef.current[p.coin] = p.price; // NEW: moved out, always runs
            setPrices((prev) => ({ ...prev, [p.coin]: p.price })); // NEW: moved out, always runs
        };

        es.onerror = () => console.log("SSE dropped, browser is retrying...");

        return () => es.close();
    }, []);

    return (
        <div className="flex gap-4 mb-4">
            <span className="text-gray-400">From my backend:</span>
            {Object.entries(prices).map(([coin, price]) => (
                <span
                    key={coin}
                    className={`transition-colors duration-300 ${
                        dir[coin] === "up" ? "text-green-500" : dir[coin] === "down" ? "text-red-500" : ""
                    }`}
                >
                    {coin}: {price}
                </span>
            ))}
        </div>
    );
}
