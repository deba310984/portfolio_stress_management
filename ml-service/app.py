"""
Portfolio ML Microservice — Flask API

This service provides machine learning capabilities for the Portfolio Stress Testing app.
It runs alongside the Node.js backend and is called from Express via HTTP.

Endpoints:
  POST /api/ml/optimize          → Portfolio optimization (Efficient Frontier)
  POST /api/ml/predict            → ML return prediction (Random Forest / Gradient Boosting)
  POST /api/ml/regimes            → Market regime detection (Hidden Markov Model)
  POST /api/ml/factors            → PCA factor analysis
  POST /api/ml/volatility         → Volatility forecasting (EWMA)
  GET  /api/ml/health             → Health check

Port: 5001
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import traceback

from optimizer import (
    efficient_frontier,
    optimize_max_sharpe,
    optimize_min_variance,
    portfolio_stats,
)
from predictor import predict_returns, forecast_volatility, create_features
from regime_detector import detect_regimes, risk_by_regime
from factor_analysis import run_pca_analysis

import numpy as np
import yfinance as yf
import pandas as pd

app = Flask(__name__)
CORS(app)


def fetch_prices(symbols, period="2y"):
    """Fetch historical prices from Yahoo Finance."""
    data = yf.download(symbols, period=period, auto_adjust=True, progress=False)
    if isinstance(data.columns, pd.MultiIndex):
        prices = data["Close"]
    else:
        prices = data.to_frame(name=symbols[0]) if isinstance(data, pd.Series) else data[["Close"]].rename(columns={"Close": symbols[0]})
    return prices.dropna()


@app.route("/api/ml/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "portfolio-ml", "models": [
        "portfolio_optimization", "return_prediction", "regime_detection",
        "factor_analysis", "volatility_forecasting"
    ]})


@app.route("/api/ml/optimize", methods=["POST"])
def optimize():
    """
    Portfolio Optimization — Efficient Frontier
    
    Body: { symbols: ["AAPL", "MSFT", ...], period: "2y", riskFreeRate: 0.05 }
    
    Returns the efficient frontier curve, max-Sharpe portfolio, 
    and min-variance portfolio with optimal weights.
    """
    try:
        data = request.json
        symbols = data.get("symbols", [])
        period = data.get("period", "2y")
        risk_free_rate = data.get("riskFreeRate", 0.05)
        
        if len(symbols) < 2:
            return jsonify({"error": "Need at least 2 symbols for optimization"}), 400
        
        # Fetch prices
        prices = fetch_prices(symbols, period)
        if prices.empty:
            return jsonify({"error": "Could not fetch price data"}), 400
        
        # Calculate annualized returns and covariance
        daily_returns = prices.pct_change().dropna()
        mean_returns = (daily_returns.mean() * 252).values  # annualize
        cov_matrix = (daily_returns.cov() * 252).values     # annualize
        
        # Run optimization
        result = efficient_frontier(mean_returns, cov_matrix, num_points=50, risk_free_rate=risk_free_rate)
        
        # Add symbol names to weights
        result["symbols"] = symbols
        result["maxSharpe"]["weightsBySymbol"] = dict(zip(symbols, result["maxSharpe"]["weights"]))
        result["minVariance"]["weightsBySymbol"] = dict(zip(symbols, result["minVariance"]["weights"]))
        
        for pt in result["frontier"]:
            pt["weightsBySymbol"] = dict(zip(symbols, pt.get("weights", [])))
        
        # Add individual asset stats for context
        result["assetStats"] = {
            sym: {
                "annualizedReturn": float(mean_returns[i]),
                "annualizedVol": float(np.sqrt(cov_matrix[i][i])),
            }
            for i, sym in enumerate(symbols)
        }
        
        return jsonify(result)
        
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@app.route("/api/ml/predict", methods=["POST"])
def predict():
    """
    ML Return Prediction
    
    Body: { symbols: ["AAPL", ...], horizon: 5, model: "random_forest" }
    
    Uses Random Forest or Gradient Boosting to predict future returns,
    with feature importance and cross-validation scores.
    """
    try:
        data = request.json
        symbols = data.get("symbols", [])
        horizon = data.get("horizon", 5)
        model_type = data.get("model", "random_forest")
        period = data.get("period", "2y")
        
        if not symbols:
            return jsonify({"error": "No symbols provided"}), 400
        
        # Fetch prices
        prices = fetch_prices(symbols, period)
        if prices.empty:
            return jsonify({"error": "Could not fetch price data"}), 400
        
        prices_dict = {col: prices[col].tolist() for col in prices.columns}
        
        result = predict_returns(prices_dict, horizon, model_type)
        return jsonify(result)
        
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@app.route("/api/ml/regimes", methods=["POST"])
def regimes():
    """
    Market Regime Detection (HMM)
    
    Body: { symbol: "SPY", nRegimes: 3 }
    
    Detects bull/bear/neutral market regimes using Hidden Markov Model.
    Returns current regime, transition probabilities, and 30-day forecast.
    """
    try:
        data = request.json
        symbol = data.get("symbol", "SPY")
        n_regimes = data.get("nRegimes", 3)
        period = data.get("period", "2y")
        
        # Fetch prices
        prices = fetch_prices([symbol], period)
        if prices.empty:
            return jsonify({"error": "Could not fetch price data"}), 400
        
        returns = prices.pct_change().dropna()
        returns_list = returns.iloc[:, 0].tolist()
        
        result = risk_by_regime(returns_list, n_regimes)
        result["symbol"] = symbol
        return jsonify(result)
        
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@app.route("/api/ml/factors", methods=["POST"])
def factors():
    """
    PCA Factor Analysis
    
    Body: { symbols: ["AAPL", "MSFT", ...], nComponents: 5 }
    
    Decomposes portfolio risk into principal components.
    Shows which factors drive most of the portfolio's variance.
    """
    try:
        data = request.json
        symbols = data.get("symbols", [])
        n_components = data.get("nComponents", None)
        period = data.get("period", "2y")
        
        if len(symbols) < 2:
            return jsonify({"error": "Need at least 2 symbols"}), 400
        
        # Fetch prices and compute returns
        prices = fetch_prices(symbols, period)
        if prices.empty:
            return jsonify({"error": "Could not fetch price data"}), 400
        
        daily_returns = prices.pct_change().dropna()
        returns_dict = {col: daily_returns[col].tolist() for col in daily_returns.columns}
        
        result = run_pca_analysis(returns_dict, n_components)
        return jsonify(result)
        
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@app.route("/api/ml/volatility", methods=["POST"])
def volatility():
    """
    Volatility Forecasting (EWMA)
    
    Body: { symbols: ["AAPL", ...], horizon: 21 }
    
    Forecasts future volatility using EWMA (Exponentially Weighted Moving Average).
    """
    try:
        data = request.json
        symbols = data.get("symbols", [])
        horizon = data.get("horizon", 21)
        period = data.get("period", "2y")
        
        if not symbols:
            return jsonify({"error": "No symbols provided"}), 400
        
        prices = fetch_prices(symbols, period)
        if prices.empty:
            return jsonify({"error": "Could not fetch price data"}), 400
        
        daily_returns = prices.pct_change().dropna()
        returns_dict = {col: daily_returns[col].tolist() for col in daily_returns.columns}
        
        result = forecast_volatility(returns_dict, horizon)
        return jsonify(result)
        
    except Exception as e:
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    print("=" * 60)
    print("  Portfolio ML Microservice")
    print("  Running on http://localhost:5001")
    print("  Endpoints:")
    print("    POST /api/ml/optimize    — Efficient Frontier")
    print("    POST /api/ml/predict     — ML Return Prediction")
    print("    POST /api/ml/regimes     — HMM Regime Detection")
    print("    POST /api/ml/factors     — PCA Factor Analysis")
    print("    POST /api/ml/volatility  — EWMA Vol Forecast")
    print("    GET  /api/ml/health      — Health Check")
    print("=" * 60)
    app.run(port=5001, debug=True)
