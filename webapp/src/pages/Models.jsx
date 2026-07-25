import React, { useEffect, useState } from 'react';
import axios from 'axios';
import ModelsGrid from '../components/models/ModelsGrid';
import PromotionTimeline from '../components/promotions/PromotionTimeline';

const dummyModels = [
  { model_id: '1', name: 'LightGBM Alpha', status: 'ACTIVE', model_type: 'Gradient Boosting', version: 'v1.2', metric: 'Sharpe: 1.8' },
  { model_id: '2', name: 'XGBoost Beta', status: 'TRAINING', model_type: 'Gradient Boosting', version: 'v1.3', metric: 'Sharpe: 1.6' },
  { model_id: '3', name: 'RandomForest V1', status: 'RETIRED', model_type: 'Random Forest', version: 'v1.0', metric: 'Sharpe: 0.9' },
  { model_id: '4', name: 'SVM Classifier', status: 'PROMOTED', model_type: 'SVM', version: 'v1.1', metric: 'Sharpe: 1.4' },
  { model_id: '5', name: 'CatBoost Omega', status: 'FAILED', model_type: 'Gradient Boosting', version: 'v2.0', metric: 'Sharpe: 1.9' },
  { model_id: '6', name: 'DeepNN v2', status: 'REJECTED', model_type: 'Neural Net', version: 'v2.1', metric: 'Sharpe: 1.1' },
  { model_id: '7', name: 'Logistic Reg Base', status: 'WARNING', model_type: 'Linear', version: 'v1.0', metric: 'Sharpe: 0.8' },
  { model_id: '8', name: 'KNN Neighbours', status: 'SUCCESS', model_type: 'Instance-based', version: 'v1.0', metric: 'Sharpe: 1.5' },
  { model_id: '9', name: 'GradientBoosting v3', status: 'SHADOW', model_type: 'Gradient Boosting', version: 'v3.0', metric: 'Sharpe: 1.7' },
  { model_id: '10', name: 'ExtraTrees Delta', status: 'ACTIVE', model_type: 'Ensemble', version: 'v1.4', metric: 'Sharpe: 1.65' },
];

const Models = () => {
  const [models, setModels] = useState([]);
  const [isTrainingAll, setIsTrainingAll] = useState(false);
  const [trainStatus, setTrainStatus] = useState(null);

  useEffect(() => {
    axios.get('/api/models')
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        if (data.length === 0) {
          setModels(dummyModels);
        } else {
          setModels(data);
        }
      })
      .catch(err => {
        console.error("Error fetching models", err);
        setModels(dummyModels);
      });
  }, []);

  useEffect(() => {
    let interval;
    if (isTrainingAll) {
      interval = setInterval(() => {
        axios.get('/api/models/train_status')
          .then(res => {
            if (res.data.status === 'running') {
              setTrainStatus(res.data);
            } else {
              setTrainStatus(null);
              setIsTrainingAll(false);
            }
          })
          .catch(err => {
            // Mock behavior for UI demo if API doesn't exist
            setTrainStatus(prev => {
              const nextStep = prev ? prev.step + 1 : 1;
              if (nextStep > 10) {
                setIsTrainingAll(false);
                return null;
              }
              return { step: nextStep, total: 10, current_model: dummyModels[nextStep - 1].name };
            });
          });
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [isTrainingAll]);

  const handleTrainAll = () => {
    setIsTrainingAll(true);
    setTrainStatus({ step: 1, total: 10, current_model: dummyModels[0].name });
    
    axios.post('/api/models/train_all')
      .catch(err => console.error("Error starting train_all", err));
  };

  return (
    <div className="space-y-8 relative">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Model Management & Registry</h1>
          <p className="text-xs text-slate-500">Monitor active model algorithms, statuses, and automated promotion history</p>
        </div>
        <button 
          onClick={handleTrainAll}
          disabled={isTrainingAll}
          className={`px-6 py-2 transition-all font-bold rounded-2xl shadow-[0_4px_14px_0_rgba(59,130,246,0.39)] ${
            isTrainingAll 
              ? 'bg-slate-400 text-slate-200 cursor-not-allowed' 
              : 'bg-blue-500 hover:bg-blue-600 active:scale-95 text-white'
          }`}
        >
          {isTrainingAll ? 'Training in Progress...' : 'Train All Models'}
        </button>
      </div>

      {isTrainingAll && trainStatus && (
        <div className="bg-white/80 backdrop-blur-md p-6 rounded-2xl shadow-lg border border-slate-200 animate-in fade-in slide-in-from-top-4">
          <div className="flex justify-between mb-2">
            <span className="font-semibold text-slate-700">
              Training {trainStatus.step}/{trainStatus.total}: <span className="text-blue-600">{trainStatus.current_model}</span>
            </span>
            <span className="text-slate-500 font-bold">{Math.round((trainStatus.step / trainStatus.total) * 100)}%</span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-4 shadow-inner overflow-hidden">
            <div 
              className="bg-gradient-to-r from-blue-400 to-blue-600 h-4 rounded-full transition-all duration-500 ease-out relative" 
              style={{ width: `${(trainStatus.step / trainStatus.total) * 100}%` }}
            >
              <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
            </div>
          </div>
        </div>
      )}

      {/* Model Cards Grid */}
      <ModelsGrid models={models} />

      {/* Global Promotion Log Timeline */}
      <PromotionTimeline title="Global Model Promotion Log" />
    </div>
  );
};

export default Models;
