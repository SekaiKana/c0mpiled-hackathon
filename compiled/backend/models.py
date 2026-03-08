"""
Pydantic models for FMP, yfinance, and Crustdata data structures.
All models use Optional fields to gracefully handle incomplete data.
"""
from pydantic import BaseModel
from typing import Optional, List


# ─── FMP / yfinance Financial Models ──────────────────────────────────────────

class IncomeStatement(BaseModel):
    date: Optional[str] = None
    period: Optional[str] = None
    revenue: Optional[float] = None
    grossProfit: Optional[float] = None
    grossProfitRatio: Optional[float] = None
    operatingIncome: Optional[float] = None
    netIncome: Optional[float] = None
    ebitda: Optional[float] = None
    epsdiluted: Optional[float] = None
    eps: Optional[float] = None
    researchAndDevelopmentExpenses: Optional[float] = None


class BalanceSheet(BaseModel):
    date: Optional[str] = None
    period: Optional[str] = None
    totalAssets: Optional[float] = None
    totalLiabilities: Optional[float] = None
    totalEquity: Optional[float] = None
    totalDebt: Optional[float] = None
    cashAndCashEquivalents: Optional[float] = None
    netDebt: Optional[float] = None
    intangibleAssets: Optional[float] = None


class TickerMetrics(BaseModel):
    ticker: str
    price: Optional[float] = None
    change_pct: Optional[float] = None
    pe_ratio: Optional[float] = None
    market_cap: Optional[float] = None
    eps: Optional[float] = None
    year_high: Optional[float] = None
    year_low: Optional[float] = None
    data_source: str = "unknown"
    is_placeholder: bool = False


class HistoricalFundamentals(BaseModel):
    ticker: str
    income_statements: List[IncomeStatement] = []
    balance_sheets: List[BalanceSheet] = []
    data_source: str = "unknown"
    is_placeholder: bool = False


# ─── Crustdata Alt-Data Signal ────────────────────────────────────────────────

class CrustdataSignal(BaseModel):
    ticker: str
    company_domain: Optional[str] = None
    hiring_momentum: Optional[float] = None     # YoY growth - 6M growth
    headcount_yoy_pct: Optional[float] = None
    headcount_6m_pct: Optional[float] = None
    digital_traction: Optional[float] = None    # monthly_visitor_mom_pct
    monthly_visitors: Optional[float] = None
    expansion_score: Optional[int] = None       # total_active_job_openings
    data_source: str = "crustdata"
    is_placeholder: bool = False


# ─── Hybrid Intelligence Output ───────────────────────────────────────────────

class RiskSignal(BaseModel):
    category: str
    description: str
    severity: str  # LOW | MEDIUM | HIGH


class QuantMetrics(BaseModel):
    """Per-ticker quant stats derived from yfinance price data."""
    ticker: str
    annualized_return: Optional[float] = None
    annualized_volatility: Optional[float] = None
    sharpe_ratio: Optional[float] = None
    max_drawdown: Optional[float] = None
    momentum_1m: Optional[float] = None    # 1-month price momentum
    momentum_3m: Optional[float] = None    # 3-month price momentum
    rsi_14: Optional[float] = None         # 14-day RSI
    beta: Optional[float] = None           # Beta vs S&P 500


class HybridScore(BaseModel):
    """Unified hybrid intelligence score for a single ticker."""
    ticker: str
    # LLM outputs
    sentiment_score: float = 0.0
    risk_signals: List[RiskSignal] = []
    positive_catalysts: List[str] = []
    llm_summary: Optional[str] = None
    # Qlib/Quant outputs
    quant: Optional[QuantMetrics] = None
    # Crustdata alt-data
    alt_data: Optional[CrustdataSignal] = None
    # Meta
    data_sources: List[str] = []
    is_partial: bool = False
