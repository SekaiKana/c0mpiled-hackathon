"""
Debug / data-lineage route.
Provides raw data transparency for the frontend's Data Lineage page.
"""
import asyncio
from datetime import datetime
from fastapi import APIRouter
from services.fmp_service import get_fmp_service
from services.crustdata_service import get_crustdata_service
import yfinance as yf
from datetime import datetime, timezone
router = APIRouter()


@router.get("/debug/raw-data/{ticker}")
async def get_raw_data(ticker: str):
    """
    Returns raw, unprocessed data from each provider for a given ticker.
    Used by the frontend Data Lineage & Transparency Audit page.
    """
    fmp = get_fmp_service()
    crustdata = get_crustdata_service()
    # now = datetime.utcnow().isoformat()
    now = datetime.now(timezone.utc).isoformat()


    # Fetch all data concurrently
    metrics, fundamentals, crust_signal = await asyncio.gather(
        fmp.get_latest_metrics(ticker),
        fmp.get_historical_fundamentals(ticker, limit=4),
        crustdata.get_growth_signals(ticker),
    )

    # yfinance OHLCV (run in thread as it's sync)
    def _fetch_ohlcv():
        try:
            data = yf.download(ticker, period="3mo", progress=False, auto_adjust=True)
            if data.empty:
                return None
            
            # yfinance >= 0.2.x might return a MultiIndex column for a single ticker
            if hasattr(data.columns, "get_level_values"):
                data.columns = data.columns.get_level_values(0)
                
            candles = []
            for date, row in data.iterrows():
                candles.append({
                    "date": str(date.date()),
                    "open": round(float(row["Open"]), 2),
                    "high": round(float(row["High"]), 2),
                    "low": round(float(row["Low"]), 2),
                    "close": round(float(row["Close"]), 2),
                    "volume": int(row["Volume"]),
                })
            return candles
        except Exception:
            return None

    candles = await asyncio.to_thread(_fetch_ohlcv)

    fmp_source = metrics.data_source if not metrics.is_placeholder else "mock"
    crust_status = "verified" if (crust_signal and not crust_signal.is_placeholder) else "placeholder"

    return {
        "ticker": ticker,
        "retrieved_at": now,
        "providers": {
            "fmp": {
                "source": fmp_source,
                "api_name": "Financial Modeling Prep" if fmp_source == "fmp" else ("Yahoo Finance" if fmp_source == "yfinance" else "Mock"),
                "retrieved_at": now,
                "integrity_check": "placeholder" if metrics.is_placeholder else "verified",
                "quote": metrics.model_dump() if not metrics.is_placeholder else None,
                "fundamentals": {
                    "income_statements": [s.model_dump() for s in fundamentals.income_statements],
                    "balance_sheets": [b.model_dump() for b in fundamentals.balance_sheets],
                } if not fundamentals.is_placeholder else None,
            },
            "crustdata": {
                "source": "Crustdata" if crust_signal and not crust_signal.is_placeholder else "mock",
                "api_name": "Crustdata Alternative Data",
                "retrieved_at": now,
                "integrity_check": crust_status,
                "signals": crust_signal.model_dump() if crust_signal else None,
            },
            "yfinance": {
                "source": "yfinance",
                "api_name": "Yahoo Finance (yfinance)",
                "retrieved_at": now,
                "integrity_check": "verified" if candles else "placeholder",
                "ohlcv": {"candles": candles} if candles else None,
            },
        },
    }
