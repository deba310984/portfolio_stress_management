require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const connectDB = require('./config/db');

const portfolioRoutes = require('./routes/portfolioRoutes');
const scenarioRoutes = require('./routes/scenarioRoutes');
const stressTestRoutes = require('./routes/stressTestRoutes');
const reportRoutes = require('./routes/reportRoutes');
const marketDataRoutes = require('./routes/marketDataRoutes');
const mlRoutes = require('./routes/mlRoutes');

const app = express();

// Connect to MongoDB
connectDB();

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/portfolios', portfolioRoutes);
app.use('/api/scenarios', scenarioRoutes);
app.use('/api/stress-tests', stressTestRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/market-data', marketDataRoutes);
app.use('/api/ml', mlRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: {
      message: err.message || 'Internal Server Error',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    }
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;


