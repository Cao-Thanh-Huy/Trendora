import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../components/Card';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';

const AggregatorConfig = () => {
  const [config, setConfig] = useState(null);
  const [weights, setWeights] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const configRes = await axios.get('/api/aggregator/config').catch(() => ({ data: { method: 'Weighted Voting', lookback_days: 7 } }));
        const weightsRes = await axios.get('/api/aggregator/current_weights').catch(() => ({ 
          data: {
            data: [
              { model: 'XGBoost v1', weight: 0.35 },
              { model: 'LightGBM v2', weight: 0.45 },
              { model: 'CatBoost Base', weight: 0.20 },
            ]
          } 
        }));

        setConfig(configRes.data);
        setWeights(weightsRes.data.data || weightsRes.data);
      } catch (err) {
        console.error("Error fetching aggregator data", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899'];

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Aggregator Configuration</h1>
        <p className="text-slate-500 text-sm mt-1">Configure and view the model ensemble logic.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card title="Current Settings" className="lg:col-span-1 p-6">
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Aggregation Method</label>
              <div className="bg-slate-50 px-4 py-2.5 rounded-md border border-slate-200 text-slate-800 font-medium font-mono text-sm shadow-sm">
                {config?.method || 'N/A'}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Lookback Days</label>
              <div className="bg-slate-50 px-4 py-2.5 rounded-md border border-slate-200 text-slate-800 font-medium font-mono text-sm shadow-sm">
                {config?.lookback_days || 'N/A'}
              </div>
            </div>
          </div>
          
          <div className="mt-8 bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-100 rounded-xl p-5 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 2L2 7L12 12L22 7L12 2Z" />
                    <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
            </div>
            <p className="text-sm text-indigo-900 leading-relaxed font-medium relative z-10">
              <span className="font-bold block mb-1.5 text-indigo-700 flex items-center gap-1.5">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
                How it works
              </span>
              Weights are calculated based on historical Accuracy over the lookback window. Models without history receive equal base weight.
            </p>
          </div>
        </Card>

        <Card title="Current Model Weights" className="lg:col-span-2 p-6">
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={weights}
                margin={{ top: 10, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#e2e8f0" />
                <XAxis type="number" domain={[0, 1]} tickFormatter={(val) => `${(val * 100).toFixed(0)}%`} stroke="#94a3b8" fontSize={12} />
                <YAxis dataKey="model" type="category" width={110} stroke="#64748b" fontSize={13} fontWeight={600} />
                <Tooltip 
                  formatter={(value) => [`${(value * 100).toFixed(1)}%`, 'Weight']}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontWeight: 'bold', color: '#1e293b' }}
                  cursor={{fill: '#f8fafc'}}
                />
                <Bar dataKey="weight" radius={[0, 6, 6, 0]} barSize={36} animationDuration={1500}>
                  {weights.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default AggregatorConfig;
