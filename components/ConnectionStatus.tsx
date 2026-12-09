"use client";
import { useSyncExternalStore } from "react";
import { getStatus, subscribeStatus } from "@/lib/hyperliquid";

export default function ConnectionStatus() {
    // React calls subscribeStatus to listen, and getStatus to read the current value.
    // The 3rd argument is the value used during server rendering (no socket on the server).
    const status = useSyncExternalStore(subscribeStatus, getStatus, () => "connecting");

    const color = status === "open" ? "bg-green-500" : status === "connecting" ? "bg-yellow-500" : "bg-red-500";

    return (
        <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${color}`} />
            {status}
        </div>
    );
}
