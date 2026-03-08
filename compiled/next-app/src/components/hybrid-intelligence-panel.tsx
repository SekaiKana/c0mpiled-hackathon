"use client";

import React, { useState, useCallback } from "react";
import {
    Brain, BarChart2, Database, Loader2, ChevronRight,
    TrendingUp, TrendingDown, Minus, Activity, Zap
} from "lucide-react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { type Position } from "@/components/position-builder";

// ─── Types ────────────────────────────────────────────────────────────────────
interface PositionWithWeight extends Position {
    weightPct: number;
}

interface QuantMetrics {
    ticker: string;
    annualized_return?: number;
    annualized_volatility?: number;
    sharpe_ratio?: number;
    max_drawdown?: number;
    momentum_1m?: number;
    momentum_3m?: number;
    rsi_14?: number;
    beta?: number;
    error?: string;
}

interface AltData {
    hiring_momentum?: number;
    digital_traction?: number;
    monthly_visitors?: number;
    expansion_score?: number;
    is_placeholder: boolean;
}

interface TickerResult {
    sentiment_score: number;
    risk_signals: Array<{ category: string; description: string; severity: "LOW" | "MEDIUM" | "HIGH" }>;
    positive_catalysts: string[];
    llm_summary?: string;
    quant?: QuantMetrics;
    alt_data?: AltData;
    source_documents?: string[];
}

interface HybridIntelligencePanelProps {
    positions: PositionWithWeight[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const SEVERITY_COLORS: Record<string, string> = {
    HIGH: "#ef4444", MEDIUM: "#f59e0b", LOW: "#22d3ee",
};

function SentimentBar({ score }: { score: number }) {
    const pct = Math.round(((score + 1) / 2) * 100);
    const color = score > 0.2 ? "#22c55e" : score < -0.2 ? "#ef4444" : "#f59e0b";
    const Icon = score > 0.2 ? TrendingUp : score < -0.2 ? TrendingDown : Minus;
    return (
        <div className="flex items-center gap-2">
            <Icon size={11} style={{ color }} />
            <span className="font-mono text-xs font-bold" style={{ color }}>
                {score > 0 ? "+" : ""}{score.toFixed(2)}
            </span>
            <div className="w-16 h-1 rounded-full bg-[#1e293b] overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
            </div>
        </div>
    );
}

function StatPill({ label, value, unit = "", positive }: { label: string; value?: number | null; unit?: string; positive?: boolean }) {
    const display = value == null ? "—" : `${value > 0 && positive !== false ? "+" : ""}${value}${unit}`;
    const color = value == null ? "#475569"
        : positive === undefined ? "#94a3b8"
            : value > 0 ? "#22c55e" : value < 0 ? "#ef4444" : "#94a3b8";
    return (
        <div className="flex flex-col gap-0.5 px-2 py-1.5 rounded-lg border border-white/5 bg-white/[0.03] backdrop-blur-sm">
            <span className="text-[8px] uppercase tracking-widest text-neutral-400">{label}</span>
            <span className="font-mono text-[11px] font-semibold" style={{ color }}>{display}</span>
        </div>
    );
}

function RSIGauge({ rsi }: { rsi?: number }) {
    if (rsi == null) return <StatPill label="RSI 14" value={null} />;
    const color = rsi > 70 ? "#ef4444" : rsi < 30 ? "#22c55e" : "#f59e0b";
    const label = rsi > 70 ? "Overbought" : rsi < 30 ? "Oversold" : "Neutral";
    return (
        <div className="flex flex-col gap-0.5 px-2 py-1.5 rounded-lg border border-white/5 bg-white/[0.03] backdrop-blur-sm">
            <span className="text-[8px] uppercase tracking-widest text-neutral-400">RSI 14</span>
            <span className="font-mono text-[11px] font-semibold" style={{ color }}>{rsi.toFixed(0)} <span className="text-[8px] text-neutral-400">{label}</span></span>
        </div>
    );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function HybridIntelligencePanel({ positions }: HybridIntelligencePanelProps) {
    const [signals, setSignals] = useState<Record<string, TickerResult>>({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [expanded, setExpanded] = useState<string | null>(null);

    const runAnalysis = useCallback(async () => {
        if (positions.length === 0) return;
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("http://127.0.0.1:8000/analysis/run", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ tickers: positions.map((p) => p.ticker) }),
            });
            if (!res.ok) throw new Error(`Analysis failed: ${res.status}`);
            setSignals(await res.json());
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "Analysis failed");
        } finally {
            setLoading(false);
        }
    }, [positions]);

    const hasSignals = Object.keys(signals).length > 0;
    const tickerParam = positions.map((p) => p.ticker).join(",");

