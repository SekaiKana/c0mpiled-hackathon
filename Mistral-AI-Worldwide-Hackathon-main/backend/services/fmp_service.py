"""
Async financial data service with 3-tier fallback: FMP -> yfinance -> Mock.
"""
import os
import math
import asyncio
import logging
import httpx
import yfinance as yf
from typing import Optional, List
from models import TickerMetrics, HistoricalFundamentals, IncomeStatement, BalanceSheet
from utils.cache import TTLCache

logger = logging.getLogger("fmp_service")
FMP_BASE_URL = "https://financialmodelingprep.com/api/v3"
_fmp_cache = TTLCache(ttl_seconds=3600)


class FinancialMapper:
    """Normalizes data from FMP or yfinance into unified Pydantic models."""

    @staticmethod
    def _safe(v):
        """Convert NaN/Inf floats to None to prevent JSON serialization errors."""
        if v is None:
            return None
        try:
            f = float(v)
            if math.isnan(f) or math.isinf(f):
                return None
            return f
        except (TypeError, ValueError):
            return None

    @staticmethod
    def fmp_to_ticker_metrics(ticker: str, data: dict) -> TickerMetrics:
        d = data[0] if isinstance(data, list) and data else data
        return TickerMetrics(
            ticker=ticker,
            price=FinancialMapper._safe(d.get("price")),
            change_pct=FinancialMapper._safe(d.get("changesPercentage")),
            pe_ratio=FinancialMapper._safe(d.get("pe")),
            market_cap=FinancialMapper._safe(d.get("marketCap")),
            eps=FinancialMapper._safe(d.get("eps")),
            year_high=FinancialMapper._safe(d.get("yearHigh")),
            year_low=FinancialMapper._safe(d.get("yearLow")),
            data_source="fmp",
            is_placeholder=False,
        )

    @staticmethod
    def yfinance_to_ticker_metrics(ticker: str, info: dict) -> TickerMetrics:
        s = FinancialMapper._safe
        return TickerMetrics(
            ticker=ticker,
            price=s(info.get("currentPrice") or info.get("regularMarketPrice")),
            change_pct=s(info.get("regularMarketChangePercent")),
            pe_ratio=s(info.get("trailingPE") or info.get("forwardPE")),
            market_cap=s(info.get("marketCap")),
            eps=s(info.get("trailingEps")),
            year_high=s(info.get("fiftyTwoWeekHigh")),
            year_low=s(info.get("fiftyTwoWeekLow")),
            data_source="yfinance",
            is_placeholder=False,
        )

    @staticmethod
    def yfinance_to_income_statements(ticker: str, df) -> List[IncomeStatement]:
        stmts = []
        def _get(col):
            if col in df.index:
                return FinancialMapper._safe(df.loc[col].iloc[0])
            return None
        for col in df.columns[:4]:
            stmts.append(IncomeStatement(
                date=str(col.date()) if hasattr(col, "date") else str(col),
                period="Q",
                revenue=FinancialMapper._safe(df.loc["Total Revenue", col]) if "Total Revenue" in df.index else None,
                grossProfit=FinancialMapper._safe(df.loc["Gross Profit", col]) if "Gross Profit" in df.index else None,
                operatingIncome=FinancialMapper._safe(df.loc["Operating Income", col]) if "Operating Income" in df.index else None,
                netIncome=FinancialMapper._safe(df.loc["Net Income", col]) if "Net Income" in df.index else None,
                ebitda=FinancialMapper._safe(df.loc["EBITDA", col]) if "EBITDA" in df.index else None,
            ))
        return stmts

    @staticmethod
    def yfinance_to_balance_sheets(ticker: str, df) -> List[BalanceSheet]:
        sheets = []
        for col in df.columns[:4]:
            sheets.append(BalanceSheet(
                date=str(col.date()) if hasattr(col, "date") else str(col),
                period="Q",
                totalAssets=FinancialMapper._safe(df.loc["Total Assets", col]) if "Total Assets" in df.index else None,
                totalDebt=FinancialMapper._safe(df.loc["Total Debt", col]) if "Total Debt" in df.index else None,
                cashAndCashEquivalents=FinancialMapper._safe(df.loc["Cash And Cash Equivalents", col]) if "Cash And Cash Equivalents" in df.index else None,
                totalEquity=FinancialMapper._safe(df.loc["Stockholders Equity", col]) if "Stockholders Equity" in df.index else None,
            ))
        return sheets


