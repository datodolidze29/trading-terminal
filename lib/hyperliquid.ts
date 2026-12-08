type Handler = (data: any) => void;
type Subscription = { type: string; coin: string; interval?: string };

let socket: WebSocket | null = null;
const handlers: Record<string, Handler[]> = {};
const pending: Subscription[] = [];

// NEW: every channel someone listens to, so we can re-subscribe after a reconnect
const active: Record<string, Subscription> = {};

// NEW: how long to wait before reconnecting (grows after each failure)
let retryDelay = 1000;

function getSocket(): WebSocket {
    if (socket) return socket;

    socket = new WebSocket("wss://api.hyperliquid.xyz/ws");
    (window as any).hlSocket = socket; // NEW: TEST ONLY, lets you close it from the console

    socket.onopen = () => {
        for (const sub of pending) {
            socket!.send(JSON.stringify({ method: "subscribe", subscription: sub }));
        }
        pending.length = 0;
        retryDelay = 1000; // NEW: connected fine, so reset the delay
    };

    socket.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        const list = handlers[msg.channel];
        if (!list) return;
        for (const handler of list) handler(msg.data);
    };

    // NEW: the connection died
    socket.onclose = () => {
        socket = null; // forget the dead socket so getSocket() makes a new one
        pending.length = 0; // clear the waiting list
        pending.push(...Object.values(active)); // queue every active channel again
        if (pending.length === 0) return; // nobody listening, so don't reconnect
        console.log(`reconnecting in ${retryDelay}ms`);
        setTimeout(getSocket, retryDelay); // try again after the delay
        retryDelay = Math.min(retryDelay * 2, 30000); // 1s, 2s, 4s... max 30s
    };

    return socket;
}

export function subscribe(sub: Subscription, handler: Handler) {
    const ws = getSocket();
    const isFirst = !handlers[sub.type] || handlers[sub.type].length === 0;

    if (!handlers[sub.type]) handlers[sub.type] = [];
    handlers[sub.type].push(handler);

    if (isFirst) {
        active[sub.type] = sub; // NEW: remember this channel
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ method: "subscribe", subscription: sub }));
        } else {
            pending.push(sub);
        }
    }

    return () => {
        handlers[sub.type] = handlers[sub.type].filter((h) => h !== handler);

        if (handlers[sub.type].length === 0) {
            delete active[sub.type]; // NEW: nobody wants it anymore
            if (socket?.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify({ method: "unsubscribe", subscription: sub }));
            } else {
                const i = pending.findIndex((p) => p.type === sub.type);
                if (i !== -1) pending.splice(i, 1);
            }
        }
    };
}
