"use client";

import React, { useState, useCallback, useRef } from "react";
import { Search, X } from "lucide-react";

export interface Position {
    ticker: string;
    shares: number;
    avgCost: number;
    sector?: string;
}

interface PositionBuilderProps {
    onAddPosition: (position: Position) => void;
}

export default function PositionBuilder({ onAddPosition }: PositionBuilderProps) {
    const [query, setQuery] = useState("");
    const [modalTicker, setModalTicker] = useState<string | null>(null);
    const [resolvedFrom, setResolvedFrom] = useState<string | null>(null);
    const [resolving, setResolving] = useState(false);
    const [shares, setShares] = useState("");
    const [avgCost, setAvgCost] = useState("");
    const inputRef = useRef<HTMLInputElement>(null);

    const handleSearch = useCallback(
        async (e: React.KeyboardEvent<HTMLInputElement>) => {
            if (e.key !== "Enter" || !query.trim() || resolving) return;

            setResolving(true);
            try {
                const res = await fetch("/api/resolve-ticker", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ query: query.trim() }),
                });
                const data = await res.json();

                if (data.ticker) {
                    setModalTicker(data.ticker);
                    setResolvedFrom(
                        data.original && data.original.toUpperCase() !== data.ticker
                            ? data.original
                            : null
                    );
                } else {
                    setModalTicker(query.trim().toUpperCase());
                    setResolvedFrom(null);
                }
            } catch {
                setModalTicker(query.trim().toUpperCase());
                setResolvedFrom(null);
            }
            setResolving(false);
            setShares("");
            setAvgCost("");
        },
        [query, resolving]
    );

    const handleAdd = useCallback(() => {
        if (!modalTicker || !shares || !avgCost) return;
        const s = parseFloat(shares);
        const c = parseFloat(avgCost);
        if (isNaN(s) || isNaN(c) || s <= 0 || c <= 0) return;

        onAddPosition({ ticker: modalTicker, shares: s, avgCost: c });
        setModalTicker(null);
        setResolvedFrom(null);
        setQuery("");
        inputRef.current?.focus();
    }, [modalTicker, shares, avgCost, onAddPosition]);

    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent) => {
            if (e.key === "Enter") handleAdd();
            if (e.key === "Escape") {
                setModalTicker(null);
                setResolvedFrom(null);
            }
        },
        [handleAdd]
    );

    return (
        <>
            {/* Search Bar */}
            <div className="relative">
                <Search
                    size={14}
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${resolving ? "text-indigo-400 animate-pulse" : "text-neutral-600"}`}
                />
                <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleSearch}
                    placeholder={resolving ? "Resolving ticker..." : "Search ticker or company name..."}
                    disabled={resolving}
                    className="w-full bg-transparent border border-[#1f1f1f] rounded-lg pl-9 pr-4 py-2.5 text-xs font-mono text-neutral-200 placeholder:text-neutral-600 focus:outline-none focus:border-indigo-500/40 transition-colors disabled:opacity-50"
                />
            </div>

            {/* Modal Overlay */}
            {modalTicker && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div
                        className="w-full max-w-sm mx-4 rounded-xl border border-[#1f1f1f] bg-[#0e0e0e] p-6 shadow-2xl"
                        onKeyDown={handleKeyDown}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-3">
                                <span className="text-sm font-mono font-bold text-neutral-100">
                                    {modalTicker}
                                </span>
                                {resolvedFrom ? (
                                    <span className="text-[10px] text-indigo-400/70 font-mono">
                                        ← {resolvedFrom}
                                    </span>
                                ) : (
                                    <span className="text-[10px] uppercase tracking-widest text-neutral-600">
                                        New Position
                                    </span>
                                )}
                            </div>
                            <button
                                onClick={() => setModalTicker(null)}
                                className="text-neutral-600 hover:text-neutral-400 transition-colors"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {/* Inputs */}
                        <div className="space-y-4">
                            <div>
                                <label className="block text-[10px] uppercase tracking-widest text-neutral-600 mb-1.5">
                                    Shares
                                </label>
                                <input
                                    type="number"
                                    value={shares}
                                    onChange={(e) => setShares(e.target.value)}
                                    placeholder="1500"
                                    autoFocus
                                    className="w-full bg-[#0a0a0a] border border-[#1f1f1f] rounded-lg px-3 py-2.5 text-sm font-mono text-neutral-200 placeholder:text-neutral-700 focus:outline-none focus:border-indigo-500/40 transition-colors"
                                />
                            </div>
                            <div>
                                <label className="block text-[10px] uppercase tracking-widest text-neutral-600 mb-1.5">
                                    Average Cost
                                </label>
                                <input
                                    type="number"
                                    value={avgCost}
                                    onChange={(e) => setAvgCost(e.target.value)}
                                    placeholder="2100.00"
                                    step="0.01"
                                    className="w-full bg-[#0a0a0a] border border-[#1f1f1f] rounded-lg px-3 py-2.5 text-sm font-mono text-neutral-200 placeholder:text-neutral-700 focus:outline-none focus:border-indigo-500/40 transition-colors"
                                />
                            </div>
                        </div>

                        {/* Action Button */}
                        <button
                            onClick={handleAdd}
                            disabled={!shares || !avgCost}
                            className="mt-6 w-full rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:bg-[#1a1a1a] disabled:text-neutral-600 py-2.5 text-xs font-semibold uppercase tracking-widest text-white transition-all duration-200"
                        >
                            Add to Book
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
