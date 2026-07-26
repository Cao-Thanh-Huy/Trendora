import React, { useState, useEffect } from 'react';
import { Sparkles, X, ChevronDown, ChevronRight, Activity } from 'lucide-react';

const RunStudyModal = ({ isOpen, onClose, onRun }) => {
  const [features, setFeatures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState({});
  const [selected, setSelected] = useState({});

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      fetch('http://localhost:8000/api/feature_selector/available_features')
        .then(res => res.json())
        .then(data => {
          setFeatures(data.data);
          
          // Expand top 2 by default
          const initialExpanded = {};
          data.data.slice(0, 2).forEach(f => {
             initialExpanded[f.id] = true;
          });
          setExpanded(initialExpanded);
          
          // Set default selected values based on previous static defaults
          const initialSelected = {};
          data.data.forEach(f => {
             if (f.id === 'base') initialSelected[f.id] = ['close', 'volume'];
             else if (f.id === 'rsi') initialSelected[f.id] = [7, 14, 21];
             else if (f.id === 'ema') initialSelected[f.id] = [20, 50];
             else initialSelected[f.id] = [];
          });
          setSelected(initialSelected);
          setLoading(false);
        })
        .catch(err => {
          console.error(err);
          setLoading(false);
        });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleExpand = (id) => {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggle = (featureId, val) => {
    setSelected(prev => {
      const current = prev[featureId] || [];
      if (current.includes(val)) {
        return { ...prev, [featureId]: current.filter(v => v !== val) };
      } else {
        // Sort numerically if they are numbers
        const newArr = [...current, val];
        if (typeof val === 'number') {
            newArr.sort((a, b) => a - b);
        }
        return { ...prev, [featureId]: newArr };
      }
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const hasBase = selected['base'] && selected['base'].length > 0;
    if (!hasBase) {
      alert("Please select at least one base feature (e.g. close, volume).");
      return;
    }
    
    let combos = 1;
    let anyParamsSelected = false;
    for (const [fId, vals] of Object.entries(selected)) {
      if (vals.length > 0) {
        if (fId === 'base') {
           combos *= 1; 
        } else {
           combos *= vals.length;
           anyParamsSelected = true;
        }
      }
    }
    
    if (!anyParamsSelected) {
       alert("Please select at least one indicator parameter.");
       return;
    }
    
    if (combos > 100) {
      const proceed = window.confirm(`Cảnh báo: Bạn đang tạo ra ${combos} tổ hợp Grid Search. Quá trình này có thể mất nhiều thời gian. Tiếp tục?`);
      if (!proceed) return;
    }
    
    onRun({ selected_features: selected });
  };

  const getColorClasses = (color) => {
     if (color === 'green') return 'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800/30';
     if (color === 'yellow') return 'bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800/30';
     if (color === 'red') return 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800/30';
     return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-700 animate-in zoom-in-95 duration-200 flex flex-col max-h-full">
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-white">Start Optuna Study</h2>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-300 dark:hover:bg-slate-700 rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col gap-6">
          <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 p-4 rounded-xl text-sm border border-blue-100 dark:border-blue-800/30">
            Select the hyperparameters you want to explore. Features with high historical performance are ranked at the top.
          </div>

          {loading ? (
            <div className="flex justify-center p-8">
               <Activity className="w-8 h-8 text-blue-500 animate-spin" />
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {features.map(feature => {
                const isExpanded = expanded[feature.id];
                const selectedOptions = selected[feature.id] || [];
                
                return (
                  <div key={feature.id} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-800 transition-colors">
                    <button 
                      type="button" 
                      onClick={() => toggleExpand(feature.id)}
                      className="w-full p-4 flex items-center justify-between bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/50 dark:hover:bg-slate-700/50 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3">
                        {isExpanded ? <ChevronDown className="w-5 h-5 text-slate-400" /> : <ChevronRight className="w-5 h-5 text-slate-400" />}
                        <div>
                          <h3 className="font-semibold text-slate-800 dark:text-slate-200">{feature.name}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">{selectedOptions.length} option(s) selected</p>
                        </div>
                      </div>
                      
                      <div className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${getColorClasses(feature.color)} flex items-center gap-1.5`}>
                         <Activity className="w-3.5 h-3.5" />
                         {(feature.score * 100).toFixed(1)}%
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex flex-wrap gap-2">
                        {feature.options.map(val => (
                          <label key={val} className={`cursor-pointer px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${feature.id === 'base' ? 'uppercase' : ''} ${selectedOptions.includes(val) ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/30 dark:border-blue-700 dark:text-blue-400 shadow-sm' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-700'}`}>
                            <input type="checkbox" className="hidden" checked={selectedOptions.includes(val)} onChange={() => handleToggle(feature.id, val)} />
                            {val}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          
          <div className="pt-2 border-t border-slate-100 dark:border-slate-700 mt-2 flex justify-end gap-3">
            <button type="button" onClick={onClose} className="px-5 py-2.5 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600 rounded-xl transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="px-5 py-2.5 font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-sm transition-colors uppercase tracking-wide text-sm flex items-center gap-2">
              Chạy Feature Selector ngay
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RunStudyModal;
