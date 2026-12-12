import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  Code2,
  FileSearch,
  Globe,
  Layers,
  Palette,
  RefreshCw,
  Settings,
  Type,
  X,
} from 'lucide-react';
import {
  BrandLogo,
  LoadingState,
  RestrictedBanner,
} from '../components/CommonUI';
import { SettingsPanel } from '../components/SettingsPanel';
import { ToastBanner, useToast } from '../components/Toast';
import {
  applyThemeToDocument,
  buildTabMeta,
  getActiveTab,
  sendTabMessage,
} from '../shared/chromeApi';
import {
  DEFAULT_SETTINGS,
  getAllStorage,
  recordInspectionHistory,
  setActiveWorkspaceTab,
} from '../shared/storage';
import type {
  ColorEntry,
  FullInspectionReport,
  InspectedElementCss,
  InspectedFontDetail,
  InspectorTab,
  InteractiveMode,
  PageMetaSummary,
  SavedFontCollection,
  SavedPalette,
  WebLensSettings,
} from '../shared/types';
import { ColorInspectorTab } from './tabs/ColorInspectorTab';
import { CssInspectorTab } from './tabs/CssInspectorTab';
import { FontInspectorTab } from './tabs/FontInspectorTab';
import { PageAnalyzerTab } from './tabs/PageAnalyzerTab';
import { SeoAnalyzerTab } from './tabs/SeoAnalyzerTab';
import { VisualToolsTab } from './tabs/VisualToolsTab';

