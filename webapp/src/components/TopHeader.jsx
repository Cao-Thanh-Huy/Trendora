import React from 'react';
import { Bot } from 'lucide-react';

const TopHeader = () => {
  return (
    <header className="fixed top-0 w-full z-50 h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6">
      <div className="font-bold text-xl text-blue-600">Trendora</div>
      <div className="bg-green-50 text-green-700 px-3 py-1 rounded-full text-sm font-medium flex items-center gap-2">
        <Bot size={16} />
        <span>AI Financial Analyst</span>
      </div>
    </header>
  );
};

export default TopHeader;
