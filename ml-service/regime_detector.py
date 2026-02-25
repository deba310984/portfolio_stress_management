"""
Market Regime Detection Module
Uses Hidden Markov Models (HMM) to identify market regimes.

Concepts:
- Hidden Markov Model (HMM): a statistical model where the system transitions
  between hidden states (bull/bear/neutral) that are not directly observable,
  but produce observable emissions (returns, volatility).
  
- Regime Detection: The market doesn't behave the same way all the time.
  Returns, volatility, and correlations change depending on the "regime."
  HMM learns to identify these regimes from historical data.

- Why it matters for stress testing:
  - Different regimes have different risk profiles
  - Knowing the current regime helps choose appropriate stress scenarios
  - Transition probabilities tell you the likelihood of a crisis starting

States:
- Bull Market: high returns, low volatility
- Bear Market: negative returns, high volatility
- Neutral/Sideways: low returns, moderate volatility
"""

import numpy as np
import pandas as pd
from scipy import stats as scipy_stats

# Try hmmlearn first; fall back to sklearn GaussianMixture + manual transitions
try:
    from hmmlearn.hmm import GaussianHMM
    HAS_HMM = True
except ImportError:
    from sklearn.mixture import GaussianMixture
    HAS_HMM = False


def detect_regimes(returns_list, n_regimes=3, lookback=504):
    """
    Detect market regimes using Gaussian Hidden Markov Model.
    
    How HMM works here:
    1. We observe daily returns and volatility (the "emissions")
    2. HMM assumes these come from one of N hidden states (regimes)
    3. Each state has its own mean/variance of returns
    4. The model learns: state means, state variances, and transition probabilities
    5. Viterbi algorithm finds the most likely sequence of hidden states
    
    Parameters:
        returns_list: list of daily returns
        n_regimes: number of hidden states (default 3: bull/bear/neutral)
        lookback: number of trading days to use
    
    Returns:
        dict with regime labels, transition matrix, current regime, forecast
    """
    returns = np.array(returns_list[-lookback:]) if len(returns_list) > lookback else np.array(returns_list)
    
    if len(returns) < 60:
        return {"error": "Need at least 60 return observations for regime detection"}
    
    # Feature matrix: [return, |return| as vol proxy, rolling 5-day vol]
    vol_proxy = np.abs(returns)
    rolling_vol = pd.Series(returns).rolling(5).std().bfill().values
    
    X = np.column_stack([returns, vol_proxy, rolling_vol])
    
    if HAS_HMM:
        # Full Hidden Markov Model
        model = GaussianHMM(
            n_components=n_regimes,
            covariance_type="full",
            n_iter=200,
            random_state=42,
        )
        model.fit(X)
        hidden_states = model.predict(X)
        state_probs = model.predict_proba(X)
        trans_mat = model.transmat_
    else:
        # Fallback: Gaussian Mixture Model + empirical transition matrix
        gmm = GaussianMixture(
            n_components=n_regimes,
            covariance_type="full",
            n_init=5,
            random_state=42,
        )
        gmm.fit(X)
        hidden_states = gmm.predict(X)
        state_probs = gmm.predict_proba(X)
        # Build empirical transition matrix from state sequence
        trans_mat = np.zeros((n_regimes, n_regimes))
        for i in range(len(hidden_states) - 1):
            trans_mat[hidden_states[i], hidden_states[i + 1]] += 1
        # Normalize rows
        row_sums = trans_mat.sum(axis=1, keepdims=True)
        row_sums[row_sums == 0] = 1
        trans_mat = trans_mat / row_sums
    
    # Decode: find most likely hidden state sequence (Viterbi algorithm for HMM, direct for GMM)
    
    # Characterize each regime by its mean return and volatility
    regime_stats = []
    for i in range(n_regimes):
        mask = hidden_states == i
        regime_returns = returns[mask]
        regime_stats.append({
            "state": i,
            "meanReturn": float(np.mean(regime_returns)) if len(regime_returns) > 0 else 0,
            "volatility": float(np.std(regime_returns)) if len(regime_returns) > 0 else 0,
            "annualizedReturn": float(np.mean(regime_returns) * 252) if len(regime_returns) > 0 else 0,
            "annualizedVol": float(np.std(regime_returns) * np.sqrt(252)) if len(regime_returns) > 0 else 0,
            "dayCount": int(np.sum(mask)),
            "frequency": float(np.mean(mask)),
        })
    
    # Sort regimes: bull (highest return), neutral, bear (lowest return)
    regime_stats.sort(key=lambda x: x["meanReturn"], reverse=True)
    label_map = {}
    labels = ["bull", "neutral", "bear"] if n_regimes == 3 else [f"regime_{i}" for i in range(n_regimes)]
    for idx, rs in enumerate(regime_stats):
        label_map[rs["state"]] = labels[idx] if idx < len(labels) else f"regime_{idx}"
        rs["label"] = label_map[rs["state"]]
    
    # Transition matrix — probability of moving between regimes
    # transmat_[i][j] = P(state_j at t+1 | state_i at t)
    transition_matrix = trans_mat.tolist()
    
    # Current regime
    current_state = int(hidden_states[-1])
    current_regime = label_map.get(current_state, f"regime_{current_state}")
    current_probs = state_probs[-1].tolist()
    
    # Regime forecast: probability distribution over next N days
    forecast_days = 30
    regime_forecast = []
    prob_vector = state_probs[-1]
    for day in range(1, forecast_days + 1):
        prob_vector = prob_vector @ trans_mat
        regime_forecast.append({
            "day": day,
            "probabilities": {label_map.get(s, f"regime_{s}"): float(prob_vector[s]) for s in range(n_regimes)},
        })
    
    # Historical regime timeline
    timeline = []
    for i in range(len(hidden_states)):
        timeline.append({
            "index": i,
            "regime": label_map.get(int(hidden_states[i]), f"regime_{hidden_states[i]}"),
            "return": float(returns[i]),
            "probabilities": {label_map.get(s, f"regime_{s}"): float(state_probs[i][s]) for s in range(n_regimes)},
        })
    
    return {
        "regimes": regime_stats,
        "currentRegime": current_regime,
        "currentProbabilities": {label_map.get(s, f"regime_{s}"): float(current_probs[s]) for s in range(n_regimes)},
        "transitionMatrix": {
            label_map.get(i, f"regime_{i}"): {
                label_map.get(j, f"regime_{j}"): float(transition_matrix[i][j])
                for j in range(n_regimes)
            }
            for i in range(n_regimes)
        },
        "forecast": regime_forecast,
        "timeline": timeline[-60:],  # last 60 days
        "nRegimes": n_regimes,
    }


