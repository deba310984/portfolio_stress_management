import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 120000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use(
  response => response,
  error => {
    const message = error.response?.data?.error?.message || error.message || 'An error occurred';
    return Promise.reject(new Error(message));
  }
);

// Portfolio API
export const portfolioApi = {
  getAll: () => api.get('/portfolios'),
  getById: (id) => api.get(`/portfolios/${id}`),
  create: (data) => api.post('/portfolios', data),
  update: (id, data) => api.put(`/portfolios/${id}`, data),
  delete: (id) => api.delete(`/portfolios/${id}`),
  refreshPrices: (id) => api.post(`/portfolios/${id}/refresh`),
};

// Scenario API
export const scenarioApi = {
  getAll: (category) => api.get('/scenarios', { params: { category } }),
  getById: (id) => api.get(`/scenarios/${id}`),
  create: (data) => api.post('/scenarios', data),
  update: (id, data) => api.put(`/scenarios/${id}`, data),
  delete: (id) => api.delete(`/scenarios/${id}`),
  getHistoricalEvents: () => api.get('/scenarios/historical-events'),
  seedPresets: () => api.post('/scenarios/seed-presets'),
};

// Stress Test API
export const stressTestApi = {
  run: (portfolioId, scenarioId) => api.post('/stress-tests/run', { portfolioId, scenarioId }),
  runBatch: (portfolioId, scenarioIds) => api.post('/stress-tests/run-batch', { portfolioId, scenarioIds }),
  getAll: (params) => api.get('/stress-tests', { params }),
  getById: (id) => api.get(`/stress-tests/${id}`),
  delete: (id) => api.delete(`/stress-tests/${id}`),
  compare: (resultIds) => api.post('/stress-tests/compare', { resultIds }),
};

// Report API
export const reportApi = {
  downloadPDF: (resultId) => api.get(`/reports/${resultId}/pdf`, { responseType: 'blob' }),
  downloadCSV: (resultId) => api.get(`/reports/${resultId}/csv`, { responseType: 'blob' }),
  getSummary: (resultId) => api.get(`/reports/${resultId}/summary`),
};

// Market Data API
export const marketDataApi = {
  getQuote: (symbol) => api.get(`/market-data/quote/${symbol}`),
  getMultipleQuotes: (symbols) => api.get('/market-data/quotes', { params: { symbols: symbols.join(',') } }),
  getHistorical: (symbol, period1, period2) => api.get(`/market-data/historical/${symbol}`, { params: { period1, period2 } }),
};

// ML API
export const mlApi = {
  optimize: (data) => api.post('/ml/optimize', data),
  predict: (data) => api.post('/ml/predict', data),
  regimes: (data) => api.post('/ml/regimes', data),
  factors: (data) => api.post('/ml/factors', data),
  volatility: (data) => api.post('/ml/volatility', data),
  health: () => api.get('/ml/health'),
};

export default api;
