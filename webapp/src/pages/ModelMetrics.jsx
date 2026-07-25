import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import Card from '../components/Card';
import PromotionTimeline from '../components/promotions/PromotionTimeline';

const dummyMetricsData = [
  { name: 'LightGBM Alpha', sharpe: 1.8, accuracy: 0.65, drawdown: -0.1 },
  { name: 'XGBoost Beta', sharpe: 1.6, accuracy: 0.62, drawdown: -0.12 },
  { name: 'RandomForest V1', sharpe: 0.9, accuracy: 0.55, drawdown: -0.2 },
  { name: 'CatBoost Omega', sharpe: 1.9, accuracy: 0.68, drawdown: -0.08 },
  { name: 'SVM Classifier', sharpe: 1.4, accuracy: 0.58, drawdown: -0.15 },
];

const ModelMetrics = () => {
  const [metrics, setMetrics] = useState([]);
  const [sortConfig, setSortConfig] = useState({ key: 'sharpe', direction: 'desc' });

  useEffect(() => {
    // Attempt fetch, fallback to dummy
    axios.get('/api/metrics')
      .then(res => setMetrics(res.data?.length ? res.data : dummyMetricsData))
      .catch(() => setMetrics(dummyMetricsData));
  }, []);

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedMetrics = [...metrics].sort((a, b) => {
    if (a[sortConfig.key] < b[sortConfig.key]) {
      return sortConfig.direction === 'asc' ? -1 : 1;
    }
    if (a[sortConfig.key] > b[sortConfig.key]) {
      return sortConfig.direction === 'asc' ? 1 : -1;
    }
    return 0;
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">Model Metrics & Performance</h1>

      <Card title="Top Models Comparison">
        <div className="h-80 w-full mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={metrics}
              margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B'}} />
              <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748B'}} />
              <Tooltip 
                cursor={{fill: '#F1F5F9'}}
                contentStyle={{borderRadius: '12px', border: 'none', shadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}
              />
              <Legend wrapperStyle={{paddingTop: '20px'}} />
              <Bar dataKey="sharpe" name="Sharpe Ratio" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="accuracy" name="Accuracy" fill="#10B981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card title="Metrics Comparison Table">
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="p-3 text-slate-500 font-semibold cursor-pointer hover:bg-slate-50 transition" onClick={() => handleSort('name')}>Model Name {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}</th>
                <th className="p-3 text-slate-500 font-semibold cursor-pointer hover:bg-slate-50 transition" onClick={() => handleSort('sharpe')}>Sharpe {sortConfig.key === 'sharpe' && (sortConfig.direction === 'asc' ? '↑' : '↓')}</th>
                <th className="p-3 text-slate-500 font-semibold cursor-pointer hover:bg-slate-50 transition" onClick={() => handleSort('accuracy')}>Accuracy {sortConfig.key === 'accuracy' && (sortConfig.direction === 'asc' ? '↑' : '↓')}</th>
                <th className="p-3 text-slate-500 font-semibold cursor-pointer hover:bg-slate-50 transition" onClick={() => handleSort('drawdown')}>Max Drawdown {sortConfig.key === 'drawdown' && (sortConfig.direction === 'asc' ? '↑' : '↓')}</th>
              </tr>
            </thead>
            <tbody>
              {sortedMetrics.map((m, idx) => (
                <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 transition">
                  <td className="p-3 font-medium text-slate-700">{m.name}</td>
                  <td className="p-3 text-slate-600">{m.sharpe}</td>
                  <td className="p-3 text-slate-600">{(m.accuracy * 100).toFixed(1)}%</td>
                  <td className="p-3 text-slate-600">{(m.drawdown * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <PromotionTimeline title="Promotion Decision Timeline" />
    </div>
  );
};

export default ModelMetrics;
