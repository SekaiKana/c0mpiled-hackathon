import asyncio
from services.crustdata_service import get_crustdata_service

async def main():
    service = get_crustdata_service()
    # Test with unicharm.co.jp (which might map from UNIC.T or we can just use a ticker that maps to it)
    # ticker_to_domain('7128.T') -> unicharm... wait, let's just use AAPL.
    res = await service.get_growth_signals("AAPL")
    print("Result:", res)
    await service.close()

if __name__ == "__main__":
    asyncio.run(main())
