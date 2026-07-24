import React, { useEffect, useState } from 'react';
import axios from 'axios';

const Dashboard = () => {
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    axios.get('/api/ping')
      .then(() => setStatus('connected'))
      .catch(() => setStatus('error'));
  }, []);

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-4">Dashboard</h1>
      <div className="flex items-center gap-2">
        <span className="font-semibold">Backend Status:</span>
        {status === 'loading' && <span className="px-2 py-1 bg-yellow-500 text-white rounded text-sm">Loading...</span>}
        {status === 'connected' && <span className="px-2 py-1 bg-green-500 text-white rounded text-sm">Connected</span>}
        {status === 'error' && <span className="px-2 py-1 bg-red-500 text-white rounded text-sm">Error</span>}
      </div>
    </div>
  );
};

export default Dashboard;
