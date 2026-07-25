import React from 'react';
import Card from '../Card';
import { Target, Activity, BrainCircuit, ArrowUpRight, ArrowDownRight } from 'lucide-react';

const QuickStats = () => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 h-full">
      <Card className="flex flex-col h-full justify-center relative overflow-hidden group hover:shadow-xl transition-all duration-500 bg-gradient-to-br from-white to-emerald-50/30 border-emerald-100/50">
        <div className="absolute -right-6 -top-6 opacity-10 text-emerald-500 group-hover:scale-110 group-hover:-rotate-12 transition-transform duration-700 ease-out">
          <Target size={120} />
        </div>
        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 mb-4 uppercase tracking-widest">
          <div className="p-1.5 rounded-lg bg-emerald-100/50 text-emerald-600">
            <Target size={14} />
          </div>
          Win Rate (24h) 
          <span className="text-[9px] bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded-full ml-auto font-black flex items-center gap-1 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            LIVE
          </span>
        </div>
        <div className="text-5xl font-black text-slate-800 tracking-tighter drop-shadow-sm flex items-baseline">
          68.5<span className="text-2xl text-slate-400 font-bold ml-1">%</span>
        </div>
        <div className="text-[11px] font-extrabold text-emerald-600 mt-4 flex items-center gap-1.5 bg-emerald-50/80 backdrop-blur-sm border border-emerald-100 w-fit px-2.5 py-1.5 rounded-lg shadow-sm">
          <ArrowUpRight size={14} strokeWidth={3} /> +2.4% vs prev day
        </div>
      </Card>
      
      <Card className="flex flex-col h-full justify-center relative overflow-hidden group hover:shadow-xl transition-all duration-500 bg-gradient-to-br from-white to-blue-50/30 border-blue-100/50">
        <div className="absolute -right-6 -top-6 opacity-10 text-blue-500 group-hover:scale-110 group-hover:rotate-12 transition-transform duration-700 ease-out">
          <Activity size={120} />
        </div>
        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 mb-4 uppercase tracking-widest">
          <div className="p-1.5 rounded-lg bg-blue-100/50 text-blue-600">
            <Activity size={14} />
          </div>
          Win Rate (7d)
          <span className="text-[9px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full ml-auto font-black flex items-center gap-1 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
            LIVE
          </span>
        </div>
        <div className="text-5xl font-black text-slate-800 tracking-tighter drop-shadow-sm flex items-baseline">
          62.1<span className="text-2xl text-slate-400 font-bold ml-1">%</span>
        </div>
        <div className="text-[11px] font-extrabold text-rose-600 mt-4 flex items-center gap-1.5 bg-rose-50/80 backdrop-blur-sm border border-rose-100 w-fit px-2.5 py-1.5 rounded-lg shadow-sm">
          <ArrowDownRight size={14} strokeWidth={3} /> -1.2% vs prev week
        </div>
      </Card>

      <Card className="flex flex-col h-full justify-center relative overflow-hidden group hover:shadow-xl transition-all duration-500 bg-gradient-to-br from-white to-purple-50/30 border-purple-100/50">
        <div className="absolute -right-6 -top-6 opacity-10 text-purple-500 group-hover:scale-110 group-hover:rotate-12 transition-transform duration-700 ease-out">
          <BrainCircuit size={120} />
        </div>
        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500 mb-4 uppercase tracking-widest">
          <div className="p-1.5 rounded-lg bg-purple-100/50 text-purple-600">
            <BrainCircuit size={14} />
          </div>
          Active Models
          <span className="text-[9px] bg-purple-100 text-purple-600 px-2 py-0.5 rounded-full ml-auto font-black flex items-center gap-1 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse"></span>
            LIVE
          </span>
        </div>
        <div className="text-5xl font-black text-slate-800 tracking-tighter drop-shadow-sm flex items-baseline">
          4
        </div>
        <div className="text-[11px] font-extrabold text-purple-600 mt-4 flex items-center gap-1.5 bg-purple-50/80 backdrop-blur-sm border border-purple-100 w-fit px-2.5 py-1.5 rounded-lg shadow-sm">
          Ensemble mode active
        </div>
      </Card>
    </div>
  );
};

export default QuickStats;
