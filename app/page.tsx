import Alerts from "@/components/Alerts";
import Chart from "@/components/Chart";
import OrderBook from "@/components/OrderBook";
import Trades from "@/components/Trades";

export default function Home() {
    return (
        <main>
            <h1>Trading Terminal</h1>
            <Alerts />
            <Chart />
            <Trades />
            <OrderBook />
        </main>
    );
}
