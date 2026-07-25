import React from 'react';

const FeatureSetTable = ({ features }) => {
  if (!features || features.length === 0) {
    return <p className="text-slate-500 italic py-4">No features defined in this set.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 mt-4">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          <tr>
            <th className="px-4 py-3 font-medium">Feature Name</th>
            <th className="px-4 py-3 font-medium">Indicator</th>
            <th className="px-4 py-3 font-medium">Parameters</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
          {features.map((feat, idx) => (
            <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
              <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                {feat.name}
              </td>
              <td className="px-4 py-3">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800">
                  {feat.fn}
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  {Object.entries(feat.params || {}).map(([key, val]) => (
                    <span key={key} className="inline-flex items-center px-2 py-1 rounded text-xs bg-white text-slate-700 border border-slate-200 shadow-sm dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600">
                      <span className="font-medium mr-1.5 text-slate-500 dark:text-slate-400">{key}:</span> {val}
                    </span>
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default FeatureSetTable;
