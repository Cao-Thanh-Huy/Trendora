import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../components/Card';
import PredictionsTable from '../components/predictions/PredictionsTable';
import RollingAccuracyChart from '../components/predictions/RollingAccuracyChart';
import FinalSignalCard from '../components/dashboard/FinalSignalCard';
import { useLiveSignal } from '../hooks/useLiveSignal';

const LivePredictions = () => {
  const [history, setHistory] = useState([]);
  const [summaryStats, setSummaryStats] = useState({
    rolling_accuracy_7d: 0,
    total_trades: 0,
    net_profit_after_fee: 0
  });
  const { signal, isConnected } = useLiveSignal('/ws/live');

  useEffect(() => {
    const fetchHistory = () => {
      axios.get('/api/predictions/history')
        .then(res => {
          let data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
          
          const mappedData = data.map(d => ({
            ...d,
            actual: d.actual !== undefined ? d.actual : (d.direction || d.signal)
          }));
          setHistory(mappedData);
        })
        .catch(err => {
            console.error("Error fetching prediction history", err);
        });
    };

    const fetchSummary = () => {
      axios.get('/api/predictions/stats/summary')
        .then(res => {
          if (res.data) {
             setSummaryStats(res.data);
          }
        })
        .catch(err => {
            console.error("Error fetching summary stats", err);
            setSummaryStats({
                rolling_accuracy_7d: 0,
                total_trades: 0,
                net_profit_after_fee: 0
            });
        });
    };

    fetchHistory();
    fetchSummary();
    const interval = setInterval(() => {
        fetchHistory();
        fetchSummary();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6">
      {!isConnected && (
        <div className="bg-yellow-400 text-yellow-900 text-sm font-bold px-4 py-2 rounded-md mb-4 text-center sticky top-0 z-50 shadow-md animate-pulse flex items-center justify-center gap-2">
          <div className="w-2 h-2 bg-yellow-900 rounded-full animate-ping"></div>
          Reconnecting to live feed...
        </div>
      )}

      <div>
        <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Live Predictions History</h1>
        <p className="text-slate-500 text-sm mt-1">Real-time model predictions and accuracy tracking.</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Win Rate */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-slate-100 flex flex-col justify-center">
          <div className="text-slate-500 text-sm font-medium mb-1">Win Rate 7 Ngày</div>
          <div className={`text-3xl font-bold ${summaryStats.rolling_accuracy_7d >= 50 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {(summaryStats.rolling_accuracy_7d || 0).toFixed(1)}%
          </div>
        </div>

        {/* Total Trades */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-slate-100 flex flex-col justify-center">
          <div className="text-slate-500 text-sm font-medium mb-1">Total Trades</div>
          <div className="text-3xl font-bold text-slate-800">
            {summaryStats.total_trades || 0}
          </div>
        </div>

        {/* Net Profit */}
        <div className="bg-white rounded-xl shadow-sm p-6 border border-slate-100 flex flex-col justify-center">
          <div className="text-slate-500 text-sm font-medium mb-1">Net Profit (sau phí)</div>
          <div className={`text-3xl font-bold ${summaryStats.net_profit_after_fee >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {summaryStats.net_profit_after_fee >= 0 ? '+' : ''}{(summaryStats.net_profit_after_fee || 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
          </div>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <FinalSignalCard signal={signal} />
        </div>
        <div className="lg:col-span-2">
          <Card title="Rolling Accuracy" className="p-6 h-full">
            <div className="mb-2 text-sm text-slate-500">
              Model accuracy over different time windows (24h, 7d, 30d).
            </div>
            <RollingAccuracyChart />
          </Card>
        </div>
      </div>

      <Card className="overflow-hidden p-6">
        <PredictionsTable history={history} />
      </Card>
    </div>
  );
};

export default LivePredictions;

