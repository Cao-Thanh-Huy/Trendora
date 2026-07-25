import React from 'react';
import { Link } from 'react-router-dom';
import Card from '../Card';

import { Loader2, Activity } from 'lucide-react';

export const getStatusBadgeStyle = (status, isPromoted) => {
  const s = (status || (isPromoted ? 'ACTIVE' : 'STANDBY')).toUpperCase();
  switch (s) {
    case 'ACTIVE':
    case 'PROMOTED':
    case 'SUCCESS':
      return {
        label: s,
        bgClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        dotClass: 'bg-emerald-500',
      };
    case 'RETIRED':
    case 'REJECTED':
    case 'FAILED':
      return {
        label: s,
        bgClass: 'bg-rose-100 text-rose-800 border-rose-300',
        dotClass: 'bg-rose-500',
      };
    case 'TRAINING':
    case 'WARNING':
    case 'SHADOW':
    case 'RUNNING':
    case 'STANDBY':
      return {
        label: s,
        bgClass: 'bg-amber-100 text-amber-800 border-amber-300',
        dotClass: 'bg-amber-500',
      };
    default:
      return {
        label: s,
        bgClass: 'bg-slate-100 text-slate-700 border-slate-300',
        dotClass: 'bg-slate-500',
      };
  }
};

const ModelCard = ({ model }) => {
  const algoId = model.algorithm_prefix;
  const prettyName = model.pretty_name;
  const activeModel = model.active_model;
  const isTraining = model.is_training;
  const latestRun = model.latest_run;

  const displayModel = activeModel || latestRun;
  const status = isTraining ? 'TRAINING' : (displayModel ? displayModel.status : 'NO_RUNS');
  
  const statusInfo = getStatusBadgeStyle(status, displayModel?.is_promoted);
  
  let versionText = 'N/A';
  if (displayModel && displayModel.id) {
    const parts = displayModel.id.split('_');
    if (parts.length > 1) {
      versionText = parts[parts.length - 1];
    } else {
      versionText = displayModel.id;
    }
  }

  let metricText = 'N/A';
  if (displayModel && displayModel.metrics_json) {
    try {
      const parsed = typeof displayModel.metrics_json === 'string' ? JSON.parse(displayModel.metrics_json) : displayModel.metrics_json;
      if (parsed.sharpe_ratio !== undefined) {
        metricText = `Sharpe: ${Number(parsed.sharpe_ratio).toFixed(2)}`;
      } else if (parsed.sharpe !== undefined) {
        metricText = `Sharpe: ${Number(parsed.sharpe).toFixed(2)}`;
      } else if (parsed.accuracy !== undefined) {
        metricText = `Accuracy: ${(Number(parsed.accuracy) * 100).toFixed(1)}%`;
      }
    } catch (e) {
      metricText = 'N/A';
    }
  }

  const pulseClass = isTraining ? 'animate-pulse border-yellow-400 border-2' : '';

  return (
    <Card className={`flex flex-row justify-between items-center w-full gap-4 hover:-translate-y-1 transition-transform duration-300 ${pulseClass}`}>
      <div className="flex flex-col gap-2 flex-1">
        <div className="flex items-center gap-3 flex-wrap">
          <Activity className="w-5 h-5 text-slate-500" />
          <h3 className="text-lg font-bold text-slate-800">{prettyName}</h3>
          
          <span 
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${statusInfo.bgClass}`}
            data-testid={`badge-${statusInfo.label.toLowerCase()}`}
          >
            {isTraining && <Loader2 className="w-3 h-3 animate-spin" />}
            {!isTraining && <span className={`w-2 h-2 rounded-full ${statusInfo.dotClass}`} />}
            {statusInfo.label}
          </span>
        </div>
        <div className="text-sm text-slate-500 flex flex-wrap gap-4">
          <span><span className="font-semibold text-slate-700">Type:</span> {displayModel ? displayModel.model_type || prettyName : prettyName}</span>
          <span><span className="font-semibold text-slate-700">Version:</span> {versionText}</span>
          <span><span className="font-semibold text-slate-700">Metric:</span> {metricText}</span>
        </div>
      </div>
      <div className="flex-shrink-0">
        <Link 
          to={`/models/${algoId}`}
          className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl shadow-md transition-colors"
        >
          View Details
        </Link>
      </div>
    </Card>
  );
};

export default ModelCard;

