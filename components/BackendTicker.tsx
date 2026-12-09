"use client";

import { useEffect, useRef, useState } from "react";

type Price = { coin: string; price: number; time: number };

export default function BackendTicker() {
    const [prices, setPrices] = useState<Record<string, number>>({});
    const prevRef = useRef<Record<string, number>>({});
    const [dir, setDir] = useState<Record<string, "up" | "down">>({});
    const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({}); // NEW: one timer per coin

    useEffect(() => {
        const timers = timersRef.current; // NEW: capture for the cleanup
        const es = new EventSource(`${process.env.NEXT_PUBLIC_API_URL}/api/stream`);

        es.onmessage = (event) => {
            const p: Price = JSON.parse(event.data);
            const old = prevRef.current[p.coin];

            if (old !== undefined && p.price !== old) {
                const d = p.price > old ? "up" : "down";
                setDir((prev) => ({ ...prev, [p.coin]: d }));

                clearTimeout(timers[p.coin]); // NEW: cancel this coin's previous fade
                timers[p.coin] = setTimeout(() => {
                    // NEW: remember the new one
                    setDir((prev) => {
                        const copy = { ...prev };
                        delete copy[p.coin];
                        return copy;
                    });
                }, 300);
            }

            prevRef.current[p.coin] = p.price;
            setPrices((prev) => ({ ...prev, [p.coin]: p.price }));
        };

        es.onerror = () => console.log("SSE dropped, browser is retrying...");

        return () => {
            es.close();
            Object.values(timers).forEach(clearTimeout); // NEW: no timers firing after unmount
        };
    }, []);

    return (
        <div className="flex items-center gap-3 rounded-lg border border-white/5 bg-[#12161c] px-3 py-1.5 text-xs tabular-nums">
            <span className="text-zinc-500">Backend</span>
            {Object.entries(prices).map(([coin, price]) => (
                <span
                    key={coin}
                    className={`transition-colors duration-300 ${
                        dir[coin] === "up"
                            ? "text-emerald-400"
                            : dir[coin] === "down"
                              ? "text-rose-400"
                              : "text-zinc-200"
                    }`}
                >
                    <span className="text-zinc-500">{coin}</span> {price}
                </span>
            ))}
        </div>
    );
}
