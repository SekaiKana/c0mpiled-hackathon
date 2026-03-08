"""
Async enrichment service for Crustdata alternative data.
Fetches growth signals (headcount, web traffic, job openings) for global equities.
Uses POST to /screener/company with 'Authorization: Token <key>' header.
Includes a 24-hour TTL LRU cache.
"""
import os
import logging
import httpx
from typing import Optional
from models import CrustdataSignal
from utils.ticker_domain import ticker_to_domain
from utils.cache import TTLCache

logger = logging.getLogger("crustdata_service")
logger.setLevel(logging.INFO)

CRUSTDATA_BASE_URL = "https://api.crustdata.com"

# Module-level cache shared across calls
_crustdata_cache = TTLCache(ttl_seconds=86400)


# ─── Service class ────────────────────────────────────────────────────────────
class CrustdataService:
    """Async service for fetching alternative data from Crustdata API."""

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("CRUSTDATA_API_KEY", "")
        if not self.api_key:
            logger.warning("CRUSTDATA_API_KEY not set. Crustdata calls will fail.")
        self._client: Optional[httpx.AsyncClient] = None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                timeout=20.0,
                headers={
                    "Authorization": f"Token {self.api_key}",
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
            )
        return self._client

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    async def get_growth_signals(self, ticker: str) -> Optional[CrustdataSignal]:
        """
        Fetch growth signals for a ticker from Crustdata.
        Uses POST /screener/company with the company's web domain.
        Results are cached for 24 hours.
        Falls back to a placeholder signal if the API fails.
        """
        # 1. Check cache
        cache_key = f"crustdata:{ticker}"
        cached = _crustdata_cache.get(cache_key)
        if cached is not None:
            logger.info(f"Cache hit for {ticker}")
            return cached

        # 2. Convert ticker to domain
        domain = ticker_to_domain(ticker)

        # 3. Make the GET request (Company Enrichment by domain)
        try:
            client = await self._get_client()
            response = await client.get(
                f"{CRUSTDATA_BASE_URL}/screener/company",
                params={
                    "company_domain": domain,
                    "enrich_realtime": "true",
                    # "fields": "headcount_timeseries,web_traffic_timeseries,job_openings_timeseries,employee_growth_percentages",
                },
            )
            print(f"[Crustdata] Status: {response.status_code} | Body: {response.text[:200]}")
            response.raise_for_status()
            data = response.json()

        except httpx.HTTPStatusError as e:
            status = e.response.status_code
            if status == 429:
                logger.warning("⚠️  Crustdata rate limit hit (429).")
            elif status in (401, 403):
                logger.warning(f"⚠️  Crustdata auth error ({status}). Check CRUSTDATA_API_KEY.")
            elif status == 405:
                logger.warning("⚠️  Crustdata 405 Method Not Allowed. Endpoint requires POST.")
            else:
                logger.error(f"Crustdata HTTP error {status}: {e}")
            # Return placeholder signal
            return self._placeholder_signal(ticker, domain)
        except httpx.RequestError as e:
            logger.error(f"Crustdata network error: {e}")
            return self._placeholder_signal(ticker, domain)

        # 4. Parse the nested JSON into our flat signal model
        signal = self._parse_response(ticker, domain, data)

        # 5. If parsing failed, return placeholder
        if signal is None:
            return self._placeholder_signal(ticker, domain)

        # 6. Cache the result
        _crustdata_cache.set(cache_key, signal)
        return signal

    def _parse_response(self, ticker: str, domain: str, data) -> Optional[CrustdataSignal]:
        """Parse Crustdata's enrichment response into a flat CrustdataSignal.
        
        Handles multiple response formats:
        - List of company dicts
        - Dict with 'data' or 'companies' key containing a list
        - Single company dict
        """
        try:
            # Log the raw response structure for debugging
            if isinstance(data, dict):
                logger.info(f"Crustdata response keys for {ticker}: {list(data.keys())[:20]}")
            elif isinstance(data, list):
                logger.info(f"Crustdata response is a list with {len(data)} items")
                if len(data) > 0 and isinstance(data[0], dict):
                    logger.info(f"First item keys: {list(data[0].keys())[:20]}")

            # Normalize to a list of companies
            if isinstance(data, list):
                companies = data
            elif isinstance(data, dict):
                # Could be a single company object or a wrapper
                if "data" in data:
                    companies = data["data"] if isinstance(data["data"], list) else [data["data"]]
                elif "companies" in data:
                    companies = data["companies"] if isinstance(data["companies"], list) else [data["companies"]]
                else:
                    # Might be the company object itself
                    companies = [data]
            else:
                logger.warning(f"Unexpected Crustdata response type: {type(data)}")
                return None

            if not companies or len(companies) == 0:
                logger.warning(f"No Crustdata results for {domain}")
                return None

            company = companies[0]
            logger.info(f"Crustdata company keys for {ticker}: {list(company.keys())[:30]}")

            # Helper to extract values from nested or flat structures
            def _extract(obj, *keys):
                """Try multiple key paths to extract a value."""
                for key in keys:
                    if "." in key:
                        parts = key.split(".")
                        val = obj
                        for p in parts:
                            if isinstance(val, dict):
                                val = val.get(p)
                            else:
                                val = None
                                break
                        if val is not None:
                            return val
                    else:
                        val = obj.get(key)
                        if val is not None:
                            # Handle case where value is a nested dict
                            if isinstance(val, dict):
                                # Try to get the inner value with the same key
                                inner = val.get(key) or val.get("value") or val.get("count")
                                if inner is not None:
                                    return inner
                                # Return first numeric value if available
                                for v in val.values():
                                    if isinstance(v, (int, float)):
                                        return v
                            else:
                                return val
                return None

            # For growth percentages, they should arrive in `employee_growth_percentages` mapping
            growth_pct = _extract(company, "employee_growth_percentages", "linkedin_employee_growth_percentages") or {}
            
            headcount_yoy = growth_pct.get("1 Year")
            headcount_6m = growth_pct.get("6 Months")
            
            # Additional fallback checks
            if headcount_yoy is None:
                headcount_yoy = _extract(company, "linkedin_headcount_yoy_pct", "headcount_yoy_pct", "employee_count_growth_yoy")
            if headcount_6m is None:
                headcount_6m = _extract(company, "linkedin_headcount_six_months_growth_pct", "headcount_six_months_growth_pct", "employee_count_growth_6m")
                
            visitor_mom_pct = _extract(company, "monthly_visitor_mom_pct", "web_traffic.mom_pct")

            # Extract list/timeseries objects directly
            hc_series = _extract(company, "headcount_timeseries") or []
            traffic_series = _extract(company, "web_traffic_timeseries") or []
            jobs_series = _extract(company, "job_openings_timeseries") or []
            
            # Calculate Hiring momentum: percentage change between the last two entries in headcount_timeseries
            hiring_momentum = None
            if isinstance(hc_series, list) and len(hc_series) >= 2:
                try:
                    # Assumes timeseries dictionaries have a "value" or "headcount" integer column
                    last_val = float(hc_series[-1].get("value", hc_series[-1].get("headcount", 0)))
                    prev_val = float(hc_series[-2].get("value", hc_series[-2].get("headcount", 0)))
                    if prev_val > 0:
                        hiring_momentum = round(((last_val - prev_val) / prev_val) * 100, 2)
                except (ValueError, TypeError, AttributeError):
                    pass
            
            # Monthly visitors based on the latest web_traffic_timeseries
            monthly_visitors = None
            if isinstance(traffic_series, list) and len(traffic_series) >= 1:
                try:
                    monthly_visitors = float(traffic_series[-1].get("value", traffic_series[-1].get("visitors", 0)))
                except (ValueError, TypeError, AttributeError):
                    pass
            if monthly_visitors is None:
                monthly_visitors = _extract(company, "monthly_visitors", "website_monthly_visitors", "total_monthly_visitors")
                
            # Job Openings from the latest entry in job_openings_timeseries
            job_openings = None
            if isinstance(jobs_series, list) and len(jobs_series) >= 1:
                try:
                    job_openings = int(jobs_series[-1].get("value", jobs_series[-1].get("job_openings", 0)))
                except (ValueError, TypeError, AttributeError):
                    pass
            if job_openings is None:
                job_openings = _extract(company, "total_active_job_openings", "active_job_openings")
            
            headcount = _extract(company, "headcount", "employee_count", "num_employees")
            if headcount is None and isinstance(hc_series, list) and len(hc_series) >= 1:
                 try:
                    headcount = int(hc_series[-1].get("value", hc_series[-1].get("headcount", 0)))
                 except (ValueError, TypeError, AttributeError):
                    pass

            # Convert to float/int safely
            def _safe_float(v):
                if v is None:
                    return None
                try:
                    return float(v)
                except (ValueError, TypeError):
                    return None

            def _safe_int(v):
                if v is None:
                    return None
                try:
                    return int(float(v))
                except (ValueError, TypeError):
                    return None

            return CrustdataSignal(
                ticker=ticker,
                company_domain=domain,
                hiring_momentum=_safe_float(hiring_momentum),
                headcount_yoy_pct=_safe_float(headcount_yoy),
                headcount_6m_pct=_safe_float(headcount_6m),
                digital_traction=_safe_float(visitor_mom_pct),
                monthly_visitors=_safe_float(monthly_visitors or headcount),
                expansion_score=_safe_int(job_openings),
                data_source="crustdata",
                is_placeholder=False,
            )
        except Exception as e:
            logger.error(f"Error parsing Crustdata response for {ticker}: {e}")
            return None

    @staticmethod
    def _placeholder_signal(ticker: str, domain: str) -> CrustdataSignal:
        """Return a placeholder signal when the API is unavailable."""
        logger.info(f"Returning placeholder Crustdata signal for {ticker}")
        return CrustdataSignal(
            ticker=ticker,
            company_domain=domain,
            data_source="mock",
            is_placeholder=True,
        )


# ─── Module-level singleton ──────────────────────────────────────────────────
_service: Optional[CrustdataService] = None

def get_crustdata_service() -> CrustdataService:
    global _service
    if _service is None:
        _service = CrustdataService()
    return _service