export const SidePanelApp: React.FC = () => {
  const { toast, showToast } = useToast();
  const [activeTab, setActiveTab] = useState<InspectorTab>('color');
  const [browserTab, setBrowserTab] = useState<chrome.tabs.Tab | null>(null);
  const [meta, setMeta] = useState<PageMetaSummary | null>(null);
  const [report, setReport] = useState<FullInspectionReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState<InteractiveMode>('none');

  const [settings, setSettings] = useState<WebLensSettings>(DEFAULT_SETTINGS);
  const [colorHistory, setColorHistory] = useState<ColorEntry[]>([]);
  const [savedPalettes, setSavedPalettes] = useState<SavedPalette[]>([]);
  const [savedFonts, setSavedFonts] = useState<SavedFontCollection[]>([]);
  const [lastInspectedFont, setLastInspectedFont] =
    useState<InspectedFontDetail | null>(null);
  const [lastInspectedCss, setLastInspectedCss] =
    useState<InspectedElementCss | null>(null);

  const loadStorage = useCallback(async () => {
    const store = await getAllStorage();
    setSettings(store.settings);
    applyThemeToDocument(store.settings.theme);
    setColorHistory(store.colorHistory);
    setSavedPalettes(store.savedPalettes);
    setSavedFonts(store.savedFonts);
    setLastInspectedFont(store.lastInspectedFont ?? null);
    setLastInspectedCss(store.lastInspectedCss ?? null);
    if (store.activeTab) {
      setActiveTab(store.activeTab);
    }
  }, []);

  const analyzeCurrentTab = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tab = await getActiveTab();
      setBrowserTab(tab);
      const tabMeta = buildTabMeta(tab);
      setMeta(tabMeta);

      if (!tab?.id || tabMeta.isRestricted) {
        setReport(null);
        setLoading(false);
        return;
      }

      const res = await sendTabMessage<{
        ok: boolean;
        report?: FullInspectionReport;
        error?: string;
      }>(tab.id, { type: 'RUN_FULL_ANALYSIS' });

      if (res?.ok && res.report) {
        setReport(res.report);
        setMeta(res.report.meta);
        await recordInspectionHistory({
          url: res.report.meta.url,
          domain: res.report.meta.domain,
          title: res.report.meta.title,
          favicon: res.report.meta.favicon,
          timestamp: Date.now(),
          seoScore: res.report.seo.overview.score,
        });
      } else {
        setError(res?.error || 'Could not analyze this page.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('cannot access') || msg.toLowerCase().includes('permission')) {
        setError(
          'Click the WebLens toolbar icon on this tab to grant temporary activeTab access, then click Retry.'
        );
      } else {
        setError('Unable to reach this page. Try reloading the tab or clicking Retry.');
      }
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStorage();
    analyzeCurrentTab();
  }, [loadStorage, analyzeCurrentTab]);

  useEffect(() => {
    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area !== 'local') return;
      if (changes.colorHistory?.newValue) setColorHistory(changes.colorHistory.newValue);
      if (changes.savedPalettes?.newValue) setSavedPalettes(changes.savedPalettes.newValue);
      if (changes.savedFonts?.newValue) setSavedFonts(changes.savedFonts.newValue);
      if (changes.lastInspectedFont) setLastInspectedFont(changes.lastInspectedFont.newValue ?? null);
      if (changes.lastInspectedCss) setLastInspectedCss(changes.lastInspectedCss.newValue ?? null);
      if (changes.settings?.newValue) {
        setSettings(changes.settings.newValue);
        applyThemeToDocument(changes.settings.newValue.theme);
      }
      if (changes.activeTab?.newValue) setActiveTab(changes.activeTab.newValue);
    };

    const onRuntimeMessage = (msg: { type: string; mode?: InteractiveMode }) => {
      if (msg.type === 'MODE_CHANGED' && msg.mode) {
        setActiveMode(msg.mode);
      } else if (msg.type === 'FONT_INSPECTED') {
        setActiveTab('font');
      } else if (msg.type === 'ELEMENT_INSPECTED') {
        setActiveTab('css');
      }
    };

    const onTabActivated = () => {
      setActiveMode('none');
      analyzeCurrentTab();
    };

    chrome.storage.onChanged.addListener(onStorageChange);
    chrome.runtime.onMessage.addListener(onRuntimeMessage);
    chrome.tabs.onActivated.addListener(onTabActivated);

    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
      chrome.runtime.onMessage.removeListener(onRuntimeMessage);
      chrome.tabs.onActivated.removeListener(onTabActivated);
    };
  }, [analyzeCurrentTab]);

  const handleSelectTab = (tab: InspectorTab) => {
    setActiveTab(tab);
    setActiveWorkspaceTab(tab);
  };

  const handleStartMode = async (mode: InteractiveMode) => {
    if (!browserTab?.id || meta?.isRestricted) {
      showToast('Interactive inspection is unavailable on this page', 'error');
      return;
    }
    try {
      if (mode === 'none') {
        await sendTabMessage(browserTab.id, { type: 'STOP_MODE' });
        setActiveMode('none');
      } else {
        await sendTabMessage(browserTab.id, {
          type: 'START_MODE',
          mode,
          options: { keepActive: settings.keepInspectorActive },
        });
        setActiveMode(mode);
        showToast('Overlay active on page — press ESC to exit', 'info');
      }
    } catch {
      showToast('Click the WebLens toolbar icon on this tab first', 'error');
    }
  };

  const handleScrollToSelector = async (selector: string) => {
    if (!browserTab?.id) return;
    try {
      const res = await sendTabMessage<{ ok: boolean }>(browserTab.id, {
        type: 'SCROLL_TO_SELECTOR',
        selector,
      });
      if (res?.ok) {
        showToast('Scrolled to element', 'info');
      } else {
        showToast('Element not found in current DOM', 'error');
      }
    } catch {
      showToast('Could not scroll to element', 'error');
    }
  };

  const navItems: Array<{ id: InspectorTab; label: string; icon: React.ReactNode }> = [
    { id: 'color', label: 'Color', icon: <Palette className="h-3.5 w-3.5" /> },
    { id: 'font', label: 'Fonts', icon: <Type className="h-3.5 w-3.5" /> },
    { id: 'seo', label: 'SEO', icon: <FileSearch className="h-3.5 w-3.5" /> },
    { id: 'css', label: 'CSS', icon: <Code2 className="h-3.5 w-3.5" /> },
    { id: 'page', label: 'Page', icon: <Layers className="h-3.5 w-3.5" /> },
    { id: 'visual', label: 'Visual', icon: <Camera className="h-3.5 w-3.5" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#f6f6f8] dark:bg-surface-950 text-[#111113] dark:text-zinc-100 flex flex-col">
      {/* Editorial Sticky Header */}
      <header className="sticky top-0 z-20 border-b border-black/[0.06] dark:border-zinc-800/90 bg-white/95 dark:bg-surface-900/95 backdrop-blur">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold tracking-tight text-zinc-950 dark:text-white">
                  WebLens
                </span>
                <span className="text-zinc-300 dark:text-zinc-600">·</span>
                <span className="truncate text-xs font-medium text-zinc-600 dark:text-zinc-300 flex items-center gap-1">
                  <Globe className="h-3 w-3 shrink-0 text-zinc-400" />
                  {meta?.domain || 'No Tab'}
                </span>
              </div>
              <p className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                {meta?.title || 'Ready to inspect'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeMode !== 'none' && (
              <button
                type="button"
                onClick={() => handleStartMode('none')}
                className="wl-btn bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30 py-1 px-2 text-[10.5px]"
              >
                <X className="h-3 w-3" /> Stop
              </button>
            )}
            <button
              type="button"
              onClick={analyzeCurrentTab}
              className="wl-btn-secondary py-1 px-2.5 text-[11px]"
              title="Re-scan current page"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Clean Scrollable Pill Navigation */}
        <div className="px-3 pb-2.5">
          <nav
            aria-label="Inspector sections"
            className="grid grid-cols-7 rounded-xl bg-[#f1f1f4] dark:bg-surface-850 p-0.5 gap-0.5"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-[10px] py-1.5 px-0.5 text-[9.5px] font-semibold tracking-tight transition-all ${
                    active
                      ? 'bg-white dark:bg-zinc-100 text-zinc-950 shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.icon}
                  <span className="leading-none truncate max-w-full">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 p-3.5">
        {activeTab === 'settings' ? (
          <SettingsPanel
            settings={settings}
            onSettingsChange={setSettings}
            onDataImported={loadStorage}
            showToast={showToast}
          />
        ) : loading && !report ? (
          <LoadingState label="Inspecting webpage…" />
        ) : meta?.isRestricted ? (
          <RestrictedBanner
            reason={meta.restrictionReason || 'This page cannot be inspected.'}
            onRetry={analyzeCurrentTab}
          />
        ) : error && !report ? (
          <RestrictedBanner reason={error} onRetry={analyzeCurrentTab} />
        ) : (
          <>
            {activeTab === 'color' && (
              <ColorInspectorTab
                analysis={report?.colors ?? null}
                colorHistory={colorHistory}
                savedPalettes={savedPalettes}
                settings={settings}
                activeMode={activeMode}
                onStartMode={handleStartMode}
                onHistoryChange={setColorHistory}
                onPalettesChange={setSavedPalettes}
                showToast={showToast}
              />
            )}
            {activeTab === 'font' && (
              <FontInspectorTab
                analysis={report?.fonts ?? null}
                lastInspectedFont={lastInspectedFont}
                savedFonts={savedFonts}
                activeMode={activeMode}
                pageUrl={meta?.url ?? ''}
                onStartMode={handleStartMode}
                onSavedFontsChange={setSavedFonts}
                showToast={showToast}
              />
            )}
            {activeTab === 'seo' && (
              <SeoAnalyzerTab
                seo={report?.seo ?? null}
                onScrollToSelector={handleScrollToSelector}
                showToast={showToast}
              />
            )}
            {activeTab === 'css' && (
              <CssInspectorTab
                element={lastInspectedCss}
                activeMode={activeMode}
                settings={settings}
                onStartMode={handleStartMode}
                showToast={showToast}
              />
            )}
            {activeTab === 'page' && (
              <PageAnalyzerTab
                page={report?.page ?? null}
                colors={report?.colors ?? null}
              />
            )}
            {activeTab === 'visual' && (
              <VisualToolsTab
                tabId={browserTab?.id}
                domain={meta?.domain ?? 'page'}
                page={report?.page ?? null}
                activeMode={activeMode}
                onStartMode={handleStartMode}
                showToast={showToast}
              />
            )}
          </>
        )}
      </main>

      <ToastBanner toast={toast} />
    </div>
  );
};
