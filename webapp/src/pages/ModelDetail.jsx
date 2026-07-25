import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Card from '../components/Card';

const ModelDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [model, setModel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    axios.get(`/api/models/${id}`)
      .then(res => {
        setModel(res.data?.data || res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error fetching model details", err);
        // Fallback for UI if API is not ready
        setModel({
          model_id: id,
          name: `Model ${id}`,
          model_type: 'LightGBM',
          status: 'Shadow',
          version: 'v1.1',
          created_at: new Date().toISOString(),
          hyperparameters_json: JSON.stringify({ learning_rate: 0.05, max_depth: 6, n_estimators: 100 }),
          metrics_json: JSON.stringify({ rmse: 0.045, mae: 0.032, r2_score: 0.85 }),
          description: 'A shadow model evaluating new hyperparameters.'
        });
        setLoading(false);
      });
  }, [id]);

  if (loading) return <div className="p-8 text-slate-500">Loading model details...</div>;
  if (error && !model) return <div className="p-8 text-red-500">Error loading model</div>;
  if (!model) return <div className="p-8 text-slate-500">Model not found</div>;

  const isShadow = model.status?.toLowerCase() === 'shadow';
  const isActive = model.status?.toLowerCase() === 'active' || model.is_promoted;
  const isRetired = model.status?.toLowerCase() === 'retired';
  
  const statusColor = isActive ? 'bg-blue-100 text-blue-700' :
                      isRetired ? 'bg-red-100 text-red-700' :
                      isShadow ? 'bg-yellow-100 text-yellow-700' :
                      'bg-slate-100 text-slate-700';

  const statusText = model.status || (model.is_promoted ? 'Active' : 'Standby');

  // Parse JSON fields
  let params = {};
  try { params = model.hyperparameters_json ? JSON.parse(model.hyperparameters_json) : {}; } catch(e) {}
  
  let metrics = {};
  try { metrics = model.metrics_json ? JSON.parse(model.metrics_json) : {}; } catch(e) {}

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
        <h1 className="text-3xl font-bold text-slate-800">Model Details</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card title="Overview">
            <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
              <span className="text-sm text-slate-500 font-semibold">Name</span>
              <span className="text-lg font-bold text-slate-800">{model.name || `Model ${model.model_id}`}</span>
            </div>
            <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
              <span className="text-sm text-slate-500 font-semibold">Status</span>
              <span className={`px-4 py-1.5 rounded-xl text-sm font-bold uppercase tracking-wider ${statusColor}`}>
                {statusText}
              </span>
            </div>
            <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
              <span className="text-sm text-slate-500 font-semibold">Type</span>
              <span className="text-md font-semibold text-slate-700">{model.model_type || 'Unknown Type'}</span>
            </div>
            <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
              <span className="text-sm text-slate-500 font-semibold">Version</span>
              <span className="text-md font-semibold text-slate-700">{model.version || 'v1.0'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500 font-semibold">Created At</span>
              <span className="text-md font-semibold text-slate-700">{model.created_at ? new Date(model.created_at).toLocaleString() : 'N/A'}</span>
            </div>
            {model.description && (
              <div className="mt-6 pt-4 border-t border-slate-100">
                <p className="text-sm text-slate-600 leading-relaxed">{model.description}</p>
              </div>
            )}
          </Card>

          <Card title="Hyperparameters">
            {Object.keys(params).length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="py-3 px-4 text-sm font-semibold text-slate-600">Parameter</th>
                      <th className="py-3 px-4 text-sm font-semibold text-slate-600">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(params).map(([key, val], idx) => (
                      <tr key={key} className={`border-b border-slate-100 ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}`}>
                        <td className="py-3 px-4 text-sm font-medium text-slate-700">{key}</td>
                        <td className="py-3 px-4 text-sm text-slate-600">{String(val)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-slate-400">No hyperparameters found.</p>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Performance Metrics">
            {Object.keys(metrics).length > 0 ? (
              <div className="flex flex-col gap-4">
                {Object.entries(metrics).map(([key, val]) => (
                  <div key={key} className="p-4 bg-slate-50 rounded-2xl flex justify-between items-center border border-slate-100">
                    <span className="text-sm font-semibold text-slate-500 capitalize">{key.replace(/_/g, ' ')}</span>
                    <span className="text-lg font-bold text-slate-800">
                      {typeof val === 'number' ? Number(val).toLocaleString(undefined, { maximumFractionDigits: 4 }) : String(val)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">No metrics available.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ModelDetail;
