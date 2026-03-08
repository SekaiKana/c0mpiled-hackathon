"""
Prediction and analysis routes.
Includes the /analysis/run endpoint for the Hybrid Intelligence Panel
and the /analysis/quant endpoint for per-ticker Qlib-style quant metrics.
"""
import asyncio
import logging
import numpy as np
import pandas as pd
import yfinance as yf
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List
from services.llm_service import run_llm_analysis
from models import QuantMetrics

router = APIRouter()
logger = logging.getLogger("predict")


class AnalysisRequest(BaseModel):
    tickers: List[str]


def _compute_rsi(prices: pd.Series, period: int = 14) -> float:
    """Compute 14-day RSI."""
    delta = prices.diff()
    gain = delta.clip(lower=0).rolling(period).mean()
    loss = (-delta.clip(upper=0)).rolling(period).mean()
    rs = gain / loss.replace(0, float("nan"))
    rsi = 100 - (100 / (1 + rs))
    return float(rsi.iloc[-1]) if not rsi.empty else None


def _compute_quant_metrics(ticker: str) -> dict:
    """
    Compute per-ticker quant metrics from yfinance price data:
    - Annualized return & volatility
    - Sharpe ratio
    - Max drawdown
    - 1M & 3M momentum
    - 14-day RSI
    - Beta vs S&P 500
    """
    try:
        data = yf.download(ticker, period="1y", progress=False, auto_adjust=True)
        if hasattr(data.columns, "get_level_values"):
            data.columns = data.columns.get_level_values(0)
            
        if data.empty or "Close" not in data.columns:
            return {"ticker": ticker, "error": "No price data"}

        prices = data["Close"].squeeze().dropna()
        log_ret = np.log(prices / prices.shift(1)).dropna()

        ann_return = float(log_ret.mean() * 252)
        ann_vol = float(log_ret.std() * np.sqrt(252))
        sharpe = ann_return / ann_vol if ann_vol > 0 else 0.0

        cum = (1 + log_ret).cumprod()
        peak = cum.cummax()
        max_dd = float(((cum - peak) / peak).min())

        mom_1m = float((prices.iloc[-1] / prices.iloc[-22] - 1) * 100) if len(prices) >= 22 else None
        mom_3m = float((prices.iloc[-1] / prices.iloc[-63] - 1) * 100) if len(prices) >= 63 else None
        rsi = _compute_rsi(prices)

        # Beta vs S&P 500
        bench = yf.download("^GSPC", period="1y", progress=False, auto_adjust=True)
        beta = None
        if not bench.empty:
            if hasattr(bench.columns, "get_level_values"):
                bench.columns = bench.columns.get_level_values(0)
                
            bench_ret = np.log(bench["Close"].squeeze() / bench["Close"].squeeze().shift(1)).dropna()
            aligned = pd.concat([log_ret, bench_ret], axis=1).dropna()
            if len(aligned) > 20:
                cov = np.cov(aligned.iloc[:, 0], aligned.iloc[:, 1])
                beta = float(cov[0, 1] / cov[1, 1]) if cov[1, 1] != 0 else None

        return {
            "ticker": ticker,
            "annualized_return": round(ann_return * 100, 2),
            "annualized_volatility": round(ann_vol * 100, 2),
            "sharpe_ratio": round(sharpe, 3),
            "max_drawdown": round(max_dd * 100, 2),
            "momentum_1m": round(mom_1m, 2) if mom_1m is not None else None,
            "momentum_3m": round(mom_3m, 2) if mom_3m is not None else None,
            "rsi_14": round(rsi, 1) if rsi is not None else None,
            "beta": round(beta, 3) if beta is not None else None,
        }
    except Exception as e:
        logger.error(f"Quant metrics error for {ticker}: {e}")
        return {"ticker": ticker, "error": str(e)}


@router.post("/analysis/run")
async def run_hybrid_analysis(req: AnalysisRequest):
    """
    Full Hybrid Intelligence analysis:
    1. LLM (Mistral) reads FMP financials + Crustdata alt-data → sentiment + risk signals
    2. Qlib-style quant engine reads yfinance price data → RSI, momentum, Sharpe, beta
    Returns merged results per ticker.
    """
    if not req.tickers:
        return {}

    # Run LLM analysis and quant metrics concurrently
    llm_task = run_llm_analysis(req.tickers)
    quant_task = asyncio.to_thread(
        lambda: {t: _compute_quant_metrics(t) for t in req.tickers}
    )

    llm_results, quant_results = await asyncio.gather(llm_task, quant_task)

    # Merge: attach quant metrics to each LLM result
    merged = {}
    for ticker in req.tickers:
        entry = llm_results.get(ticker, {})
        entry["quant"] = quant_results.get(ticker, {})
        merged[ticker] = entry

    return merged


@router.post("/analysis/quant")
async def run_quant_only(req: AnalysisRequest):
    """Standalone quant metrics endpoint (yfinance only, no LLM)."""
    results = await asyncio.to_thread(
        lambda: {t: _compute_quant_metrics(t) for t in req.tickers}
    )
    return results