def risk_by_regime(returns_list, n_regimes=3):
    """
    Calculate risk metrics segmented by market regime.
    Shows how VaR, CVaR, etc. differ across bull/bear/neutral markets.
    """
    regime_data = detect_regimes(returns_list, n_regimes)
    if "error" in regime_data:
        return regime_data
    
    returns = np.array(returns_list[-504:]) if len(returns_list) > 504 else np.array(returns_list)
    
    for regime in regime_data["regimes"]:
        label = regime["label"]
        # Filter returns in this regime
        regime_returns = [
            t["return"] for t in regime_data["timeline"]
            if t["regime"] == label
        ]
        
        if len(regime_returns) < 5:
            regime["riskMetrics"] = {"note": "Insufficient data"}
            continue
        
        r = np.array(regime_returns)
        regime["riskMetrics"] = {
            "var95": float(-np.percentile(r, 5)),
            "var99": float(-np.percentile(r, 1)),
            "cvar95": float(-np.mean(r[r <= np.percentile(r, 5)])) if np.any(r <= np.percentile(r, 5)) else 0,
            "maxDrawdown": float(_max_drawdown(1 + r)),
            "skewness": float(scipy_stats.skew(r)),
            "kurtosis": float(scipy_stats.kurtosis(r)),
            "worstDay": float(np.min(r)),
            "bestDay": float(np.max(r)),
        }
    
    return regime_data


def _max_drawdown(returns_plus_one):
    """Calculate max drawdown from cumulative returns."""
    cum = np.cumprod(returns_plus_one)
    peak = np.maximum.accumulate(cum)
    dd = (peak - cum) / peak
    return float(np.max(dd))
