/**
 * ML Service Client
 * Proxies requests from Express to the Python ML microservice (port 5001).
 */

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:5001';

async function callML(endpoint, body) {
  // Dynamic import for node-fetch (or use global fetch in Node 18+)
  const url = `${ML_SERVICE_URL}${endpoint}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'ML service error' }));
    throw new Error(error.error || `ML service returned ${response.status}`);
  }
  return response.json();
}

async function checkHealth() {
  const url = `${ML_SERVICE_URL}/api/ml/health`;
  const response = await fetch(url);
  return response.json();
}

module.exports = {
  optimize: (body) => callML('/api/ml/optimize', body),
  predict: (body) => callML('/api/ml/predict', body),
  regimes: (body) => callML('/api/ml/regimes', body),
  factors: (body) => callML('/api/ml/factors', body),
  volatility: (body) => callML('/api/ml/volatility', body),
  checkHealth,
};
