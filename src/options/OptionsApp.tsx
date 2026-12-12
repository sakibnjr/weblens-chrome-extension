import React, { useCallback, useEffect, useState } from 'react';
import { Clock, ExternalLink, Globe } from 'lucide-react';
import { BrandLogo, SectionHeader } from '../components/CommonUI';
import { SettingsPanel } from '../components/SettingsPanel';
import { ToastBanner, useToast } from '../components/Toast';
import { applyThemeToDocument } from '../shared/chromeApi';
import { DEFAULT_SETTINGS, getAllStorage } from '../shared/storage';
import type { InspectionHistoryItem, WebLensSettings } from '../shared/types';

export const OptionsApp: React.FC = () => {
  const { toast, showToast } = useToast();
  const [settings, setSettings] = useState<WebLensSettings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<InspectionHistoryItem[]>([]);

  const load = useCallback(async () => {
    const store = await getAllStorage();
    setSettings(store.settings);
    applyThemeToDocument(store.settings.theme);
    setHistory(store.inspectionHistory);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-surface-950 text-slate-900 dark:text-zinc-100">
      <div className="mx-auto max-w-2xl px-5 py-8 space-y-6">
        <header className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <div>
              <h1 className="text-lg font-bold tracking-tight">
                WebLens Settings & Data
              </h1>
              <p className="text-xs text-zinc-500">
                Configure inspection preferences, shortcuts, backups, and local privacy
              </p>
            </div>
          </div>
          <span className="wl-badge bg-brand-500/15 text-brand-400">v1.0.0</span>
        </header>

        <SettingsPanel
          settings={settings}
          onSettingsChange={setSettings}
          onDataImported={load}
          showToast={showToast}
        />

        {/* Recent Inspection History */}
        <section className="wl-card p-4 space-y-3">
          <SectionHeader
            title={`Recent Inspection History (${history.length})`}
            subtitle="Stored exclusively on your local device"
            right={<Clock className="h-4 w-4 text-zinc-500" />}
          />
          {history.length === 0 ? (
            <p className="text-xs text-zinc-500">No websites inspected yet.</p>
          ) : (
            <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80">
              {history.slice(0, 20).map((item) => (
                <div
                  key={`${item.url}-${item.timestamp}`}
                  className="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.favicon ? (
                      <img
                        src={item.favicon}
                        alt=""
                        className="h-4 w-4 rounded object-contain shrink-0"
                      />
                    ) : (
                      <Globe className="h-4 w-4 text-zinc-500 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-medium">{item.title || item.domain}</div>
                      <div className="truncate font-mono text-[10px] text-zinc-500">
                        {item.url}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.seoScore !== undefined && (
                      <span className="wl-badge bg-emerald-500/15 text-emerald-400">
                        SEO {item.seoScore}
                      </span>
                    )}
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="wl-btn-ghost p-1"
                      title="Open URL"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ToastBanner toast={toast} />
    </div>
  );
};
