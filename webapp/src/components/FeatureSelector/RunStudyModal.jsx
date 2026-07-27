import React, { useState, useEffect, useMemo } from 'react';
import { Sparkles, X, Activity, Search, AlertCircle } from 'lucide-react';
import ConfirmModal from '../ConfirmModal';

const cartesianProduct = (arrays) => {
  return arrays.reduce((acc, curr) => {
    return acc.flatMap(a => curr.map(c => [...a, c]));
  }, [[]]);
};

const RunStudyModal = ({ isOpen, onClose, onRun, showToast }) => {
  const [features, setFeatures] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [checkedState, setCheckedState] = useState({});
  const [inputsState, setInputsState] = useState({});
  const [confirmData, setConfirmData] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      fetch('http://localhost:8000/api/feature_selector/available_features')
        .then(res => res.json())
        .then(data => {
          const apiFeatures = data.data || [];
          setFeatures(apiFeatures);
          
          let savedState = null;
          try {
             const stored = localStorage.getItem("feature_selector_state");
             if (stored) {
                 savedState = JSON.parse(stored);
             }
          } catch(e) {}

          const initialChecked = {};
          const initialInputs = {};

          apiFeatures.forEach(f => {
            // Apply checked default
            if (savedState && savedState.checkedState && savedState.checkedState[f.id] !== undefined) {
               initialChecked[f.id] = savedState.checkedState[f.id];
            } else {
               initialChecked[f.id] = !!f.is_top_3;
            }

            // Apply inputs default
            if (savedState && savedState.inputsState && savedState.inputsState[f.id] !== undefined) {
               initialInputs[f.id] = savedState.inputsState[f.id];
            } else {
               if (f.param_schema && f.param_schema.length > 0) {
                 const defVal = (f.default_value || '').toString();
                 const parts = defVal.split(',').map(s => s.trim());
                 if (f.param_schema.length === 1) {
                    initialInputs[f.id] = [defVal];
                 } else {
                    initialInputs[f.id] = f.param_schema.map((_, i) => parts[i] || '');
                 }
               } else {
                 initialInputs[f.id] = [];
               }
            }
          });
          
          setCheckedState(initialChecked);
          setInputsState(initialInputs);
          setLoading(false);
        })
        .catch(err => {
          console.error(err);
          setLoading(false);
        });
    }
  }, [isOpen]);

  // Persist on change
  useEffect(() => {
     if (features.length > 0) {
        localStorage.setItem("feature_selector_state", JSON.stringify({
            checkedState,
            inputsState
        }));
     }
  }, [checkedState, inputsState, features]);

  const handleCheck = (id) => {
     setCheckedState(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleInputChange = (id, index, val) => {
     setInputsState(prev => {
        const newInputs = { ...prev };
        newInputs[id] = [...(newInputs[id] || [])];
        newInputs[id][index] = val;
        return newInputs;
     });
  };

  const validation = useMemo(() => {
     let hasError = false;
     const errors = {};
     
     features.forEach(f => {
        if (!checkedState[f.id]) return;
        if (!f.param_schema || f.param_schema.length === 0) return;
        
        const fInputs = inputsState[f.id] || [];
        const fErrors = [];
        
        f.param_schema.forEach((_, i) => {
           const val = (fInputs[i] || '').trim();
           if (!val) {
              fErrors[i] = "Required";
              hasError = true;
              return;
           }
           const parts = val.split(',').map(s => s.trim()).filter(Boolean);
           if (parts.length === 0) {
              fErrors[i] = "Required";
              hasError = true;
              return;
           }
           let invalid = false;
           for (const p of parts) {
              if (isNaN(parseInt(p, 10)) || Number.isNaN(Number(p))) {
                 invalid = true;
                 break;
              }
           }
           if (invalid) {
              fErrors[i] = "Invalid number";
              hasError = true;
           } else {
              fErrors[i] = null;
           }
        });
        errors[f.id] = fErrors;
     });
     
     return { hasError, errors };
  }, [features, checkedState, inputsState]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validation.hasError) return;
    
    const payload = {};
    let totalCombosProducts = 1;
    let anySelected = false;
    
    for (const f of features) {
       if (!checkedState[f.id]) continue;
       anySelected = true;
       
       let featureCombos = 1;
       if (!f.param_schema || f.param_schema.length === 0) {
          payload[f.id] = [true];
          featureCombos = 1;
       } else if (f.param_schema.length === 1) {
          const val = inputsState[f.id][0];
          const parts = val.split(',').map(s => parseInt(s.trim(), 10));
          payload[f.id] = parts;
          featureCombos = parts.length;
       } else {
          const arrays = f.param_schema.map((_, i) => {
             return inputsState[f.id][i].split(',').map(s => parseInt(s.trim(), 10));
          });
          const combos = cartesianProduct(arrays);
          payload[f.id] = combos.map(combo => {
             const obj = {};
             f.param_schema.forEach((paramName, i) => {
                obj[paramName] = combo[i];
             });
             return obj;
          });
          featureCombos = combos.length;
       }
       
       totalCombosProducts *= (featureCombos + 1);
    }
    
    const totalCombos = totalCombosProducts - 1;
    
    if (!anySelected) {
       showToast("Please select at least one feature.", "warning");
       return;
    }
    
    if (totalCombos > 100) {
      setConfirmData({
         title: "Cảnh báo Grid Search",
         message: `Bạn đang tạo ra ${totalCombos} tổ hợp Grid Search. Quá trình này có thể mất nhiều thời gian. Tiếp tục?`,
         payload
      });
      return;
    }
    
    onRun({ selected_features: payload });
  };

  const handleConfirmRun = () => {
     if (confirmData) {
        onRun({ selected_features: confirmData.payload });
        setConfirmData(null);
     }
  };

  const getColorClasses = (color) => {
     if (color === 'green') return 'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800/30';
     if (color === 'yellow') return 'bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800/30';
     if (color === 'red') return 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800/30';
     return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
  };

  const filteredFeatures = features.filter(f => 
     (f.name || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
     (f.id || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-slate-700 animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700 shrink-0">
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

        <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden min-h-0">
          <div className="p-5 border-b border-slate-100 dark:border-slate-700 shrink-0 space-y-4">
             <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 p-3 rounded-xl text-sm border border-blue-100 dark:border-blue-800/30">
               Select the hyperparameters you want to explore. Features with high historical performance are ranked at the top.
             </div>
             <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                   type="text" 
                   placeholder="Search features..." 
                   value={searchQuery}
                   onChange={e => setSearchQuery(e.target.value)}
                   className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-slate-200"
                />
             </div>
          </div>

          <div className="p-5 overflow-y-auto min-h-0 flex-1">
            {loading ? (
              <div className="flex justify-center p-8">
                 <Activity className="w-8 h-8 text-blue-500 animate-spin" />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredFeatures.map(feature => {
                  const isChecked = checkedState[feature.id] || false;
                  const fErrors = validation.errors[feature.id] || [];
                  
                  return (
                    <div key={feature.id} className={`border rounded-xl p-3 transition-colors ${isChecked ? 'border-blue-200 bg-blue-50/50 dark:border-blue-900/50 dark:bg-blue-900/10' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'}`}>
                       <div className="flex flex-col gap-3">
                          <label className="flex items-center gap-3 cursor-pointer">
                             <input 
                                type="checkbox" 
                                checked={isChecked}
                                onChange={() => handleCheck(feature.id)}
                                className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 focus:ring-offset-0 dark:border-slate-600 dark:bg-slate-700 shrink-0"
                             />
                             <div className="flex-1 flex justify-between items-center min-w-0">
                                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{feature.name}</span>
                             </div>
                             <div className={`px-2 py-0.5 rounded text-xs font-bold border ${getColorClasses(feature.color)} flex items-center gap-1 shrink-0 ml-2`}>
                                <Activity className="w-3 h-3" />
                                {(feature.score * 100).toFixed(1)}%
                             </div>
                          </label>
                          
                          {feature.param_schema && feature.param_schema.length > 0 && (
                             <div className="flex items-center gap-2 shrink-0">
                                {feature.param_schema.map((pName, i) => (
                                   <div key={pName} className="flex flex-col items-end">
                                      <div className="flex items-center gap-1.5">
                                         {feature.param_schema.length > 1 && (
                                            <span className="text-xs text-slate-500 uppercase">{pName}</span>
                                         )}
                                         <input 
                                            type="text" 
                                            value={inputsState[feature.id]?.[i] || ''}
                                            onChange={(e) => handleInputChange(feature.id, i, e.target.value)}
                                            disabled={!isChecked}
                                            className={`w-20 px-2 py-1 text-sm border rounded bg-white dark:bg-slate-900 disabled:opacity-50 dark:text-slate-200 ${fErrors[i] && isChecked ? 'border-red-500 focus:ring-red-500' : 'border-slate-200 dark:border-slate-700 focus:ring-blue-500'} focus:outline-none focus:ring-1`}
                                            placeholder="e.g. 7, 14"
                                         />
                                      </div>
                                      {isChecked && fErrors[i] && (
                                         <span className="text-[10px] text-red-500 mt-1 flex items-center gap-0.5">
                                            <AlertCircle className="w-3 h-3" /> {fErrors[i]}
                                         </span>
                                      )}
                                   </div>
                                ))}
                             </div>
                          )}
                       </div>
                    </div>
                  );
                })}
                
                {filteredFeatures.length === 0 && (
                   <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                      No features found matching "{searchQuery}"
                   </div>
                )}
              </div>
            )}
          </div>
          
          <div className="p-5 border-t border-slate-100 dark:border-slate-700 shrink-0 flex justify-end gap-3 bg-white dark:bg-slate-800">
            <button type="button" onClick={onClose} className="px-5 py-2.5 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600 rounded-xl transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={loading || validation.hasError} className="px-5 py-2.5 font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-sm transition-colors uppercase tracking-wide text-sm flex items-center gap-2">
              Chạy Feature Selector ngay
            </button>
          </div>
        </form>
      </div>

      {confirmData && (
        <ConfirmModal
          isOpen={true}
          title={confirmData.title}
          message={confirmData.message}
          onConfirm={handleConfirmRun}
          onCancel={() => setConfirmData(null)}
          confirmText="Tiếp tục chạy"
          cancelText="Hủy bỏ"
          variant="danger"
        />
      )}
    </div>
  );
};

export default RunStudyModal;
