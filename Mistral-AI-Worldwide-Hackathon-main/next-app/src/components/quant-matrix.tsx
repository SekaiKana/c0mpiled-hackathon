"use client";

import React from "react";

export interface QuantData {
    sharpe_ratio: number;
    annualized_volatility: number;
    max_drawdown: number;
    avg_correlation: number;
}

interface QuantMatrixProps {
    data?: QuantData | null;
    loading?: boolean;
}

function MatrixCell({
    label,
    value,
    color,
    tooltip,
}: {
    label: string;
    value: string;
    color?: string;
    tooltip: string;
}) {
    return (
        <div className="relative group rounded-xl border border-white/10 bg-white/[0.02] backdrop-blur-lg shadow-lg p-3 flex flex-col justify-between cursor-default transition-all hover:bg-white/[0.04]">
            <span className="text-[9px] uppercase tracking-[0.15em] text-neutral-400 mb-2">
                {label}
            </span>
            <span
                className="text-lg font-mono font-semibold"
                style={{ color: color || "#e5e5e5" }}
            >
                {value}
            </span>
            {/* Tooltip */}
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-[#111111] border border-[#333333] rounded shadow-xl text-[10px] text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-50 text-center leading-relaxed">
                {tooltip}
            </div>
        </div>
    );
}

export default function QuantMatrix({ data, loading }: QuantMatrixProps) {
    if (loading || !data) {
        return (
            <div className="relative z-10 grid grid-cols-2 gap-2 w-full animate-pulse">
                {[1, 2, 3, 4].map((i) => (
                    <div
                        key={i}
                        className="rounded-xl border border-white/5 bg-white/[0.01] backdrop-blur-md p-3"
                    >
                        <div className="h-2 w-16 bg-white/5 rounded mb-3" />
                        <div className="h-5 w-12 bg-white/10 rounded" />
                    </div>
                ))}
            </div>
        );
    }

    const sharpe = data.sharpe_ratio ?? 0;
    const vol = data.annualized_volatility ?? 0;
    const dd = data.max_drawdown ?? 0;
    const corr = data.avg_correlation ?? 0;

    const sharpeColor =
        sharpe >= 1.0 ? "#22c55e" : sharpe >= 0.5 ? "#f59e0b" : "#ef4444";

    const drawdownColor =
        Math.abs(dd) < 0.1 ? "#22c55e" : Math.abs(dd) < 0.2 ? "#f59e0b" : "#ef4444";

    return (
        <div className="relative z-10 grid grid-cols-2 gap-2 w-full">
            <MatrixCell
                label="Sharpe Ratio"
                value={sharpe.toFixed(2)}
                color={sharpeColor}
                tooltip="Measures risk-adjusted return. A ratio > 1.0 indicates strong performance relative to the volatility taken."
            />
            <MatrixCell
                label="Annualized Vol"
                value={`${(vol * 100).toFixed(1)}%`}
                tooltip="The expected yearly fluctuation of the portfolio. Lower percentages imply more stable, predictable returns."
            />
            <MatrixCell
                label="Max Drawdown"
                value={`${(dd * 100).toFixed(1)}%`}
                color={drawdownColor}
                tooltip="The largest historical peak-to-trough drop. Measures the absolute worst-case scenario experienced."
            />
            <MatrixCell
                label="Avg Correlation"
                value={corr.toFixed(2)}
                tooltip="Measures how closely the assets move together. Lower scores (< 0.5) indicate a highly diversified, resilient portfolio."
            />
        </div>
    );
}
