import React from 'react';
import Card from '../Card';
import { Target, Activity, BrainCircuit, ArrowUpRight, ArrowDownRight } from 'lucide-react';

const QuickStats = () => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 h-full">
      <Card className="flex flex-col h-full justify-center relative overflow-hidden group hover:shadow-md transition-shadow">
        <div className="absolute -right-4 -top-4 opacity-5 text-emerald-500 group-hover:scale-110 transition-transform duration-500">
          <Target size={100} />
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">
          <Target size={16} className="text-emerald-500" />
          Win Rate (24h) 
          <span className="text-[9px] bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded-md ml-auto">LIVE</span>
        </div>
        <div className="text-4xl font-black text-slate-800 tracking-tight">
          68.5<span className="text-2xl text-slate-400 font-bold">%</span>
        </div>
        <div className="text-xs font-bold text-emerald-500 mt-3 flex items-center gap-1 bg-emerald-50 w-fit px-2 py-1 rounded-md">
          <ArrowUpRight size={14} /> +2.4% vs prev day
        </div>
      </Card>
      
      <Card className="flex flex-col h-full justify-center relative overflow-hidden group hover:shadow-md transition-shadow">
        <div className="absolute -right-4 -top-4 opacity-5 text-blue-500 group-hover:scale-110 transition-transform duration-500">
          <Activity size={100} />
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">
          <Activity size={16} className="text-blue-500" />
          Win Rate (7d)
          <span className="text-[9px] bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded-md ml-auto">LIVE</span>
        </div>
        <div className="text-4xl font-black text-slate-800 tracking-tight">
          62.1<span className="text-2xl text-slate-400 font-bold">%</span>
        </div>
        <div className="text-xs font-bold text-rose-500 mt-3 flex items-center gap-1 bg-rose-50 w-fit px-2 py-1 rounded-md">
          <ArrowDownRight size={14} /> -1.2% vs prev week
        </div>
      </Card>

      <Card className="flex flex-col h-full justify-center relative overflow-hidden group hover:shadow-md transition-shadow">
        <div className="absolute -right-4 -top-4 opacity-5 text-purple-500 group-hover:scale-110 transition-transform duration-500">
          <BrainCircuit size={100} />
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">
          <BrainCircuit size={16} className="text-purple-500" />
          Active Models
          <span className="text-[9px] bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded-md ml-auto">LIVE</span>
        </div>
        <div className="text-4xl font-black text-slate-800 tracking-tight">
          4
        </div>
        <div className="text-xs font-bold text-purple-500 mt-3 flex items-center gap-1 bg-purple-50 w-fit px-2 py-1 rounded-md">
          Ensemble mode active
        </div>
      </Card>
    </div>
  );
};

export default QuickStats;
