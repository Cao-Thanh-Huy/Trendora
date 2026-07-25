import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import TableViewer from '../components/datahub/TableViewer';
import AddExperimentalColumn from '../components/datahub/AddExperimentalColumn';
import { Database, Zap, Tag, FlaskConical } from 'lucide-react';

const TABS = [
  { id: 'raw_ohlcv_m1', label: 'Raw Data (M1)', icon: Database, color: 'text-emerald-600', bg: 'bg-emerald-100', border: 'border-emerald-200' },
  { id: 'features_m1', label: 'Production Features', icon: Zap, color: 'text-amber-600', bg: 'bg-amber-100', border: 'border-amber-200' },
  { id: 'labels_m1', label: 'Labels', icon: Tag, color: 'text-indigo-600', bg: 'bg-indigo-100', border: 'border-indigo-200' },
  { id: 'features_experimental', label: 'Experimental', icon: FlaskConical, color: 'text-rose-600', bg: 'bg-rose-100', border: 'border-rose-200' }
];

const DataHub = () => {
  const [activeTab, setActiveTab] = useState('raw_ohlcv_m1');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`/api/datahub/tables/${activeTab}`);
      setData(res.data.data || []);
    } catch (error) {
      console.error(error);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const handleDeleteColumn = (colName) => {
    if (window.confirm(`Bạn có chắc muốn xóa feature ${colName}?`)) {
      setData(prevData => prevData.map(row => {
        const newRow = { ...row };
        delete newRow[colName];
        return newRow;
      }));

      axios.delete(`/api/features/experimental/${colName}`).catch(err => {
        alert("Lỗi khi xóa trên server: " + (err.response?.data?.detail || err.message));
        fetchData();
      });
    }
  };

  return (
    <div className="max-w-[1600px] mx-auto space-y-8 animate-in fade-in duration-500 p-2">
      <div className="flex flex-col gap-2 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-600 rounded-xl shadow-lg shadow-blue-600/20 text-white">
            <Database size={24} />
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">DataHub Explorer</h1>
        </div>
        <p className="text-slate-500 text-lg ml-12">Browse, analyze and manage market data and feature sets.</p>
      </div>

      {activeTab === 'features_experimental' && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }} 
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <AddExperimentalColumn onAdded={fetchData} />
        </motion.div>
      )}
      
      <div className="bg-white rounded-2xl shadow-md border border-slate-200/60 overflow-hidden ring-1 ring-black ring-opacity-5">
        <div className="px-6 pt-6 pb-0 border-b border-slate-200 bg-slate-50/50">
          <div className="flex space-x-2 overflow-x-auto custom-scrollbar pb-5">
            {TABS.map(tab => {
              const isActive = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-2.5 px-5 py-3 rounded-xl text-sm font-bold transition-all whitespace-nowrap
                    ${isActive 
                      ? `${tab.color}` 
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100/80'
                    }
                  `}
                >
                  <Icon size={18} className={isActive ? tab.color : 'text-slate-400'} />
                  {tab.label}
                  {isActive && (
                    <motion.div
                      layoutId="activeTabIndicator"
                      className={`absolute inset-0 ${tab.bg} border ${tab.border} rounded-xl -z-10 shadow-sm`}
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
        
        <div className="p-6 bg-slate-50/30">
          <TableViewer 
            data={data} 
            loading={loading} 
            isExperimental={activeTab === 'features_experimental'}
            onDeleteColumn={handleDeleteColumn}
          />
        </div>
      </div>
    </div>
  );
};

export default DataHub;
