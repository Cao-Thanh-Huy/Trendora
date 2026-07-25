import React from 'react';
import Card from '../Card';
import { Activity, Target } from 'lucide-react';

const StudyProgressCard = ({ progress }) => {
  return (
    <Card title="Study Progress">
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-100 dark:border-slate-700 flex items-center space-x-4">
          <div className="bg-blue-100 dark:bg-blue-900/30 p-3 rounded-lg flex items-center justify-center">
            <Activity className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Total Trials</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">
              {progress ? progress.n_trials : '-'}
            </p>
          </div>
        </div>
        
        <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-100 dark:border-slate-700 flex items-center space-x-4">
          <div className="bg-green-100 dark:bg-green-900/30 p-3 rounded-lg flex items-center justify-center">
            <Target className="w-6 h-6 text-green-600 dark:text-green-400" />
          </div>
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Best Score</p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">
              {progress && progress.best_value !== null ? progress.best_value.toFixed(4) : '-'}
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default StudyProgressCard;
