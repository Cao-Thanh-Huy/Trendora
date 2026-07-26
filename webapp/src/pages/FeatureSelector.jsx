import React, { useState, useEffect } from 'react';
import Card from '../components/Card';
import StudyProgressCard from '../components/FeatureSelector/StudyProgressCard';
import FeatureSetTable from '../components/FeatureSelector/FeatureSetTable';
import VersionHistoryTable from '../components/FeatureSelector/VersionHistoryTable';
import LiveTrialsTable from '../components/FeatureSelector/LiveTrialsTable';
import { Play, Sparkles, AlertTriangle } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import { formatMetricKey, formatMetricValue, sortMetrics } from '../utils/formatters';

const API_BASE = 'http://localhost:8000/api';

const FeatureSelector = () => {
  const [progress, setProgress] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [isRunModalOpen, setIsRunModalOpen] = useState(false);

  const fetchData = async () => {
    try {
      const [progRes, verRes] = await Promise.all([
        fetch(`${API_BASE}/feature_selector/study_progress`),
        fetch(`${API_BASE}/feature_selector/versions`)
      ]);
      const progData = await progRes.json();
      const verData = await verRes.json();
      
      setProgress(progData);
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

  const handleRunSelector = async () => {
    setIsRunModalOpen(false);
    setRunning(true);
    try {
      const res = await fetch(`${API_BASE}/feature_selector/run`, { method: 'POST' });
      if (res.ok) {
        alert("Study started successfully. Check Jobs & Logs for details.");
        fetchData();
      } else {
        alert("Failed to start study.");
      }
    } catch (e) {
      alert("Error starting study.");
    } finally {
      setRunning(false);
    }
  };

  const handleRollback = async (version) => {
    try {
      const res = await fetch(`${API_BASE}/feature_selector/set_active_version/${version}`, { method: 'POST' });
      if (res.ok) {
        alert(`Successfully rolled back to v${version}`);
        fetchData();
      } else {
        alert("Failed to rollback.");
      }
    } catch (e) {
      alert("Error rolling back.");
    }
  };

  if (loading && !progress) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <p className="text-slate-500 animate-pulse">Loading Feature Selector...</p>
      </div>
    );
  }

  const activeVersion = versions.find(v => v.is_active);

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
          className={`flex items-center space-x-2 px-5 py-2.5 rounded-lg font-medium transition-all shadow-sm ${
            running 
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed dark:bg-slate-800' 
              : 'bg-blue-600 hover:bg-blue-700 text-white hover:shadow hover:-translate-y-0.5'
          }`}
        >
          {running ? (
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-400 border-t-transparent" />
          ) : (
            <Play className="w-4 h-4" />
          )}
          <span>{running ? "Starting Job..." : "Chạy Feature Selector ngay"}</span>
        </button>
      </div>

      <StudyProgressCard progress={progress} />
      
      <LiveTrialsTable trials={progress?.trials || []} />

      <Card title="Active Feature Set">
        {activeVersion ? (
          <div>
            <div className="mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-200 dark:bg-slate-800/50 dark:border-slate-700">
              <div className="flex items-center space-x-3">
                <span className="px-3 py-1 bg-green-100 text-green-700 border border-green-200 rounded-full text-sm font-semibold dark:bg-green-900/30 dark:text-green-400 dark:border-green-800">
                  v{activeVersion.version}
                </span>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Currently active for DataHub computation
                </span>
              </div>
              <div className="mt-2 sm:mt-0 text-sm text-slate-500 dark:text-slate-500">
                Created: {new Date(parseInt(activeVersion.version) * 1000).toLocaleString()}
              </div>
            </div>

            {/* Metrics Row */}
            <div className="mb-4">
              {!activeVersion.eval_score || Object.keys(activeVersion.eval_score).length === 0 ? (
                <div className="flex items-center space-x-2 text-yellow-600 dark:text-yellow-500 bg-yellow-50 dark:bg-yellow-900/20 px-3 py-2 rounded-lg border border-yellow-200 dark:border-yellow-800/30 w-max">
                  <AlertTriangle className="w-4 h-4" />
                  <span className="text-sm font-medium">No eval score data available</span>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {sortMetrics(activeVersion.eval_score).map(([key, val]) => (
                    <div key={key} className="flex flex-col bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-lg shadow-sm">
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{formatMetricKey(key)}</span>
                      <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{formatMetricValue(val)}</span>
                    </div>
                  ))}
                </div>
              )}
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

      <Card title="Version History">
        <VersionHistoryTable versions={versions} onRollback={handleRollback} />
      </Card>

      <ConfirmModal
        isOpen={isRunModalOpen}
        title="Start Optuna Study"
        message="Trigger new Optuna study? This might take a while to finish depending on your resources."
        onConfirm={handleRunSelector}
        onCancel={() => setIsRunModalOpen(false)}
        confirmText="Start Study"
        variant="primary"
      />
    </div>
  );
};

export default FeatureSelector;
