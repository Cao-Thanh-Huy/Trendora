import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../components/Card';

const LivePredictions = () => {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    const fetchHistory = () => {
      axios.get('/api/predictions/history')
        .then(res => {
          const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
          setHistory(data);
        })
        .catch(err => console.error("Error fetching prediction history", err));
    };

    fetchHistory();
    const interval = setInterval(fetchHistory, 5000);
    return () => clearInterval(interval);
  }, []);

  const getPredictionBadge = (direction) => {
    const dir = String(direction).toUpperCase();
    if (dir === 'UP' || dir === 'BUY' || dir === '1') {
      return <span className="px-3 py-1 bg-green-100 text-green-700 rounded-xl text-xs font-bold whitespace-nowrap">UP 🚀</span>;
    }
    if (dir === 'DOWN' || dir === 'SELL' || dir === '-1') {
      return <span className="px-3 py-1 bg-red-100 text-red-700 rounded-xl text-xs font-bold whitespace-nowrap">DOWN 🔻</span>;
    }
    return <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold whitespace-nowrap">FLAT ➖</span>;
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">Live Predictions History</h1>
      
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100">
                <th className="py-4 px-4 text-sm font-semibold text-slate-500 uppercase tracking-wider">Time</th>
                <th className="py-4 px-4 text-sm font-semibold text-slate-500 uppercase tracking-wider">Model</th>
                <th className="py-4 px-4 text-sm font-semibold text-slate-500 uppercase tracking-wider">Prediction</th>
                <th className="py-4 px-4 text-sm font-semibold text-slate-500 uppercase tracking-wider">Confidence</th>
                <th className="py-4 px-4 text-sm font-semibold text-slate-500 uppercase tracking-wider">Reasoning</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-slate-400 font-medium">
                    No prediction history available.
                  </td>
                </tr>
              ) : (
                history.map((row, idx) => (
                  <tr key={idx} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-4 text-sm text-slate-700">
                      {row.timestamp ? new Date(row.timestamp).toLocaleString() : 'N/A'}
                    </td>
                    <td className="py-4 px-4 text-sm font-medium text-slate-800">
                      {row.model_name || 'Ensemble'}
                    </td>
                    <td className="py-4 px-4">
                      {getPredictionBadge(row.direction || row.signal)}
                    </td>
                    <td className="py-4 px-4 text-sm text-slate-700">
                      {row.confidence ? `${(row.confidence * 100).toFixed(1)}%` : 'N/A'}
                    </td>
                    <td className="py-4 px-4 text-sm text-slate-500 truncate max-w-xs" title={row.reasoning || ''}>
                      {row.reasoning || 'N/A'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default LivePredictions;

