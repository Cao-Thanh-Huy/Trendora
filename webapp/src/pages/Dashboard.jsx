import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../components/Card';

const Dashboard = () => {
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    axios.get('/api/ping')
      .then(() => setStatus('connected'))
      .catch(() => setStatus('error'));
  }, []);

  return (
    <Card title="Dashboard">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-slate-700">Backend Status:</span>
        {status === 'loading' && <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded-md text-sm font-medium border border-yellow-200">Loading...</span>}
        {status === 'connected' && <span className="px-2 py-1 bg-green-100 text-green-700 rounded-md text-sm font-medium border border-green-200">Connected</span>}
        {status === 'error' && <span className="px-2 py-1 bg-red-100 text-red-700 rounded-md text-sm font-medium border border-red-200">Error</span>}
      </div>
    </Card>
  );
};

export default Dashboard;
