import React from 'react';
import Card from '../Card';
import { ArrowUpCircle, ArrowDownCircle, MinusCircle, Clock } from 'lucide-react';

const FinalSignalCard = ({ signal }) => {
  const direction = signal?.direction || signal?.signal || 'FLAT';
  
  let bgClass = "bg-white";
  let titleColor = "text-slate-800";
  let badgeClass = "bg-emerald-50 text-emerald-600 border-emerald-200";
  let timeClass = "bg-slate-50 text-slate-500 border-slate-100";
  let timeIconClass = "text-slate-400";
  let tfClass = "text-slate-400";

  if (signal) {
    if (direction === 'UP' || direction === 'BUY' || direction === 1) {
      bgClass = "!bg-emerald-500 border-emerald-600";
      titleColor = "text-white";
      badgeClass = "bg-emerald-600 text-white border-emerald-400";
      timeClass = "bg-emerald-600 text-emerald-100 border-emerald-400";
      timeIconClass = "text-emerald-200";
      tfClass = "text-emerald-200";
    } else if (direction === 'DOWN' || direction === 'SELL' || direction === -1) {
      bgClass = "!bg-rose-500 border-rose-600";
      titleColor = "text-white";
      badgeClass = "bg-rose-600 text-white border-rose-400";
      timeClass = "bg-rose-600 text-rose-100 border-rose-400";
      timeIconClass = "text-rose-200";
      tfClass = "text-rose-200";
    } else {
      bgClass = "!bg-slate-500 border-slate-600";
      titleColor = "text-white";
      badgeClass = "bg-slate-600 text-white border-slate-400";
      timeClass = "bg-slate-600 text-slate-200 border-slate-400";
      timeIconClass = "text-slate-300";
      tfClass = "text-slate-300";
    }
  }

  const getBadge = (sig) => {
    if (!sig) return (
      <div className="flex flex-col items-center text-slate-400 py-6">
        <MinusCircle size={48} className="mb-2 opacity-50" />
        <span className="font-medium">Waiting for data...</span>
      </div>
    );
    
    if (direction === 'UP' || direction === 'BUY' || direction === 1) {
      return (
        <div className="flex flex-col items-center">
          <div className="relative">
            <div className="absolute inset-0 bg-white rounded-full blur-xl opacity-30 animate-pulse"></div>
            <ArrowUpCircle size={64} className="text-white mb-2 relative z-10" />
          </div>
          <span className="text-4xl font-black text-white tracking-tight drop-shadow-sm">BUY</span>
          {sig.confidence && (
            <span className="text-sm font-bold text-white mt-2 bg-emerald-600/50 px-3 py-1 rounded-full border border-emerald-400/50 shadow-sm backdrop-blur-sm">
              Confidence: {(sig.confidence * 100).toFixed(1)}%
            </span>
          )}
        </div>
      );
    }
    
    if (direction === 'DOWN' || direction === 'SELL' || direction === -1) {
      return (
        <div className="flex flex-col items-center">
          <div className="relative">
            <div className="absolute inset-0 bg-white rounded-full blur-xl opacity-30 animate-pulse"></div>
            <ArrowDownCircle size={64} className="text-white mb-2 relative z-10" />
          </div>
          <span className="text-4xl font-black text-white tracking-tight drop-shadow-sm">SELL</span>
          {sig.confidence && (
            <span className="text-sm font-bold text-white mt-2 bg-rose-600/50 px-3 py-1 rounded-full border border-rose-400/50 shadow-sm backdrop-blur-sm">
              Confidence: {(sig.confidence * 100).toFixed(1)}%
            </span>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center">
        <MinusCircle size={64} className="text-white mb-2 opacity-80" />
        <span className="text-4xl font-black text-white tracking-tight drop-shadow-sm">FLAT</span>
      </div>
    );
  };

  return (
    <Card className={`flex flex-col h-full relative overflow-hidden shadow-lg transition-all duration-300 ${bgClass}`}>
      <div className="flex justify-between items-center mb-6">
        <h2 className={`text-lg font-extrabold ${titleColor}`}>Live Signal</h2>
        <div className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${badgeClass}`}>
          <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
          REAL-TIME
        </div>
      </div>
      
      <div className="flex-1 flex flex-col items-center justify-center mb-6">
        {getBadge(signal)}
      </div>

      <div className={`mt-auto border-t border-white/10 pt-4 flex items-center justify-between text-xs font-semibold`}>
        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md border ${timeClass}`}>
          <Clock size={14} className={timeIconClass} />
          {signal?.timestamp ? new Date(signal.timestamp).toLocaleTimeString() : '--:--:--'}
        </div>
        <span className={`uppercase tracking-widest text-[10px] font-bold ${tfClass}`}>1H Timeframe</span>
      </div>
    </Card>
  );
};

export default FinalSignalCard;
