"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
    holdings,
    portfolioNames,
    type PortfolioName,
} from "@/lib/mock-data";

export default function HoldingsLedger() {
    const [selected, setSelected] = useState<PortfolioName>("Aggressive Tech");
    const [dropdownOpen, setDropdownOpen] = useState(false);

    const rows = holdings[selected];

    return (
        <div>
            {/* Portfolio Selector */}
            <div className="relative inline-block mb-4">
                <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-2 rounded-lg border border-[#1a1a1a] bg-[#0f0f0f] px-3 py-1.5 text-xs text-neutral-200 transition-colors hover:border-[#2a2a2a] hover:bg-[#141414]"
                >
                    <span className="font-medium">{selected}</span>
                    <ChevronDown
                        size={12}
                        className={`text-neutral-500 transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""
                            }`}
                    />
                </button>

                {dropdownOpen && (
                    <div className="absolute left-0 top-full mt-1 z-10 min-w-[180px] rounded-lg border border-[#1a1a1a] bg-[#0f0f0f] py-1 shadow-2xl">
                        {portfolioNames.map((name) => (
                            <button
                                key={name}
                                onClick={() => {
                                    setSelected(name);
                                    setDropdownOpen(false);
                                }}
                                className={`block w-full text-left px-3 py-1.5 text-xs transition-colors ${name === selected
                                        ? "text-indigo-400 bg-indigo-500/8"
                                        : "text-neutral-400 hover:text-neutral-200 hover:bg-[#141414]"
                                    }`}
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Data Table */}
            <div className="overflow-x-auto">
                <table className="w-full text-xs">
                    <thead>
                        <tr className="border-b border-[#1a1a1a]">
                            {["Ticker", "Shares", "Avg Cost", "Price", "P&L (%)", "Weight (%)"].map(
                                (header) => (
                                    <th
                                        key={header}
                                        className="pb-2.5 pr-4 text-left font-medium uppercase tracking-widest text-neutral-600 last:text-right last:pr-0 first:pl-0"
                                    >
                                        {header}
                                    </th>
                                )
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row) => {
                            const pnlColor =
                                row.pnlPct > 0
                                    ? "text-emerald-400/80"
                                    : row.pnlPct < 0
                                        ? "text-red-400/80"
                                        : "text-neutral-500";

                            return (
                                <tr
                                    key={row.ticker}
                                    className="border-b border-[#111] hover:bg-[#0e0e0e] transition-colors"
                                >
                                    <td className="py-2.5 pr-4 font-mono font-semibold text-neutral-200">
                                        {row.ticker}
                                    </td>
                                    <td className="py-2.5 pr-4 font-mono text-neutral-400">
                                        {row.shares.toLocaleString()}
                                    </td>
                                    <td className="py-2.5 pr-4 font-mono text-neutral-400">
                                        {row.avgCost.toLocaleString(undefined, {
                                            minimumFractionDigits: 2,
                                            maximumFractionDigits: 2,
                                        })}
                                    </td>
                                    <td className="py-2.5 pr-4 font-mono text-neutral-300">
                                        {row.currentPrice.toLocaleString(undefined, {
                                            minimumFractionDigits: 2,
                                            maximumFractionDigits: 2,
                                        })}
                                    </td>
                                    <td className={`py-2.5 pr-4 font-mono font-medium ${pnlColor}`}>
                                        {row.pnlPct > 0 ? "+" : ""}
                                        {row.pnlPct.toFixed(2)}%
                                    </td>
                                    <td className="py-2.5 font-mono text-neutral-400 text-right">
                                        {row.weightPct.toFixed(1)}%
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Summary Footer */}
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#1a1a1a]">
                <span className="text-[10px] uppercase tracking-widest text-neutral-600">
                    {rows.length} positions
                </span>
                <span className="text-[10px] font-mono text-neutral-500">
                    Σ weight:{" "}
                    {rows.reduce((s, r) => s + r.weightPct, 0).toFixed(1)}%
                </span>
            </div>
        </div>
    );
}
