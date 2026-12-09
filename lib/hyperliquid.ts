type Handler = (data: unknown) => void;
type Subscription = { type: string; coin: string; interval?: string };
type WsMessage = { channel: string; data: unknown };
function keyOf(sub: Subscription): string {
    return `${sub.type}:${sub.coin}:${sub.interval ?? ""}`;
}

function keyFromMessage(msg: WsMessage): string | null {
    // NEW: typed param
    if (msg.channel === "trades") {
        const d = msg.data as { coin: string }[];
        return `trades:${d[0]?.coin}:`;
    }
    if (msg.channel === "l2Book") {
        const d = msg.data as { coin: string }; // NEW
        return `l2Book:${d.coin}:`;
    }
    if (msg.channel === "candle") {
        const d = msg.data as { s: string; i: string };
        return `candle:${d.s}:${d.i}`;
    }
    return null; // e.g. subscriptionResponse
}

let socket: WebSocket | null = null;
const handlers: Record<string, Handler[]> = {};
const pending: Subscription[] = [];
const active: Record<string, Subscription> = {}; // keyed by keyOf()
let retryDelay = 1000;

type Status = "connecting" | "open" | "closed";
let status: Status = "connecting";
const statusListeners = new Set<() => void>();

function setStatus(s: Status) {
    status = s;
    statusListeners.forEach((listener) => listener());
}

export function getStatus(): Status {
    return status;
}

export function subscribeStatus(listener: () => void) {
    statusListeners.add(listener);
    return () => {
        statusListeners.delete(listener);
    };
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
        const msg: WsMessage = JSON.parse(event.data); // NEW: typed
        const key = keyFromMessage(msg);
        if (!key) return;
        const list = handlers[key];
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

// NEW: <T> = "the caller decides the data type", e.g. subscribe<Trade[]>(...)
export function subscribe<T>(sub: Subscription, onData: (data: T) => void) {
    const handler = onData as Handler; // NEW: store it in the shared list
    const key = keyOf(sub);
    const ws = getSocket();
    const isFirst = !handlers[key] || handlers[key].length === 0;

    if (!handlers[key]) handlers[key] = [];
    handlers[key].push(handler);

    if (isFirst) {
        active[key] = sub;
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ method: "subscribe", subscription: sub }));
        } else {
            pending.push(sub);
        }
    }

    return () => {
        handlers[key] = handlers[key].filter((h) => h !== handler);

        if (handlers[key].length === 0) {
            delete active[key];
            if (socket?.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify({ method: "unsubscribe", subscription: sub }));
            } else {
                const i = pending.findIndex((p) => keyOf(p) === key);
                if (i !== -1) pending.splice(i, 1);
            }
        }
    };
}
