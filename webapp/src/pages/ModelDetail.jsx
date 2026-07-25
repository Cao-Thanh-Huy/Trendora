import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Card from '../components/Card';
import { getStatusBadgeStyle } from '../components/models/ModelCard';
import { Activity, RefreshCw } from 'lucide-react';

const ALGORITHMS = {
  catboost: 'CatBoost',
  extratrees: 'Extra Trees',
  knn: 'KNN',
  lightgbm: 'LightGBM',
  logreg: 'Logistic Regression',
  randomforest: 'Random Forest',
  ridge: 'Ridge',
  sarimax: 'SARIMAX',
  svm: 'SVM',
  xgboost: 'XGBoost',
};

const ModelDetail = () => {
  const { algorithmId } = useParams();
  const navigate = useNavigate();
  const [activeModel, setActiveModel] = useState(null);
  const [historyModels, setHistoryModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [promoting, setPromoting] = useState(null);

  const prettyName = ALGORITHMS[algorithmId] || algorithmId;

  const fetchModels = () => {
    setLoading(true);
    axios.get('/api/models')
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        
        // Filter runs for this algorithm
        const runs = data.filter(m => (m.id || '').startsWith(algorithmId));
        
        const active = runs.find(m => (m.status || '').toUpperCase() === 'ACTIVE');
        
        // Exclude active from history, sort by last_trained desc, take top 3
        const history = runs
          .filter(m => m.id !== active?.id)
          .sort((a, b) => new Date(b.last_trained || 0) - new Date(a.last_trained || 0))
          .slice(0, 3);
          
        setActiveModel(active);
        setHistoryModels(history);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error fetching models", err);
        setError("Error loading model data");
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchModels();
  }, [algorithmId]);

  const handleForcePromote = (modelId) => {
    setPromoting(modelId);
    axios.post(`/api/models/${modelId}/force_promote`)
      .then(() => {
        fetchModels();
        setPromoting(null);
      })
      .catch(err => {
        console.error("Error force promoting model", err);
        setPromoting(null);
      });
  };

  if (loading && !activeModel && historyModels.length === 0) {
    return <div className="p-8 text-slate-500 flex items-center gap-2"><RefreshCw className="animate-spin w-5 h-5"/> Loading algorithm details...</div>;
  }
  if (error && !activeModel && historyModels.length === 0) return <div className="p-8 text-red-500">Error loading algorithm</div>;

  const displayModel = activeModel || historyModels[0]; // fallback if no active

  if (!displayModel) {
    return (
      <div className="p-8 space-y-4">
        <button onClick={() => navigate('/models')} className="text-blue-500 hover:underline">&larr; Back to Models</button>
        <h1 className="text-2xl font-bold text-slate-800">{prettyName}</h1>
        <div className="text-slate-500">No runs found for this algorithm.</div>
      </div>
    );
  }

  const renderModelSummary = (modelToRender, isHistory = false) => {
    const statusInfo = getStatusBadgeStyle(modelToRender.status, modelToRender.is_promoted);
    let params = {};
    try { params = modelToRender.best_params_json ? JSON.parse(modelToRender.best_params_json) : {}; } catch(e) {}
    if (Object.keys(params).length === 0) {
      try { params = modelToRender.hyperparameters_json ? JSON.parse(modelToRender.hyperparameters_json) : {}; } catch(e) {}
    }
    let metrics = {};
    try { metrics = modelToRender.metrics_json ? JSON.parse(modelToRender.metrics_json) : {}; } catch(e) {}
    
    let versionText = 'N/A';
    if (modelToRender.id) {
      const parts = modelToRender.id.split('_');
      versionText = parts.length > 1 ? parts[parts.length - 1] : modelToRender.id;
    }

    return (
      <div className={`space-y-6 ${isHistory ? 'p-6 bg-slate-50/50 rounded-2xl border border-slate-100' : ''}`}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm text-slate-500 font-semibold">Run ID / Version</span>
            <span className="text-md font-bold text-slate-800">{modelToRender.id}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-slate-500 font-semibold">Status</span>
            <div>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${statusInfo.bgClass}`}>
                <span className={`w-2 h-2 rounded-full ${statusInfo.dotClass}`} />
                {statusInfo.label}
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-slate-500 font-semibold">Last Trained</span>
            <span className="text-md font-semibold text-slate-700">{modelToRender.last_trained ? new Date(modelToRender.last_trained).toLocaleString() : 'N/A'}</span>
          </div>
        </div>

        {Object.keys(metrics).length > 0 && (
          <div className="mt-4">
            <span className="text-sm text-slate-500 font-semibold block mb-2">Metrics</span>
            <div className="flex flex-wrap gap-3">
              {Object.entries(metrics).map(([key, val]) => (
                <div key={key} className="px-4 py-2 bg-white rounded-xl border border-slate-200 shadow-sm flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 capitalize">{key.replace(/_/g, ' ')}</span>
                  <span className="text-sm font-bold text-slate-800">
                    {typeof val === 'number' ? Number(val).toLocaleString(undefined, { maximumFractionDigits: 4 }) : String(val)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {isHistory && (
          <div className="pt-4 mt-2 border-t border-slate-200">
            <button 
              onClick={() => handleForcePromote(modelToRender.id)}
              disabled={promoting === modelToRender.id}
              className="px-4 py-2 bg-rose-500 hover:bg-rose-600 active:bg-rose-700 text-white font-bold text-sm rounded-xl transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {promoting === modelToRender.id && <RefreshCw className="w-4 h-4 animate-spin" />}
              Force Promote (Rollback)
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 relative max-w-5xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <button 
          onClick={() => navigate('/models')}
          className="p-2 hover:bg-slate-100 rounded-full transition-colors"
          title="Back to Models"
        >
          <svg className="w-6 h-6 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
        </button>
        <Activity className="w-8 h-8 text-blue-500" />
        <h1 className="text-3xl font-bold text-slate-800">{prettyName} Details</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card title={activeModel ? "Active Model Overview" : "Latest Run Overview"}>
            {renderModelSummary(displayModel, false)}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="History (Top 3)">
            {historyModels.length > 0 ? (
              <div className="flex flex-col gap-6">
                {historyModels.map(hm => (
                  <div key={hm.id}>
                    {renderModelSummary(hm, true)}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400 p-4 text-center">No history available for this algorithm.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ModelDetail;
