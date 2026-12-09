import type { ReactNode } from "react";

type Props = { title: string; right?: ReactNode; children: ReactNode; className?: string };

export default function Panel({ title, right, children, className = "" }: Props) {
    return (
        <section className={`flex flex-col rounded-xl border border-white/5 bg-[#12161c] ${className}`}>
            <header className="flex items-center justify-between border-b border-white/5 px-4 py-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{title}</h2>
                {right}
            </header>
            <div className="min-h-0 flex-1 p-3">{children}</div>
        </section>
    );
}
