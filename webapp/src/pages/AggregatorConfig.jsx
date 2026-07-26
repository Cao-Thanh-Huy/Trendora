import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../components/Card';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell, PieChart, Pie, Legend } from 'recharts';

const AggregatorConfig = () => {
  const [config, setConfig] = useState(null);
  const [weights, setWeights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const configRes = await axios.get('/api/aggregator/config');
        setConfig(configRes.data);
        
        const weightsRes = await axios.get('/api/aggregator/current_weights');
        const wData = weightsRes.data.data || {};
        
        const weightsArray = Object.entries(wData).map(([model, weight]) => ({
          model,
          weight
        })).sort((a, b) => b.weight - a.weight);

        setWeights(weightsArray);
        setError(null);
      } catch (err) {
        console.error("Error fetching aggregator data", err);
        setError("Failed to load aggregator data from the server. Please check your backend.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#6366f1'];

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  // Find max weight for crown
  const maxWeight = weights.length > 0 ? Math.max(...weights.map(w => w.weight)) : 0;

  // Custom Tick for YAxis to show crown
  const CustomYAxisTick = (props) => {
    const { x, y, payload } = props;
    const modelData = weights.find(w => w.model === payload.value);
    const isTop = modelData && modelData.weight === maxWeight && weights.length > 0;
    
    return (
      <g transform={`translate(${x},${y})`}>
        <text x={0} y={0} dy={4} textAnchor="end" fill="#64748b" fontSize={12} fontWeight={600}>
          {payload.value} {isTop ? "👑" : ""}
        </text>
      </g>
    );
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Aggregator Configuration</h1>
        <p className="text-slate-500 text-sm mt-1">Configure and view the model ensemble logic.</p>
      </div>

      {error ? (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center">
          <svg className="w-5 h-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd"></path></svg>
          <span className="font-medium text-sm">{error}</span>
        </div>
      ) : weights.length === 0 ? (
        <div className="bg-slate-50 border border-slate-200 text-slate-600 px-6 py-12 rounded-xl text-center shadow-sm">
          <div className="mx-auto w-12 h-12 bg-slate-200 rounded-full flex items-center justify-center mb-4">
            <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
          </div>
          <h3 className="text-lg font-bold text-slate-800 mb-1">No Active Models Found</h3>
          <p className="text-sm">There are currently no models with weights assigned. Try promoting some models and rebuilding the ensemble.</p>
        </div>
      ) : (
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 h-80">
              {/* Bar Chart */}
              <div className="h-full w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={weights}
                    margin={{ top: 10, right: 30, left: 10, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#e2e8f0" />
                    <XAxis type="number" domain={[0, 1]} tickFormatter={(val) => `${(val * 100).toFixed(0)}%`} stroke="#94a3b8" fontSize={12} />
                    <YAxis dataKey="model" type="category" width={110} tick={<CustomYAxisTick />} />
                    <Tooltip 
                      formatter={(value) => [`${(value * 100).toFixed(1)}%`, 'Weight']}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontWeight: 'bold', color: '#1e293b' }}
                      cursor={{fill: '#f8fafc'}}
                    />
                    <Bar dataKey="weight" radius={[0, 6, 6, 0]} barSize={32} animationDuration={1000}>
                      {weights.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Pie Chart */}
              <div className="h-full w-full flex flex-col items-center justify-center relative">
                <h3 className="text-xs font-bold text-slate-400 absolute top-0 left-0 uppercase tracking-wider">Distribution</h3>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={weights}
                      dataKey="weight"
                      nameKey="model"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={2}
                      animationDuration={1000}
                    >
                      {weights.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value) => [`${(value * 100).toFixed(1)}%`, 'Weight']}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontWeight: 'bold', color: '#1e293b' }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: '500' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default AggregatorConfig;
