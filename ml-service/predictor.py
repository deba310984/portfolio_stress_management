"""
ML Prediction Module
Implements machine learning models for return prediction and risk forecasting.

Models:
1. Random Forest Regressor — ensemble of decision trees for return prediction
2. Gradient Boosting — sequential boosting for better accuracy
3. GARCH-like Volatility Forecast — using exponential weighted methods

Concepts:
- Feature Engineering: create meaningful predictors from raw price data
- Cross-Validation: evaluate model generalization
- Ensemble Methods: combine multiple weak learners
"""

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
from sklearn.preprocessing import StandardScaler


def create_features(prices_df):
    """
    Feature engineering from raw price data.
    
    Creates technical indicators that act as ML features:
    - Returns at multiple horizons (momentum signals)
    - Rolling volatility (risk indicator)
    - Rolling mean (trend indicator)
    - RSI (Relative Strength Index — mean-reversion signal)
    - Bollinger Band position (volatility-adjusted level)
    
    Parameters:
        prices_df: DataFrame with columns as ticker symbols, rows as dates, values as prices
    
    Returns:
        features_df: DataFrame of computed features
        target: Series of next-day returns (what we're predicting)
    """
    df = prices_df.copy()
    returns = df.pct_change()
    
    features = pd.DataFrame(index=df.index)
    
    for col in df.columns:
        # Momentum features — returns over different lookback periods
        features[f"{col}_ret_1d"] = returns[col]
        features[f"{col}_ret_5d"] = df[col].pct_change(5)
        features[f"{col}_ret_21d"] = df[col].pct_change(21)
        
        # Volatility features — rolling standard deviation of returns
        features[f"{col}_vol_5d"] = returns[col].rolling(5).std()
        features[f"{col}_vol_21d"] = returns[col].rolling(21).std()
        
        # Mean reversion features — ratio of price to moving average
        features[f"{col}_ma_ratio_10"] = df[col] / df[col].rolling(10).mean()
        features[f"{col}_ma_ratio_50"] = df[col] / df[col].rolling(50).mean()
        
        # RSI (Relative Strength Index) — momentum oscillator
        delta = returns[col]
        gain = delta.clip(lower=0).rolling(14).mean()
        loss = (-delta.clip(upper=0)).rolling(14).mean()
        rs = gain / loss.replace(0, np.nan)
        features[f"{col}_rsi"] = 100 - (100 / (1 + rs))
        
        # Bollinger Band position — where price sits relative to bands
        ma20 = df[col].rolling(20).mean()
        std20 = df[col].rolling(20).std()
        features[f"{col}_bb_pos"] = (df[col] - ma20) / (2 * std20)
    
    # Cross-asset correlation features (rolling)
    if len(df.columns) > 1:
        features["rolling_corr_mean"] = returns.rolling(21).corr().groupby(level=0).mean().mean(axis=1)
    
    return features


