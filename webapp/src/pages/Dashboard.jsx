import React, { useEffect, useState } from 'react';
import axios from 'axios';
import FinalSignalCard from '../components/dashboard/FinalSignalCard';
import QuickStats from '../components/dashboard/QuickStats';
import PipelineStatusWidget from '../components/dashboard/PipelineStatusWidget';
import PriceChart from '../components/dashboard/PriceChart';
import CurrentPositionWidget from '../components/dashboard/CurrentPositionWidget';
import { useLiveSignal } from '../hooks/useLiveSignal';

const Dashboard = () => {
  const [status, setStatus] = useState('loading');
  const [chartData, setChartData] = useState([]);
  
  // Use our new hook for live WebSocket signal
  const { signal, isConnected } = useLiveSignal('/ws/live');

  useEffect(() => {
    // Pipeline status (simple ping for now)
    axios.get('/api/ping')
      .then(() => setStatus('connected'))
      .catch(() => setStatus('error'));

    // Fetch chart data initially
    axios.get('/api/datahub/tables/raw_ohlcv_m1')
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        // Reverse if it's descending so chart plots from left to right (oldest to newest)
        // Usually raw_ohlcv is descending (newest first)
        const sortedData = [...data].reverse();
        setChartData(sortedData);
      })
      .catch(err => console.error("Error fetching chart data", err));

    // Note: We don't need the polling interval here anymore 
    // because useLiveSignal handles real-time updates via WebSocket.
  }, []);

  return (
    <div className="space-y-6 max-w-7xl mx-auto relative">
      {/* Reconnecting Banner */}
      {!isConnected && (
        <div className="bg-yellow-400 text-yellow-900 text-sm font-bold px-4 py-2 rounded-md mb-4 text-center sticky top-0 z-50 shadow-md animate-pulse flex items-center justify-center gap-2">
          <div className="w-2 h-2 bg-yellow-900 rounded-full animate-ping"></div>
          Reconnecting...
        </div>
      )}

      {/* Top Row: Signal, Position, and Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <FinalSignalCard signal={signal} />
        </div>
        <div className="lg:col-span-1">
          <CurrentPositionWidget />
        </div>
        <div className="lg:col-span-2">
          <QuickStats />
        </div>
      </div>

      {/* Middle Row: Price Chart */}
      <div className="w-full">
        <PriceChart data={chartData} />
      </div>

      {/* Bottom Row: Pipeline Status */}
      <div className="w-full">
        <PipelineStatusWidget status={status} />
      </div>
    </div>
  );
};

export default Dashboard;
