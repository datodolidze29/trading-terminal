"use client";

import { useSyncExternalStore } from "react";
import { getStatus, subscribeStatus } from "@/lib/hyperliquid";

const STYLES = {
    open: { dot: "bg-emerald-400", label: "Live" },
    connecting: { dot: "bg-amber-400 animate-pulse", label: "Connecting" },
    closed: { dot: "bg-rose-500", label: "Offline" },
} as const;

export default function ConnectionStatus() {
    const status = useSyncExternalStore(subscribeStatus, getStatus, () => "connecting" as const);
    const s = STYLES[status];

    return (
        <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span className={`h-2 w-2 rounded-full ${s.dot}`} />
            {s.label}
        </div>
    );
}
