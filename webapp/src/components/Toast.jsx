import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, AlertCircle, X } from 'lucide-react';

const Toast = ({ message, type = 'success', onClose, visible }) => {
  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        onClose();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [visible, onClose]);

  const icons = {
    success: <CheckCircle className="w-5 h-5 text-emerald-500" />,
    error: <XCircle className="w-5 h-5 text-rose-500" />,
    warning: <AlertCircle className="w-5 h-5 text-amber-500" />
  };

  const bgColors = {
    success: 'bg-white dark:bg-slate-800 border-emerald-100 dark:border-emerald-900/30',
    error: 'bg-white dark:bg-slate-800 border-rose-100 dark:border-rose-900/30',
    warning: 'bg-white dark:bg-slate-800 border-amber-100 dark:border-amber-900/30'
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
          className="fixed bottom-6 right-6 z-[100] flex items-center shadow-xl shadow-black/5 dark:shadow-black/20 rounded-xl overflow-hidden"
        >
          <div className={`flex items-center p-4 border ${bgColors[type]}`}>
            {icons[type]}
            <p className="ml-3 mr-6 text-sm font-medium text-slate-700 dark:text-slate-200">{message}</p>
            <button 
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-300 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Toast;
