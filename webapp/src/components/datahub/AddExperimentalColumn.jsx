import React, { useState } from 'react';
import axios from 'axios';
import { ChevronDown, ChevronUp, Beaker, Plus, Settings2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const AddExperimentalColumn = ({ onAdded }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [indicator, setIndicator] = useState('rsi');
  const [featureName, setFeatureName] = useState('');
  const [params, setParams] = useState({ window: 14 });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleIndicatorChange = (e) => {
    const val = e.target.value;
    setIndicator(val);
    if (val === 'rsi' || val === 'ema') setParams({ window: 14 });
    else if (val === 'macd') setParams({ fast_period: 12, slow_period: 26, signal_period: 9 });
    else if (val === 'bb') setParams({ window: 20, num_stds: 2.0 });
  };

  const handleParamChange = (key, val) => {
    setParams(prev => ({ ...prev, [key]: val === '' ? '' : Number(val) }));
  };

  const submitForm = async (replace = false) => {
    setIsSubmitting(true);
    try {
      await axios.post('/api/features/experimental', {
        feature_name: featureName,
        indicator,
        params,
        replace_existing: replace
      });
      onAdded();
      setFeatureName('');
      setIsOpen(false);
    } catch (error) {
      if (error.response?.status === 409) {
        if (window.confirm("Feature này đã tồn tại. Bạn có muốn ghi đè (Replace) không?")) {
          submitForm(true);
          return;
        }
      } else {
        alert("Lỗi: " + (error.response?.data?.detail || error.message));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!featureName.trim()) return;
    submitForm(false);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-6 transition-all hover:shadow-md duration-300 ring-1 ring-black ring-opacity-5">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex justify-between items-center px-6 py-5 bg-gradient-to-r from-slate-50 to-white hover:from-blue-50/60 hover:to-white transition-all duration-300"
      >
        <div className="flex items-center gap-3 text-slate-800">
          <div className="p-2.5 bg-blue-100 text-blue-600 rounded-xl shadow-sm">
            <Beaker size={20} className="stroke-[2.5]" />
          </div>
          <div className="text-left">
            <h3 className="font-bold text-slate-800 text-lg leading-tight">Add Experimental Feature</h3>
            <p className="text-xs text-slate-500 mt-0.5">Test new indicators and formulas</p>
          </div>
        </div>
        <div className="text-slate-400 bg-slate-100 p-2 rounded-full">
          {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </div>
      </button>
      
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="overflow-hidden border-t border-slate-100"
          >
            <div className="p-6 bg-white">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2 relative group">
                    <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                      <Settings2 size={16} className="text-blue-500" /> Indicator Type
                    </label>
                    <div className="relative">
                      <select 
                        value={indicator} 
                        onChange={handleIndicatorChange} 
                        className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all appearance-none font-medium shadow-sm"
                      >
                        <option value="rsi">RSI (Relative Strength Index)</option>
                        <option value="ema">EMA (Exponential Moving Average)</option>
                        <option value="macd">MACD (Moving Average Convergence Divergence)</option>
                        <option value="bb">Bollinger Bands</option>
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                        <ChevronDown size={16} />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-700">Feature Name</label>
                    <input 
                      required 
                      type="text" 
                      value={featureName} 
                      onChange={e => setFeatureName(e.target.value)} 
                      placeholder="e.g. my_rsi_14" 
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all placeholder:text-slate-400 font-medium shadow-sm" 
                    />
                  </div>
                </div>
                
                <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 shadow-inner">
                  <h4 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
                    Parameters
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
                    {Object.keys(params).map(key => (
                      <div key={key} className="space-y-1.5">
                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{key.replace('_', ' ')}</label>
                        <input 
                          required 
                          type="number" 
                          step="any" 
                          value={params[key]} 
                          onChange={e => handleParamChange(key, e.target.value)} 
                          className="w-full bg-white border border-slate-200 text-slate-800 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all font-mono text-sm shadow-sm" 
                        />
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="flex justify-end pt-2">
                  <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-7 py-3.5 rounded-xl hover:from-blue-700 hover:to-indigo-700 font-semibold shadow-lg shadow-blue-500/30 transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100"
                  >
                    {isSubmitting ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <Plus size={18} className="stroke-[2.5]" />
                    )}
                    <span>{isSubmitting ? 'Processing...' : 'Calculate & Save'}</span>
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
export default AddExperimentalColumn;
