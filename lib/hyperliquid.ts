// A handler is any function that receives the message data.
type Handler = (data: any) => void;

// What a subscription looks like, e.g. { type: "trades", coin: "BTC" }
type Subscription = { type: string; coin: string; interval?: string };

// The ONE socket for the whole app. null = not created yet.
let socket: WebSocket | null = null;

// Who wants which channel, e.g. { trades: [fnA, fnB], l2Book: [fnC] }
const handlers: Record<string, Handler[]> = {};

// Subscriptions requested before the socket finished connecting.
const pending: Subscription[] = [];

function getSocket(): WebSocket {
    // Already created? Reuse it. This line is what makes it ONE socket.
    if (socket) return socket;

    socket = new WebSocket("wss://api.hyperliquid.xyz/ws");

    // Once connected, send every subscription that was waiting.
    socket.onopen = () => {
        for (const sub of pending) {
            socket!.send(JSON.stringify({ method: "subscribe", subscription: sub }));
        }
        pending.length = 0; // empty the waiting list
    };

    // Every message: find who wants this channel and call each of them.
    socket.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        const list = handlers[msg.channel];
        if (!list) return; // nobody wants it (e.g. subscriptionResponse)
        for (const handler of list) handler(msg.data);
    };

    return socket;
}

export function subscribe(sub: Subscription, handler: Handler) {
    const ws = getSocket();

    // Is this the first component asking for this channel?
    const isFirst = !handlers[sub.type] || handlers[sub.type].length === 0;

    // Make sure the list exists, then add this component's function to it.
    if (!handlers[sub.type]) handlers[sub.type] = [];
    handlers[sub.type].push(handler);

    // Only the first subscriber tells the server.
    if (isFirst) {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ method: "subscribe", subscription: sub })); // ready: send now
        } else {
            pending.push(sub); // still connecting: onopen will send it
        }
    }

    // Give the caller a function that undoes this subscription.
    return () => {
        // Keep every handler except this one.
        handlers[sub.type] = handlers[sub.type].filter((h) => h !== handler);

        // Nobody left listening?
        if (handlers[sub.type].length === 0) {
            if (socket?.readyState === WebSocket.OPEN) {
                // Connected: tell the server to stop sending.
                socket.send(JSON.stringify({ method: "unsubscribe", subscription: sub }));
            } else {
                // Not connected yet: remove it from the waiting list instead,
                // so onopen doesn't subscribe to something nobody wants.
                const i = pending.findIndex((p) => p.type === sub.type);
                if (i !== -1) pending.splice(i, 1);
            }
        }
    };
}
