import React, { useState } from 'react';
import Card from '../Card';
import { Activity, Clock, CheckCircle2, XCircle, AlertCircle, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';

const StudiesHistoryTable = ({ studies, onRefresh, limit }) => {
  const [expanded, setExpanded] = useState(false);
  
  const getStatusBadge = (status) => {
    switch (status) {
      case 'running':
        return (
          <span className="px-2.5 py-1 bg-yellow-100 text-yellow-700 border border-yellow-200 rounded-full text-xs font-medium dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800 flex items-center space-x-1 w-max">
            <Activity className="w-3 h-3 animate-pulse" />
            <span>Đang chạy</span>
          </span>
        );
      case 'completed':
        return (
          <span className="px-2.5 py-1 bg-green-100 text-green-700 border border-green-200 rounded-full text-xs font-medium dark:bg-green-900/30 dark:text-green-400 dark:border-green-800 flex items-center space-x-1 w-max">
            <CheckCircle2 className="w-3 h-3" />
            <span>Hoàn thành</span>
          </span>
        );
      case 'failed':
        return (
          <span className="px-2.5 py-1 bg-red-100 text-red-700 border border-red-200 rounded-full text-xs font-medium dark:bg-red-900/30 dark:text-red-400 dark:border-red-800 flex items-center space-x-1 w-max">
            <XCircle className="w-3 h-3" />
            <span>Lỗi</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-full text-xs font-medium dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 flex items-center space-x-1 w-max">
            <AlertCircle className="w-3 h-3" />
            <span>Đã hủy</span>
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 bg-slate-100 text-slate-600 border border-slate-200 rounded-full text-xs font-medium dark:bg-slate-800 dark:text-slate-400 w-max">
            {status}
          </span>
        );
    }
  };

  const calculateProgress = (completed, failed, total) => {
    if (!total || total === 0) return 0;
    const p = ((completed + failed) / total) * 100;
    return p > 100 ? 100 : p;
  };

  const displayStudies = limit && !expanded ? studies.slice(0, limit) : studies;
  const hasMore = limit && studies.length > limit;

  return (
    <Card title="Lịch sử Feature Studies" icon={Clock}>
      {studies.length === 0 ? (
        <div className="text-center py-8 text-slate-500 dark:text-slate-400 text-sm">
          Chưa có Study nào được tạo.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 text-sm uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                <th className="px-4 py-3 font-semibold">Study ID</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold w-1/3">Tiến độ</th>
                <th className="px-4 py-3 font-semibold text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {displayStudies.map((study) => (
                <tr key={study.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {study.id.split('-')[0]}...
                    </div>
                    <div className="text-xs text-slate-500">
                      {new Date(study.created_at + 'Z').toLocaleString()}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {getStatusBadge(study.status)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex-1 bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${calculateProgress(study.completed_trials, study.failed_trials, study.total_trials)}%` }}
                        ></div>
                      </div>
                      <span className="text-xs text-slate-500 whitespace-nowrap">
                        {study.completed_trials + study.failed_trials} / {study.total_trials}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <a
                      href={`/feature-selector/study/${study.id}`}
                      className="inline-flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:hover:bg-blue-900/40 px-3 py-1.5 rounded-md"
                    >
                      <span>Xem chi tiết</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {hasMore && (
             <div className="pt-4 flex justify-center border-t border-slate-100 dark:border-slate-800 mt-2">
                <button 
                   onClick={() => setExpanded(!expanded)}
                   className="flex items-center space-x-1 text-sm text-slate-500 hover:text-blue-600 transition-colors bg-slate-50 hover:bg-blue-50 dark:bg-slate-800/50 dark:hover:bg-slate-800 px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 shadow-sm"
                >
                   <span>{expanded ? 'Thu gọn' : `Xem tất cả (${studies.length})`}</span>
                   {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
             </div>
          )}
        </div>
      )}
    </Card>
  );
};

export default StudiesHistoryTable;
