import React from 'react';
import Card from '../Card';
import { Database, LayoutGrid, Brain, Share2, CheckCircle2, Loader2, XCircle } from 'lucide-react';

const PipelineStatusWidget = ({ status }) => {
  const steps = [
    { id: 'connectors', name: 'Connectors', icon: Database, state: 'success', time: '10 mins ago' },
    { id: 'datahub', name: 'DataHub', icon: LayoutGrid, state: 'success', time: '9 mins ago' },
    { id: 'predict', name: 'Predict', icon: Brain, state: 'running', time: 'In progress...' },
    { id: 'aggregator', name: 'Aggregator', icon: Share2, state: 'pending', time: 'Waiting' }
  ];

  return (
    <Card className="hover:shadow-md transition-shadow">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-extrabold text-slate-800">Pipeline Status</h2>
        <span className="text-[10px] bg-slate-100 text-slate-400 px-2 py-0.5 rounded-md font-bold uppercase tracking-widest">[MOCK]</span>
      </div>
      
      <div className="flex flex-col space-y-4">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          
          let StatusIcon = null;
          let statusTextClass = "";
          if (step.state === 'success') {
            StatusIcon = <CheckCircle2 size={18} className="text-emerald-500" />;
            statusTextClass = "text-emerald-500 bg-emerald-50 border-emerald-100";
          } else if (step.state === 'running') {
            StatusIcon = <Loader2 size={18} className="text-blue-500 animate-spin" />;
            statusTextClass = "text-blue-500 bg-blue-50 border-blue-100";
          } else if (step.state === 'error') {
            StatusIcon = <XCircle size={18} className="text-rose-500" />;
            statusTextClass = "text-rose-500 bg-rose-50 border-rose-100";
          } else {
            // Pending
            StatusIcon = <div className="w-4 h-4 rounded-full border-2 border-slate-300"></div>;
            statusTextClass = "text-slate-500 bg-slate-50 border-slate-200";
          }
          
          return (
            <div key={step.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors">
              <div className="flex items-center gap-4">
                <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${step.state === 'success' ? 'bg-emerald-100 text-emerald-600' : step.state === 'running' ? 'bg-blue-100 text-blue-600' : 'bg-white border border-slate-200 text-slate-400'}`}>
                  <Icon size={18} />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-slate-700">{step.name}</span>
                  <span className="text-[10px] font-medium text-slate-500">{step.time}</span>
                </div>
              </div>
              
              <div className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${statusTextClass}`}>
                {StatusIcon}
                <span className="capitalize">{step.state}</span>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};

export default PipelineStatusWidget;
