"""
Factor Analysis Module using PCA (Principal Component Analysis)

Concepts:
- PCA: reduces high-dimensional data (many correlated stocks) into a few 
  uncorrelated factors that explain most of the portfolio variance
- In finance, the first principal component typically represents "the market"
  (all stocks moving together), the second might be "value vs growth," etc.
- This helps understand what REALLY drives your portfolio's risk

Why it matters for stress testing:
- Instead of shocking each stock individually, you can shock the underlying factors
- Tells you how diversified your portfolio truly is (not just by count of stocks)
- If PC1 explains 80% of variance, your portfolio is basically a single bet
"""

import numpy as np
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler


def run_pca_analysis(returns_dict, n_components=None):
    """
    Run PCA on portfolio asset returns to identify risk factors.
    
    Steps:
    1. Standardize returns (mean=0, std=1) so all assets are comparable
    2. Compute principal components — orthogonal directions of maximum variance
    3. Analyze how much variance each component explains
    4. Map components back to assets to understand what they represent
    
    Parameters:
        returns_dict: {symbol: [daily_returns]}
        n_components: number of components (default: auto)
    
    Returns:
        factor loadings, explained variance, risk decomposition
    """
    symbols = list(returns_dict.keys())
    n_assets = len(symbols)
    
    # Build return matrix (days × assets)
    min_len = min(len(v) for v in returns_dict.values())
    returns_matrix = np.column_stack([
        np.array(returns_dict[s][:min_len]) for s in symbols
    ])
    
    if returns_matrix.shape[0] < 30:
        return {"error": "Need at least 30 return observations"}
    
    # Standardize: subtract mean, divide by std
    scaler = StandardScaler()
    returns_scaled = scaler.fit_transform(returns_matrix)
    
    # Run PCA
    if n_components is None:
        n_components = min(n_assets, 10)
    
    pca = PCA(n_components=n_components)
    pca.fit(returns_scaled)
    
    # Factor loadings: how much each asset "loads onto" each factor
    # High loading = that asset moves a lot with that factor
    loadings = pca.components_  # shape: (n_components, n_assets)
    
    # Transform returns into factor space
    factor_returns = pca.transform(returns_scaled)
    
    # Explained variance
    explained_variance = pca.explained_variance_ratio_
    cumulative_variance = np.cumsum(explained_variance)
    
    # Find how many components needed to explain 95% of variance
    n_for_95 = int(np.argmax(cumulative_variance >= 0.95)) + 1 if np.any(cumulative_variance >= 0.95) else n_components
    
    # Build results
    components = []
    for i in range(n_components):
        # Top contributing assets to this component
        asset_contributions = sorted(
            zip(symbols, loadings[i].tolist()),
            key=lambda x: abs(x[1]),
            reverse=True,
        )
        
        components.append({
            "component": i + 1,
            "explainedVariance": float(explained_variance[i]),
            "cumulativeVariance": float(cumulative_variance[i]),
            "loadings": {sym: float(load) for sym, load in zip(symbols, loadings[i])},
            "topContributors": [
                {"symbol": sym, "loading": float(load)}
                for sym, load in asset_contributions[:5]
            ],
            "factorReturns": factor_returns[:, i].tolist()[-60:],  # last 60 days
        })
    
    # Risk decomposition: how much of portfolio variance comes from each factor
    # vs. idiosyncratic (asset-specific) risk
    total_variance = np.var(returns_scaled, axis=0).sum()
    factor_variance = sum(
        pca.explained_variance_[i] for i in range(n_components)
    )
    
    # Correlation of original assets
    correlation_matrix = np.corrcoef(returns_matrix.T).tolist()
    
    return {
        "components": components,
        "nComponentsFor95Pct": n_for_95,
        "totalExplainedVariance": float(cumulative_variance[-1]),
        "diversificationScore": float(1 - explained_variance[0]),  # higher = more diversified
        "correlationMatrix": {
            "symbols": symbols,
            "matrix": correlation_matrix,
        },
        "summary": {
            "nAssets": n_assets,
            "nObservations": int(returns_matrix.shape[0]),
            "nComponents": n_components,
            "pc1Dominance": float(explained_variance[0]),
            "effectiveDimension": float(1 / np.sum(explained_variance ** 2)),  # participation ratio
        },
    }
