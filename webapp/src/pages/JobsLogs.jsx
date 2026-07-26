import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Card from '../components/Card';

const JobsLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [message, setMessage] = useState('');
  const [health, setHealth] = useState({ database: 'loading', okx_api: 'loading' });

  const fetchHealth = async () => {
    try {
      const response = await axios.get('/api/health');
      setHealth(response.data);
    } catch (error) {
      console.error('Error fetching health:', error);
      setHealth({ database: 'error', okx_api: 'error' });
    }
  };

  const fetchLogs = async () => {
    try {
      const response = await axios.get('/api/jobs/logs');
      const responseData = response.data.data || response.data;
      setLogs(Array.isArray(responseData) ? responseData : []);
    } catch (error) {
      console.error('Error fetching logs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
    fetchHealth();
  }, []);

  const triggerJob = async () => {
    setTriggering(true);
    setMessage('');
    try {
      await axios.post('/api/jobs/trigger/okx-ingest');
      setMessage('Triggered OKX Ingest Job successfully!');
      
      // Poll a few times to get the new logs
      let count = 0;
      const interval = setInterval(() => {
        fetchLogs();
        count++;
        if (count >= 3) {
          clearInterval(interval);
        }
      }, 2000);
      
    } catch (error) {
      console.error('Error triggering job:', error);
      setMessage('Failed to trigger job.');
    } finally {
      setTriggering(false);
    }
  };

  const getStatusBadge = (status) => {
    // "thành công thì xanh, lỗi thì đỏ" -> rule 8
    const statusLower = String(status).toLowerCase();
    if (statusLower === 'error' || statusLower === 'failed' || statusLower === 'lỗi') {
      return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-red-100 text-red-800">Lỗi</span>;
    }
    return <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">Thành công</span>;
  };

  return (
    <div className="space-y-6">
      {/* System Health Panel */}
      <Card title="System Health">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-4 rounded shadow border border-slate-200 flex items-center justify-between">
            <span className="font-semibold text-slate-700">Database Status</span>
            {health.database === 'loading' ? (
              <span className="text-slate-500">Checking...</span>
            ) : health.database === 'ok' ? (
              <span className="px-3 py-1 rounded-full bg-green-100 text-green-800 text-sm font-bold">Healthy</span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-red-100 text-red-800 text-sm font-bold">Error</span>
            )}
          </div>
          <div className="bg-white p-4 rounded shadow border border-slate-200 flex items-center justify-between">
            <span className="font-semibold text-slate-700">OKX API Status</span>
            {health.okx_api === 'loading' ? (
              <span className="text-slate-500">Checking...</span>
            ) : health.okx_api === 'ok' ? (
              <span className="px-3 py-1 rounded-full bg-green-100 text-green-800 text-sm font-bold">Healthy</span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-red-100 text-red-800 text-sm font-bold">Error</span>
            )}
          </div>
        </div>
      </Card>

      <Card title="Jobs & Logs">
        <div className="mb-4">
          <button
            onClick={triggerJob}
            disabled={triggering}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded disabled:opacity-50"
          >
            {triggering ? 'Processing...' : 'Trigger OKX Ingest Job'}
          </button>
          <button
            onClick={fetchLogs}
            disabled={loading}
            className="ml-4 bg-slate-600 hover:bg-slate-700 text-white font-bold py-2 px-4 rounded disabled:opacity-50"
          >
            {loading ? 'Processing...' : 'Refresh Logs'}
          </button>
          {message && <span className="ml-4 text-sm text-slate-700">{message}</span>}
        </div>

      {loading ? (
        <p className="text-slate-600">Đang tải...</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Job Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Start</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">End</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Message</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-200">
              {Array.isArray(logs) && logs.map((log, index) => {
                let displayMsg = log.message;
                if (typeof displayMsg === 'object' && displayMsg !== null) {
                  displayMsg = displayMsg.summary || displayMsg.error || 'Chi tiết xem console';
                }
                return (
                <tr key={log.id || index}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{log.job_name || log.jobName}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{log.start ? new Date(log.start).toLocaleString() : ''}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{log.end ? new Date(log.end).toLocaleString() : ''}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">
                    {getStatusBadge(log.status)}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-900">
                    <div className="max-w-xs truncate" title={typeof displayMsg === 'string' ? displayMsg : 'Log info'}>
                      {typeof displayMsg === 'string' ? displayMsg : String(displayMsg)}
                    </div>
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
        </div>
      )}
      </Card>
    </div>
  );
};

export default JobsLogs;
