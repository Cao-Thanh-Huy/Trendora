import React from 'react';
import { Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';

const TableViewer = ({ data, loading, isExperimental, onDeleteColumn }) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center p-16">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin shadow-sm"></div>
          <p className="text-slate-500 font-medium animate-pulse text-sm">Loading dataset...</p>
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-16 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
        <div className="w-12 h-12 mb-3 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        </div>
        <p className="text-slate-600 font-medium">No data found</p>
        <p className="text-slate-400 text-sm mt-1">There are no records to display in this view.</p>
        <button onClick={() => window.location.reload()} className="mt-4 px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-sm font-medium transition-colors">Tải lại dữ liệu</button>
      </div>
    );
  }

  const columns = Object.keys(data[0]);
  const isNumericMap = columns.reduce((acc, col) => {
    const nonNullRow = data.find(row => row[col] !== null && row[col] !== undefined);
    acc[col] = nonNullRow ? typeof nonNullRow[col] === 'number' : false;
    return acc;
  }, {});

  const isSparse = columns.length <= 4;

  return (
    <div className={`overflow-x-auto w-full custom-scrollbar pb-2 ${isSparse ? 'flex justify-center' : ''}`}>
      <div className={`inline-block align-middle ${isSparse ? 'w-full max-w-6xl' : 'min-w-full'}`}>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ring-1 ring-slate-900/5">
          <table className={`min-w-full divide-y divide-slate-200 ${isSparse ? 'table-fixed' : ''}`}>
            <thead className="bg-slate-50/80 sticky top-0 z-10 backdrop-blur-sm border-b border-slate-200">
              <tr>
                {columns.map((col, idx) => {
                  const isLastCol = idx === columns.length - 1;
                  let alignClass = 'text-left';
                  let flexAlignClass = '';
                  
                  if (isLastCol) {
                    alignClass = 'text-right';
                    flexAlignClass = 'flex-row-reverse';
                  } else if (col !== 'ts' && isNumericMap[col]) {
                    alignClass = 'text-right';
                    flexAlignClass = 'flex-row-reverse';
                  }

                  return (
                    <th key={col} className={`px-10 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider group whitespace-nowrap ${alignClass}`}>
                      <div className={`flex items-center gap-2 ${flexAlignClass}`}>
                        <span>{col}</span>
                        {isExperimental && col !== 'ts' && (
                          <button 
                            onClick={() => onDeleteColumn(col)} 
                            className="opacity-0 group-hover:opacity-100 transition-all duration-200 text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-md"
                            title="Delete column"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <motion.tbody 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="divide-y divide-slate-100 bg-white"
            >
              {data.map((row, rowIdx) => (
                <tr 
                  key={row.ts || rowIdx} 
                  className="hover:bg-blue-50/40 even:bg-slate-50/40 transition-colors group/row"
                >
                  {columns.map((col, idx) => {
                    let cellValue = row[col];
                    const isLastCol = idx === columns.length - 1;
                    const isNumeric = col !== 'ts' && isNumericMap[col];
                    
                    if (col === 'ts') {
                      const d = new Date(row[col]);
                      const pad = (n) => n.toString().padStart(2, '0');
                      cellValue = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
                    } else if (typeof cellValue === 'number') {
                      const isLarge = Math.abs(cellValue) > 1000;
                      cellValue = new Intl.NumberFormat('en-US', { 
                        minimumFractionDigits: isLarge ? 2 : 4,
                        maximumFractionDigits: isLarge ? 2 : 4 
                      }).format(cellValue);
                    } else if (cellValue === null || cellValue === undefined) {
                      cellValue = '-';
                    }

                    let alignClass = 'text-left';
                    if (isLastCol) {
                      alignClass = 'text-right';
                    } else if (isNumeric) {
                      alignClass = 'text-right';
                    }

                    const colorClass = col === 'ts' ? 'text-slate-500' : 'text-slate-700';
                    const fontClass = isNumeric ? 'font-medium' : '';

                    return (
                      <td key={col} className={`px-10 py-4 whitespace-nowrap text-sm tabular-nums ${colorClass} ${fontClass} ${alignClass}`}>
                        {cellValue}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </motion.tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
export default TableViewer;
