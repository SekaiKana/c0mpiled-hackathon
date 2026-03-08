"""
Hybrid Intelligence LLM analysis service.
Uses Mistral AI to analyze FMP financials + Crustdata alt-data for each ticker.
"""
import os
import json
import asyncio
import logging
from mistralai import Mistral
from services.fmp_service import get_fmp_service
from services.crustdata_service import get_crustdata_service

logger = logging.getLogger("llm_service")


def _format_fundamentals_for_prompt(fundamentals, metrics, crustdata_signal) -> str:
    """Build rich context string from FMP + Crustdata data for the LLM prompt."""
    sections = []

    # Current market metrics
    if metrics and not metrics.is_placeholder:
        lines = ["=== CURRENT MARKET DATA ==="]
        if metrics.price:       lines.append(f"  Price:         ${metrics.price:,.2f}")
        if metrics.change_pct:  lines.append(f"  Daily Change:  {metrics.change_pct:+.2f}%")
        if metrics.pe_ratio:    lines.append(f"  P/E Ratio:     {metrics.pe_ratio:.1f}x")
        if metrics.market_cap:  lines.append(f"  Market Cap:    ${metrics.market_cap/1e9:.2f}B")
        if metrics.eps:         lines.append(f"  EPS:           ${metrics.eps:.2f}")
        if metrics.year_high:   lines.append(f"  52W High:      ${metrics.year_high:.2f}")
        if metrics.year_low:    lines.append(f"  52W Low:       ${metrics.year_low:.2f}")
        sections.append("\n".join(lines))

    # Income statements
    if fundamentals and fundamentals.income_statements:
        sections.append("=== INCOME STATEMENTS (Last Quarters) ===")
        for stmt in fundamentals.income_statements:
            parts = [f"  Period: {stmt.date} ({stmt.period or 'Q'})"]
            if stmt.revenue:         parts.append(f"    Revenue:          ${stmt.revenue:,.0f}")
            if stmt.grossProfit:     parts.append(f"    Gross Profit:     ${stmt.grossProfit:,.0f}")
            if stmt.grossProfitRatio:parts.append(f"    Gross Margin:     {stmt.grossProfitRatio*100:.1f}%")
            if stmt.operatingIncome: parts.append(f"    Op. Income:       ${stmt.operatingIncome:,.0f}")
            if stmt.netIncome:       parts.append(f"    Net Income:       ${stmt.netIncome:,.0f}")
            if stmt.epsdiluted:      parts.append(f"    EPS (diluted):    ${stmt.epsdiluted:.2f}")
            if stmt.ebitda:          parts.append(f"    EBITDA:           ${stmt.ebitda:,.0f}")
            sections.append("\n".join(parts))

    # Balance sheets
    if fundamentals and fundamentals.balance_sheets:
        sections.append("=== BALANCE SHEETS (Last Quarters) ===")
        for bs in fundamentals.balance_sheets:
            parts = [f"  Period: {bs.date}"]
            if bs.totalAssets:             parts.append(f"    Total Assets:     ${bs.totalAssets:,.0f}")
            if bs.totalLiabilities:        parts.append(f"    Total Liabilities:${bs.totalLiabilities:,.0f}")
            if bs.totalEquity:             parts.append(f"    Total Equity:     ${bs.totalEquity:,.0f}")
            if bs.totalDebt:               parts.append(f"    Total Debt:       ${bs.totalDebt:,.0f}")
            if bs.cashAndCashEquivalents:  parts.append(f"    Cash:             ${bs.cashAndCashEquivalents:,.0f}")
            if bs.netDebt:                 parts.append(f"    Net Debt:         ${bs.netDebt:,.0f}")
            sections.append("\n".join(parts))

    # Crustdata alt-data signals
    if crustdata_signal and not crustdata_signal.is_placeholder:
        lines = ["=== ALTERNATIVE DATA (Crustdata) ==="]
        if crustdata_signal.monthly_visitors:
            lines.append(f"  Monthly Web Visitors:  {crustdata_signal.monthly_visitors:,.0f}")
        if crustdata_signal.digital_traction is not None:
            lines.append(f"  Web Traffic MoM Δ:     {crustdata_signal.digital_traction:+.1f}%")
        if crustdata_signal.headcount_yoy_pct is not None:
            lines.append(f"  Headcount YoY Δ:       {crustdata_signal.headcount_yoy_pct:+.1f}%")
        if crustdata_signal.headcount_6m_pct is not None:
            lines.append(f"  Headcount 6M Δ:        {crustdata_signal.headcount_6m_pct:+.1f}%")
        if crustdata_signal.hiring_momentum is not None:
            lines.append(f"  Hiring Momentum:       {crustdata_signal.hiring_momentum:+.2f} (YoY - 6M)")
        if crustdata_signal.expansion_score is not None:
            lines.append(f"  Active Job Openings:   {crustdata_signal.expansion_score:,}")
        sections.append("\n".join(lines))

    return "\n\n".join(sections) if sections else "No financial data available."


