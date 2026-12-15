import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X, ShieldAlert } from 'lucide-react';

interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface AlertModalPayload {
  type: 'success' | 'danger' | 'info';
  title: string;
  message: string;
  details?: string[];
  confirmText?: string;
}

interface AlertContextValue {
  pushToast: (text: string, type?: ToastItem['type']) => void;
  showAlert: (payload: AlertModalPayload) => void;
  showSuccess: (title: string, message: string, details?: string[]) => void;
  showDanger: (title: string, message: string, details?: string[]) => void;
}

const ToastContext = createContext<AlertContextValue>({
  pushToast: () => {},
  showAlert: () => {},
  showSuccess: () => {},
  showDanger: () => {},
});

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [modalAlert, setModalAlert] = useState<AlertModalPayload | null>(null);

  const showAlert = useCallback((payload: AlertModalPayload) => {
    setModalAlert(payload);
  }, []);

  const showSuccess = useCallback((title: string, message: string, details?: string[]) => {
    setModalAlert({ type: 'success', title, message, details });
  }, []);

  const showDanger = useCallback((title: string, message: string, details?: string[]) => {
    setModalAlert({ type: 'danger', title, message, details });
  }, []);

  const pushToast = useCallback((text: string, type: ToastItem['type'] = 'success') => {
    if (type === 'success') {
      setModalAlert({
        type: 'success',
        title: 'Success',
        message: text,
      });
      return;
    }
    if (type === 'error') {
      setModalAlert({
        type: 'danger',
        title: 'Action Required',
        message: text,
      });
      return;
    }
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  useEffect(() => {
    if (!modalAlert) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalAlert(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalAlert]);

  const isDanger = modalAlert?.type === 'danger';
  const isSuccess = modalAlert?.type === 'success';

  return (
    <ToastContext.Provider value={{ pushToast, showAlert, showSuccess, showDanger }}>
      {children}

      {/* Info Toasts */}
      <div
        className="fixed bottom-20 sm:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-[60] flex flex-col gap-2 pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border bg-[#14231B]/95 backdrop-blur-md border-[#2E9D63]/40 text-[#F4F7F5] shadow-xl text-sm font-medium w-full sm:max-w-sm"
          >
            <Info className="w-4 h-4 text-[#34D399] shrink-0" />
            <span>{t.text}</span>
          </div>
        ))}
      </div>

      {/* Premium Success / Danger Alert Modal */}
      {modalAlert && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 animate-fadeIn"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="ft-alert-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalAlert(null);
          }}
        >
          <div
            className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden transition-all ${
              isDanger
                ? 'bg-[#1A1012] border-red-500/45 shadow-[0_20px_60px_rgba(239,68,68,0.22)]'
                : isSuccess
                ? 'bg-[#102118] border-[#34D399]/45 shadow-[0_20px_60px_rgba(52,211,153,0.20)]'
                : 'bg-[#14231B] border-[#2E9D63]/45 shadow-[0_20px_60px_rgba(0,0,0,0.5)]'
            }`}
          >
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                      isDanger
                        ? 'bg-red-500/15 border-red-500/40 text-red-400'
                        : isSuccess
                        ? 'bg-[#2E9D63]/20 border-[#34D399]/40 text-[#34D399]'
                        : 'bg-[#1A2C22] border-[#2E9D63]/40 text-[#34D399]'
                    }`}
                  >
                    {isDanger ? (
                      <ShieldAlert className="w-6 h-6" />
                    ) : isSuccess ? (
                      <CheckCircle2 className="w-6 h-6" />
                    ) : (
                      <Info className="w-6 h-6" />
                    )}
                  </div>
                  <div>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-widest ${
                        isDanger ? 'text-red-400' : 'text-[#34D399]'
                      }`}
                    >
                      {isDanger ? 'Danger / Validation Alert' : isSuccess ? 'Success Alert' : 'Notice'}
                    </span>
                    <h3 id="ft-alert-modal-title" className="text-base sm:text-lg font-display font-bold text-[#F4F7F5]">
                      {modalAlert.title}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalAlert(null)}
                  aria-label="Close alert modal"
                  className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#9BB3A4] hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-[#D6E4DC] leading-relaxed">{modalAlert.message}</p>

              {modalAlert.details && modalAlert.details.length > 0 && (
                <ul
                  className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    isDanger
                      ? 'bg-red-500/10 border-red-500/30 text-red-200'
                      : 'bg-[#0D1712] border-[#233B2E] text-[#9BB3A4]'
                  }`}
                >
                  {modalAlert.details.map((d, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          isDanger ? 'text-red-400' : 'text-[#34D399]'
                        }`}
                      />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setModalAlert(null)}
                  className={
                    isDanger
                      ? 'min-h-[42px] px-5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold shadow-lg shadow-red-600/25 transition'
                      : 'ft-btn-primary text-xs px-5'
                  }
                >
                  {modalAlert.confirmText || (isDanger ? 'Review & Fix' : 'Continue')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};

export function useToast() {
  return useContext(ToastContext);
}

export function useAlert() {
  const { showAlert, showSuccess, showDanger } = useContext(ToastContext);
  return { showAlert, showSuccess, showDanger };
}
