import React from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Activity, ArrowRight, Zap } from 'lucide-react';

export const getStatusBadgeStyle = (status, isPromoted) => {
  const s = (status || (isPromoted ? 'ACTIVE' : 'STANDBY')).toUpperCase();
  switch (s) {
    case 'ACTIVE':
    case 'PROMOTED':
    case 'SUCCESS':
      return {
        label: s,
        badgeClass: 'bg-emerald-500/10 text-emerald-600 ring-1 ring-inset ring-emerald-500/20',
        dotClass: 'bg-emerald-500',
      };
    case 'RETIRED':
    case 'REJECTED':
    case 'FAILED':
      return {
        label: s,
        badgeClass: 'bg-rose-500/10 text-rose-600 ring-1 ring-inset ring-rose-500/20',
        dotClass: 'bg-rose-500',
      };
    case 'TRAINING':
    case 'WARNING':
    case 'SHADOW':
    case 'RUNNING':
    case 'STANDBY':
      return {
        label: s,
        badgeClass: 'bg-amber-500/10 text-amber-600 ring-1 ring-inset ring-amber-500/20',
        dotClass: 'bg-amber-500',
      };
    default:
      return {
        label: s,
        badgeClass: 'bg-slate-500/10 text-slate-600 ring-1 ring-inset ring-slate-500/20',
        dotClass: 'bg-slate-400',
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
  
  let versionText = '—';
  if (displayModel && displayModel.id) {
    const parts = displayModel.id.split('_');
    versionText = parts.length > 1 ? parts[parts.length - 1] : displayModel.id;
  }

  let metricsList = [];
  if (displayModel && displayModel.metrics_json) {
    try {
      const parsed = typeof displayModel.metrics_json === 'string' ? JSON.parse(displayModel.metrics_json) : displayModel.metrics_json;
      const overall = parsed.overall || parsed;
      
      if (overall.combined_score !== undefined) {
        metricsList.push({ label: 'Score', value: Number(overall.combined_score).toFixed(2) });
      }
      if (overall.sharpe_ratio !== undefined) {
        metricsList.push({ label: 'Sharpe', value: Number(overall.sharpe_ratio).toFixed(2) });
      }
      if (overall.accuracy !== undefined) {
        metricsList.push({ label: 'Win Rate', value: `${(Number(overall.accuracy) * 100).toFixed(1)}%` });
      } else if (overall.win_rate !== undefined) {
        metricsList.push({ label: 'Win Rate', value: `${(Number(overall.win_rate) * 100).toFixed(1)}%` });
      }
      
      // If we only have old format sharpe
      if (metricsList.length === 0 && parsed.sharpe !== undefined) {
        metricsList.push({ label: 'Sharpe', value: Number(parsed.sharpe).toFixed(2) });
      }
    } catch (e) {
      // do nothing
    }
  }

  // Use a sleek pulse effect on the whole card if training
  const trainingBorder = isTraining ? 'border-amber-400/50 shadow-[0_0_15px_rgba(251,191,36,0.3)]' : 'border-slate-200/70 hover:border-indigo-300';

  return (
    <Link 
      to={`/models/${algoId}`}
      className={`group relative flex flex-col bg-white rounded-2xl border transition-all duration-300 hover:shadow-lg hover:-translate-y-1 overflow-hidden cursor-pointer ${trainingBorder}`}
    >
      {/* Glossy top highlight */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent z-10"></div>
      
      {/* Content wrapper */}
      <div className="p-4 flex flex-col h-full relative z-0">
        
        {/* Header - Stacked layout to prevent overlap on narrow 5-col grids */}
        <div className="flex items-start gap-3 mb-4 min-h-[3.5rem]">
          <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-50 to-blue-50/50 border border-indigo-100/50 text-indigo-600 shrink-0 shadow-sm mt-0.5">
            {isTraining ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
          </div>
          <div className="flex flex-col items-start flex-1 min-w-0">
            <h3 className="text-sm font-bold text-slate-800 tracking-tight leading-tight group-hover:text-indigo-600 transition-colors line-clamp-2 mb-1.5">
              {prettyName}
            </h3>
            
            <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold tracking-wider uppercase ${statusInfo.badgeClass}`}>
              {!isTraining && <span className={`w-1 h-1 rounded-full ${statusInfo.dotClass}`} />}
              {statusInfo.label}
            </span>
          </div>
        </div>

        {/* Central Metric Focus */}
        <div className="mt-auto mb-4 flex flex-col gap-2">
          {metricsList.length > 0 ? (
            <div className="flex gap-4">
              {metricsList.slice(0, 2).map((m, idx) => (
                <div key={idx} className="flex flex-col">
                  <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest mb-0.5">{m.label}</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-black text-slate-800 tracking-tighter">{m.value}</span>
                    {idx === 0 && (
                      <span className="text-[9px] font-bold text-indigo-500 bg-indigo-50 px-1 py-0.5 rounded flex items-center gap-0.5">
                        <Zap className="w-2.5 h-2.5" /> {versionText}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest mb-0.5">Metric</span>
              <span className="text-xl font-black text-slate-800 tracking-tighter">—</span>
            </div>
          )}
        </div>

        {/* Footer Area */}
        <div className="mt-auto pt-3 border-t border-slate-100/80 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-500 group-hover:text-indigo-600 transition-colors">
            View Details
          </span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 group-hover:translate-x-1 transition-all" />
        </div>
      </div>
    </Link>
  );
};

export default ModelCard;

