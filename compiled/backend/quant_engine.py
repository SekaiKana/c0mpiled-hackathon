# from fastapi import FastAPI
# from pydantic import BaseModel
# import yfinance as yf
# import numpy as np
# import pandas as pd

# app = FastAPI()

# class Portfolio(BaseModel):
#     tickers: list[str]
#     weights: list[float]

# @app.post("/api/quant/analyze")
# def analyze_portfolio(portfolio: Portfolio):
#     # 1. Fetch live 1-Year historical data
#     # Adding ".T" is standard for Yahoo Finance Japanese tickers
#     # data = yf.download(portfolio.tickers, period="1y")['Adj Close']
#     # Use 'Close' instead of 'Adj Close', and suppress the download text
#     data = yf.download(portfolio.tickers, period="1y", progress=False)['Close']

#     # Safety net: If only 1 ticker is passed, yfinance returns a Series. 
#     # We force it into a DataFrame so our matrix math doesn't crash.
#     if isinstance(data, pd.Series):
#         data = data.to_frame()
    
#     # Calculate daily log returns
#     returns = np.log(data / data.shift(1)).dropna()
    
#     # 2. Portfolio Return & Volatility (Annualized)
#     weights = np.array(portfolio.weights)
#     mean_daily_returns = returns.mean()
#     cov_matrix = returns.cov()
    
#     # Annualized Portfolio Return
#     port_return = np.sum(mean_daily_returns * weights) * 252
    
#     # Annualized Portfolio Volatility
#     port_volatility = np.sqrt(np.dot(weights.T, np.dot(cov_matrix, weights))) * np.sqrt(252)
    
#     # 3. Sharpe Ratio (assuming 0% risk-free rate for simplicity in Japan)
#     sharpe_ratio = port_return / port_volatility if port_volatility != 0 else 0
    
#     # 4. Value at Risk (VaR) - 95% Historical
#     portfolio_daily_returns = returns.dot(weights)
#     var_95 = np.percentile(portfolio_daily_returns, 5)
    
#     # 5. Maximum Drawdown
#     cumulative_returns = (1 + portfolio_daily_returns).cumprod()
#     peak = cumulative_returns.cummax()
#     drawdown = (cumulative_returns - peak) / peak
#     max_drawdown = drawdown.min()
    
#     return {
#         "status": "success",
#         "annualized_return": round(port_return, 4),
#         "annualized_volatility": round(port_volatility, 4),
#         "sharpe_ratio": round(sharpe_ratio, 4),
#         "historical_var_95": round(var_95, 4),
#         "max_drawdown": round(max_drawdown, 4)
#     }

# @app.post("/api/quant/monte_carlo")
# def run_monte_carlo(portfolio: Portfolio, days: int = 252, num_simulations: int = 1000):
#     # 1. Fetch live 1-Year historical data to find the drift and volatility
#     # data = yf.download(portfolio.tickers, period="1y")['Adj Close']
#     # Use 'Close' instead of 'Adj Close', and suppress the download text
#     data = yf.download(portfolio.tickers, period="1y", progress=False)['Close']

#     # Safety net: If only 1 ticker is passed, yfinance returns a Series. 
#     # We force it into a DataFrame so our matrix math doesn't crash.
#     if isinstance(data, pd.Series):
#         data = data.to_frame()
#     returns = np.log(data / data.shift(1)).dropna()
#     weights = np.array(portfolio.weights)
    
#     # 2. Portfolio daily metrics
#     port_daily_return = np.sum(returns.mean() * weights)
#     port_daily_vol = np.sqrt(np.dot(weights.T, np.dot(returns.cov(), weights)))
    
#     # 3. Setup Monte Carlo Matrix
#     initial_value = 100 # Normalize starting portfolio value to 100 for easy percentage math
#     simulations = np.zeros((days, num_simulations))
#     simulations[0] = initial_value
    
#     # 4. Generate paths using Geometric Brownian Motion (GBM)
#     for t in range(1, days):
#         Z = np.random.standard_normal(num_simulations)
#         # GBM Formula applied to the portfolio level
#         simulations[t] = simulations[t-1] * np.exp((port_daily_return - 0.5 * port_daily_vol**2) + port_daily_vol * Z)
        
