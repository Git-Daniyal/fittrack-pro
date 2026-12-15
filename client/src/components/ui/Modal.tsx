import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    const focusTimer = setTimeout(() => {
      if (panelRef.current && !panelRef.current.contains(document.activeElement)) {
        panelRef.current.focus();
      }
    }, 10);

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      lastFocusedRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ft-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full ${maxWidthClass} max-h-[90dvh] bg-[#14231B] border border-[#284435] rounded-[20px] shadow-2xl flex flex-col overflow-hidden focus:outline-none`}
      >
        <div className="shrink-0 flex items-start justify-between gap-4 px-4 sm:px-5 py-3.5 sm:py-4 bg-[#14231B]/95 backdrop-blur border-b border-[#233B2E]">
          <div className="min-w-0">
            <h2 id="ft-modal-title" className="text-base sm:text-lg font-bold text-[#F4F7F5] break-words">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[#9BB3A4] mt-0.5 break-words">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label="Close modal"
            className="shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#1A2C22] hover:bg-[#233B2E] text-[#9BB3A4] hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  );
};
