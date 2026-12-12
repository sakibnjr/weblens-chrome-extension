import React, { useState } from 'react';
import { Check, Copy, ShieldAlert, Loader2, RefreshCw } from 'lucide-react';
import { copyTextToClipboard } from '../shared/chromeApi';

export const BrandLogo: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => {
  const dim = size === 'sm' ? 'h-6 w-6' : 'h-7 w-7';
  return (
    <div
      className={`${dim} relative flex items-center justify-center rounded-lg bg-[#111113] dark:bg-white shadow-sm`}
    >
      <span className="h-2.5 w-2.5 rounded-full border-[2px] border-white dark:border-zinc-950" />
      <span className="absolute right-1 top-1 h-1 w-1 rounded-full bg-emerald-400" />
    </div>
  );
};

export const CopyButton: React.FC<{
  text: string;
  label?: string;
  className?: string;
  onCopied?: () => void;
  title?: string;
}> = ({ text, label, className = '', onCopied, title = 'Copy to clipboard' }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopied(true);
      onCopied?.();
      setTimeout(() => setCopied(false), 1400);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={title}
      className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-medium transition-colors text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-black/[0.05] dark:hover:bg-surface-750 ${className}`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {label && <span>{copied ? 'Copied' : label}</span>}
    </button>
  );
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}> = ({ label, value, sub, accent = 'text-zinc-900 dark:text-zinc-100' }) => (
  <div className="wl-panel-subtle p-2.5">
    <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
      {label}
    </div>
    <div className={`mt-0.5 text-base font-bold tracking-tight tabular-nums ${accent}`}>
      {value}
    </div>
    {sub && (
      <div className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
        {sub}
      </div>
    )}
  </div>
);

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}> = ({ title, subtitle, right }) => (
  <div className="flex items-center justify-between gap-2 mb-2">
    <div>
      <h3 className="text-xs font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
        {title}
      </h3>
      {subtitle && (
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{subtitle}</p>
      )}
    </div>
    {right}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="wl-panel-subtle flex flex-col items-center justify-center px-4 py-8 text-center">
    <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-white dark:bg-surface-800 text-zinc-700 dark:text-zinc-300 shadow-sm">
      {icon}
    </div>
    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{title}</div>
    <p className="mt-1 max-w-[260px] text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({
  label = 'Analyzing page…',
}) => (
  <div className="flex flex-col items-center justify-center py-12 text-center">
    <Loader2 className="h-5 w-5 animate-spin text-zinc-900 dark:text-zinc-100" />
    <p className="mt-2.5 text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
  </div>
);

export const RestrictedBanner: React.FC<{
  reason: string;
  onRetry?: () => void;
}> = ({ reason, onRetry }) => (
  <div className="wl-card border-amber-200/80 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/5 p-4 text-center">
    <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-500">
      <ShieldAlert className="h-5 w-5" />
    </div>
    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
      Page Inspection Restricted
    </div>
    <p className="mt-1 text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
      {reason}
    </p>
    {onRetry && (
      <button type="button" onClick={onRetry} className="wl-btn-secondary mt-3">
        <RefreshCw className="h-3.5 w-3.5" />
        Retry Inspection
      </button>
    )}
  </div>
);
