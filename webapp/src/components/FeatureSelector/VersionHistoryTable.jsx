import React, { useState } from 'react';
import { Clock, CheckCircle2, RotateCcw, AlertTriangle } from 'lucide-react';
import ConfirmModal from '../ConfirmModal';
import { formatMetricKey, formatMetricValue, sortMetrics } from '../../utils/formatters';

const VersionHistoryTable = ({ versions, onRollback }) => {
  const [rollbackVersion, setRollbackVersion] = useState(null);

  if (!versions || versions.length === 0) {
    return (
      <div className="py-8 text-center text-slate-500 italic">
        <Clock className="w-8 h-8 mx-auto mb-2 text-slate-400" />
        <p>No version history available yet.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          <tr>
            <th className="px-4 py-3 font-medium">Version ID</th>
            <th className="px-4 py-3 font-medium">Timestamp</th>
            <th className="px-4 py-3 font-medium">Features Count</th>
            <th className="px-4 py-3 font-medium">Eval Score</th>
            <th className="px-4 py-3 font-medium text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
          {versions.map((ver) => {
            const date = new Date(parseInt(ver.version) * 1000).toLocaleString();
            return (
              <tr 
                key={ver.version} 
                className={`transition-colors ${ver.is_active ? "bg-blue-50/50 dark:bg-blue-900/10" : "hover:bg-slate-50/50 dark:hover:bg-slate-800/50"}`}
              >
                <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100 flex items-center space-x-2">
                  <span>v{ver.version}</span>
                  {ver.is_active && (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Active</span>
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                  {date}
                </td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                  <span className="font-medium text-slate-900 dark:text-slate-200">{ver.features ? ver.features.length : 0}</span> features
                </td>
                <td className="px-4 py-3 text-sm">
                  {!ver.eval_score || Object.keys(ver.eval_score).length === 0 ? (
                    <div className="flex items-center text-yellow-600 dark:text-yellow-500" title="Missing data">
                      <AlertTriangle className="w-4 h-4 mr-1" />
                      <span>N/A</span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-600 dark:text-slate-400">
                      {sortMetrics(ver.eval_score).map(([key, val]) => (
                        <span key={key}>
                          <span className="font-medium text-slate-700 dark:text-slate-300">{formatMetricKey(key)}:</span> {formatMetricValue(val)}
                        </span>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {!ver.is_active && (
                    <button
                      onClick={() => setRollbackVersion(ver.version)}
                      className="inline-flex items-center space-x-1.5 text-xs font-medium text-slate-600 hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-200 dark:bg-slate-800 dark:hover:bg-blue-900/30 dark:border-slate-700 px-3 py-1.5 rounded-lg transition-all shadow-sm"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Rollback</span>
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <ConfirmModal
        isOpen={rollbackVersion !== null}
        title="Confirm Rollback"
        message={`Are you sure you want to rollback to v${rollbackVersion}? This will affect future feature computations.`}
        onConfirm={() => {
          onRollback(rollbackVersion);
          setRollbackVersion(null);
        }}
        onCancel={() => setRollbackVersion(null)}
        confirmText="Rollback"
        variant="danger"
      />
    </div>
  );
};

export default VersionHistoryTable;
