import React from 'react';
import { Link } from 'react-router-dom';
import Card from '../Card';

const ModelCard = ({ model }) => {
  const isShadow = model.status?.toLowerCase() === 'shadow';
  const isActive = model.status?.toLowerCase() === 'active' || model.is_promoted;
  const isRetired = model.status?.toLowerCase() === 'retired';
  
  const statusColor = isActive ? 'bg-blue-100 text-blue-700' :
                      isRetired ? 'bg-red-100 text-red-700' :
                      isShadow ? 'bg-yellow-100 text-yellow-700' :
                      'bg-slate-100 text-slate-700';

  const statusText = model.status || (model.is_promoted ? 'Active' : 'Standby');

  return (
    <Card className="flex flex-row justify-between items-center w-full gap-4 hover:-translate-y-1 transition-transform duration-300">
      <div className="flex flex-col gap-2 flex-1">
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-bold text-slate-800">{model.name || `Model ${model.model_id || 'Unknown'}`}</h3>
          <span className={`px-3 py-1 rounded-xl text-xs font-bold uppercase tracking-wider ${statusColor}`}>
            {statusText}
          </span>
        </div>
        <div className="text-sm text-slate-500">
          <span className="font-semibold text-slate-700 mr-2">{model.model_type || 'Unknown Type'}</span>
          | Version: <span className="font-semibold text-slate-700 ml-1">{model.version || 'v1.0'}</span>
        </div>
      </div>
      <div className="flex-shrink-0">
        <Link 
          to={`/models/${model.model_id || '1'}`}
          className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-xl shadow-md transition-colors"
        >
          View Details
        </Link>
      </div>
    </Card>
  );
};

export default ModelCard;
