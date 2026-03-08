// ─── Mock Data for Quantitative Terminal ────────────────────────────────────

export const sectorAllocation = [
    { name: "Technology", value: 40, color: "#6366f1" },
    { name: "Financials", value: 20, color: "#22d3ee" },
    { name: "Healthcare", value: 15, color: "#a78bfa" },
    { name: "Energy", value: 10, color: "#f59e0b" },
    { name: "Consumer", value: 10, color: "#10b981" },
    { name: "Other", value: 5, color: "#64748b" },
];

const months = [
    "Mar", "Apr", "May", "Jun", "Jul", "Aug",
    "Sep", "Oct", "Nov", "Dec", "Jan", "Feb",
];

export const performanceData = months.map((month, i) => ({
    month,
    portfolio: +(100 + i * 2.1 + Math.sin(i * 0.9) * 4).toFixed(2),
    benchmark: +(100 + i * 1.4 + Math.cos(i * 0.7) * 2.5).toFixed(2),
}));

export const morningBriefDefault = `## Market Intelligence — 28 Feb 2026

**Asia-Pacific Overview**
Nikkei 225 closed at 39,284 (+0.62 %). BOJ maintained ultra-loose policy; yen weakened to ¥152.4/USD. Semiconductor names led gains after TSMC raised Q1 guidance.

**US Equity Snapshot**
S&P 500 futures indicate a flat open. 10Y Treasury yield at 4.18 % (−3 bps). VIX at 14.2, reflecting subdued implied vol across major indices.

**Sector Rotation Signal**
Quant momentum models flag a continued rotation out of Consumer Discretionary into Industrials. Relative strength in XLI vs XLY widened to +2.8σ on a 60-day z-score basis.

**FX & Rates**
EUR/USD 1.0842 (−0.15 %). 2s10s curve steepened 4 bps to +38 bps. Fed funds futures price a 72 % probability of a 25 bp cut in June.`;

export const morningBriefAI = `## Scenario Analysis — Tariff Escalation

**Query:** "What happens to our portfolio if US-China tariffs increase by 25 %?"

**Impact Assessment:**
Estimated portfolio drawdown: **−3.2 %** (95 % VaR, 10-day horizon). Primary exposure through semiconductor holdings (NVDA, TSM, ASML) — combined weight 18.4 %.

**Transmission Channels:**
1. Direct cost impact on hardware supply chains → gross margin compression ~120 bps for affected names
2. CNY depreciation pressure → offshore USD funding stress
3. Risk-off rotation → momentum factor reversal (est. −1.8σ event)

**Recommended Hedges:**
- Buy 1M 25Δ puts on SMH (est. cost: 82 bps of NAV)
- Add 2 % allocation to SGOV as cash-equivalent buffer
- Reduce ASML position by 40 % (highest tariff beta in book)

**Net Expected Alpha Post-Hedge:** +14 bps vs. unhedged scenario.`;

export const riskAlerts = [
    {
        title: "Concentration Risk — Semiconductors",
        description:
            "Top-3 semiconductor holdings (NVDA, TSM, ASML) represent 18.4 % of NAV with pairwise correlation ≥ 0.82. Exceeds internal diversification threshold of 0.70.",
        severity: "high" as const,
        metrics: {
            sharpe: 1.42,
            pe: 34.7,
            correlation: 0.86,
        },
    },
    {
        title: "Volatility Regime Shift",
        description:
            "GARCH(1,1) model detects a regime change probability of 67 %. Current realised vol (12.4 %) is diverging from implied vol (14.2 %). Consider gamma hedging.",
        severity: "medium" as const,
        metrics: {
            sharpe: 1.18,
            pe: 22.1,
            correlation: 0.54,
        },
    },
    {
        title: "FX Exposure — JPY",
        description:
            "Unhedged JPY exposure has risen to 8.3 % of NAV following Nikkei allocation increase. USD/JPY at 152.4 — near intervention zone.",
        severity: "low" as const,
        metrics: {
            sharpe: 0.95,
            pe: 18.3,
            correlation: 0.31,
        },
    },
];

// ─── Holdings Ledger ─────────────────────────────────────────────────────────

export interface Holding {
    ticker: string;
    shares: number;
    avgCost: number;
    currentPrice: number;
    pnlPct: number;
    weightPct: number;
}

export const portfolioNames = [
    "Aggressive Tech",
    "Japan Alpha",
    "Yield Focus",
] as const;

export type PortfolioName = (typeof portfolioNames)[number];

