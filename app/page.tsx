import Alerts from "@/components/Alerts";
import Chart from "@/components/Chart";
import OrderBook from "@/components/OrderBook";
import Trades from "@/components/Trades";

export default function Home() {
    return (
        <main className="min-h-screen bg-neutral-950 text-neutral-200 p-4">
            <h1 className="text-xl font-bold mb-4">Trading Terminal</h1>

            <div className="grid grid-cols-4 gap-4">
                <section className="col-span-3 rounded-lg border border-neutral-800 bg-neutral-900 p-3">
                    <Chart />
                </section>

                <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-3">
                    <OrderBook />
                </section>

                <section className="col-span-3 rounded-lg border border-neutral-800 bg-neutral-900 p-3">
                    <Alerts />
                </section>

                <section className="h-[400px] overflow-y-auto rounded-lg border border-neutral-800 bg-neutral-900 p-3">
                    <Trades />
                </section>
            </div>
        </main>
    );
}
