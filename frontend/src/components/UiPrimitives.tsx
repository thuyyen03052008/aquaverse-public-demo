import React, { useEffect } from 'react';
import { X, AlertTriangle, CheckCircle2, Info, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#102F36]/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[88vh] overflow-y-auto rounded-2xl border border-[#102F36]/15 bg-[#F5F8F3] shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#102F36]/10 bg-white/75 px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#102F36]">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-[#4A666B]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#4A666B] transition-colors hover:bg-[#DCEFE7] hover:text-[#102F36]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function ToastViewport() {
  const { toasts, dismissToast } = useAuth();
  const { t } = useLanguage();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 md:bottom-5"
    >
      {toasts.map((toast) => {
        const toneStyles =
          toast.tone === 'success'
            ? 'border-[#83C9B0]/35 bg-[#102F36] text-[#F5F8F3]'
            : toast.tone === 'error'
              ? 'border-red-300 bg-red-950 text-red-50'
              : toast.tone === 'warning'
                ? 'border-[#D79560]/60 bg-[#3B2608] text-amber-50'
                : 'border-[#102F36]/20 bg-[#0C242A] text-[#F5F8F3]';

        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error' || toast.tone === 'warning'
              ? AlertTriangle
              : Info;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${toneStyles}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#83C9B0]" />
            <p className="flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label={t('common.close')}
              className="rounded p-0.5 opacity-75 transition-opacity hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function LoadingPanel({ message }: { message?: string }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#102F36]/10 bg-white px-6 py-12 text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#DCEFE7] border-t-[#197E83]" />
      <p className="text-sm text-[#4A666B]">{message ?? t('common.loading')}</p>
    </div>
  );
}

export function ErrorPanel({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-red-50/80 px-5 py-4 text-sm text-red-900"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
        <p className="leading-relaxed">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 transition-colors hover:bg-red-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t('common.retry')}
        </button>
      )}
    </div>
  );
}
