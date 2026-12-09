"use client";

import { useState } from "react";
import Panel from "@/components/Panel";
import Trades from "@/components/Trades";
import OrderBook from "@/components/OrderBook";
import Chart from "@/components/Chart";
import Alerts from "@/components/Alerts";
import BackendTicker from "@/components/BackendTicker";
import ConnectionStatus from "@/components/ConnectionStatus";

const COINS = ["BTC", "ETH", "SOL"];

export default function Home() {
    const [coin, setCoin] = useState("BTC");

    return (
        <main className="min-h-screen p-4 font-mono">
            <header className="mb-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-6">
                    <h1 className="text-lg font-bold tracking-tight text-white">
                        HL<span className="text-emerald-400">/</span>Terminal
                    </h1>
                    {/* Coin tabs instead of a dropdown */}
                    <nav className="flex rounded-lg border border-white/5 bg-[#12161c] p-1">
                        {COINS.map((c) => (
                            <button
                                key={c}
                                onClick={() => setCoin(c)}
                                className={`rounded-md px-4 py-1.5 text-sm font-semibold transition-colors ${
                                    c === coin ? "bg-emerald-500/15 text-emerald-400" : "text-zinc-400 hover:text-white"
                                }`}
                            >
                                {c}
                            </button>
                        ))}
                    </nav>
                </div>
                <div className="flex items-center gap-4">
                    <BackendTicker />
                    <ConnectionStatus />
                </div>
            </header>

            {/* Chart | Order book | Trades, then alerts full width */}
            <div className="grid gap-4 lg:grid-cols-[1fr_300px_300px]">
                <Panel title={`${coin}-USD · 15m`}>
                    <Chart coin={coin} />
                </Panel>
                <Panel title="Order Book" className="h-[480px]">
                    <OrderBook key={`book-${coin}`} coin={coin} />
                </Panel>
                <Panel title="Recent Trades" className="h-[480px]">
                    <Trades key={`trades-${coin}`} coin={coin} />
                </Panel>
                <Panel title="Price Alerts" className="lg:col-span-3">
                    <Alerts key={`alerts-${coin}`} coin={coin} />
                </Panel>
            </div>
        </main>
    );
}
