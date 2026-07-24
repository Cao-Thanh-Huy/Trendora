import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Card from '../components/Card';

const DataHub = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [featureName, setFeatureName] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get('/api/data/raw-ohlcv');
        const responseData = response.data.data || response.data;
        setData(Array.isArray(responseData) ? responseData : []);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleAddFeature = async (e) => {
    e.preventDefault();
    if (!featureName.trim()) return;
    try {
      await axios.post('/api/features/experimental', { feature_name: featureName });
      alert('Đã gửi yêu cầu thêm tính năng thành công!');
      setFeatureName('');
    } catch (error) {
      console.error('Error adding feature:', error);
      alert('Lỗi: ' + (error.response?.data?.detail || error.message));
    }
  };

  return (
    <div className="space-y-6">
      <Card title="Tính năng Thử nghiệm">
        <form onSubmit={handleAddFeature} className="flex gap-4 items-center">
          <input
            type="text"
            value={featureName}
            onChange={(e) => setFeatureName(e.target.value)}
            placeholder="Ví dụ: RSI_21"
            className="border border-slate-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 transition-colors"
          >
            Submit
          </button>
        </form>
      </Card>

      <Card title="DataHub">
        {loading ? (
          <p className="text-slate-600">Đang tải...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Thời gian (ts)</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Open</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">High</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Low</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Close</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Volume</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">RSI(14)</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">EMA(20)</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Direction</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Pct Change</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {Array.isArray(data) && data.map((row, index) => (
                  <tr key={row.ts || index}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{new Date(row.ts).toLocaleString()}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{row.open}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{row.high}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{row.low}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{row.close}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{row.volume}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{row.rsi_14 ?? '-'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{row.ema_20 ?? '-'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className={row.direction === 'up' ? 'text-green-600 font-semibold' : row.direction === 'down' ? 'text-red-600 font-semibold' : 'text-slate-900'}>
                        {row.direction ?? '-'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{row.pct_change ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default DataHub;
