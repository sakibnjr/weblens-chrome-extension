import React, { useRef } from 'react';
import {
  Download,
  Keyboard,
  Moon,
  ShieldCheck,
  Sun,
  Monitor,
  Trash2,
  Upload,
} from 'lucide-react';
import { SectionHeader } from '../components/CommonUI';
import { applyThemeToDocument } from '../shared/chromeApi';
import {
  exportAllDataJson,
  importAllDataJson,
  setStorage,
  updateSettings,
} from '../shared/storage';
import type { ColorFormat, WebLensSettings } from '../shared/types';

interface Props {
  settings: WebLensSettings;
  onSettingsChange: (next: WebLensSettings) => void;
  onDataImported?: () => void;
  showToast: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export const SettingsPanel: React.FC<Props> = ({
  settings,
  onSettingsChange,
  onDataImported,
  showToast,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const patch = async (partial: Partial<WebLensSettings>) => {
    const next = await updateSettings(partial);
    onSettingsChange(next);
    if (partial.theme) {
      applyThemeToDocument(partial.theme);
    }
    showToast('Settings saved');
  };

  const handleExport = async () => {
    const json = await exportAllDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `weblens-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported WebLens backup');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importAllDataJson(text);
      onDataImported?.();
      showToast('Backup imported successfully');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid backup file', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const clearAllHistory = async () => {
    await Promise.all([
      setStorage('colorHistory', []),
      setStorage('inspectionHistory', []),
    ]);
    onDataImported?.();
    showToast('Cleared color & inspection history', 'info');
  };

  return (
    <div className="space-y-3">
      {/* Appearance */}
      <div className="wl-card p-3.5 space-y-2.5">
        <SectionHeader title="Appearance" subtitle="Interface theme" />
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#ededf0] dark:bg-surface-850 p-0.5">
          {(
            [
              { id: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" /> },
              { id: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" /> },
              { id: 'system', label: 'System', icon: <Monitor className="h-3.5 w-3.5" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => patch({ theme: t.id })}
              className={`flex items-center justify-center gap-1.5 rounded-[10px] py-1.5 text-[11px] font-semibold transition-all ${
                settings.theme === t.id
                  ? 'bg-white dark:bg-zinc-100 text-zinc-950 shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inspection & Clipboard */}
      <div className="wl-card divide-y divide-black/[0.05] dark:divide-zinc-800/80 overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div>
            <div className="text-xs font-medium">Default Color Format</div>
            <div className="text-[10.5px] text-zinc-400">Used when auto-copying</div>
          </div>
          <select
            value={settings.defaultColorFormat}
            onChange={(e) => patch({ defaultColorFormat: e.target.value as ColorFormat })}
            className="wl-input w-24"
          >
            <option value="hex">HEX</option>
            <option value="rgb">RGB</option>
            <option value="hsl">HSL</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div>
            <div className="text-xs font-medium">CSS Copy Format</div>
            <div className="text-[10.5px] text-zinc-400">Rule block or inline</div>
          </div>
          <select
            value={settings.cssCopyFormat}
            onChange={(e) =>
              patch({ cssCopyFormat: e.target.value as 'block' | 'inline' })
            }
            className="wl-input w-24"
          >
            <option value="block">Block</option>
            <option value="inline">Inline</option>
          </select>
        </div>

        <ToggleRow
          label="Auto-copy on color pick"
          desc="Copy color immediately after picking"
          checked={settings.autoCopyOnPick}
          onChange={(v) => patch({ autoCopyOnPick: v })}
        />
        <ToggleRow
          label="Keep inspector active"
          desc="Inspect multiple elements without re-clicking"
          checked={settings.keepInspectorActive}
          onChange={(v) => patch({ keepInspectorActive: v })}
        />
        <ToggleRow
          label="Clipboard notifications"
          desc="Show brief confirmation toast on copy"
          checked={settings.showCopyToasts}
          onChange={(v) => patch({ showCopyToasts: v })}
        />
        <ToggleRow
          label="Save inspection history"
          desc="Remember recently inspected sites locally"
          checked={settings.saveInspectionHistory}
          onChange={(v) => patch({ saveInspectionHistory: v })}
        />
      </div>

      {/* Data & Backup */}
      <div className="wl-card p-3.5 space-y-2.5">
        <SectionHeader
          title="Backup & History"
          subtitle="Stored locally in chrome.storage.local"
        />

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium">Max History Items</span>
          <input
            type="number"
            min={10}
            max={200}
            value={settings.maxHistoryItems}
            onChange={(e) =>
              patch({
                maxHistoryItems: Math.max(10, Math.min(200, Number(e.target.value) || 50)),
              })
            }
            className="wl-input w-20 text-right font-mono"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button type="button" onClick={handleExport} className="wl-btn-secondary py-2">
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="wl-btn-secondary py-2"
          >
            <Upload className="h-3.5 w-3.5" /> Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        <button
          type="button"
          onClick={clearAllHistory}
          className="wl-btn w-full py-2 border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" /> Clear History
        </button>
      </div>

      {/* Shortcuts */}
      <div className="wl-card p-3.5 space-y-2.5">
        <SectionHeader
          title="Keyboard Shortcuts"
          right={<Keyboard className="h-4 w-4 text-zinc-400" />}
        />
        <div className="space-y-1.5 text-[11px]">
          {[
            { action: 'Pick Color', key: 'Alt + Shift + C' },
            { action: 'Inspect Font', key: 'Alt + Shift + F' },
            { action: 'Inspect CSS Element', key: 'Alt + Shift + E' },
            { action: 'Open Side Panel', key: 'Alt + Shift + W' },
            { action: 'Exit Overlay', key: 'Esc' },
          ].map((s) => (
            <div key={s.action} className="flex items-center justify-between">
              <span className="text-zinc-600 dark:text-zinc-300">{s.action}</span>
              <kbd className="rounded-md border border-black/[0.08] dark:border-zinc-700 bg-[#f4f4f6] dark:bg-surface-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 dark:text-zinc-300">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })}
          className="wl-btn-secondary w-full py-2 text-[11px]"
        >
          Customize in Chrome
        </button>
      </div>

      {/* Privacy Notice */}
      <div className="wl-panel-subtle p-3 flex items-start gap-2.5 text-[11px] text-zinc-500 dark:text-zinc-400">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
        <div>
          <span className="font-semibold text-zinc-900 dark:text-zinc-200">
            100% Local Processing:
          </span>{' '}
          WebLens never collects or sends browsing data or page content to external servers.
        </div>
      </div>
    </div>
  );
};

const ToggleRow: React.FC<{
  label: string;
  desc: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ label, desc, checked, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#fafafa] dark:hover:bg-surface-850/60 transition-colors"
  >
    <div>
      <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">{label}</div>
      <div className="text-[10.5px] text-zinc-400">{desc}</div>
    </div>
    <span
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-[#111113] dark:bg-white' : 'bg-zinc-200 dark:bg-zinc-700'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white dark:bg-zinc-950 shadow-sm transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
        }`}
      />
    </span>
  </button>
);