async def run_llm_analysis(tickers: list[str]) -> dict:
    """
    For each ticker: fetch FMP financials + Crustdata signals, then run Mistral analysis.
    Returns structured JSON with sentiment_score, risk_signals, and positive_catalysts.
    """
    api_key = os.getenv("MISTRAL_API_KEY", "xAaEnb3w8yqIOGbxq5VRKVai7VlBlELh")
    client = Mistral(api_key=api_key)
    fmp = get_fmp_service()
    crustdata = get_crustdata_service()
    results = {}

    async def analyze_ticker(ticker: str):
        # Fetch all data concurrently
        fundamentals, metrics, alt_data = await asyncio.gather(
            fmp.get_historical_fundamentals(ticker, limit=4),
            fmp.get_latest_metrics(ticker),
            crustdata.get_growth_signals(ticker),
        )

        context = _format_fundamentals_for_prompt(fundamentals, metrics, alt_data)
        sources = []
        if not fundamentals.is_placeholder: sources.append(f"{fundamentals.data_source}_fundamentals")
        if not metrics.is_placeholder:      sources.append(f"{metrics.data_source}_quote")
        if alt_data and not alt_data.is_placeholder: sources.append("crustdata_alt_data")

        prompt = f"""You are an expert quantitative analyst evaluating {ticker} for a global equity portfolio.

Analyze the financial data below. Identify specific Risk Signals that quantitative models might miss
(e.g., FX headwinds, supply chain disruptions, geopolitical exposure, debt concerns, margin compression,
deteriorating web traffic, declining hiring suggesting contraction, etc.).

Incorporate the Alternative Data (Crustdata) signals about hiring trends and web traffic into your analysis.
A declining hiring momentum with declining web traffic is especially bearish.
A rising expansion score (job openings) with growing web traffic is bullish.

Assign a sentiment score from -1.0 (highly bearish/risky) to 1.0 (highly bullish).

Return ONLY a valid JSON object matching this exact schema:
{{
    "sentiment_score": <float between -1.0 and 1.0>,
    "risk_signals": [
        {{"category": <string>, "description": <string>, "severity": "LOW"|"MEDIUM"|"HIGH"}}
    ],
    "positive_catalysts": [<string>],
    "llm_summary": <one sentence executive summary>
}}

Financial & Alternative Data:
{context}
"""
        try:
            response = await asyncio.to_thread(
                client.chat.complete,
                model="mistral-large-latest",
                messages=[{"role": "user", "content": prompt}],
                response_format={"type": "json_object"},
            )
            parsed = json.loads(response.choices[0].message.content)
            parsed["source_documents"] = sources
            parsed["alt_data"] = alt_data.model_dump() if alt_data else None
            return ticker, parsed
        except Exception as e:
            logger.error(f"Mistral API Error for {ticker}: {e}")
            return ticker, {
                "sentiment_score": 0.0,
                "risk_signals": [{"category": "Error", "description": str(e), "severity": "MEDIUM"}],
                "positive_catalysts": [],
                "llm_summary": "Analysis failed.",
                "source_documents": [],
                "alt_data": None,
            }

    completed = await asyncio.gather(*[analyze_ticker(t) for t in tickers])
    for ticker, data in completed:
        results[ticker] = data
    return results
