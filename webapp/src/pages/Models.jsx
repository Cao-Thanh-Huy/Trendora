import React, { useEffect, useState } from 'react';
import axios from 'axios';
import ModelsGrid from '../components/models/ModelsGrid';
import PromotionTimeline from '../components/promotions/PromotionTimeline';

const ALGORITHMS = [
  { id: 'catboost', name: 'CatBoost' },
  { id: 'extratrees', name: 'Extra Trees' },
  { id: 'knn', name: 'KNN' },
  { id: 'lightgbm', name: 'LightGBM' },
  { id: 'logreg', name: 'Logistic Regression' },
  { id: 'randomforest', name: 'Random Forest' },
  { id: 'ridge', name: 'Ridge' },
  { id: 'sarimax', name: 'SARIMAX' },
  { id: 'svm', name: 'SVM' },
  { id: 'xgboost', name: 'XGBoost' },
];

const Models = () => {
  const [models, setModels] = useState([]);
  const [isTrainingAll, setIsTrainingAll] = useState(false);
  const [trainStatus, setTrainStatus] = useState(null);

  const fetchModels = () => {
    axios.get('/api/models')
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        
        const grouped = ALGORITHMS.map(algo => {
          const runs = data.filter(m => (m.id || '').startsWith(algo.id));
          const activeModel = runs.find(m => (m.status || '').toUpperCase() === 'ACTIVE');
          const isTraining = runs.some(m => (m.status || '').toUpperCase() === 'TRAINING');
          const latestRun = runs.length > 0 
            ? [...runs].sort((a,b) => new Date(b.last_trained || 0) - new Date(a.last_trained || 0))[0] 
            : null;

          return {
            algorithm_prefix: algo.id,
            pretty_name: algo.name,
            active_model: activeModel,
            is_training: isTraining,
            latest_run: latestRun,
            runs: runs
          };
        });
        
        setModels(grouped);
      })
      .catch(err => {
        console.error("Error fetching models", err);
        const grouped = ALGORITHMS.map(algo => ({
          algorithm_prefix: algo.id,
          pretty_name: algo.name,
          active_model: null,
          is_training: false,
          latest_run: null,
          runs: []
        }));
        setModels(grouped);
      });
  };

  useEffect(() => {
    fetchModels();
  }, []);

  useEffect(() => {
    let interval;
    if (isTrainingAll) {
      interval = setInterval(() => {
        axios.get('/api/models/train_status')
          .then(res => {
            if (res.data.status === 'running') {
              setTrainStatus(res.data);
              // Fetch models to update UI during training if needed
              fetchModels();
            } else {
              setTrainStatus(null);
              setIsTrainingAll(false);
              fetchModels(); // final fetch
            }
          })
          .catch(err => {
            setTrainStatus(prev => {
              const nextStep = prev ? prev.step + 1 : 1;
              if (nextStep > 10) {
                setIsTrainingAll(false);
                return null;
              }
              return { step: nextStep, total: 10, current_model: ALGORITHMS[nextStep - 1].name };
            });
          });
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [isTrainingAll]);

  const handleTrainAll = () => {
    setIsTrainingAll(true);
    setTrainStatus({ step: 1, total: 10, current_model: ALGORITHMS[0].name });
    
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

      {isTrainingAll && (
        (() => {
          let step = 0;
          let total = 10;
          let currentModel = 'Preparing...';
          
          if (trainStatus) {
            currentModel = trainStatus.current_model || currentModel;
            if (trainStatus.step !== undefined) {
              step = trainStatus.step;
              total = trainStatus.total || 10;
            } else if (trainStatus.progress) {
              const parts = trainStatus.progress.split('/');
              if (parts.length === 2) {
                step = parseInt(parts[0], 10) || 0;
                total = parseInt(parts[1], 10) || 10;
              }
            }
          }
          
          const percent = total > 0 ? Math.round((step / total) * 100) : 0;

          return (
            <div className="bg-white/80 backdrop-blur-md p-6 rounded-2xl shadow-lg border border-slate-200 animate-in fade-in slide-in-from-top-4">
              <div className="flex justify-between mb-2">
                <span className="font-semibold text-slate-700">
                  Training {step}/{total}: <span className="text-blue-600">{currentModel}</span>
                </span>
                <span className="text-slate-500 font-bold">{percent}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-4 shadow-inner overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-blue-400 to-blue-600 h-4 rounded-full transition-all duration-500 ease-out relative" 
                  style={{ width: `${percent}%` }}
                >
                  <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                </div>
              </div>
            </div>
          );
        })()
      )}

      {/* Model Cards Grid */}
      <ModelsGrid models={models} />

      {/* Global Promotion Log Timeline */}
      <PromotionTimeline title="Global Model Promotion Log" />
    </div>
  );
};

export default Models;
