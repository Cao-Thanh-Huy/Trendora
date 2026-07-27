import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Activity, CheckCircle2, XCircle, AlertCircle, Trash2, Clock, Zap } from 'lucide-react';
import Card from '../components/Card';
import ConfirmModal from '../components/ConfirmModal';
import Toast from '../components/Toast';

const API_BASE = 'http://localhost:8000/api';

const StudyDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [study, setStudy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
  };

  const fetchStudy = async () => {
    try {
      const res = await fetch(`${API_BASE}/feature_selector/studies/${id}`);
      if (!res.ok) {
        if (res.status === 404) {
          showToast("Study not found.", "error");
          setTimeout(() => navigate('/feature-selector'), 1500);
          return;
        }
        throw new Error('Failed to fetch study details');
      }
      const data = await res.json();
      setStudy(data);
    } catch (err) {
      console.error(err);
      showToast("Error loading study details.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudy();
    const interval = setInterval(() => {
      // Only poll if study is running
      if (study?.status === 'running') {
        fetchStudy();
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [study?.status]);

  const handleCancel = async () => {
    setIsCancelModalOpen(false);
    try {
      const res = await fetch(`${API_BASE}/feature_selector/studies/${id}/cancel`, { method: 'POST' });
      if (res.ok) {
        showToast("Study cancelled successfully.", "success");
        fetchStudy();
      } else {
        showToast("Failed to cancel study.", "error");
      }
    } catch (err) {
      showToast("Error cancelling study.", "error");
    }
  };

  const handleDelete = async () => {
    setIsDeleteModalOpen(false);
    try {
      const res = await fetch(`${API_BASE}/feature_selector/studies/${id}`, { method: 'DELETE' });
      if (res.ok) {
        navigate('/feature-selector');
      } else {
        showToast("Failed to delete study.", "error");
      }
    } catch (err) {
      showToast("Error deleting study.", "error");
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'running':
        return (
          <span className="px-3 py-1 bg-yellow-100 text-yellow-700 border border-yellow-200 rounded-full text-sm font-medium dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800 flex items-center space-x-1.5 w-max">
            <Activity className="w-4 h-4 animate-pulse" />
            <span>Đang chạy</span>
          </span>
        );
      case 'completed':
        return (
          <span className="px-3 py-1 bg-green-100 text-green-700 border border-green-200 rounded-full text-sm font-medium dark:bg-green-900/30 dark:text-green-400 dark:border-green-800 flex items-center space-x-1.5 w-max">
            <CheckCircle2 className="w-4 h-4" />
            <span>Hoàn thành</span>
          </span>
        );
      case 'failed':
        return (
          <span className="px-3 py-1 bg-red-100 text-red-700 border border-red-200 rounded-full text-sm font-medium dark:bg-red-900/30 dark:text-red-400 dark:border-red-800 flex items-center space-x-1.5 w-max">
            <XCircle className="w-4 h-4" />
            <span>Lỗi</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="px-3 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-full text-sm font-medium dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 flex items-center space-x-1.5 w-max">
            <AlertCircle className="w-4 h-4" />
            <span>Đã hủy</span>
          </span>
        );
      default:
        return (
          <span className="px-3 py-1 bg-slate-100 text-slate-600 border border-slate-200 rounded-full text-sm font-medium dark:bg-slate-800 dark:text-slate-400 w-max">
            {status}
          </span>
        );
    }
  };

  const getTrialStatusBadge = (state) => {
    switch (state) {
      case 'running':
        return <span className="text-yellow-600 dark:text-yellow-400 font-medium">Running</span>;
      case 'completed':
        return <span className="text-green-600 dark:text-green-400 font-medium">Completed</span>;
      case 'failed':
        return <span className="text-red-600 dark:text-red-400 font-medium">Failed</span>;
      case 'cancelled':
        return <span className="text-slate-500 font-medium">Cancelled</span>;
      default:
        return <span className="text-slate-400">Pending</span>;
    }
  };

  if (loading && !study) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <p className="text-slate-500 animate-pulse">Loading Study Details...</p>
      </div>
    );
  }

  if (!study) return null;

  const progressPercent = study.total_trials > 0 
    ? ((study.completed_trials + study.failed_trials) / study.total_trials) * 100 
    : 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <button 
            onClick={() => navigate('/feature-selector')}
            className="flex items-center space-x-1 text-sm text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 mb-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại Feature Selector</span>
          </button>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Zap className="w-6 h-6 text-blue-500" />
            <span>Study Details</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 font-mono text-sm">
            ID: {study.id}
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          {study.status === 'running' && (
            <button
              onClick={() => setIsCancelModalOpen(true)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2"
            >
              <XCircle className="w-4 h-4" />
              <span>Hủy Study</span>
            </button>
          )}
          {['completed', 'failed', 'cancelled'].includes(study.status) && (
            <button
              onClick={() => setIsDeleteModalOpen(true)}
              className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-900/20 dark:hover:bg-red-900/40 dark:text-red-400 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 border border-red-200 dark:border-red-800/30"
            >
              <Trash2 className="w-4 h-4" />
              <span>Xóa Study</span>
            </button>
          )}
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-center">
          <div className="text-sm text-slate-500 dark:text-slate-400 mb-2">Trạng thái</div>
          {getStatusBadge(study.status)}
        </div>
        
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-center">
          <div className="text-sm text-slate-500 dark:text-slate-400 mb-2">Tiến độ chung</div>
          <div className="flex items-end gap-2 mb-2">
            <span className="text-2xl font-bold text-slate-800 dark:text-white">
              {study.completed_trials + study.failed_trials}
            </span>
            <span className="text-slate-500 mb-1">/ {study.total_trials}</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5">
            <div 
              className="bg-blue-500 h-1.5 rounded-full transition-all duration-500" 
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-center">
          <div className="text-sm text-slate-500 dark:text-slate-400 mb-2">Thành công / Lỗi</div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span className="text-lg font-semibold text-slate-800 dark:text-slate-200">{study.completed_trials}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <XCircle className="w-4 h-4 text-red-500" />
              <span className="text-lg font-semibold text-slate-800 dark:text-slate-200">{study.failed_trials}</span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-center">
          <div className="text-sm text-slate-500 dark:text-slate-400 mb-2">Thời gian tạo</div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-slate-400" />
            <span className="text-slate-800 dark:text-slate-200 font-medium">
              {new Date(study.created_at + 'Z').toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Trials Table */}
      <Card title={`Danh sách Trials (${study.trials?.length || 0})`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 text-sm uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                <th className="px-4 py-3 font-semibold">#</th>
                <th className="px-4 py-3 font-semibold">Trạng thái</th>
                <th className="px-4 py-3 font-semibold">Tham số (Params)</th>
                <th className="px-4 py-3 font-semibold text-right">Score (Eval)</th>
                <th className="px-4 py-3 font-semibold">Chi tiết / Lỗi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {study.trials?.map((trial) => {
                let paramsObj = {};
                try {
                  paramsObj = JSON.parse(trial.params);
                } catch(e) {}
                
                return (
                  <tr key={trial.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-4 py-3 text-slate-500 text-sm font-medium">
                      {trial.number}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {getTrialStatusBadge(trial.state)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(paramsObj).map(([k, v]) => (
                          <span key={k} className="px-2 py-0.5 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 rounded text-xs font-mono">
                            {k}: {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {trial.score !== null ? (
                        <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                          {(trial.score * 100).toFixed(2)}%
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 max-w-xs truncate">
                      {trial.error_msg ? (
                        <span className="text-red-500" title={trial.error_msg}>
                          {trial.error_msg.split('\n').pop() || trial.error_msg}
                        </span>
                      ) : (
                        trial.updated_at && (
                          <span className="text-xs text-slate-400">
                            Cập nhật: {new Date(trial.updated_at + 'Z').toLocaleTimeString()}
                          </span>
                        )
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmModal
        isOpen={isCancelModalOpen}
        title="Xác nhận hủy Study"
        message="Bạn có chắc chắn muốn hủy Study này? Các trial chưa chạy sẽ bị đánh dấu là 'Đã hủy'."
        onConfirm={handleCancel}
        onCancel={() => setIsCancelModalOpen(false)}
        confirmText="Hủy Study"
        variant="danger"
      />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Xác nhận xóa Study"
        message="Hành động này sẽ xóa vĩnh viễn Study và toàn bộ dữ liệu trial con. Không thể hoàn tác. Bạn có chắc chắn không?"
        onConfirm={handleDelete}
        onCancel={() => setIsDeleteModalOpen(false)}
        confirmText="Xóa vĩnh viễn"
        variant="danger"
      />

      {toast.show && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ ...toast, show: false })}
        />
      )}
    </div>
  );
};

export default StudyDetails;
