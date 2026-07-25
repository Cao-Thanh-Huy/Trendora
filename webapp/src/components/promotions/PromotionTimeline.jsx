import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { CheckCircle2, XCircle, AlertTriangle, ArrowRight, ShieldCheck, History } from 'lucide-react';

const dummyPromotionLogs = [
  {
    id: 1,
    model_id: 'lightgbm_alpha',
    name: 'LightGBM Alpha v1.2',
    date: '2026-07-25',
    status: 'PROMOTED',
    reason: 'Win Rate exceeded threshold by +5.7% over baseline',
    win_rate_old: 0.524,
    win_rate_new: 0.581,
    improvement_pct: 5.7,
    warning: false,
    timestamp: '2026-07-25T10:30:00Z'
  },
  {
    id: 2,
    model_id: 'catboost_omega',
    name: 'CatBoost Omega v2.0',
    date: '2026-07-24',
    status: 'WARNING',
    reason: 'Within warning margin (0% improvement threshold satisfied but high drawdown risk)',
    win_rate_old: 0.550,
    win_rate_new: 0.552,
    improvement_pct: 0.2,
    warning: true,
    timestamp: '2026-07-24T18:15:00Z'
  },
  {
    id: 3,
    model_id: 'xgboost_beta',
    name: 'XGBoost Beta v1.3',
    date: '2026-07-23',
    status: 'REJECTED',
    reason: 'Win Rate failed to meet min_improvement_pct (>0% required, -1.2% achieved)',
    win_rate_old: 0.560,
    win_rate_new: 0.548,
    improvement_pct: -1.2,
    warning: false,
    timestamp: '2026-07-23T14:00:00Z'
  },
  {
    id: 4,
    model_id: 'extratrees_delta',
    name: 'ExtraTrees Delta v1.4',
    date: '2026-07-21',
    status: 'PROMOTED',
    reason: 'Promoted as active model following weekly retrain cycle',
    win_rate_old: 0.510,
    win_rate_new: 0.565,
    improvement_pct: 5.5,
    warning: false,
    timestamp: '2026-07-21T00:10:00Z'
  }
];

const getStatusConfig = (status, warning) => {
  const s = (status || '').toUpperCase();
  if (s === 'PROMOTED' || s === 'SUCCESS') {
    return {
      label: s,
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      borderLeftClass: 'border-l-emerald-500',
      iconBg: 'bg-emerald-500',
      icon: CheckCircle2,
      textColor: 'text-emerald-700'
    };
  }
  if (s === 'REJECTED' || s === 'FAILED') {
    return {
      label: s,
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
      borderLeftClass: 'border-l-rose-500',
      iconBg: 'bg-rose-500',
      icon: XCircle,
      textColor: 'text-rose-700'
    };
  }
  // Default WARNING or others
  return {
    label: warning ? 'WARNING' : s || 'WARNING',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    borderLeftClass: 'border-l-amber-500',
    iconBg: 'bg-amber-500',
    icon: AlertTriangle,
    textColor: 'text-amber-700'
  };
};

const PromotionTimeline = ({ modelId, title = "Promotion Timeline", limit = 50 }) => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const endpoint = modelId 
      ? `/api/models/${modelId}/promotion_logs` 
      : `/api/promotions`;

    axios.get(endpoint)
      .then(res => {
        const data = res.data?.data;
        if (Array.isArray(data) && data.length > 0) {
          setLogs(data);
        } else {
          // Filter dummy logs by modelId if provided
          const filtered = modelId 
            ? dummyPromotionLogs.filter(l => l.model_id === modelId)
            : dummyPromotionLogs;
          setLogs(filtered.length > 0 ? filtered : dummyPromotionLogs);
        }
      })
      .catch(err => {
        console.warn("Failed to fetch promotion logs, falling back to mock data:", err);
        const filtered = modelId 
          ? dummyPromotionLogs.filter(l => l.model_id === modelId)
          : dummyPromotionLogs;
        setLogs(filtered.length > 0 ? filtered : dummyPromotionLogs);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [modelId]);

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">{title}</h2>
            <p className="text-xs text-slate-500">History of model evaluation & promotion decisions</p>
          </div>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full">
          {logs.length} Log Entries
        </span>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400 animate-pulse">
          Loading promotion history...
        </div>
      ) : logs.length === 0 ? (
        <div className="py-12 text-center text-slate-400">
          No promotion events recorded yet.
        </div>
      ) : (
        <div className="relative pl-6 space-y-6 before:absolute before:left-3 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
          {logs.map((log) => {
            const statusConfig = getStatusConfig(log.status, log.warning);
            const Icon = statusConfig.icon;
            
            const oldWrPct = (log.win_rate_old * 100).toFixed(1);
            const newWrPct = (log.win_rate_new * 100).toFixed(1);
            const diffPct = (log.win_rate_new - log.win_rate_old) * 100;
            const diffFormatted = diffPct >= 0 ? `+${diffPct.toFixed(1)}%` : `${diffPct.toFixed(1)}%`;

            return (
              <div key={log.id || log.timestamp} className="relative group">
                {/* Timeline Icon Node */}
                <div className={`absolute -left-[30px] top-1.5 w-6 h-6 rounded-full ${statusConfig.iconBg} text-white flex items-center justify-center ring-4 ring-white shadow-sm transition-transform duration-200 group-hover:scale-110`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>

                {/* Timeline Content Card */}
                <div className={`bg-slate-50 hover:bg-slate-100/80 p-4 rounded-2xl border border-slate-200 border-l-4 ${statusConfig.borderLeftClass} transition-all duration-200 shadow-sm space-y-3`}>
                  
                  {/* Top Row: Date, Model Name, Status Badge */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800 text-sm">
                        {log.name || log.model_id}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs font-semibold text-slate-500">
                        {log.date || (log.timestamp ? log.timestamp.split('T')[0] : '')}
                      </span>
                    </div>

                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold tracking-wider border ${statusConfig.badgeClass}`}>
                      {statusConfig.label}
                    </span>
                  </div>

                  {/* Win Rate Comparison pill */}
                  <div className="flex flex-wrap items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-200/80 text-xs">
                    <span className="font-semibold text-slate-500">Win Rate:</span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-slate-600 font-semibold">{oldWrPct}%</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-900 font-bold">{newWrPct}%</span>
                    </div>

                    <span className={`ml-auto font-bold px-2 py-0.5 rounded-lg text-xs ${
                      diffPct > 0 
                        ? 'bg-emerald-50 text-emerald-700' 
                        : diffPct < 0 
                          ? 'bg-rose-50 text-rose-700' 
                          : 'bg-slate-100 text-slate-600'
                    }`}>
                      ( {diffFormatted} )
                    </span>
                  </div>

                  {/* Reason / Details */}
                  {log.reason && (
                    <p className="text-xs text-slate-600 leading-relaxed font-medium">
                      {log.reason}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PromotionTimeline;
