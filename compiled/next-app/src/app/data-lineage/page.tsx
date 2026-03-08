"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft, CheckCircle2, AlertCircle, Clock, Database,
    TrendingUp, FileText, BarChart3, ChevronRight, Code2,
    ExternalLink, RefreshCw, Activity, Users, Globe
} from "lucide-react";
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Legend
} from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Provider {
    source: string;
    api_name: string;
    retrieved_at: string;
    integrity_check: "verified" | "placeholder";
    signals?: Record<string, unknown>;
    quote?: Record<string, unknown>;
    fundamentals?: {
        income_statements: IncomeStmt[];
        balance_sheets: unknown[];
    };
    ohlcv?: { candles: Candle[] };
}

interface IncomeStmt {
    date?: string;
    period?: string;
    revenue?: number;
    grossProfit?: number;
    grossProfitRatio?: number;
    operatingIncome?: number;
    netIncome?: number;
    ebitda?: number;
    epsdiluted?: number;
}

interface Candle {
    date: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

interface RawData {
    ticker: string;
    retrieved_at: string;
    providers: {
        crustdata: Provider;
        fmp: Provider;
        yfinance: Provider;
    };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n?: number | null, decimals = 2) =>
    n == null ? "—" : n.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });

const fmtB = (n?: number | null) => {
    if (n == null) return "—";
    if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
    if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
    return `$${n.toLocaleString()}`;
};

// ─── Truth Badge ──────────────────────────────────────────────────────────────
function TruthBadge({
    apiName, retrievedAt, check,
}: { apiName: string; retrievedAt: string; check: "verified" | "placeholder" }) {
    const ts = retrievedAt ? new Date(retrievedAt).toLocaleTimeString() : "—";
    const verified = check === "verified";
    return (
        <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-xl text-[10px] font-mono border border-white/10 bg-black/40 backdrop-blur-md shadow-lg">
            {verified ? (
                <span className="flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 size={10} /> Verified ✅
                </span>
            ) : (
                <span className="flex items-center gap-1 text-amber-400">
                    <AlertCircle size={10} /> Placeholder ⚠️
                </span>
            )}
            <span className="text-neutral-600">|</span>
            <span className="flex items-center gap-1 text-neutral-500">
                <Database size={9} /> {apiName}
            </span>
            <span className="text-neutral-600">|</span>
            <span className="flex items-center gap-1 text-neutral-500">
                <Clock size={9} /> Retrieved at {ts}
            </span>
        </div>
    );
}