def predict_returns(prices_dict, prediction_horizon=5, model_type="random_forest"):
    """
    Predict future portfolio returns using ML.
    
    Process:
    1. Create features from historical prices
    2. Define target as forward N-day return
    3. Train model using TimeSeriesSplit cross-validation
    4. Generate predictions and confidence intervals
    
    Parameters:
        prices_dict: {symbol: [prices]} dict
        prediction_horizon: days ahead to predict
        model_type: 'random_forest' or 'gradient_boosting'
    
    Returns:
        predictions per asset with confidence metrics
    """
    # Build DataFrame
    max_len = max(len(v) for v in prices_dict.values())
    df = pd.DataFrame({
        sym: pd.Series(prices).reindex(range(max_len))
        for sym, prices in prices_dict.items()
    }).dropna()
    
    if len(df) < 100:
        return {"error": "Need at least 100 price points for ML prediction"}
    
    features = create_features(df)
    results = {}
    
    for symbol in df.columns:
        # Target: forward N-day return
        target = df[symbol].pct_change(prediction_horizon).shift(-prediction_horizon)
        
        # Align and drop NaN
        combined = pd.concat([features, target.rename("target")], axis=1).dropna()
        if len(combined) < 60:
            results[symbol] = {"error": "Insufficient data after feature engineering"}
            continue
        
        X = combined.drop("target", axis=1).values
        y = combined["target"].values
        
        # Scale features (important for some models)
        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(X)
        
        # Time-Series Cross Validation (respects temporal order, no data leakage)
        tscv = TimeSeriesSplit(n_splits=5)
        cv_scores = []
        
        # Choose model
        if model_type == "gradient_boosting":
            model = GradientBoostingRegressor(
                n_estimators=100, max_depth=4, learning_rate=0.1, random_state=42
            )
        else:
            model = RandomForestRegressor(
                n_estimators=100, max_depth=6, random_state=42, n_jobs=-1
            )
        
        for train_idx, test_idx in tscv.split(X_scaled):
            model.fit(X_scaled[train_idx], y[train_idx])
            preds = model.predict(X_scaled[test_idx])
            cv_scores.append({
                "rmse": float(np.sqrt(mean_squared_error(y[test_idx], preds))),
                "mae": float(mean_absolute_error(y[test_idx], preds)),
                "r2": float(r2_score(y[test_idx], preds)),
            })
        
        # Train final model on all data
        model.fit(X_scaled, y)
        
        # Predict using latest features
        latest_features = X_scaled[-1:] 
        prediction = float(model.predict(latest_features)[0])
        
        # Feature importance (which factors drive the prediction)
        feature_names = combined.drop("target", axis=1).columns.tolist()
        importances = model.feature_importances_
        top_features = sorted(
            zip(feature_names, importances), key=lambda x: x[1], reverse=True
        )[:10]
        
        # For Random Forest, estimate prediction uncertainty from tree variance
        if model_type == "random_forest":
            tree_predictions = np.array([
                tree.predict(latest_features)[0] for tree in model.estimators_
            ])
            pred_std = float(np.std(tree_predictions))
            confidence_interval = [
                float(prediction - 1.96 * pred_std),
                float(prediction + 1.96 * pred_std),
            ]
        else:
            avg_rmse = np.mean([s["rmse"] for s in cv_scores])
            confidence_interval = [
                float(prediction - 1.96 * avg_rmse),
                float(prediction + 1.96 * avg_rmse),
            ]
        
        results[symbol] = {
            "predictedReturn": prediction,
            "confidenceInterval": confidence_interval,
            "horizon": prediction_horizon,
            "modelType": model_type,
            "cvScores": cv_scores,
            "avgR2": float(np.mean([s["r2"] for s in cv_scores])),
            "avgRMSE": float(np.mean([s["rmse"] for s in cv_scores])),
            "topFeatures": [{"name": n, "importance": float(v)} for n, v in top_features],
        }
    
    return results


def forecast_volatility(returns_dict, horizon=21):
    """
    Forecast volatility using Exponentially Weighted Moving Average (EWMA).
    
    EWMA gives more weight to recent observations — captures volatility clustering
    (high-vol periods tend to follow high-vol periods).
    
    Parameters:
        returns_dict: {symbol: [daily_returns]}
        horizon: forecast horizon in days
    
    Returns:
        volatility forecast per asset
    """
    results = {}
    for symbol, returns in returns_dict.items():
        returns = np.array(returns)
        if len(returns) < 30:
            results[symbol] = {"error": "Need at least 30 return observations"}
            continue
        
        # EWMA variance estimation (lambda = 0.94 is RiskMetrics standard)
        lam = 0.94
        var_estimate = np.var(returns)
        ewma_vars = [var_estimate]
        for r in returns[1:]:
            var_estimate = lam * var_estimate + (1 - lam) * r ** 2
            ewma_vars.append(var_estimate)
        
        current_vol = np.sqrt(ewma_vars[-1]) * np.sqrt(252)  # annualize
        
        # Simple vol forecast (assume mean-reverting to long-run vol)
        long_run_vol = np.std(returns) * np.sqrt(252)
        # Mean reversion speed
        alpha = 0.05
        forecasted_vol = current_vol + alpha * horizon * (long_run_vol - current_vol)
        
        results[symbol] = {
            "currentAnnualizedVol": float(current_vol),
            "forecastedVol": float(forecasted_vol),
            "longRunVol": float(long_run_vol),
            "horizon": horizon,
            "ewmaHistory": [float(np.sqrt(v) * np.sqrt(252)) for v in ewma_vars[-60:]],
        }
    
    return results
