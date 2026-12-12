import React, { useCallback, useState } from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  variant?: 'success' | 'error' | 'info';
}

export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (text: string, variant: ToastMessage['variant'] = 'success') => {
      const id = Date.now();
      setToast({ id, text, variant });
      setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, 2200);
    },
    []
  );

  return { toast, showToast };
}

export const ToastBanner: React.FC<{ toast: ToastMessage | null }> = ({ toast }) => {
  if (!toast) return null;
  const styles =
    toast.variant === 'error'
      ? 'border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-950/95 text-red-700 dark:text-red-100'
      : toast.variant === 'info'
      ? 'border-slate-200 dark:border-brand-500/40 bg-white dark:bg-surface-900/95 text-slate-800 dark:text-zinc-100'
      : 'border-emerald-200 dark:border-emerald-500/40 bg-white dark:bg-surface-900/95 text-emerald-700 dark:text-emerald-100';

  const Icon =
    toast.variant === 'error'
      ? AlertCircle
      : toast.variant === 'info'
      ? Info
      : CheckCircle2;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-3 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md animate-slide-up whitespace-nowrap ${styles}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{toast.text}</span>
    </div>
  );
};
