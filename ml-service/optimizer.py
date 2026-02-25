"""
Portfolio Optimization Module
Implements Markowitz Mean-Variance Optimization and Efficient Frontier.

Concepts:
- Modern Portfolio Theory (MPT)
- Efficient Frontier: set of optimal portfolios offering highest expected return 
  for a given level of risk
- Sharpe Ratio maximization
- Minimum Variance Portfolio
"""

import numpy as np
from scipy.optimize import minimize


def portfolio_stats(weights, mean_returns, cov_matrix, risk_free_rate=0.05):
    """
    Calculate portfolio expected return, volatility, and Sharpe ratio.
    
    Parameters:
        weights: array of asset weights
        mean_returns: annualized mean returns per asset
        cov_matrix: annualized covariance matrix
        risk_free_rate: annual risk-free rate
    
    Returns:
        dict with return, volatility, sharpe
    """
    weights = np.array(weights)
    port_return = np.dot(weights, mean_returns)
    port_vol = np.sqrt(np.dot(weights.T, np.dot(cov_matrix, weights)))
    sharpe = (port_return - risk_free_rate) / port_vol if port_vol > 0 else 0
    return {
        "return": float(port_return),
        "volatility": float(port_vol),
        "sharpe": float(sharpe),
    }


def optimize_max_sharpe(mean_returns, cov_matrix, risk_free_rate=0.05):
    """
    Find portfolio weights that maximize the Sharpe Ratio.
    Uses Sequential Least Squares Programming (SLSQP) optimizer from scipy.
    
    This is the tangency portfolio — the point where a line from the risk-free
    rate is tangent to the efficient frontier.
    """
    n = len(mean_returns)
    
    def neg_sharpe(weights):
        stats = portfolio_stats(weights, mean_returns, cov_matrix, risk_free_rate)
        return -stats["sharpe"]
    
    constraints = {"type": "eq", "fun": lambda w: np.sum(w) - 1}
    bounds = tuple((0, 1) for _ in range(n))
    initial = np.array([1.0 / n] * n)
    
    result = minimize(neg_sharpe, initial, method="SLSQP",
                      bounds=bounds, constraints=constraints,
                      options={"maxiter": 1000})
    
    weights = result.x
    stats = portfolio_stats(weights, mean_returns, cov_matrix, risk_free_rate)
    return {
        "weights": weights.tolist(),
        "stats": stats,
        "success": result.success,
    }


def optimize_min_variance(mean_returns, cov_matrix):
    """
    Find the Minimum Variance Portfolio — lowest possible risk regardless of return.
    """
    n = len(mean_returns)
    
    def portfolio_volatility(weights):
        return np.sqrt(np.dot(weights.T, np.dot(cov_matrix, weights)))
    
    constraints = {"type": "eq", "fun": lambda w: np.sum(w) - 1}
    bounds = tuple((0, 1) for _ in range(n))
    initial = np.array([1.0 / n] * n)
    
    result = minimize(portfolio_volatility, initial, method="SLSQP",
                      bounds=bounds, constraints=constraints,
                      options={"maxiter": 1000})
    
    weights = result.x
    stats = portfolio_stats(weights, mean_returns, cov_matrix)
    return {
        "weights": weights.tolist(),
        "stats": stats,
        "success": result.success,
    }


def optimize_target_return(mean_returns, cov_matrix, target_return):
    """
    Find minimum-risk portfolio for a given target return.
    Used to trace out the efficient frontier.
    """
    n = len(mean_returns)
    
    def portfolio_volatility(weights):
        return np.sqrt(np.dot(weights.T, np.dot(cov_matrix, weights)))
    
    constraints = [
        {"type": "eq", "fun": lambda w: np.sum(w) - 1},
        {"type": "eq", "fun": lambda w: np.dot(w, mean_returns) - target_return},
    ]
    bounds = tuple((0, 1) for _ in range(n))
    initial = np.array([1.0 / n] * n)
    
    result = minimize(portfolio_volatility, initial, method="SLSQP",
                      bounds=bounds, constraints=constraints,
                      options={"maxiter": 1000})
    
    if result.success:
        weights = result.x
        stats = portfolio_stats(weights, mean_returns, cov_matrix)
        return {"weights": weights.tolist(), "stats": stats, "success": True}
    return {"weights": [], "stats": {}, "success": False}


def efficient_frontier(mean_returns, cov_matrix, num_points=50, risk_free_rate=0.05):
    """
    Generate the Efficient Frontier — a curve of optimal portfolios.
    
    Steps:
    1. Find min-variance portfolio (leftmost point)
    2. Find max-return portfolio (rightmost point)
    3. Generate num_points target returns between them
    4. For each target return, find minimum-risk portfolio
    
    Also computes:
    - Max Sharpe portfolio (tangency portfolio)
    - Min Variance portfolio
    - Capital Market Line (CML)
    """
    # Key portfolios
    max_sharpe = optimize_max_sharpe(mean_returns, cov_matrix, risk_free_rate)
    min_var = optimize_min_variance(mean_returns, cov_matrix)
    
    # Return range for frontier
    min_ret = min_var["stats"]["return"]
    max_ret = float(np.max(mean_returns))
    target_returns = np.linspace(min_ret, max_ret, num_points)
    
    # Trace out the frontier
    frontier_points = []
    for target in target_returns:
        opt = optimize_target_return(mean_returns, cov_matrix, float(target))
        if opt["success"]:
            frontier_points.append({
                "return": opt["stats"]["return"],
                "volatility": opt["stats"]["volatility"],
                "sharpe": opt["stats"]["sharpe"],
                "weights": opt["weights"],
            })
    
    return {
        "frontier": frontier_points,
        "maxSharpe": max_sharpe,
        "minVariance": min_var,
    }
