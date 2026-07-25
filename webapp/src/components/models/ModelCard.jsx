import React from 'react';
import { Link } from 'react-router-dom';
import Card from '../Card';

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
  const statusInfo = getStatusBadgeStyle(model.status, model.is_promoted);
  const modelId = model.model_id || model.id || '1';
  const modelName = model.name || model.id || `Model ${modelId}`;

  let metricText = model.metric;
  if (!metricText && model.metrics_json) {
    try {
      const parsed = typeof model.metrics_json === 'string' ? JSON.parse(model.metrics_json) : model.metrics_json;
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
  if (!metricText) metricText = 'N/A';

  return (
    <Card className="flex flex-row justify-between items-center w-full gap-4 hover:-translate-y-1 transition-transform duration-300">
      <div className="flex flex-col gap-2 flex-1">
        <div className="flex items-center gap-3 flex-wrap">
          <h3 className="text-lg font-bold text-slate-800">{modelName}</h3>
          <span 
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${statusInfo.bgClass}`}
            data-testid={`badge-${statusInfo.label.toLowerCase()}`}
          >
            <span className={`w-2 h-2 rounded-full ${statusInfo.dotClass}`} />
            {statusInfo.label}
          </span>
        </div>
        <div className="text-sm text-slate-500 flex flex-wrap gap-4">
          <span><span className="font-semibold text-slate-700">Type:</span> {model.model_type || 'Machine Learning'}</span>
          <span><span className="font-semibold text-slate-700">Version:</span> {model.version || 'v1.0'}</span>
          <span><span className="font-semibold text-slate-700">Metric:</span> {metricText}</span>
        </div>
      </div>
      <div className="flex-shrink-0">
        <Link 
          to={`/models/${modelId}`}
          className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl shadow-md transition-colors"
        >
          View Details
        </Link>
      </div>
    </Card>
  );
};

export default ModelCard;

