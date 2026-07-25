import React from 'react';
import ModelCard from './ModelCard';

const ModelsGrid = ({ models }) => {
  if (!models || models.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-slate-400">
        <p>No models found.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {models.map((model, idx) => (
        <ModelCard key={model.model_id || idx} model={model} />
      ))}
    </div>
  );
};

export default ModelsGrid;
