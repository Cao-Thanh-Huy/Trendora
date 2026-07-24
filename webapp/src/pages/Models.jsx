import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Card from '../components/Card';

const Models = () => {
  const [models, setModels] = useState([]);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    // Fetch models (assuming it returns an array of models or an object)
    axios.get('/api/models')
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        setModels(data);
      })
      .catch(err => console.error("Error fetching models", err));
  }, []);

  const handleTrain = () => {
    setToast({ message: 'Training started...', type: 'info' });
    
    axios.post('/api/models/train')
      .then(res => {
        setToast({ message: 'Training completed successfully!', type: 'success' });
        setTimeout(() => setToast(null), 3000);
      })
      .catch(err => {
        console.error("Error training model", err);
        setToast({ message: 'Error training model', type: 'error' });
        setTimeout(() => setToast(null), 3000);
      });
  };

  return (
    <div className="space-y-6 relative">
      {/* Simple Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-2xl shadow-lg border-2 font-bold flex items-center gap-2 transition-all duration-300 ease-in-out ${
          toast.type === 'info' ? 'bg-blue-100 text-blue-700 border-blue-200' :
          toast.type === 'success' ? 'bg-green-100 text-green-700 border-green-200' :
          'bg-red-100 text-red-700 border-red-200'
        }`}>
          {toast.type === 'info' && <span className="animate-spin text-xl">⏳</span>}
          {toast.type === 'success' && <span className="text-xl">✅</span>}
          {toast.type === 'error' && <span className="text-xl">❌</span>}
          {toast.message}
        </div>
      )}

      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-800">Model Management</h1>
        <button 
          onClick={handleTrain}
          className="px-6 py-2 bg-blue-500 hover:bg-blue-600 active:scale-95 transition-all text-white font-bold rounded-2xl shadow-[0_4px_14px_0_rgba(59,130,246,0.39)]"
        >
          Train Model
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Placeholder LightGBM card if models is empty, or map over models */}
        {models.length === 0 ? (
          <Card title="LightGBM" className="flex flex-col gap-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <span className="text-sm text-slate-500">Status</span>
              <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-xl text-xs font-bold">Active</span>
            </div>
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <span className="text-sm text-slate-500">Type</span>
              <span className="text-sm font-semibold text-slate-700">Gradient Boosting</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-500">Last Trained</span>
              <span className="text-sm font-semibold text-slate-700">N/A</span>
            </div>
          </Card>
        ) : (
          models.map((model, idx) => (
            <Card key={idx} title={model.name || `Model ${idx}`} className="flex flex-col gap-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                <span className="text-sm text-slate-500">Status</span>
                <span className={`px-3 py-1 rounded-xl text-xs font-bold ${
                  model.status === 'active' || model.is_promoted ? 'bg-blue-100 text-blue-700' : 
                  model.status === 'retired' ? 'bg-red-100 text-red-700' : 
                  'bg-yellow-100 text-yellow-700'
                }`}>
                  {model.status || (model.is_promoted ? 'Active' : 'Standby')}
                </span>
              </div>
              <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                <span className="text-sm text-slate-500">Type</span>
                <span className="text-sm font-semibold text-slate-700">{model.model_type || 'Unknown'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-500">Version</span>
                <span className="text-sm font-semibold text-slate-700">{model.version || 'v1.0'}</span>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};

export default Models;

