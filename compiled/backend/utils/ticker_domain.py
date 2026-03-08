"""
Maps financial tickers to company web domains for Crustdata enrichment.
"""

# Manual lookup for well-known global tickers
_TICKER_DOMAIN_MAP: dict[str, str] = {
    # US Tech
    "AAPL": "apple.com",
    "MSFT": "microsoft.com",
    "GOOGL": "google.com",
    "GOOG": "google.com",
    "AMZN": "amazon.com",
    "META": "meta.com",
    "NVDA": "nvidia.com",
    "TSLA": "tesla.com",
    "NFLX": "netflix.com",
    "ORCL": "oracle.com",
    "CRM": "salesforce.com",
    "ADBE": "adobe.com",
    "INTC": "intel.com",
    "AMD": "amd.com",
    "QCOM": "qualcomm.com",
    "AVGO": "broadcom.com",
    "TXN": "ti.com",
    "IBM": "ibm.com",
    "CSCO": "cisco.com",
    # US Finance
    "JPM": "jpmorganchase.com",
    "GS": "goldmansachs.com",
    "MS": "morganstanley.com",
    "BAC": "bankofamerica.com",
    "WFC": "wellsfargo.com",
    "C": "citigroup.com",
    "BLK": "blackrock.com",
    "V": "visa.com",
    "MA": "mastercard.com",
    "AXP": "americanexpress.com",
    # US Auto / Industrial
    "GM": "gm.com",
    "F": "ford.com",
    "GE": "ge.com",
    "CAT": "caterpillar.com",
    "BA": "boeing.com",
    "RTX": "rtx.com",
    "LMT": "lockheedmartin.com",
    # US Consumer
    "WMT": "walmart.com",
    "AMZN": "amazon.com",
    "COST": "costco.com",
    "TGT": "target.com",
    "HD": "homedepot.com",
    "MCD": "mcdonalds.com",
    "SBUX": "starbucks.com",
    "NKE": "nike.com",
    # US Healthcare
    "JNJ": "jnj.com",
    "PFE": "pfizer.com",
    "MRK": "merck.com",
    "ABBV": "abbvie.com",
    "UNH": "unitedhealthgroup.com",
    # European
    "ASML": "asml.com",
    "SAP": "sap.com",
    "TTE": "totalenergies.com",
    "SHEL": "shell.com",
    "BP": "bp.com",
    "AZN": "astrazeneca.com",
    "GSK": "gsk.com",
    "NESN": "nestle.com",
    "UL": "unilever.com",
    "LVMH": "lvmh.com",
    # Japanese
    "7203.T": "toyota.co.jp",
    "6758.T": "sony.com",
    "9984.T": "softbank.com",
    "7974.T": "nintendo.co.jp",
    "4901.T": "fujifilm.com",
    "6861.T": "keyence.com",
    "8306.T": "mufg.jp",
    "9432.T": "ntt.com",
    "6501.T": "hitachi.com",
    "6954.T": "fanuc.com",
    # Chinese ADR
    "BABA": "alibaba.com",
    "JD": "jd.com",
    "BIDU": "baidu.com",
    "PDD": "pinduoduo.com",
    "NIO": "nio.com",
    "XPEV": "xpeng.com",
    # Korean
    "005930.KS": "samsung.com",
    "000660.KS": "skhynix.com",
}


def ticker_to_domain(ticker: str) -> str:
    """Convert a ticker symbol to its company's primary web domain."""
    upper = ticker.upper()
    if upper in _TICKER_DOMAIN_MAP:
        return _TICKER_DOMAIN_MAP[upper]

    # Fallback: strip exchange suffix and try to derive domain
    base = upper.split(".")[0].lower()
    return f"{base}.com"
