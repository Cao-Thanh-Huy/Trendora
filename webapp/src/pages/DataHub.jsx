import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Card from '../components/Card';

const DataHub = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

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

  return (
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};

export default DataHub;
