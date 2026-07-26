import React from 'react';
import Card from '../Card';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';

const LiveTrialsTable = ({ trials }) => {
  if (!trials || trials.length === 0) {
    return (
      <Card title="Live Optuna Trials">
        <div className="p-8 text-center text-slate-500 border border-dashed border-slate-300 rounded-xl dark:border-slate-700">
          <p className="font-medium text-slate-700 dark:text-slate-300">No trials found.</p>
          <p className="text-sm mt-1">Start a study to see live trial progress.</p>
        </div>
      </Card>
    );
  }

  const getStateBadge = (state) => {
    switch (state) {
      case 'RUNNING':
        return (
          <span className="flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 border border-yellow-200">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>Running</span>
          </span>
        );
      case 'COMPLETE':
        return (
          <span className="flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200">
            <CheckCircle2 className="w-3 h-3" />
            <span>Complete</span>
          </span>
        );
      case 'FAIL':
      case 'PRUNED':
        return (
          <span className="flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-200">
            <XCircle className="w-3 h-3" />
            <span>{state === 'PRUNED' ? 'Failed' : 'Failed'}</span>
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
            {state}
          </span>
        );
    }
  };

  return (
    <Card title="Live Optuna Trials">
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
          <thead className="bg-slate-50 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Trial</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">State</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Value</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Params</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Start Time</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">End Time</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200 dark:bg-slate-900 dark:divide-slate-700">
            {trials.map((trial) => (
              <tr key={trial.number} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-slate-900 dark:text-slate-100">
                  #{trial.number}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {getStateBadge(trial.state)}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-600 dark:text-slate-400">
                  {trial.value !== null ? trial.value.toFixed(4) : '-'}
                </td>
                <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 max-w-xs truncate" title={typeof trial.params === 'string' ? trial.params : JSON.stringify(trial.params)}>
                  {(() => {
                    try {
                      const p = typeof trial.params === 'string' ? JSON.parse(trial.params) : trial.params;
                      return JSON.stringify(p);
                    } catch (e) {
                      return trial.params;
                    }
                  })()}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">
                  {trial.datetime_start ? new Date(trial.datetime_start).toLocaleTimeString() : '-'}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-slate-500">
                  {trial.datetime_complete ? new Date(trial.datetime_complete).toLocaleTimeString() : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

export default LiveTrialsTable;
