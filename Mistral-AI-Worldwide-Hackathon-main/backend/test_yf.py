import yfinance as yf
data = yf.download('AAPL', period='3mo', progress=False, auto_adjust=True)
print("Data empty?", data.empty)
if not data.empty:
    print("Columns:", data.columns)
    for date, row in data.head(2).iterrows():
        print(date, row)
