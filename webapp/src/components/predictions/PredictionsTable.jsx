import React from 'react';

const PredictionsTable = ({ history }) => {
  const getPredictionBadge = (direction) => {
    const dir = String(direction).toUpperCase();
    if (dir === 'UP' || dir === 'BUY' || dir === '1') {
      return <span className="px-3 py-1 bg-green-100 text-green-700 rounded-xl text-xs font-bold whitespace-nowrap">UP 🚀</span>;
    }
    if (dir === 'DOWN' || dir === 'SELL' || dir === '-1') {
      return <span className="px-3 py-1 bg-red-100 text-red-700 rounded-xl text-xs font-bold whitespace-nowrap">DOWN 🔻</span>;
    }
    return <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold whitespace-nowrap">FLAT ➖</span>;
  };

  const isMatch = (predicted, actual) => {
    if (!actual) return null; // unknown yet
    const p = String(predicted).toUpperCase();
    const a = String(actual).toUpperCase();
    const isUp = (v) => v === 'UP' || v === 'BUY' || v === '1';
    const isDown = (v) => v === 'DOWN' || v === 'SELL' || v === '-1';
    if (isUp(p) && isUp(a)) return true;
    if (isDown(p) && isDown(a)) return true;
    if (!isUp(p) && !isDown(p) && !isUp(a) && !isDown(a)) return true;
    return false;
  };

  return (
    <div className="overflow-x-auto -mx-6 -my-6">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/50">
            <th className="py-4 px-6 text-sm font-semibold text-slate-500 uppercase tracking-wider">Time</th>
            <th className="py-4 px-6 text-sm font-semibold text-slate-500 uppercase tracking-wider">Model</th>
            <th className="py-4 px-6 text-sm font-semibold text-slate-500 uppercase tracking-wider">Prediction</th>
            <th className="py-4 px-6 text-sm font-semibold text-slate-500 uppercase tracking-wider">Actual</th>
            <th className="py-4 px-6 text-sm font-semibold text-slate-500 uppercase tracking-wider">Confidence</th>
            <th className="py-4 px-6 text-sm font-semibold text-slate-500 uppercase tracking-wider">Reasoning</th>
          </tr>
        </thead>
        <tbody>
          {history.length === 0 ? (
            <tr>
              <td colSpan="6" className="py-8 text-center text-slate-400 font-medium">
                No prediction history available.
              </td>
            </tr>
          ) : (
            history.map((row, idx) => {
              const match = isMatch(row.direction || row.signal, row.actual);
              let rowClass = "border-b border-slate-50 hover:bg-slate-50/50 transition-colors";
              let predCellClass = "py-4 px-6";
              
              if (match === true) {
                 predCellClass += " bg-green-500/10";
              } else if (match === false) {
                 predCellClass += " bg-red-500/10";
              }

              return (
              <tr key={idx} className={rowClass}>
                <td className={`py-4 px-6 text-sm text-slate-700`}>
                  {row.timestamp ? new Date(row.timestamp).toLocaleString() : 'N/A'}
                </td>
                <td className={`py-4 px-6 text-sm font-medium text-slate-800`}>
                  {row.model_name || 'Ensemble'}
                </td>
                <td className={predCellClass}>
                  {getPredictionBadge(row.direction || row.signal)}
                </td>
                <td className={predCellClass}>
                  {row.actual ? getPredictionBadge(row.actual) : <span className="text-slate-400 italic">Waiting...</span>}
                </td>
                <td className={`py-4 px-6 text-sm text-slate-700`}>
                  {row.confidence ? (
                    <div className="flex flex-col gap-1 w-24">
                      <span className="font-semibold text-slate-700">{(row.confidence * 100).toFixed(1)}%</span>
                      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                        <div 
                          className="bg-blue-500 h-full rounded-full transition-all duration-500 ease-out" 
                          style={{ width: `${row.confidence * 100}%` }}
                        />
                      </div>
                    </div>
                  ) : 'N/A'}
                </td>
                <td className={`py-4 px-6 text-sm text-slate-500 truncate max-w-xs`} title={row.reasoning || ''}>
                  {row.reasoning || 'N/A'}
                </td>
              </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};

export default PredictionsTable;