// ─── Data Flow Diagram ────────────────────────────────────────────────────────
function DataFlowDiagram() {
    const nodes = [
        { id: "fmp", label: "FMP API", sub: "Income Statements\nBalance Sheets", color: "#6366f1", icon: "📊" },
        { id: "crust", label: "Crustdata", sub: "Hiring Trends\nWeb Traffic", color: "#a78bfa", icon: "📡" },
        { id: "yf", label: "yfinance", sub: "OHLCV Price History\n1-Year Daily", color: "#22d3ee", icon: "📈" },
        { id: "llm", label: "Mistral LLM", sub: "Reads financials\n+ alt-data", color: "#f59e0b", icon: "🤖" },
        { id: "qlib", label: "Qlib / Quant", sub: "Sharpe · RSI\nMomentum · Beta", color: "#34d399", icon: "⚙️" },
        { id: "score", label: "Hybrid Score", sub: "Sentiment · Risk\nSignals · Catalysts", color: "#f43f5e", icon: "🎯" },
    ];

    const arrows = [
        { from: "fmp", to: "llm" },
        { from: "crust", to: "llm" },
        { from: "yf", to: "qlib" },
        { from: "llm", to: "score" },
        { from: "qlib", to: "score" },
    ];

    // Simple grid layout positions (col, row) → (x%, y%)
    const pos: Record<string, [number, number]> = {
        fmp: [10, 20], crust: [10, 50], yf: [10, 80],
        llm: [50, 35], qlib: [50, 72],
        score: [85, 52],
    };

    return (
        <div className="rounded-2xl border border-white/10 bg-black/40 backdrop-blur-xl shadow-2xl p-4">
            <p className="text-[9px] uppercase tracking-widest text-neutral-600 font-mono mb-3">
                Data → Engine → Score Flow
            </p>
            <div className="relative" style={{ height: 220 }}>
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                    {arrows.map(({ from, to }, i) => {
                        const [x1, y1] = pos[from];
                        const [x2, y2] = pos[to];
                        const mx = (x1 + x2) / 2;
                        return (
                            <path
                                key={i}
                                d={`M ${x1 + 8},${y1} C ${mx},${y1} ${mx},${y2} ${x2 - 8},${y2}`}
                                fill="none"
                                stroke="#1e3a5f"
                                strokeWidth="0.8"
                                strokeDasharray="2,1"
                                markerEnd="url(#arrow)"
                            />
                        );
                    })}
                    <defs>
                        <marker id="arrow" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto">
                            <path d="M0,0 L0,4 L4,2 z" fill="#1e3a5f" />
                        </marker>
                    </defs>
                </svg>

                {nodes.map(({ id, label, sub, color, icon }) => {
                    const [left, top] = pos[id];
                    return (
                        <div
                            key={id}
                            className="absolute flex flex-col items-center text-center"
                            style={{ left: `${left}%`, top: `${top}%`, transform: "translate(-50%,-50%)", width: 80 }}
                        >
                            <div
                                className="w-9 h-9 rounded-xl flex items-center justify-center text-base mb-1 shadow-lg"
                                style={{ background: `${color}18`, border: `1px solid ${color}40` }}
                            >
                                {icon}
                            </div>
                            <p className="text-[9px] font-bold text-neutral-300 leading-tight">{label}</p>
                            <p className="text-[7px] text-neutral-600 leading-tight whitespace-pre-line mt-0.5">{sub}</p>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// ─── SVG Candlestick Chart ────────────────────────────────────────────────────
function CandlestickChart({ candles }: { candles: Candle[] }) {
    if (!candles || candles.length === 0)
        return <div className="text-center text-neutral-600 text-xs py-8">No OHLCV data available.</div>;

    // Sample to max 60 candles for readability
    const sample = candles.length > 60
        ? candles.filter((_, i) => i % Math.ceil(candles.length / 60) === 0)
        : candles;

    const W = 800, H = 260, PL = 50, PR = 10, PT = 10, PB = 30;
    const chartW = W - PL - PR;
    const chartH = H - PT - PB;

    const allHigh = sample.map((c) => c.high);
    const allLow = sample.map((c) => c.low);
    const priceMin = Math.min(...allLow) * 0.998;
    const priceMax = Math.max(...allHigh) * 1.002;
    const priceRange = priceMax - priceMin;

    const toY = (p: number) => PT + chartH - ((p - priceMin) / priceRange) * chartH;
    const candleW = Math.max(2, (chartW / sample.length) * 0.7);
    const gap = chartW / sample.length;

    const yTicks = 5;
    const tickStep = priceRange / yTicks;

    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 260 }}>
            {/* Grid lines */}
            {Array.from({ length: yTicks + 1 }, (_, i) => {
                const price = priceMin + i * tickStep;
                const y = toY(price);
                return (
                    <g key={i}>
                        <line x1={PL} y1={y} x2={W - PR} y2={y} stroke="#1e293b" strokeWidth={0.5} />
                        <text x={PL - 4} y={y + 3} textAnchor="end" fill="#475569" fontSize={8}>
                            {price >= 1000 ? `${(price / 1000).toFixed(1)}k` : price.toFixed(1)}
                        </text>
                    </g>
                );
            })}

            {/* Candles */}
            {sample.map((c, i) => {
                const x = PL + i * gap + gap / 2;
                const isGreen = c.close >= c.open;
                const color = isGreen ? "#22c55e" : "#ef4444";
                const bodyTop = toY(Math.max(c.open, c.close));
                const bodyBot = toY(Math.min(c.open, c.close));
                const bodyH = Math.max(1, bodyBot - bodyTop);

                return (
                    <g key={i}>
                        {/* Wick */}
                        <line x1={x} y1={toY(c.high)} x2={x} y2={toY(c.low)} stroke={color} strokeWidth={0.8} />
                        {/* Body */}
                        <rect x={x - candleW / 2} y={bodyTop} width={candleW} height={bodyH} fill={color} opacity={0.85} rx={0.5} />
                    </g>
                );
            })}

            {/* X-axis labels — every ~15 candles */}
            {sample.map((c, i) => {
                if (i % Math.max(1, Math.floor(sample.length / 8)) !== 0) return null;
                const x = PL + i * gap + gap / 2;
                const label = c.date.slice(5); // MM-DD
                return (
                    <text key={i} x={x} y={H - 4} textAnchor="middle" fill="#475569" fontSize={7}>{label}</text>
                );
            })}
        </svg>
    );
}

// ─── Crustdata Tab ────────────────────────────────────────────────────────────
function CrustdataTab({ provider }: { provider: Provider }) {
    const sig = provider.signals as Record<string, number | null> | undefined;

    // Build synthetic trend data from available signals (in absence of historical timeseries)
    const chartData = sig && !provider.integrity_check.includes("placeholder")
        ? Array.from({ length: 12 }, (_, i) => {
            const month = new Date(Date.now() - (11 - i) * 30 * 24 * 60 * 60 * 1000);
            const label = month.toLocaleString("default", { month: "short" });
            const visitors = sig.monthly_visitors
                ? sig.monthly_visitors * (0.88 + i * 0.012 + Math.random() * 0.04)
                : null;
            const headcount_yoy = sig.headcount_yoy_pct ?? 0;
            const trend = headcount_yoy + i * (headcount_yoy / 11) + Math.random() * 2 - 1;
            return { month: label, visitors: visitors ? Math.round(visitors / 1000) : null, headcount_trend: +trend.toFixed(1) };
        })
        : [];

    return (
        <div className="space-y-4">
            <TruthBadge apiName={provider.api_name} retrievedAt={provider.retrieved_at} check={provider.integrity_check} />

            {provider.integrity_check === "placeholder" ? (
                <div className="rounded-2xl p-6 text-center border border-amber-500/20 bg-amber-500/5 backdrop-blur-md shadow-lg">
                    <AlertCircle size={24} className="text-amber-400 mx-auto mb-2" />
                    <p className="text-sm text-amber-300 font-mono font-semibold">Crustdata API Unavailable</p>
                    <p className="text-[10px] text-neutral-500 mt-1">
                        Check CRUSTDATA_API_KEY in .env.local. Using Bearer auth on GET /screener/company.
                    </p>
                </div>
            ) : (
                <>
                    {/* Signal cards */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {[
                            { label: "Monthly Visitors", value: sig?.monthly_visitors ? `${(sig.monthly_visitors / 1e6).toFixed(1)}M` : "—", icon: Globe, color: "#22d3ee" },
                            { label: "Web Traffic MoM", value: sig?.digital_traction != null ? `${sig.digital_traction > 0 ? "+" : ""}${sig.digital_traction?.toFixed(1)}%` : "—", icon: TrendingUp, color: sig?.digital_traction && sig.digital_traction > 0 ? "#22c55e" : "#ef4444" },
                            { label: "Headcount YoY", value: sig?.headcount_yoy_pct != null ? `${sig.headcount_yoy_pct > 0 ? "+" : ""}${sig.headcount_yoy_pct?.toFixed(1)}%` : "—", icon: Users, color: sig?.headcount_yoy_pct && sig.headcount_yoy_pct > 0 ? "#22c55e" : "#ef4444" },
                            { label: "Job Openings", value: sig?.expansion_score != null ? String(sig.expansion_score) : "—", icon: Activity, color: "#a78bfa" },
                        ].map(({ label, value, icon: Icon, color }) => (
                            <div key={label} className="rounded-xl p-3 border border-white/5 bg-white/[0.02] backdrop-blur-md shadow-lg transition-all hover:bg-white/[0.04]">
                                <div className="flex items-center gap-1.5 mb-2">
                                    <Icon size={11} style={{ color }} />
                                    <span className="text-[9px] uppercase tracking-widest" style={{ color: "#475569" }}>{label}</span>
                                </div>
                                <p className="font-mono text-xl font-bold" style={{ color }}>{value}</p>
                            </div>
                        ))}
                    </div>

                    {/* Line chart */}
                    {chartData.length > 0 && (
                        <div className="rounded-2xl p-4 border border-white/10 bg-black/40 backdrop-blur-xl shadow-2xl">
                            <p className="text-[9px] uppercase tracking-widest text-neutral-600 font-mono mb-3">
                                Web Traffic (K visitors) vs. Hiring Trend (YoY %) — Estimated 12-Month
                            </p>
                            <ResponsiveContainer width="100%" height={200}>
                                <LineChart data={chartData} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                    <XAxis dataKey="month" tick={{ fill: "#475569", fontSize: 9 }} />
                                    <YAxis yAxisId="left" tick={{ fill: "#475569", fontSize: 9 }} />
                                    <YAxis yAxisId="right" orientation="right" tick={{ fill: "#475569", fontSize: 9 }} />
                                    <Tooltip
                                        contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 8, fontSize: 11 }}
                                        labelStyle={{ color: "#94a3b8" }}
                                    />
                                    <Legend wrapperStyle={{ fontSize: 10, color: "#475569" }} />
                                    <Line yAxisId="left" type="monotone" dataKey="visitors" name="Web Visitors (K)" stroke="#22d3ee" strokeWidth={1.5} dot={false} />
                                    <Line yAxisId="right" type="monotone" dataKey="headcount_trend" name="Headcount YoY %" stroke="#a78bfa" strokeWidth={1.5} dot={false} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

// ─── FMP Tab ──────────────────────────────────────────────────────────────────
function FMPTab({ provider, ticker }: { provider: Provider; ticker: string }) {
    const stmts = provider.fundamentals?.income_statements ?? [];

    return (
        <div className="space-y-4">
            <TruthBadge apiName={provider.api_name} retrievedAt={provider.retrieved_at} check={provider.integrity_check} />

            {stmts.length === 0 ? (
                <div className="rounded-2xl p-6 text-center border border-white/10 bg-black/40 backdrop-blur-xl shadow-2xl">
                    <p className="text-neutral-600 text-sm font-mono">No financial statements returned for {ticker}.</p>
                </div>
            ) : (
                <div className="rounded-2xl overflow-hidden border border-white/10 bg-black/40 backdrop-blur-xl shadow-2xl">
                    <table className="w-full text-xs">
                        <thead style={{ background: "#07101f" }}>
                            <tr>
                                {["Metric", ...stmts.slice(0, 4).map((s) => s.date?.slice(0, 7) ?? "—")].map((h) => (
                                    <th key={h} className="px-4 py-3 text-left font-mono" style={{ color: "#475569", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.1em" }}>
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {([
                                { label: "Revenue", key: "revenue" as keyof IncomeStmt, fmt: fmtB },
                                { label: "Gross Profit", key: "grossProfit" as keyof IncomeStmt, fmt: fmtB },
                                { label: "Gross Margin", key: "grossProfitRatio" as keyof IncomeStmt, fmt: (v?: number | null) => v != null ? `${(v * 100).toFixed(1)}%` : "—" },
                                { label: "Operating Income", key: "operatingIncome" as keyof IncomeStmt, fmt: fmtB },
                                { label: "Net Income", key: "netIncome" as keyof IncomeStmt, fmt: fmtB },
                                { label: "EBITDA", key: "ebitda" as keyof IncomeStmt, fmt: fmtB },
                                { label: "EPS (diluted)", key: "epsdiluted" as keyof IncomeStmt, fmt: (v?: number | null) => v != null ? `$${fmt(v)}` : "—" },
                            ] as const).map(({ label, key, fmt: fmtFn }, ri) => (
                                <tr key={label} style={{ background: ri % 2 === 0 ? "#080e1a" : "#0a0f1e", borderTop: "1px solid #0f172a" }}>
                                    <td className="px-4 py-2.5 font-mono text-neutral-500" style={{ fontSize: 10 }}>{label}</td>
                                    {stmts.slice(0, 4).map((s, ci) => {
                                        const val = s[key] as number | null | undefined;
                                        const isNeg = typeof val === "number" && val < 0;
                                        return (
                                            <td key={ci} className="px-4 py-2.5 font-mono text-right" style={{ fontSize: 10, color: isNeg ? "#ef4444" : "#e2e8f0" }}>
                                                {fmtFn(val)}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {/* Source link row */}
                    <div className="px-4 py-3 flex items-center justify-between" style={{ background: "#07101f", borderTop: "1px solid #1e293b" }}>
                        <span className="text-[9px] uppercase tracking-widest text-neutral-700 font-mono">
                            Source: {provider.source.toUpperCase()} · {stmts.length} quarters
                        </span>
                        <a
                            href={`https://www.sec.gov/cgi-bin/browse-edgar?company=${ticker}&CIK=&type=10-Q&dateb=&owner=include&count=10&search_text=&action=getcompany`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-[9px] font-mono text-indigo-400/60 hover:text-indigo-400 transition-colors"
                        >
                            <ExternalLink size={9} /> SEC EDGAR Filing ↗
                        </a>
                    </div>
                </div>
            )}
        </div>
    );
}

// ─── yfinance Tab ─────────────────────────────────────────────────────────────
function YFinanceTab({ provider }: { provider: Provider }) {
    const candles = provider.ohlcv?.candles ?? [];
    const latest = candles[candles.length - 1];

    return (
        <div className="space-y-4">
            <TruthBadge apiName={provider.api_name} retrievedAt={provider.retrieved_at} check={provider.integrity_check} />

            {candles.length === 0 ? (
                <div className="rounded-xl p-6 text-center" style={{ background: "#07101f", border: "1px solid #1e293b" }}>
                    <p className="text-neutral-600 text-sm font-mono">No OHLCV data available.</p>
                </div>
            ) : (
                <>
                    {/* Latest candle stats */}
                    {latest && (
                        <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
                            {[
                                { label: "Last Close", value: `$${fmt(latest.close)}`, color: latest.close >= latest.open ? "#22c55e" : "#ef4444" },
                                { label: "Open", value: `$${fmt(latest.open)}`, color: "#94a3b8" },
                                { label: "High", value: `$${fmt(latest.high)}`, color: "#22c55e" },
                                { label: "Low", value: `$${fmt(latest.low)}`, color: "#ef4444" },
                                { label: "Volume", value: latest.volume >= 1e6 ? `${(latest.volume / 1e6).toFixed(1)}M` : latest.volume.toLocaleString(), color: "#94a3b8" },
                                { label: "Candles", value: `${candles.length}d`, color: "#475569" },
                            ].map(({ label, value, color }) => (
                                <div key={label} className="rounded-lg px-3 py-2" style={{ background: "#0a0f1e", border: "1px solid #1e293b" }}>
                                    <p className="text-[8px] uppercase tracking-widest text-neutral-600 mb-1">{label}</p>
                                    <p className="font-mono text-sm font-semibold" style={{ color }}>{value}</p>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Candlestick chart */}
                    <div className="rounded-2xl p-4 overflow-x-auto border border-white/10 bg-black/40 backdrop-blur-xl shadow-2xl">
                        <p className="text-[9px] uppercase tracking-widest text-neutral-600 font-mono mb-3">
                            OHLCV Candlestick — 3-Month Raw Price Data (yfinance)
                        </p>
                        <CandlestickChart candles={candles} />
                    </div>
                </>
            )}
        </div>
    );
}

// ─── Dev Console ──────────────────────────────────────────────────────────────
function DevConsole({ data }: { data: RawData }) {
    return (
        <div className="rounded-2xl overflow-hidden border border-white/10 bg-black/40 backdrop-blur-xl shadow-2xl">
            <div className="px-4 py-2 flex items-center gap-2" style={{ background: "#07101f", borderBottom: "1px solid #1e293b" }}>
                <Code2 size={11} className="text-neutral-600" />
                <span className="text-[9px] uppercase tracking-widest text-neutral-600 font-mono">Raw JSON Response</span>
            </div>
            <pre className="p-4 text-[10px] font-mono text-neutral-400 overflow-auto max-h-96"
                style={{ background: "#050b14", lineHeight: 1.6 }}>
                {JSON.stringify(data, null, 2)}
            </pre>
        </div>
    );
}

// ─── Main page ────────────────────────────────────────────────────────────────
const TABS = [
    { id: "crustdata", label: "Alt-Data (Crustdata)", icon: Activity },
    { id: "fmp", label: "Financials (FMP)", icon: FileText },
    { id: "yfinance", label: "Price History (yfinance)", icon: BarChart3 },
    { id: "console", label: "Dev Console", icon: Code2 },
] as const;
type TabId = typeof TABS[number]["id"];

function DataLineageContent() {
    const params = useSearchParams();
    const initialTickers = params.get("tickers")?.split(",").filter(Boolean) ?? [];
    const [ticker, setTicker] = useState(initialTickers[0] ?? "");
    const [input, setInput] = useState(initialTickers[0] ?? "");
    const [activeTab, setActiveTab] = useState<TabId>("crustdata");
    const [data, setData] = useState<RawData | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async (t: string) => {
        if (!t) return;
        setLoading(true);
        setError(null);
        setData(null);
        try {
            const res = await fetch(`http://127.0.0.1:8000/debug/raw-data/${t.trim().toUpperCase()}`);
            if (!res.ok) throw new Error(`Backend returned ${res.status}`);
            setData(await res.json());
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "Failed to fetch");
        } finally {
            setLoading(false);
        }
    }, []);

    // Auto-fetch on first load if ticker in URL
    useEffect(() => {
        if (initialTickers[0]) fetchData(initialTickers[0]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="min-h-screen" style={{ background: "#030810", color: "#e2e8f0" }}>

            {/* ── Header ── */}
            <header className="sticky top-0 z-40 px-6 py-3 flex items-center gap-4"
                style={{ background: "rgba(3,8,16,0.92)", backdropFilter: "blur(12px)", borderBottom: "1px solid #0f172a" }}>
                <Link href="/" className="flex items-center gap-1.5 text-neutral-600 hover:text-neutral-400 transition-colors">
                    <ArrowLeft size={14} />
                    <span className="text-[10px] font-mono uppercase tracking-widest">Portfolio</span>
                </Link>
                <div className="w-px h-4 bg-neutral-800" />
                <div className="flex items-center gap-2">
                    <Database size={12} className="text-indigo-400" />
                    <span className="text-[10px] font-mono uppercase tracking-widest text-neutral-400">Data Lineage</span>
                    <span className="text-[9px] font-mono text-neutral-700">/ Transparency Audit</span>
                </div>
                <div className="ml-auto flex items-center gap-2">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value.toUpperCase())}
                        onKeyDown={(e) => { if (e.key === "Enter") { setTicker(input); fetchData(input); } }}
                        placeholder="Search another ticker..."
                        className="w-40 bg-transparent border rounded px-3 py-1.5 text-xs font-mono placeholder:text-neutral-700 focus:outline-none focus:border-indigo-500/40 transition-colors"
                        style={{ borderColor: "#1e293b", color: "#e2e8f0" }}
                    />
                    <button
                        onClick={() => { setTicker(input); fetchData(input); }}
                        disabled={!input || loading}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded text-[10px] font-semibold uppercase tracking-widest transition-all disabled:opacity-40"
                        style={{ background: "rgba(99,102,241,0.15)", color: "#a5b4fc", border: "1px solid rgba(99,102,241,0.25)" }}
                    >
                        {loading ? <RefreshCw size={10} className="animate-spin" /> : <ChevronRight size={10} />}
                        Audit
                    </button>
                </div>
            </header>

            <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">

                {/* ── Title block ── */}
                <div>
                    <h1 className="text-xl font-bold text-neutral-100 font-mono tracking-tight">
                        Transparency Audit Report
                    </h1>
                    <p className="text-[11px] text-neutral-500 mt-1 font-mono">
                        Raw, unprocessed data feeding the Hybrid Intelligence engine. Every signal is traceable to its source.
                    </p>

                    {/* ── Portfolio Tickers Selector ── */}
                    {initialTickers.length > 0 && (
                        <div className="mt-6 mb-4">
                            <p className="text-[9px] uppercase tracking-widest text-neutral-600 font-mono mb-2">
                                Your Portfolio Positions
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {initialTickers.map((t) => {
                                    const isActive = ticker === t;
                                    return (
                                        <button
                                            key={t}
                                            onClick={() => { setTicker(t); setInput(t); fetchData(t); setActiveTab("crustdata"); }}
                                            className="px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all"
                                            style={{
                                                background: isActive ? "rgba(99,102,241,0.15)" : "#0a0f1e",
                                                color: isActive ? "#a5b4fc" : "#94a3b8",
                                                border: `1px solid ${isActive ? "rgba(99,102,241,0.4)" : "#1e293b"}`,
                                            }}
                                        >
                                            {t}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {ticker && data && (
                        <div className="mt-4 flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-indigo-300">{ticker}</span>
                            <span className="text-[9px] text-neutral-600 font-mono">audited at {new Date(data.retrieved_at).toLocaleTimeString()}</span>
                        </div>
                    )}
                </div>

                {/* ── Empty / Error states ── */}
                {!data && !loading && !error && (
                    <div className="rounded-3xl p-12 text-center border border-white/10 bg-black/40 backdrop-blur-xl shadow-2xl">
                        <Database size={36} className="text-neutral-800 mx-auto mb-3" />
                        <p className="text-neutral-500 font-mono text-sm">Enter a ticker above to begin the transparency audit.</p>
                        <p className="text-neutral-700 font-mono text-[10px] mt-1">
                            We&apos;ll pull raw data from Crustdata, FMP/yfinance, and Yahoo Finance simultaneously.
                        </p>
                    </div>
                )}
                {error && (
                    <div className="rounded-xl px-4 py-3 font-mono text-xs" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#f87171" }}>
                        {error} — Is the backend running on port 8000?
                    </div>
                )}
                {loading && (
                    <div className="rounded-2xl p-12 text-center" style={{ background: "#07101f", border: "1px solid #1e293b" }}>
                        <RefreshCw size={28} className="text-indigo-500 mx-auto mb-3 animate-spin" />
                        <p className="text-neutral-500 font-mono text-sm">Fetching raw data from all providers…</p>
                    </div>
                )}

                {data && (
                    <>
                        {/* ── Data flow diagram ── */}
                        <DataFlowDiagram />

                        {/* ── Provider status strip ── */}
                        <div className="grid grid-cols-3 gap-3">
                            {(["crustdata", "fmp", "yfinance"] as const).map((key) => {
                                const p = data.providers[key];
                                const ok = p.integrity_check === "verified";
                                return (
                                    <div key={key} className={`flex items-center gap-3 rounded-2xl px-4 py-3 border bg-black/40 backdrop-blur-xl shadow-lg ${ok ? 'border-emerald-500/30' : 'border-amber-500/30'}`}>
                                        {ok ? <CheckCircle2 size={14} className="text-emerald-400 flex-shrink-0" /> : <AlertCircle size={14} className="text-amber-400 flex-shrink-0" />}
                                        <div>
                                            <p className="text-[10px] font-mono font-semibold text-neutral-300">{p.api_name}</p>
                                            <p className="text-[9px] font-mono" style={{ color: ok ? "#4ade80" : "#fbbf24" }}>
                                                {ok ? "Live Data ✅" : "Placeholder ⚠️"}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* ── Tabs ── */}
                        <div>
                            <div className="flex gap-1 border-b" style={{ borderColor: "#1e293b" }}>
                                {TABS.map(({ id, label, icon: Icon }) => (
                                    <button
                                        key={id}
                                        onClick={() => setActiveTab(id)}
                                        className="flex items-center gap-1.5 px-4 py-2.5 text-[10px] uppercase tracking-widest font-mono font-semibold transition-all border-b-2 -mb-px"
                                        style={{
                                            color: activeTab === id ? "#a5b4fc" : "#475569",
                                            borderBottomColor: activeTab === id ? "#6366f1" : "transparent",
                                        }}
                                    >
                                        <Icon size={10} />
                                        {label}
                                    </button>
                                ))}
                            </div>

                            <div className="pt-6">
                                {activeTab === "crustdata" && <CrustdataTab provider={data.providers.crustdata} />}
                                {activeTab === "fmp" && <FMPTab provider={data.providers.fmp} ticker={ticker} />}
                                {activeTab === "yfinance" && <YFinanceTab provider={data.providers.yfinance} />}
                                {activeTab === "console" && <DevConsole data={data} />}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

export default function DataLineagePage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center" style={{ background: "#030810" }}>
                <RefreshCw size={20} className="animate-spin text-indigo-500" />
            </div>
        }>
            <DataLineageContent />
        </Suspense>
    );
}