#     # 5. Extract specific percentiles to keep the JSON payload lightweight
#     final_values = simulations[-1]
    
#     return {
#         "status": "success",
#         "days_projected": days,
#         "simulations_run": num_simulations,
#         "projected_median_return_pct": round((np.median(final_values) / initial_value - 1) * 100, 2),
#         "projected_worst_case_pct": round((np.percentile(final_values, 5) / initial_value - 1) * 100, 2), # 5th percentile
#         "projected_best_case_pct": round((np.percentile(final_values, 95) / initial_value - 1) * 100, 2),  # 95th percentile
#         "path_data": {
#             "p5": np.percentile(simulations, 5, axis=1).round(2).tolist(),
#             "p50": np.median(simulations, axis=1).round(2).tolist(),
#             "p95": np.percentile(simulations, 95, axis=1).round(2).tolist()
#         }
#     }

# if __name__ == "__main__":
#     import uvicorn
#     uvicorn.run(app, host="0.0.0.0", port=8000)






from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import yfinance as yf
import numpy as np
import pandas as pd
from api.routes import predict
from api.routes import debug
import os
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), '../next-app/.env.local'))

app = FastAPI()

app.include_router(predict.router)
app.include_router(debug.router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class Portfolio(BaseModel):
    tickers: list[str]
    weights: list[float]

@app.post("/api/quant/analyze")
def analyze_portfolio(portfolio: Portfolio):
    # --- 1. CLEANING & FETCHING DATA ---
    valid_tickers = []
    valid_weights = []
    
    for i, ticker in enumerate(portfolio.tickers):
        if ticker == "SME-BASKET" or ticker == "CUSTOM":
            continue
        valid_tickers.append(ticker)
        valid_weights.append(portfolio.weights[i])
        
    if len(valid_tickers) == 0:
         return {"error": "No valid Yahoo Finance tickers provided by the model."}

    total_weight = sum(valid_weights)
    weights = np.array([w / total_weight for w in valid_weights])
    
    # Fetch live data, avoiding the 'Adj Close' error
    data = yf.download(valid_tickers, period="1y", progress=False)['Close']
    
    if isinstance(data, pd.Series):
        data = data.to_frame()

    data = data.dropna(axis=1, how='all')
    
    if data.empty:
        return {"error": "Failed to fetch live market data for the requested assets."}
    
    # Re-align weights to match surviving columns after drop
    surviving_tickers = list(data.columns)
    aligned_weights = []
    for t in surviving_tickers:
        if t in valid_tickers:
            aligned_weights.append(valid_weights[valid_tickers.index(t)])
    
    if len(aligned_weights) == 0:
        return {"error": "No tickers had valid price data."}
    
    total_weight = sum(aligned_weights)
    # Convert weights to a Pandas Series aligned with the columns of `data`
    # so that pandas arithmetic operations broadcast correctly.
    weights = pd.Series([w / total_weight for w in aligned_weights], index=surviving_tickers)
    
    returns = np.log(data / data.shift(1)).dropna()
    # -----------------------------------

    # --- 2. QUANT MATH ---
    mean_daily_returns = returns.mean()
    cov_matrix = returns.cov()
    # Calculate Average Pairwise Correlation
    corr_matrix = returns.corr().values
    # Get the upper triangle of the matrix (excluding the diagonal 1.0s) to find the average
    if len(corr_matrix) > 1:
        avg_corr = corr_matrix[np.triu_indices_from(corr_matrix, k=1)].mean()
    else:
        avg_corr = 1.0
    
    port_return = np.sum(mean_daily_returns * weights) * 252
    port_volatility = np.sqrt(np.dot(weights.T, np.dot(cov_matrix, weights))) * np.sqrt(252)
    sharpe_ratio = port_return / port_volatility if port_volatility != 0 else 0
    
    portfolio_daily_returns = returns.dot(weights)
    var_95 = np.percentile(portfolio_daily_returns, 5)
    
    cumulative_returns = (1 + portfolio_daily_returns).cumprod()
    peak = cumulative_returns.cummax()
    drawdown = (cumulative_returns - peak) / peak
    max_drawdown = drawdown.min()
    
    # --- 3. CHART DATA & BENCHMARK ---
    # Fetch the S&P 500 as the benchmark
    bench_data = yf.download("^GSPC", period="1y", progress=False)['Close']
    if isinstance(bench_data, pd.Series):
        bench_data = bench_data.to_frame()
    bench_returns = np.log(bench_data / bench_data.shift(1)).dropna()

    # Calculate cumulative paths (Normalized to Base 100)
    cumulative_returns = (1 + portfolio_daily_returns).cumprod() * 100
    bench_cumulative = (1 + bench_returns.iloc[:, 0]).cumprod() * 100
    
    # Format for Recharts
    # Format for Recharts (With Holiday Failsafe)
    chart_data = []
    last_b_val = 100 # Track the last known benchmark value
    
    for date in cumulative_returns.index:
        # If the benchmark was traded that day, update the value. Otherwise, carry the old one forward.
        if date in bench_cumulative.index:
            last_b_val = bench_cumulative.loc[date]
            
        chart_data.append({
            "name": str(date.date()),
            "portfolio": round(cumulative_returns.loc[date], 2),
            "benchmark": round(last_b_val, 2)
        })

    return {
        "status": "success",
        "annualized_return": round(port_return, 4),
        "annualized_volatility": round(port_volatility, 4),
        "sharpe_ratio": round(sharpe_ratio, 4),
        "historical_var_95": round(var_95, 4),
        "max_drawdown": round(max_drawdown, 4),
        "chart_data": chart_data,
        "avg_correlation": round(avg_corr, 2),
    }

@app.post("/api/quant/monte_carlo")
def run_monte_carlo(portfolio: Portfolio, days: int = 252, num_simulations: int = 1000):
    # --- 1. CLEANING & FETCHING DATA ---
    valid_tickers = []
    valid_weights = []
    
    for i, ticker in enumerate(portfolio.tickers):
        if ticker == "SME-BASKET" or ticker == "CUSTOM":
            continue
        valid_tickers.append(ticker)
        valid_weights.append(portfolio.weights[i])
        
    if len(valid_tickers) == 0:
         return {"error": "No valid Yahoo Finance tickers provided by the model."}

    data = yf.download(valid_tickers, period="1y", progress=False)['Close']
    
    if isinstance(data, pd.Series):
        data = data.to_frame()

    data = data.dropna(axis=1, how='all')
    
    if data.empty:
        return {"error": "Failed to fetch live market data for the requested assets."}
    
    # Re-align weights to match surviving columns after drop
    surviving_tickers = list(data.columns)
    aligned_weights = []
    for t in surviving_tickers:
        if t in valid_tickers:
            aligned_weights.append(valid_weights[valid_tickers.index(t)])
            
    if len(aligned_weights) == 0:
        return {"error": "No tickers had valid price data."}
            
    total_weight = sum(aligned_weights)
    weights = pd.Series([w / total_weight for w in aligned_weights], index=surviving_tickers)
    
    returns = np.log(data / data.shift(1)).dropna()
    # -----------------------------------

    # --- 2. MONTE CARLO MATH ---
    assumed_annual_return = 0.08 
    port_daily_return = assumed_annual_return / 252
    port_daily_vol = np.sqrt(np.dot(weights.T, np.dot(returns.cov(), weights)))
    
    initial_value = 100 
    simulations = np.zeros((days, num_simulations))
    simulations[0] = initial_value
    
    for t in range(1, days):
        Z = np.random.standard_normal(num_simulations)
        simulations[t] = simulations[t-1] * np.exp((port_daily_return - 0.5 * port_daily_vol**2) + port_daily_vol * Z)
        
    final_values = simulations[-1]
    
    return {
        "status": "success",
        "days_projected": days,
        "simulations_run": num_simulations,
        "projected_median_return_pct": round((np.median(final_values) / initial_value - 1) * 100, 2),
        "projected_worst_case_pct": round((np.percentile(final_values, 5) / initial_value - 1) * 100, 2), 
        "projected_best_case_pct": round((np.percentile(final_values, 95) / initial_value - 1) * 100, 2),  
        "path_data": {
            "p5": np.percentile(simulations, 5, axis=1).round(2).tolist(),
            "p50": np.median(simulations, axis=1).round(2).tolist(),
            "p95": np.percentile(simulations, 95, axis=1).round(2).tolist()
        }
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)