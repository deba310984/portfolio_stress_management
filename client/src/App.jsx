import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Sidebar from './components/common/Sidebar';
import Dashboard from './pages/Dashboard';
import Portfolios from './pages/Portfolios';
import PortfolioDetail from './pages/PortfolioDetail';
import Scenarios from './pages/Scenarios';
import StressTests from './pages/StressTests';
import StressTestDetail from './pages/StressTestDetail';
import Reports from './pages/Reports';
import MLInsights from './pages/MLInsights';
import './index.css';

function App() {
  return (
    <Router>
      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: '#1e293b', color: '#f1f5f9', border: '1px solid #334155' },
          duration: 4000,
        }}
      />
      <div className="app-layout">
        <Sidebar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/portfolios" element={<Portfolios />} />
            <Route path="/portfolios/:id" element={<PortfolioDetail />} />
            <Route path="/scenarios" element={<Scenarios />} />
            <Route path="/stress-tests" element={<StressTests />} />
            <Route path="/stress-tests/:id" element={<StressTestDetail />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/ml-insights" element={<MLInsights />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
