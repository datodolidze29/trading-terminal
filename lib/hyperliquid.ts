type Handler = (data: any) => void;
type Subscription = { type: string; coin: string; interval?: string };

// NEW: unique key for a subscription, e.g. "candle:BTC:15m"
function keyOf(sub: Subscription): string {
    return `${sub.type}:${sub.coin}:${sub.interval ?? ""}`;
}

// NEW: the same key rebuilt from an incoming message
function keyFromMessage(msg: any): string | null {
    const d = msg.data;
    if (msg.channel === "trades") return `trades:${d[0]?.coin}:`; // trades arrive as an array
    if (msg.channel === "l2Book") return `l2Book:${d.coin}:`;
    if (msg.channel === "candle") return `candle:${d.s}:${d.i}`; // s = coin, i = interval
    return null; // e.g. subscriptionResponse
}

let socket: WebSocket | null = null;
const handlers: Record<string, Handler[]> = {}; // now keyed by keyOf(), not type
const pending: Subscription[] = [];
const active: Record<string, Subscription> = {}; // now keyed by keyOf(), not type
let retryDelay = 1000;
// Connection status, plus a list of functions to call when it changes
type Status = "connecting" | "open" | "closed";
let status: Status = "connecting";
const statusListeners = new Set<() => void>();

function setStatus(s: Status) {
    status = s;
    statusListeners.forEach((listener) => listener()); // tell React "something changed"
}

export function getStatus(): Status {
    return status;
}

export function subscribeStatus(listener: () => void) {
    statusListeners.add(listener);
    return () => {
        statusListeners.delete(listener);
    }; // unsubscribe
}

function getSocket(): WebSocket {
    if (socket) return socket;

    socket = new WebSocket("wss://api.hyperliquid.xyz/ws");
    setStatus("connecting");

    socket.onopen = () => {
        setStatus("open");
        for (const sub of pending) {
            socket!.send(JSON.stringify({ method: "subscribe", subscription: sub }));
        }
        pending.length = 0;
        retryDelay = 1000;
    };

    socket.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        const key = keyFromMessage(msg); // NEW
        if (!key) return; // NEW
        const list = handlers[key]; // NEW
        if (!list) return;
        for (const handler of list) handler(msg.data);
    };

    socket.onclose = () => {
        setStatus("closed");
        socket = null;
        pending.length = 0;
        pending.push(...Object.values(active));
        if (pending.length === 0) return;
        console.log(`reconnecting in ${retryDelay}ms`);
        setTimeout(getSocket, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 30000);
    };

    return socket;
}

export function subscribe(sub: Subscription, handler: Handler) {
    const key = keyOf(sub); // NEW
    const ws = getSocket();
    const isFirst = !handlers[key] || handlers[key].length === 0; // NEW

    if (!handlers[key]) handlers[key] = []; // NEW
    handlers[key].push(handler); // NEW

    if (isFirst) {
        active[key] = sub; // NEW
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ method: "subscribe", subscription: sub }));
        } else {
            pending.push(sub);
        }
    }

    return () => {
        handlers[key] = handlers[key].filter((h) => h !== handler); // NEW

        if (handlers[key].length === 0) {
            // NEW
            delete active[key]; // NEW
            if (socket?.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify({ method: "unsubscribe", subscription: sub }));
            } else {
                const i = pending.findIndex((p) => keyOf(p) === key); // NEW
                if (i !== -1) pending.splice(i, 1);
            }
        }
    };
}
