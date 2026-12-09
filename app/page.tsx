"use client";
import Alerts from "@/components/Alerts";
import Chart from "@/components/Chart";
import ConnectionStatus from "@/components/ConnectionStatus";
import OrderBook from "@/components/OrderBook";
import Trades from "@/components/Trades";
import { useState } from "react";
import BackendTicker from "@/components/BackendTicker";

export default function Home() {
    const [coin, setCoin] = useState("BTC"); // NEW: the one source of truth for the coin
    return (
        <main className="p-4">
            <ConnectionStatus />
            <BackendTicker />
            <select
                value={coin}
                onChange={(e) => setCoin(e.target.value)}
                className="border p-1 mb-4 bg-black text-white"
            >
                <option value="BTC">BTC</option>
                <option value="ETH">ETH</option>
                <option value="SOL">SOL</option>
            </select>
            <Trades key={`trades-${coin}`} coin={coin} />
            <OrderBook key={`trades-${coin}`} coin={coin} />
            <Chart coin={coin} />
            <Alerts key={`alerts-${coin}`} coin={coin} />
        </main>
    );
}
