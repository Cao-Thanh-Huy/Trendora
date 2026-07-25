import React, { useEffect, useState } from 'react';
import axios from 'axios';
import ModelsGrid from '../components/models/ModelsGrid';

const Models = () => {
  const [models, setModels] = useState([]);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    // Fetch models (assuming it returns an array of models or an object)
    axios.get('/api/models')
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        if (data.length === 0) {
          setModels([
            { model_id: '1', name: 'LightGBM Alpha', status: 'Active', model_type: 'Gradient Boosting', version: 'v1.2' },
            { model_id: '2', name: 'XGBoost Beta', status: 'Shadow', model_type: 'Gradient Boosting', version: 'v1.3' },
            { model_id: '3', name: 'RandomForest V1', status: 'Retired', model_type: 'Random Forest', version: 'v1.0' },
          ]);
        } else {
          setModels(data);
        }
      })
      .catch(err => {
        console.error("Error fetching models", err);
        // Fallback dummy data if API fails to test UI layout
        setModels([
          { model_id: '1', name: 'LightGBM Alpha', status: 'Active', model_type: 'Gradient Boosting', version: 'v1.2' },
          { model_id: '2', name: 'XGBoost Beta', status: 'Shadow', model_type: 'Gradient Boosting', version: 'v1.3' },
          { model_id: '3', name: 'RandomForest V1', status: 'Retired', model_type: 'Random Forest', version: 'v1.0' },
        ]);
      });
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

      <ModelsGrid models={models} />
    </div>
  );
};

export default Models;

