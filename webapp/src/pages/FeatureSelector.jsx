import React, { useState, useEffect } from 'react';
import Card from '../components/Card';
import FeatureSetTable from '../components/FeatureSelector/FeatureSetTable';
import VersionHistoryTable from '../components/FeatureSelector/VersionHistoryTable';
import StudiesHistoryTable from '../components/FeatureSelector/StudiesHistoryTable';
import { Play, Sparkles, AlertTriangle, Layers, Activity, CheckCircle2, History } from 'lucide-react';
import RunStudyModal from '../components/FeatureSelector/RunStudyModal';
import Toast from '../components/Toast';
import { formatMetricKey, formatMetricValue, sortMetrics } from '../utils/formatters';

const API_BASE = 'http://localhost:8000/api';

const FeatureSelector = () => {
  const [studies, setStudies] = useState([]);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [isRunModalOpen, setIsRunModalOpen] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' or 'versions'

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };

  const fetchData = async () => {
    try {
      const [studiesRes, verRes] = await Promise.all([
        fetch(`${API_BASE}/feature_selector/studies`),
        fetch(`${API_BASE}/feature_selector/versions`)
      ]);
      const studiesData = await studiesRes.json();
      const verData = await verRes.json();
      
      setStudies(studiesData.data || []);
      setVersions(verData.data || []);
    } catch (err) {
      console.error("Failed to fetch feature selector data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000); // Poll every 5 seconds
    return () => clearInterval(interval);
  }, []);

  const handleRunSelector = async (params) => {
    setIsRunModalOpen(false);
    setRunning(true);
    try {
      const res = await fetch(`${API_BASE}/feature_selector/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      if (res.ok) {
        showToast("Study started successfully. Check Jobs & Logs for details.", "success");
        fetchData();
      } else {
        showToast("Failed to start study.", "error");
      }
    } catch (e) {
      showToast("Error starting study.", "error");
    } finally {
      setRunning(false);
    }
  };

  const handleRollback = async (version) => {
    try {
      const res = await fetch(`${API_BASE}/feature_selector/set_active_version/${version}`, { method: 'POST' });
      if (res.ok) {
        showToast(`Successfully rolled back to v${version}`, "success");
        fetchData();
      } else {
        showToast("Failed to rollback.", "error");
      }
    } catch (e) {
      showToast("Error rolling back.", "error");
    }
  };

  if (loading && studies.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <p className="text-slate-500 animate-pulse">Loading Feature Selector...</p>
      </div>
    );
  }

  const activeVersion = versions.find(v => v.is_active);
  const totalStudies = studies.length;
  const runningStudies = studies.filter(s => s.status === 'running').length;
  
  let bestAccuracy = 0;
  if (activeVersion && activeVersion.eval_score) {
      bestAccuracy = activeVersion.eval_score.accuracy || 0;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Sparkles className="w-6 h-6 text-blue-500" />
            <span>Feature Selector</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Optimize and manage feature sets automatically using Optuna.
          </p>
        </div>
        <button
          onClick={() => setIsRunModalOpen(true)}
          disabled={running}
          className={`flex items-center space-x-2 px-5 py-2.5 rounded-lg font-medium transition-all shadow-md ${
            running 
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed dark:bg-slate-800' 
              : 'bg-blue-600 hover:bg-blue-700 text-white hover:shadow-lg hover:-translate-y-0.5'
          }`}
        >
          {running ? (
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-400 border-t-transparent" />
          ) : (
            <Play className="w-4 h-4 fill-current" />
          )}
          <span>{running ? "Starting Job..." : "Chạy Feature Selector ngay"}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 bg-slate-100/50 dark:bg-slate-800/30 p-1 rounded-xl w-max">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'overview' 
              ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-sm' 
              : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Tổng quan & Studies</span>
        </button>
        <button
          onClick={() => setActiveTab('versions')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeTab === 'versions' 
              ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-sm' 
              : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-700/50'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Lịch sử Phiên bản</span>
        </button>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-300">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
             <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm flex items-center space-x-4">
                <div className="w-12 h-12 bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400 rounded-full flex items-center justify-center shrink-0">
                   <Layers className="w-6 h-6" />
                </div>
                <div>
                   <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Phiên bản Active</p>
                   <p className="text-xl font-bold text-slate-900 dark:text-white">
                      {activeVersion ? `v${activeVersion.version}` : 'None'}
                   </p>
                </div>
             </div>
             
             <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm flex items-center space-x-4">
                <div className="w-12 h-12 bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 rounded-full flex items-center justify-center shrink-0">
                   <Activity className="w-6 h-6" />
                </div>
                <div>
                   <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Best Proxy Accuracy</p>
                   <p className="text-xl font-bold text-slate-900 dark:text-white">
                      {activeVersion ? (bestAccuracy * 100).toFixed(2) + '%' : '--'}
                   </p>
                </div>
             </div>
             
             <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-xl shadow-sm flex items-center space-x-4">
                <div className="w-12 h-12 bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400 rounded-full flex items-center justify-center shrink-0">
                   <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                   <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Trạng thái hệ thống</p>
                   <div className="flex items-center space-x-2">
                     <p className="text-xl font-bold text-slate-900 dark:text-white">
                        {runningStudies > 0 ? 'Đang Tối ưu' : 'Idle'}
                     </p>
                     {runningStudies > 0 && (
                        <span className="flex h-3 w-3 relative">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-purple-500"></span>
                        </span>
                     )}
                   </div>
                </div>
             </div>
          </div>

          <Card title="Active Feature Set">
            {activeVersion ? (
              <div>
                <div className="mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-200 dark:bg-slate-800/50 dark:border-slate-700">
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center space-x-3">
                      <span className="px-3 py-1 bg-green-100 text-green-700 border border-green-200 rounded-full text-sm font-semibold dark:bg-green-900/30 dark:text-green-400 dark:border-green-800 shadow-sm">
                        v{activeVersion.version}
                      </span>
                      {activeVersion.eval_score && activeVersion.eval_score.accuracy && (
                        <span className="px-3 py-1 bg-blue-100 text-blue-700 border border-blue-200 rounded-full text-sm font-semibold dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800 shadow-sm">
                           Acc: {(activeVersion.eval_score.accuracy * 100).toFixed(2)}%
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500 italic flex items-center space-x-1 mt-2">
                       <Sparkles className="w-3.5 h-3.5" />
                       <span>Phiên bản này được tự động chọn do có điểm Eval tốt nhất và ít độ phức tạp nhất (Ockham's Razor).</span>
                    </p>
                  </div>
                  <div className="mt-4 sm:mt-0 text-sm text-slate-500 dark:text-slate-500">
                    Created: {new Date(parseInt(activeVersion.version) * 1000).toLocaleString()}
                  </div>
                </div>

                <FeatureSetTable features={activeVersion.features} />
              </div>
            ) : (
              <div className="p-8 text-center text-slate-500 border border-dashed border-slate-300 rounded-xl dark:border-slate-700">
                <Sparkles className="w-8 h-8 mx-auto mb-3 text-slate-400" />
                <p className="font-medium text-slate-700 dark:text-slate-300">No active feature set found.</p>
                <p className="text-sm mt-1">Run the Feature Selector to generate and optimize one automatically.</p>
              </div>
            )}
          </Card>

          <StudiesHistoryTable studies={studies} onRefresh={fetchData} limit={5} />
        </div>
      )}

      {activeTab === 'versions' && (
        <div className="animate-in slide-in-from-bottom-2 duration-300">
           <Card title="Tất cả các phiên bản (Version History)">
             <VersionHistoryTable versions={versions} onRollback={handleRollback} />
           </Card>
        </div>
      )}

      <RunStudyModal
        isOpen={isRunModalOpen}
        onClose={() => setIsRunModalOpen(false)}
        onRun={handleRunSelector}
        showToast={showToast}
      />

      <Toast 
        message={toast.message} 
        type={toast.type} 
        visible={toast.show} 
        onClose={() => setToast(prev => ({ ...prev, show: false }))} 
      />
    </div>
  );
};

export default FeatureSelector;
