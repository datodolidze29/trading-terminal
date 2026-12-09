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
        <div>
            {coin}: {currentPrice}
            {error && <p className="text-red-500">{error}</p>}
            <input
                type="number"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="Target Price"
                className="border p-1 text-white"
            />
            <select value={direction} onChange={(e) => setDirection(e.target.value)}>
                <option value="above">above</option>
                <option value="below">below</option>
            </select>
            <button onClick={addAlert} className="border px-2">
                Add Alert
            </button>
            <ul className="mt-2">
                {visible.map((alert) => (
                    <li key={alert.id}>
                        {alert.coin} {alert.direction} {alert.price} {alert.triggered && " TRIGGERED"}
                        <button className="cursor-pointer ml-2" onClick={() => removeAlert(alert.id)}>
                            DELETE
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}