export const holdings: Record<PortfolioName, Holding[]> = {
    "Aggressive Tech": [
        { ticker: "NVDA", shares: 420, avgCost: 112.30, currentPrice: 138.45, pnlPct: 23.29, weightPct: 18.2 },
        { ticker: "TSM", shares: 600, avgCost: 98.50, currentPrice: 108.70, pnlPct: 10.36, weightPct: 14.1 },
        { ticker: "ASML", shares: 85, avgCost: 680.00, currentPrice: 742.10, pnlPct: 9.13, weightPct: 12.4 },
        { ticker: "META", shares: 190, avgCost: 485.20, currentPrice: 512.88, pnlPct: 5.70, weightPct: 11.8 },
        { ticker: "MSFT", shares: 310, avgCost: 402.15, currentPrice: 418.30, pnlPct: 4.02, weightPct: 10.6 },
        { ticker: "AMZN", shares: 250, avgCost: 186.40, currentPrice: 194.20, pnlPct: 4.18, weightPct: 9.8 },
        { ticker: "AMD", shares: 540, avgCost: 162.80, currentPrice: 148.55, pnlPct: -8.75, weightPct: 8.3 },
        { ticker: "SNOW", shares: 280, avgCost: 198.50, currentPrice: 172.30, pnlPct: -13.20, weightPct: 7.6 },
        { ticker: "PLTR", shares: 800, avgCost: 24.10, currentPrice: 27.85, pnlPct: 15.56, weightPct: 4.8 },
        { ticker: "CASH", shares: 1, avgCost: 1.00, currentPrice: 1.00, pnlPct: 0.00, weightPct: 2.4 },
    ],
    "Japan Alpha": [
        { ticker: "7203.T", shares: 2000, avgCost: 2480, currentPrice: 2715, pnlPct: 9.48, weightPct: 16.5 },
        { ticker: "6758.T", shares: 1500, avgCost: 12850, currentPrice: 13420, pnlPct: 4.44, weightPct: 14.2 },
        { ticker: "8306.T", shares: 3000, avgCost: 1180, currentPrice: 1295, pnlPct: 9.75, weightPct: 12.8 },
        { ticker: "9984.T", shares: 400, avgCost: 8200, currentPrice: 7640, pnlPct: -6.83, weightPct: 11.3 },
        { ticker: "6501.T", shares: 800, avgCost: 3150, currentPrice: 3480, pnlPct: 10.48, weightPct: 10.1 },
        { ticker: "4063.T", shares: 500, avgCost: 5420, currentPrice: 5180, pnlPct: -4.43, weightPct: 9.4 },
        { ticker: "9432.T", shares: 4000, avgCost: 172, currentPrice: 185, pnlPct: 7.56, weightPct: 8.7 },
        { ticker: "6902.T", shares: 600, avgCost: 2890, currentPrice: 3105, pnlPct: 7.44, weightPct: 7.2 },
        { ticker: "EWJ", shares: 1200, avgCost: 68.40, currentPrice: 71.20, pnlPct: 4.09, weightPct: 6.4 },
        { ticker: "CASH", shares: 1, avgCost: 1.00, currentPrice: 1.00, pnlPct: 0.00, weightPct: 3.4 },
    ],
    "Yield Focus": [
        { ticker: "SCHD", shares: 1800, avgCost: 76.30, currentPrice: 79.85, pnlPct: 4.65, weightPct: 18.8 },
        { ticker: "VYM", shares: 1400, avgCost: 112.50, currentPrice: 116.20, pnlPct: 3.29, weightPct: 15.2 },
        { ticker: "O", shares: 900, avgCost: 52.40, currentPrice: 56.10, pnlPct: 7.06, weightPct: 12.4 },
        { ticker: "JNJ", shares: 450, avgCost: 158.20, currentPrice: 162.45, pnlPct: 2.69, weightPct: 10.8 },
        { ticker: "PFE", shares: 2200, avgCost: 28.60, currentPrice: 26.15, pnlPct: -8.57, weightPct: 9.6 },
        { ticker: "XOM", shares: 520, avgCost: 104.80, currentPrice: 112.30, pnlPct: 7.16, weightPct: 9.2 },
        { ticker: "TLT", shares: 600, avgCost: 92.10, currentPrice: 88.45, pnlPct: -3.96, weightPct: 8.4 },
        { ticker: "MO", shares: 1100, avgCost: 42.80, currentPrice: 45.60, pnlPct: 6.54, weightPct: 7.8 },
        { ticker: "T", shares: 2500, avgCost: 17.20, currentPrice: 18.05, pnlPct: 4.94, weightPct: 4.6 },
        { ticker: "CASH", shares: 1, avgCost: 1.00, currentPrice: 1.00, pnlPct: 0.00, weightPct: 3.2 },
    ],
};
