"use client";

import { useState, useRef, useEffect } from "react";
import { subscribe } from "@/lib/hyperliquid";

type Alert = {
    id: number;
    price: number;
    direction: string;
    triggered: boolean;
};
export default function Alerts({ coin }: { coin: string }) {
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [priceInput, setPriceInput] = useState("");
    const [direction, setDirection] = useState("above");
    const prevPriceRef = useRef<number | null>(null);
    const alertsRef = useRef<Alert[]>([]);
    const [currentPrice, setCurrentPrice] = useState<number | null>(null);
    useEffect(() => {
        // same trades stream as Trades.tsx, and the module only subscribes once
        prevPriceRef.current = null; // new coin: forget the old price, or we'd detect a fake crash
        return subscribe({ type: "trades", coin: "BTC" }, (data) => {
            // data[0] is the newest trade (it used to be msg.data[0])
            const newPrice = parseFloat(data[0].px);
            const prevPrice = prevPriceRef.current;
            setCurrentPrice(newPrice);

            if (prevPrice !== null) {
                // read alerts from the ref, so we never see a stale list
                for (const alert of alertsRef.current) {
                    if (alert.triggered) continue;

                    const crossedUp = alert.direction === "above" && prevPrice < alert.price && newPrice >= alert.price;
                    const crossedDown =
                        alert.direction === "below" && prevPrice > alert.price && newPrice <= alert.price;

                    if (crossedUp || crossedDown) {
                        console.log("ALERT FIRED:", alert);
                        if (Notification.permission === "granted") {
                            new Notification("BTC alert", { body: `BTC crossed ${alert.direction} ${alert.price}` });
                        }
                        setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, triggered: true } : a)));
                    }
                }
            }

            // remember this price for the next trade, and always do it last
            prevPriceRef.current = newPrice;
        });
    }, []);
    useEffect(() => {
        alertsRef.current = alerts;
    }, [alerts]);

    function addAlert() {
        if (priceInput === "") {
            console.log("please enter target price");
            return;
        }
        if (Notification.permission === "default") {
            Notification.requestPermission();
        }
        const newAlert: Alert = {
            id: Date.now(),
            price: parseFloat(priceInput),
            direction: direction,
            triggered: false,
        };
        setAlerts((prev) => [...prev, newAlert]);
        setPriceInput("");
    }

    function removeAlert({ id }: Alert) {
        setAlerts((prevAlerts) => prevAlerts.filter((alert) => alert.id !== id));
    }

    return (
        <div>
            BTC: {currentPrice}` to `{coin}: {currentPrice}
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
                {alerts.map((alert) => (
                    <li key={alert.id}>
                        BTC {alert.direction} {alert.price} {alert.triggered && " TRIGGERED"}
                        <button className="cursor-pointer" onClick={() => removeAlert(alert)}>
                            DELETE
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}
