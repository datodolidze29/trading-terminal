"use client";

import { useState, useEffect } from "react";
import { subscribe } from "@/lib/hyperliquid";

const API = `${process.env.NEXT_PUBLIC_API_URL}/api/alerts`;

// Same shape the Symfony toArray() returns
type Alert = {
    id: number;
    coin: string;
    price: number;
    direction: string;
    triggered: boolean;
};

export default function Alerts({ coin }: { coin: string }) {
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [priceInput, setPriceInput] = useState("");
    const [direction, setDirection] = useState("above");
    const [currentPrice, setCurrentPrice] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Live price for the selected coin (display only; the backend does the checking now)
    useEffect(() => {
        return subscribe<{ px: string }[]>({ type: "trades", coin }, (data) => {
            // NEW: <{ px: string }[]>
            setCurrentPrice(parseFloat(data[0].px));
        });
    }, [coin]);

    // Load alerts from the backend now, then every 5s, so we see when the worker triggers one
    useEffect(() => {
        async function load() {
            try {
                const res = await fetch(API);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                setAlerts(await res.json());
                setError(null);
            } catch {
                setError("Backend offline"); // php -S not running, or a CORS problem
            }
        }
        load();
        const id = setInterval(load, 5000);
        return () => clearInterval(id); // stop polling when the component goes away
    }, []);

    async function addAlert() {
        if (priceInput === "") return;
        const res = await fetch(API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ coin, price: parseFloat(priceInput), direction }),
        });
        if (!res.ok) {
            setError("Could not save alert");
            return;
        }
        const saved: Alert = await res.json(); // the server returns the alert with its real id
        setAlerts((prev) => [saved, ...prev]);
        setPriceInput("");
    }

    async function removeAlert(id: number) {
        const res = await fetch(`${API}/${id}`, { method: "DELETE" });
        if (!res.ok) {
            setError("Could not delete alert");
            return;
        }
        setAlerts((prev) => prev.filter((a) => a.id !== id));
    }

    // Show only the selected coin's alerts
    const visible = alerts.filter((a) => a.coin === coin);

    return (
        <div className="flex flex-col gap-6 text-sm lg:flex-row lg:items-start">
            {/* Left: create an alert */}
            <div className="flex flex-col gap-3 lg:w-80">
                <div className="flex items-baseline justify-between">
                    <span className="text-xs text-zinc-500">{coin} last price</span>
                    <span className="text-lg font-semibold tabular-nums text-white">{currentPrice ?? "—"}</span>
                </div>
                <div className="flex gap-2">
                    <input
                        type="number"
                        value={priceInput}
                        onChange={(e) => setPriceInput(e.target.value)}
                        placeholder="Target price"
                        className="min-w-0 flex-1 rounded-md border border-white/10 bg-[#0b0e11] px-3 py-2 text-white outline-none focus:border-emerald-500/50"
                    />
                    <select
                        value={direction}
                        onChange={(e) => setDirection(e.target.value)}
                        className="rounded-md border border-white/10 bg-[#0b0e11] px-2 py-2 text-white"
                    >
                        <option value="above">above</option>
                        <option value="below">below</option>
                    </select>
                </div>
                <button
                    onClick={addAlert}
                    className="rounded-md bg-emerald-500 py-2 font-semibold text-black transition-colors hover:bg-emerald-400"
                >
                    Add alert
                </button>
                {error && <p className="text-xs text-rose-400">{error}</p>}
            </div>

            {/* Right: the list */}
            <ul className="flex-1 divide-y divide-white/5">
                {visible.length === 0 && <li className="py-2 text-xs text-zinc-500">No alerts for {coin} yet.</li>}
                {visible.map((a) => (
                    <li key={a.id} className="flex items-center justify-between py-2 tabular-nums">
                        <span>
                            <span className="text-zinc-400">{a.coin}</span>{" "}
                            {a.direction === "above" ? "↑ above" : "↓ below"}{" "}
                            <span className="text-white">{a.price}</span>
                        </span>
                        <div className="flex items-center gap-3">
                            <span
                                className={`rounded px-2 py-0.5 text-xs ${
                                    a.triggered ? "bg-amber-500/15 text-amber-400" : "bg-white/5 text-zinc-400"
                                }`}
                            >
                                {a.triggered ? "Triggered" : "Watching"}
                            </span>
                            <button
                                onClick={() => removeAlert(a.id)}
                                aria-label="Delete alert"
                                className="text-zinc-500 transition-colors hover:text-rose-400"
                            >
                                ✕
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}
