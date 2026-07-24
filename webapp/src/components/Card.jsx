import React from 'react';

const Card = ({ children, title, className = '' }) => {
  return (
    <div className={`bg-white rounded-3xl shadow-[8px_8px_16px_#e2e8f0,-8px_-8px_16px_#ffffff] p-6 ${className}`}>
      {title && <h2 className="text-xl font-bold text-slate-700 mb-4 tracking-tight">{title}</h2>}
      {children}
    </div>
  );
};

export default Card;