class FinancialDataService:
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("FMP_API_KEY", "")
        self._client: Optional[httpx.AsyncClient] = None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(timeout=15.0)
        return self._client

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    async def get_latest_metrics(self, ticker: str) -> TickerMetrics:
        cache_key = f"metrics:{ticker}"
        cached = _fmp_cache.get(cache_key)
        if cached:
            return cached

        # Tier 1: FMP
        if self.api_key:
            try:
                client = await self._get_client()
                r = await client.get(f"{FMP_BASE_URL}/quote/{ticker}", params={"apikey": self.api_key})
                if r.status_code == 200 and r.json():
                    result = FinancialMapper.fmp_to_ticker_metrics(ticker, r.json())
                    _fmp_cache.set(cache_key, result)
                    return result
                elif r.status_code in (401, 403):
                    logger.warning(f"⚠️  FMP ACCESS DENIED ({r.status_code}). URL: /api/v3/quote/{ticker}")
            except Exception as e:
                logger.error(f"FMP metrics error for {ticker}: {e}")

        # Tier 2: yfinance fallback
        try:
            info = await asyncio.to_thread(lambda: yf.Ticker(ticker).info)
            if info and info.get("regularMarketPrice") or info.get("currentPrice"):
                result = FinancialMapper.yfinance_to_ticker_metrics(ticker, info)
                _fmp_cache.set(cache_key, result)
                return result
        except Exception as e:
            logger.error(f"yfinance metrics fallback error for {ticker}: {e}")

        # Tier 3: Mock
        return TickerMetrics(ticker=ticker, data_source="mock", is_placeholder=True)

    async def get_historical_fundamentals(self, ticker: str, limit: int = 4) -> HistoricalFundamentals:
        cache_key = f"fundamentals:{ticker}:{limit}"
        cached = _fmp_cache.get(cache_key)
        if cached:
            return cached

        income_stmts: List[IncomeStatement] = []
        balance_sheets: List[BalanceSheet] = []
        source = "mock"

        # Tier 1: FMP
        if self.api_key:
            try:
                client = await self._get_client()
                ir = await client.get(f"{FMP_BASE_URL}/income-statement/{ticker}",
                                      params={"apikey": self.api_key, "period": "quarter", "limit": limit})
                br = await client.get(f"{FMP_BASE_URL}/balance-sheet-statement/{ticker}",
                                      params={"apikey": self.api_key, "period": "quarter", "limit": limit})
                if ir.status_code == 200 and ir.json():
                    for d in ir.json()[:limit]:
                        income_stmts.append(IncomeStatement(**{k: FinancialMapper._safe(v) if isinstance(v, float) else v
                                                                for k, v in d.items() if k in IncomeStatement.model_fields}))
                    source = "fmp"
                if br.status_code == 200 and br.json():
                    for d in br.json()[:limit]:
                        balance_sheets.append(BalanceSheet(**{k: FinancialMapper._safe(v) if isinstance(v, float) else v
                                                               for k, v in d.items() if k in BalanceSheet.model_fields}))
            except Exception as e:
                logger.error(f"FMP fundamentals error for {ticker}: {e}")

        # Tier 2: yfinance fallback
        if not income_stmts:
            try:
                t = yf.Ticker(ticker)
                qf = await asyncio.to_thread(lambda: t.quarterly_financials)
                qb = await asyncio.to_thread(lambda: t.quarterly_balance_sheet)
                if qf is not None and not qf.empty:
                    income_stmts = FinancialMapper.yfinance_to_income_statements(ticker, qf)
                    source = "yfinance"
                if qb is not None and not qb.empty:
                    balance_sheets = FinancialMapper.yfinance_to_balance_sheets(ticker, qb)
            except Exception as e:
                logger.error(f"yfinance fundamentals fallback error for {ticker}: {e}")

        result = HistoricalFundamentals(
            ticker=ticker,
            income_statements=income_stmts,
            balance_sheets=balance_sheets,
            data_source=source,
            is_placeholder=(source == "mock"),
        )
        if source != "mock":
            _fmp_cache.set(cache_key, result)
        return result


_service: Optional[FinancialDataService] = None

def get_fmp_service() -> FinancialDataService:
    global _service
    if _service is None:
        _service = FinancialDataService()
    return _service
