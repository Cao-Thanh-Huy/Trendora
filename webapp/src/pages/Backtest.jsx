import React, { useState } from 'react';
import BacktestChart from '../components/backtest/BacktestChart';
import PromotionTimeline from '../components/promotions/PromotionTimeline';
import Card from '../components/Card';
import { Play, RotateCcw, Layers, Sliders } from 'lucide-react';

const Backtest = () => {
  const [selectedModel, setSelectedModel] = useState('lightgbm_alpha');
  const [initialCapital, setInitialCapital] = useState('10000');
  const [timeRange, setTimeRange] = useState('30d');
  const [feeRate, setFeeRate] = useState('0.05');

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Backtest & Strategy Simulation</h1>
          <p className="text-sm text-slate-500">
            Evaluate quantitative signal models against historical 1-minute market data (OKX VIP0 Taker Fee: 0.05%)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button 
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-sm font-semibold rounded-xl shadow-md transition-all cursor-pointer"
            onClick={() => alert(`Triggering manual backtest run for ${selectedModel}...`)}
          >
            <Play className="w-4 h-4 fill-white" />
            Run Backtest
          </button>
        </div>
      </div>

      {/* Primary Visual: Equity Curve & Drawdown Chart */}
      <BacktestChart modelId={selectedModel} onModelChange={setSelectedModel} />

      {/* Grid: Config Parameters + Model Promotion History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Simulation Parameters */}
        <div className="lg:col-span-1 space-y-6">
          <Card title="Simulation Parameters">
            <div className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Initial Capital (USDT)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold">$</span>
                  <input
                    type="number"
                    value={initialCapital}
                    onChange={(e) => setInitialCapital(e.target.value)}
                    className="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Time Range</label>
                <select
                  value={timeRange}
                  onChange={(e) => setTimeRange(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer"
                >
                  <option value="7d">Last 7 Days (1m candles)</option>
                  <option value="30d">Last 30 Days (Default)</option>
                  <option value="90d">Last 90 Days</option>
                  <option value="365d">Full Year</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Fee Rate (%)</label>
                <input
                  type="text"
                  value={feeRate}
                  onChange={(e) => setFeeRate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400 mt-1 block">OKX VIP0 standard taker fee: 0.05%</span>
              </div>

              <div className="pt-2 border-t border-slate-100 flex gap-2">
                <button
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition"
                  onClick={() => {
                    setInitialCapital('10000');
                    setTimeRange('30d');
                    setFeeRate('0.05');
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Defaults
                </button>
              </div>
            </div>
          </Card>
        </div>

        {/* Right Column: Model Promotion Log */}
        <div className="lg:col-span-2">
          <PromotionTimeline modelId={selectedModel} title={`Promotion Logs: ${selectedModel}`} />
        </div>
      </div>
    </div>
  );
};

export default Backtest;
