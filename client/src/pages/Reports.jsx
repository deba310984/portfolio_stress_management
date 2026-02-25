import { useState, useEffect } from 'react';
import { stressTestApi, reportApi } from '../api';
import { Loading, EmptyState, Badge, formatCurrency, formatPercent, categoryLabel, severityColor } from '../components/common/Shared';
import { FileBarChart, Download, FileText } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Reports() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await stressTestApi.getAll({ status: 'completed' });
        setResults(res.data);
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const downloadPDF = async (id) => {
    try {
      const res = await reportApi.downloadPDF(id);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `stress-test-report-${id}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
      toast.success('PDF downloaded!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const downloadCSV = async (id) => {
    try {
      const res = await reportApi.downloadCSV(id);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `stress-test-results-${id}.csv`;
      link.click();
      window.URL.revokeObjectURL(url);
      toast.success('CSV downloaded!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <Loading />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">Download stress test reports in PDF or CSV format</p>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          icon={FileBarChart}
          title="No reports available"
          description="Run stress tests to generate downloadable reports"
        />
      ) : (
        <div className="table-container card">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Portfolio</th>
                <th>Scenario</th>
                <th>Category</th>
                <th>P&L</th>
                <th>P&L %</th>
                <th>Reports</th>
              </tr>
            </thead>
            <tbody>
              {results.map(r => (
                <tr key={r._id}>
                  <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td>{r.portfolio?.name || 'N/A'}</td>
                  <td style={{ fontWeight: 500 }}>{r.scenario?.name || 'N/A'}</td>
                  <td><Badge type="info">{categoryLabel(r.scenario?.category)}</Badge></td>
                  <td style={{ color: r.summary?.totalPnL >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                    {formatCurrency(r.summary?.totalPnL)}
                  </td>
                  <td style={{ color: r.summary?.totalPnLPercent >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                    {formatPercent(r.summary?.totalPnLPercent)}
                  </td>
                  <td>
                    <div className="btn-group">
                      <button className="btn btn-sm btn-primary" onClick={() => downloadPDF(r._id)}>
                        <Download /> PDF
                      </button>
                      <button className="btn btn-sm btn-secondary" onClick={() => downloadCSV(r._id)}>
                        <FileText /> CSV
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