    return (
        <Card className="lg:col-span-2">
            <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                        <Brain size={12} className="text-indigo-400" />
                        <CardTitle>Hybrid Intelligence</CardTitle>
                        <span className="text-[10px] uppercase tracking-widest text-neutral-600">
                            Mistral LLM · Qlib Quant · Crustdata
                        </span>
                    </div>
                    <div className="flex items-center gap-3">
                        {tickerParam && (
                            <Link
                                href={`/data-lineage?tickers=${tickerParam}`}
                                className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-widest text-indigo-400/70 hover:text-indigo-400 transition-colors"
                            >
                                <Database size={10} />
                                Data Lineage
                            </Link>
                        )}
                        <button
                            onClick={runAnalysis}
                            disabled={loading || positions.length === 0}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-semibold uppercase tracking-widest transition-all duration-200 disabled:opacity-40"
                            style={{
                                background: "rgba(99,102,241,0.15)",
                                color: "#a5b4fc",
                                border: "1px solid rgba(99,102,241,0.25)",
                            }}
                        >
                            {loading ? <Loader2 size={10} className="animate-spin" /> : <Zap size={10} />}
                            {loading ? "Analyzing…" : "Run Analysis"}
                        </button>
                    </div>
                </div>
            </CardHeader>

            <CardContent>
                {positions.length === 0 ? (
                    <p className="text-center text-[10px] text-neutral-600 font-mono py-6">
                        Add positions to your book to run hybrid intelligence analysis.
                    </p>
                ) : !hasSignals && !loading ? (
                    <div className="flex flex-col items-center justify-center py-8 gap-3">
                        <Brain size={28} className="text-neutral-800" />
                        <p className="text-[10px] text-neutral-600 font-mono text-center">
                            Click &quot;Run Analysis&quot; to generate LLM sentiment, quant metrics,<br />
                            and alt-data signals for your {positions.length} position{positions.length > 1 ? "s" : ""}.
                        </p>
                        <div className="flex gap-4 text-[9px] uppercase tracking-widest text-neutral-700 font-mono">
                            <span>📊 FMP Financials</span>
                            <span>📡 Crustdata Alt-Data</span>
                            <span>📈 yfinance Quant</span>
                        </div>
                    </div>
                ) : loading ? (
                    <div className="flex flex-col items-center justify-center py-8 gap-3">
                        <Loader2 size={24} className="animate-spin text-indigo-500" />
                        <p className="text-[10px] text-neutral-500 font-mono text-center">
                            Fetching FMP financials, Crustdata signals, and yfinance price data…<br />
                            Running Mistral LLM analysis and Qlib quant engine…
                        </p>
                    </div>
                ) : (
                    <div className="space-y-2">
                        {error && (
                            <div className="px-3 py-2 rounded-lg text-[10px] font-mono mb-3"
                                style={{ background: "rgba(239,68,68,0.08)", color: "#f87171", border: "1px solid rgba(239,68,68,0.15)" }}>
                                {error}
                            </div>
                        )}
                        {Object.entries(signals).map(([ticker, sig]) => {
                            const q = sig.quant;
                            const alt = sig.alt_data;
                            const isOpen = expanded === ticker;
                            return (
                                <div key={ticker} className="rounded-xl border border-white/10 overflow-hidden bg-slate-900/40 backdrop-blur-md shadow-lg transition-all">

                                    {/* ── Collapsed row ── */}
                                    <button
                                        onClick={() => setExpanded(isOpen ? null : ticker)}
                                        className="w-full flex items-center gap-4 px-4 py-3 hover:bg-white/[0.02] transition-colors text-left"
                                    >
                                        <span className="font-mono text-xs font-bold text-neutral-200 w-16 flex-shrink-0">{ticker}</span>
                                        <SentimentBar score={sig.sentiment_score} />
                                        {/* Quick risk badges */}
                                        <div className="flex items-center gap-1 flex-1">
                                            {sig.risk_signals.slice(0, 2).map((r, i) => (
                                                <span key={i} className="text-[8px] px-1.5 py-0.5 rounded font-mono uppercase"
                                                    style={{ background: `${SEVERITY_COLORS[r.severity]}18`, color: SEVERITY_COLORS[r.severity] }}>
                                                    {r.severity}
                                                </span>
                                            ))}
                                            {sig.risk_signals.length > 2 && (
                                                <span className="text-[9px] text-neutral-600 font-mono">+{sig.risk_signals.length - 2} more</span>
                                            )}
                                        </div>
                                        {/* Quick quant stats */}
                                        {q && !q.error && (
                                            <div className="hidden md:flex items-center gap-2 text-[9px] font-mono flex-shrink-0">
                                                {q.sharpe_ratio != null && (
                                                    <span style={{ color: q.sharpe_ratio > 1 ? "#22c55e" : q.sharpe_ratio < 0 ? "#ef4444" : "#f59e0b" }}>
                                                        Sharpe {q.sharpe_ratio.toFixed(2)}
                                                    </span>
                                                )}
                                                {q.rsi_14 != null && (
                                                    <span style={{ color: q.rsi_14 > 70 ? "#ef4444" : q.rsi_14 < 30 ? "#22c55e" : "#94a3b8" }}>
                                                        RSI {q.rsi_14.toFixed(0)}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                        <ChevronRight size={12} className="text-neutral-600 flex-shrink-0 transition-transform"
                                            style={{ transform: isOpen ? "rotate(90deg)" : "none" }} />
                                    </button>

                                    {/* ── Expanded detail ── */}
                                    {isOpen && (
                                        <div className="border-t px-4 pb-5 pt-4 space-y-4" style={{ borderColor: "#1e293b" }}>

                                            {/* LLM Summary */}
                                            {sig.llm_summary && (
                                                <div className="rounded-xl px-4 py-3 bg-indigo-500/10 border border-indigo-500/20 backdrop-blur-sm shadow-inner">
                                                    <p className="text-[9px] uppercase tracking-widest text-indigo-400 mb-1.5 font-semibold">AI Summary</p>
                                                    <p className="text-xs text-indigo-200/90 leading-relaxed">{sig.llm_summary}</p>
                                                </div>
                                            )}

                                            {/* Quant metrics grid */}
                                            {q && !q.error && (
                                                <div>
                                                    <div className="flex items-center gap-1.5 mb-2">
                                                        <Activity size={10} style={{ color: "#22d3ee" }} />
                                                        <span className="text-[9px] uppercase tracking-widest" style={{ color: "#475569" }}>
                                                            Qlib / yfinance Quant
                                                        </span>
                                                    </div>
                                                    <div className="grid grid-cols-4 gap-1.5">
                                                        <StatPill label="Ann. Return" value={q.annualized_return} unit="%" positive />
                                                        <StatPill label="Volatility" value={q.annualized_volatility} unit="%" positive={false} />
                                                        <StatPill label="Sharpe" value={q.sharpe_ratio} positive />
                                                        <StatPill label="Max DD" value={q.max_drawdown} unit="%" positive={false} />
                                                        <StatPill label="1M Mom" value={q.momentum_1m} unit="%" positive />
                                                        <StatPill label="3M Mom" value={q.momentum_3m} unit="%" positive />
                                                        <RSIGauge rsi={q.rsi_14} />
                                                        <StatPill label="Beta" value={q.beta} />
                                                    </div>
                                                </div>
                                            )}

                                            {/* Crustdata alt-data */}
                                            {alt && !alt.is_placeholder && (
                                                <div>
                                                    <div className="flex items-center gap-1.5 mb-2">
                                                        <Database size={10} style={{ color: "#a78bfa" }} />
                                                        <span className="text-[9px] uppercase tracking-widest" style={{ color: "#475569" }}>
                                                            Crustdata Alt-Data
                                                        </span>
                                                    </div>
                                                    <div className="grid grid-cols-4 gap-1.5">
                                                        <StatPill label="Hire Mom." value={alt.hiring_momentum} unit="%" positive />
                                                        <StatPill label="Web MoM" value={alt.digital_traction} unit="%" positive />
                                                        <StatPill label="Job Openings" value={alt.expansion_score} />
                                                        <StatPill label="Monthly Visitors"
                                                            value={alt.monthly_visitors ? Math.round(alt.monthly_visitors / 1e6 * 10) / 10 : null}
                                                            unit="M" />
                                                    </div>
                                                </div>
                                            )}

                                            {/* Risk signals */}
                                            {sig.risk_signals.length > 0 && (
                                                <div>
                                                    <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "#475569" }}>Risk Signals</p>
                                                    <div className="space-y-1.5">
                                                        {sig.risk_signals.map((r, i) => (
                                                            <div key={i} className="flex items-start gap-2">
                                                                <span className="text-[8px] px-1 py-0.5 rounded font-mono uppercase flex-shrink-0 mt-0.5"
                                                                    style={{ background: `${SEVERITY_COLORS[r.severity]}18`, color: SEVERITY_COLORS[r.severity] }}>
                                                                    {r.severity}
                                                                </span>
                                                                <p className="text-[10px]" style={{ color: "#94a3b8" }}>
                                                                    <span className="text-neutral-400 font-semibold">{r.category}: </span>
                                                                    {r.description}
                                                                </p>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Positive catalysts */}
                                            {sig.positive_catalysts?.length > 0 && (
                                                <div>
                                                    <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "#475569" }}>Positive Catalysts</p>
                                                    <ul className="space-y-1">
                                                        {sig.positive_catalysts.map((c, i) => (
                                                            <li key={i} className="text-[10px] text-emerald-400/70 flex gap-1.5">
                                                                <span className="text-emerald-500">+</span>{c}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}

                                            {/* Data sources */}
                                            {sig.source_documents && sig.source_documents.length > 0 && (
                                                <div className="flex items-center gap-2 pt-1">
                                                    <span className="text-[8px] uppercase tracking-widest text-neutral-700">Sources:</span>
                                                    {sig.source_documents.map((s, i) => (
                                                        <span key={i} className="text-[8px] font-mono text-neutral-600 px-1.5 py-0.5 rounded"
                                                            style={{ border: "1px solid #1e293b" }}>{s}</span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
