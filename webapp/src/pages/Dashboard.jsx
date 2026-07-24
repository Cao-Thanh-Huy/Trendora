import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import Card from '../components/Card';

const Dashboard = () => {
  const [status, setStatus] = useState('loading');
  const [signal, setSignal] = useState(null);
  const [chartData, setChartData] = useState([]);

  useEffect(() => {
    // Pipeline status
    axios.get('/api/ping')
      .then(() => setStatus('connected'))
      .catch(() => setStatus('error'));

    // Fetch chart data initially
    axios.get('/api/data/raw-ohlcv')
      .then(res => {
        // Assume res.data is an array of { ts, close } etc.
        // Convert to recharts format if needed
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        setChartData(data.map(d => ({
          time: new Date(d.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          close: d.close
        })));
      })
      .catch(err => console.error("Error fetching chart data", err));

    // Poll for final signal
    const fetchSignal = () => {
      axios.get('/api/dashboard/final_signal')
        .then(res => {
          setSignal(res.data); // Expecting { direction, confidence, ... } or similar
        })
        .catch(err => console.error("Error fetching final signal", err));
    };

    fetchSignal();
    const interval = setInterval(fetchSignal, 5000);
    return () => clearInterval(interval);
  }, []);

  const getSignalBadge = (sig) => {
    if (!sig) return <span className="text-slate-400">Waiting for data...</span>;
    // Assuming sig.direction or sig.signal is 'UP', 'DOWN', 'FLAT'
    const direction = sig.direction || sig.signal || 'FLAT';
    
    if (direction === 'UP' || direction === 'BUY' || direction === 1) {
      return (
        <div className="px-6 py-3 bg-blue-100 text-blue-700 rounded-2xl text-xl font-bold border-2 border-blue-200 shadow-sm flex flex-col items-center">
          <span>UP 🚀</span>
          {sig.confidence && <span className="text-sm font-medium opacity-80">Conf: {(sig.confidence * 100).toFixed(1)}%</span>}
        </div>
      );
    }
    if (direction === 'DOWN' || direction === 'SELL' || direction === -1) {
      return (
        <div className="px-6 py-3 bg-red-100 text-red-700 rounded-2xl text-xl font-bold border-2 border-red-200 shadow-sm flex flex-col items-center">
          <span>DOWN 🔻</span>
          {sig.confidence && <span className="text-sm font-medium opacity-80">Conf: {(sig.confidence * 100).toFixed(1)}%</span>}
        </div>
      );
    }
    return (
      <div className="px-6 py-3 bg-yellow-100 text-yellow-700 rounded-2xl text-xl font-bold border-2 border-yellow-200 shadow-sm flex flex-col items-center">
        <span>FLAT ➖</span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card title="Current Signal" className="flex flex-col items-center justify-center min-h-[200px]">
          <div className="text-center w-full">
            <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">Latest Prediction</h3>
            {getSignalBadge(signal)}
            {signal?.timestamp && (
              <p className="mt-4 text-xs text-slate-400">
                Last updated: {new Date(signal.timestamp).toLocaleTimeString()}
              </p>
            )}
            {signal?.reasoning && (
              <p className="mt-2 text-sm text-slate-600 bg-slate-50 p-2 rounded-xl border border-slate-100">
                {signal.reasoning}
              </p>
            )}
          </div>
        </Card>

        <Card title="Pipeline Status" className="flex flex-col items-center justify-center min-h-[200px]">
          <div className="text-center">
            <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">Backend Connection</h3>
            <div className="inline-flex items-center justify-center p-4 rounded-2xl bg-slate-50 shadow-inner">
              {status === 'loading' && <span className="px-4 py-2 bg-yellow-100 text-yellow-700 rounded-xl text-lg font-bold">Loading...</span>}
              {status === 'connected' && <span className="px-4 py-2 bg-blue-100 text-blue-700 rounded-xl text-lg font-bold">Connected ✅</span>}
              {status === 'error' && <span className="px-4 py-2 bg-red-100 text-red-700 rounded-xl text-lg font-bold">Error ❌</span>}
            </div>
          </div>
        </Card>
      </div>

      <Card title="Price Action (Close)">
        <div className="h-[400px] w-full mt-4">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} tickMargin={10} />
                <YAxis domain={['auto', 'auto']} stroke="#94a3b8" fontSize={12} tickFormatter={(val) => `$${val}`} />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  labelStyle={{ fontWeight: 'bold', color: '#475569' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="close" 
                  stroke="#3b82f6" 
                  strokeWidth={3}
                  dot={false}
                  activeDot={{ r: 6, fill: '#3b82f6', stroke: '#fff', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-400 font-medium">
              Loading chart data...
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

export default Dashboard;

