"use client";

import React, { useState } from "react";
import { AlertTriangle, TrendingDown, Globe } from "lucide-react";

export interface RiskAlert {
    title: string;
    severity: "HIGH" | "MED" | "LOW";
    description: string;
    metrics: Record<string, number>;
}

interface PortfolioItem {
    ticker: string;
    weight: number;
    sector: string;
}

interface RiskWatchdogPanelProps {
    risks?: RiskAlert[];
    loading?: boolean;
    portfolio?: PortfolioItem[];
}

const severityConfig = {
    HIGH: { color: "#ef4444", icon: AlertTriangle },
    MED: { color: "#f59e0b", icon: TrendingDown },
    LOW: { color: "#22d3ee", icon: Globe },
} as const;

export default function RiskWatchdogPanel({
    risks,
    loading,
    portfolio,
}: RiskWatchdogPanelProps) {
    const [hedges, setHedges] = useState<Record<string, string>>({});
    const [loadingHedge, setLoadingHedge] = useState<string | null>(null);

    const generateHedge = async (riskTitle: string) => {
        setLoadingHedge(riskTitle);
        try {
            const res = await fetch("/api/generate-hedge", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ portfolio, riskTitle }),
            });
            const data = await res.json();
            if (data.hedge_strategy) {
                setHedges((prev) => ({ ...prev, [riskTitle]: data.hedge_strategy }));
            }
        } catch (err) {
            console.error("Hedge generation failed:", err);
        } finally {
            setLoadingHedge(null);
        }
    };

    // Loading state
    if (loading) {
        return (
            <div className="space-y-4 animate-pulse">
                {[1, 2, 3].map((i) => (
                    <div key={i}>
                        <div className="flex items-center gap-2 mb-2">
                            <div className="w-7 h-7 rounded-md bg-[#1a1a1a]" />
                            <div className="h-3 w-40 bg-[#1a1a1a] rounded" />
                        </div>
                        <div className="h-2 w-full bg-[#141414] rounded mb-1 ml-9" />
                        <div className="h-2 w-3/4 bg-[#141414] rounded ml-9" />
                    </div>
                ))}
                <p className="text-[10px] text-neutral-700 font-mono text-center mt-2">
                    Analyzing portfolio vector risks...
                </p>
            </div>
        );
    }

    // No risks yet
    if (!risks || risks.length === 0) {
        return (
            <p className="text-center text-[10px] text-neutral-600 font-mono py-4">
                Add positions to generate risk alerts.
            </p>
        );
    }

    return (
        <div className="flex flex-col gap-4">
            {risks.map((alert, i) => {
                const sev = alert.severity?.toUpperCase() as keyof typeof severityConfig;
                const cfg = severityConfig[sev] || severityConfig.LOW;
                const Icon = cfg.icon;

                return (
                    <div key={i} className="group">
                        <div className="flex items-start gap-3 mb-2">
                            <div
                                className="mt-0.5 rounded-md p-1.5"
                                style={{ backgroundColor: cfg.color + "18" }}
                            >
                                <Icon size={13} style={{ color: cfg.color }} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-xs font-semibold text-neutral-200 truncate">
                                        {alert.title}
                                    </span>
                                    <span
                                        className="text-[10px] font-bold tracking-widest rounded px-1.5 py-0.5 flex-shrink-0"
                                        style={{
                                            color: cfg.color,
                                            backgroundColor: cfg.color + "18",
                                        }}
                                    >
                                        {sev}
                                    </span>
                                    {/* Hedge button — only for HIGH severity */}
                                    {sev === "HIGH" && !hedges[alert.title] && (
                                        <button
                                            onClick={() => generateHedge(alert.title)}
                                            disabled={loadingHedge === alert.title}
                                            className="text-[10px] font-mono tracking-widest text-[#a3a3a3] hover:text-white border border-[#333333] hover:border-gray-500 rounded px-2 py-0.5 ml-auto transition-all disabled:opacity-40"
                                        >
                                            {loadingHedge === alert.title
                                                ? "GENERATING..."
                                                : "GENERATE HEDGE"}
                                        </button>
                                    )}
                                </div>
                                <p className="text-[11px] text-neutral-500 leading-relaxed">
                                    {alert.description}
                                </p>
                                {/* Hedge result */}
                                {hedges[alert.title] && (
                                    <p className="text-xs text-emerald-500/80 italic mt-2 border-t border-[#222] pt-2 leading-relaxed">
                                        💡 {hedges[alert.title]}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Metric Pills */}
                        <div className="flex gap-3 ml-9 flex-wrap">
                            {Object.entries(alert.metrics || {}).map(([label, value]) => (
                                <div
                                    key={label}
                                    className="flex items-center gap-1.5 rounded-md bg-[#0f0f0f] border border-[#1a1a1a] px-2 py-1"
                                >
                                    <span className="text-[10px] text-neutral-600 uppercase tracking-wide">
                                        {label}
                                    </span>
                                    <span className="text-[11px] font-mono text-neutral-300">
                                        {typeof value === "number" ? value.toFixed(2) : value}
                                    </span>
                                </div>
                            ))}
                        </div>

                        {i < risks.length - 1 && (
                            <div className="border-t border-[#1a1a1a] mt-4" />
                        )}
                    </div>
                );
            })}
        </div>
    );
}
