import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { TrendingUp, TrendingDown, DollarSign, Activity, Percent } from 'lucide-react';

const generateDummyEquityData = (modelId) => {
  const data = [];
  let baseEquity = 10000;
  let peakEquity = 10000;
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 30);

  const modelSeed = modelId ? modelId.length : 5;
  const volatility = 0.015 + (modelSeed % 3) * 0.005;
  const drift = 0.003 + (modelSeed % 2) * 0.002;

  for (let i = 0; i <= 30; i++) {
    const currentDate = new Date(startDate);
    currentDate.setDate(startDate.getDate() + i);
    const dateStr = currentDate.toISOString().split('T')[0];

    if (i > 0) {
      const changePercent = (Math.random() - 0.45) * volatility + drift;
      baseEquity = Math.max(8000, baseEquity * (1 + changePercent));
    }
    
    if (baseEquity > peakEquity) {
      peakEquity = baseEquity;
    }
    
    const drawdownPct = ((baseEquity - peakEquity) / peakEquity) * 100;

    data.push({
      timestamp: dateStr,
      equity: Math.round(baseEquity * 100) / 100,
      drawdown: Math.round(drawdownPct * 100) / 100
    });
  }
  return data;
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const equityVal = payload.find(p => p.dataKey === 'equity')?.value;
    const drawdownVal = payload.find(p => p.dataKey === 'drawdown')?.value;

    return (
      <div className="bg-slate-900/90 text-white p-3 rounded-xl shadow-xl border border-slate-700 backdrop-blur-md text-xs space-y-1">
        <p className="font-semibold text-slate-300 border-b border-slate-700 pb-1">{label}</p>
        {equityVal !== undefined && (
          <p className="text-emerald-400 font-medium flex items-center justify-between gap-4">
            <span>Equity:</span>
            <span className="font-bold">${equityVal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
          </p>
        )}
        {drawdownVal !== undefined && (
          <p className="text-rose-400 font-medium flex items-center justify-between gap-4">
            <span>Drawdown:</span>
            <span className="font-bold">{drawdownVal.toFixed(2)}%</span>
          </p>
        )}
      </div>
    );
  }
  return null;
};

const BacktestChart = ({ modelId = 'lightgbm_alpha', onModelChange }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedModel, setSelectedModel] = useState(modelId);
  const [availableModels, setAvailableModels] = useState([
    { id: 'lightgbm_alpha', name: 'LightGBM Alpha' },
    { id: 'xgboost_beta', name: 'XGBoost Beta' },
    { id: 'catboost_omega', name: 'CatBoost Omega' },
    { id: 'extratrees_delta', name: 'ExtraTrees Delta' }
  ]);

  useEffect(() => {
    setSelectedModel(modelId);
  }, [modelId]);

  useEffect(() => {
    // Try fetching models from API
    axios.get('/api/models')
      .then(res => {
        const fetched = res.data?.data || res.data;
        if (Array.isArray(fetched) && fetched.length > 0) {
          const formatted = fetched.map(m => ({
            id: m.model_id || m.id,
            name: m.name || m.id || m.model_id
          }));
          setAvailableModels(formatted);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    axios.get(`/api/backtest/equity?model_id=${selectedModel}`)
      .then(res => {
        const equityData = res.data?.data;
        if (Array.isArray(equityData) && equityData.length > 0) {
          // Format timestamps for display
          const formatted = equityData.map(item => ({
            timestamp: typeof item.timestamp === 'string' 
              ? item.timestamp.split('T')[0] 
              : item.timestamp,
            equity: Number(item.equity),
            drawdown: Number(item.drawdown) > 0 ? -Number(item.drawdown) : Number(item.drawdown)
          }));
          setData(formatted);
        } else {
          setData(generateDummyEquityData(selectedModel));
        }
      })
      .catch(() => {
        setData(generateDummyEquityData(selectedModel));
      })
      .finally(() => {
        setLoading(false);
      });
  }, [selectedModel]);

  const handleModelSelect = (e) => {
    const newModel = e.target.value;
    setSelectedModel(newModel);
    if (onModelChange) {
      onModelChange(newModel);
    }
  };

  // Calculations for summary stats
  const initialEquity = data.length > 0 ? data[0].equity : 10000;
  const currentEquity = data.length > 0 ? data[data.length - 1].equity : 10000;
  const totalReturn = initialEquity > 0 ? ((currentEquity - initialEquity) / initialEquity) * 100 : 0;
  const maxDrawdown = data.length > 0 
    ? Math.min(...data.map(d => d.drawdown)) 
    : 0;

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/70 backdrop-blur-md p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Equity Curve & Drawdown Analysis</h2>
          <p className="text-xs text-slate-500">Historical performance simulation (10,000 USDT initial capital)</p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="model-select" className="text-xs font-semibold text-slate-600">
            Model:
          </label>
          <select
            id="model-select"
            value={selectedModel}
            onChange={handleModelSelect}
            className="px-3 py-1.5 bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all cursor-pointer"
          >
            {availableModels.map(m => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Current Equity</p>
            <p className="text-lg font-bold text-slate-800">${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            totalReturn >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
          }`}>
            {totalReturn >= 0 ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Return</p>
            <p className={`text-lg font-bold ${totalReturn >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
              {totalReturn >= 0 ? '+' : ''}{totalReturn.toFixed(2)}%
            </p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <Percent className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Max Drawdown</p>
            <p className="text-lg font-bold text-rose-600">{maxDrawdown.toFixed(2)}%</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Data Points</p>
            <p className="text-lg font-bold text-slate-800">{data.length} candles</p>
          </div>
        </div>
      </div>

      {/* Composed Chart */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        {loading ? (
          <div className="h-80 flex items-center justify-center text-slate-400">
            <span className="animate-pulse">Loading equity curve data...</span>
          </div>
        ) : (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="drawdownGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis 
                  dataKey="timestamp" 
                  tickLine={false} 
                  axisLine={{ stroke: '#CBD5E1' }} 
                  tick={{ fill: '#64748B', fontSize: 11 }}
                />
                <YAxis 
                  yAxisId="equity" 
                  orientation="left" 
                  domain={['auto', 'auto']}
                  tickLine={false} 
                  axisLine={{ stroke: '#CBD5E1' }}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  tickFormatter={(val) => `$${(val / 1000).toFixed(1)}k`}
                />
                <YAxis 
                  yAxisId="drawdown" 
                  orientation="right" 
                  domain={[-30, 0]}
                  tickLine={false} 
                  axisLine={{ stroke: '#CBD5E1' }}
                  tick={{ fill: '#F87171', fontSize: 11 }}
                  tickFormatter={(val) => `${val}%`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend 
                  verticalAlign="top" 
                  height={36}
                  wrapperStyle={{ paddingTop: '0px', fontSize: '12px' }} 
                />
                <Area 
                  yAxisId="drawdown" 
                  type="monotone" 
                  dataKey="drawdown" 
                  name="Drawdown (%)" 
                  fill="url(#drawdownGradient)" 
                  stroke="#EF4444" 
                  strokeWidth={1.5}
                />
                <Line 
                  yAxisId="equity" 
                  type="monotone" 
                  dataKey="equity" 
                  name="Equity (USDT)" 
                  stroke="#10B981" 
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 6, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};

export default BacktestChart;
