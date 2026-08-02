import { useEffect } from 'react';
import ReactDOM from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Info, CheckCircle, X } from 'lucide-react';
import { useAppStore } from '../../store';
import type { Alert } from '../../types';

function ToastIcon({ type }: { type: Alert['type'] }) {
  switch (type) {
    case 'critical': return <AlertTriangle size={14} className="text-red-400" />;
    case 'warning': return <AlertTriangle size={14} className="text-amber-400" />;
    case 'success': return <CheckCircle size={14} className="text-emerald-400" />;
    default: return <Info size={14} className="text-blue-400" />;
  }
}

function Toast({ alert }: { alert: Alert }) {
  const dismissNotification = useAppStore(s => s.dismissNotification);

  useEffect(() => {
    const timer = setTimeout(() => {
      dismissNotification();
    }, 5000);
    return () => clearTimeout(timer);
  }, [alert.id, dismissNotification]);

  const borderColor = {
    critical: 'border-l-red-500',
    warning: 'border-l-amber-500',
    success: 'border-l-emerald-500',
    info: 'border-l-blue-500',
  }[alert.type];

  return (
    <motion.div
      initial={{ x: 320, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 320, opacity: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`bg-surface border border-border border-l-2 ${borderColor} rounded-lg shadow-xl p-3 flex items-start gap-3 max-w-xs w-full`}
      role="alert"
      aria-live="assertive"
      style={{ willChange: 'transform' }}
    >
      <div className="shrink-0 mt-0.5">
        <ToastIcon type={alert.type} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-slate-100 truncate">{alert.title}</p>
        <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{alert.message}</p>
      </div>
      <button
        onClick={dismissNotification}
        className="shrink-0 text-slate-500 hover:text-slate-300 transition-colors"
        aria-label="Dismiss notification"
      >
        <X size={12} />
      </button>
    </motion.div>
  );
}

export function NotificationToast() {
  const notificationQueue = useAppStore(s => s.notificationQueue);
  const currentToast = notificationQueue[0];

  const portal = document.getElementById('toast-root') ?? (() => {
    const el = document.createElement('div');
    el.id = 'toast-root';
    el.style.cssText = 'position:fixed;top:16px;right:16px;z-index:9999;pointer-events:auto;';
    document.body.appendChild(el);
    return el;
  })();

  return ReactDOM.createPortal(
    <AnimatePresence>
      {currentToast && <Toast key={0} alert={currentToast} />}
    </AnimatePresence>,
    portal
  );
}
