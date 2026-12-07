"use client";

import { useState, useRef, useEffect } from "react";

type Alert = {
    id: number;
    price: number;
    direction: string;
    triggered: boolean;
};
export default function Alerts() {
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [priceInput, setPriceInput] = useState("");
    const [direction, setDirection] = useState("above");
    const prevPriceRef = useRef<number | null>(null);
    const alertsRef = useRef<Alert[]>([]);
    const [currentPrice, setCurrentPrice] = useState<number | null>(null);

    useEffect(() => {
        const socket = new WebSocket("wss://api.hyperliquid.xyz/ws");

        socket.onopen = () => {
            socket.send(
                JSON.stringify({
                    method: "subscribe",
                    subscription: { type: "trades", coin: "BTC" },
                }),
            );
        };

        socket.onmessage = (event) => {
            const msg = JSON.parse(event.data);

            if (msg.channel !== "trades") return;

            const newPrice = parseFloat(msg.data[0].px);
            const prevPrice = prevPriceRef.current;
            setCurrentPrice(newPrice);

            if (prevPrice !== null) {
                for (const alert of alertsRef.current) {
                    if (alert.triggered) continue;

                    const crossedUp = alert.direction === "above" && prevPrice < alert.price && newPrice >= alert.price;

                    const crossedDown =
                        alert.direction === "below" && prevPrice > alert.price && newPrice <= alert.price;

                    if (crossedUp || crossedDown) {
                        console.log("ALERT FIRED:", alert);
                        if (Notification.permission === "granted") {
                            new Notification("BTC price alert", {
                                body: `BTC is ${alert.direction} ${alert.price} (now ${newPrice})`,
                            });
                        }
                        setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, triggered: true } : a)));
                    }
                }
            }

            prevPriceRef.current = newPrice; // always LAST: save this price for the next message
        };

        return () => socket.close();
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
            BTC: {currentPrice}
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
