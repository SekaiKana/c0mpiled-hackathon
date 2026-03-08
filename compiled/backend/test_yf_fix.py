import yfinance as yf
data = yf.download('AAPL', period='3mo', progress=False, auto_adjust=True)
if hasattr(data.columns, "get_level_values"):
    data.columns = data.columns.get_level_values(0)
print("Columns:", data.columns)
print("Open:", data["Open"].iloc[0])
