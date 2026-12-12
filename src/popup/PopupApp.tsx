import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  Code2,
  Copy,
  Globe,
  Layers,
  LayoutPanelLeft,
  Link2,
  Pipette,
  RefreshCw,
  Ruler,
  Settings,
  Type,
} from 'lucide-react';
import {
  BrandLogo,
  LoadingState,
  RestrictedBanner,
} from '../components/CommonUI';
import { ToastBanner, useToast } from '../components/Toast';
import {
  applyThemeToDocument,
  buildTabMeta,
  copyTextToClipboard,
  getActiveTab,
  sendTabMessage,
} from '../shared/chromeApi';
import { formatColorFormats } from '../shared/colorUtils';
import {
  addColorToHistory,
  getAllStorage,
  recordInspectionHistory,
  setActiveWorkspaceTab,
} from '../shared/storage';
import type {
  ColorEntry,
  FullInspectionReport,
  InspectorTab,
  InteractiveMode,
  PageMetaSummary,
  WebLensSettings,
} from '../shared/types';

declare global {
  interface Window {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
  }
}

export const PopupApp: React.FC = () => {
  const { toast, showToast } = useToast();
  const [tab, setTab] = useState<chrome.tabs.Tab | null>(null);
  const [meta, setMeta] = useState<PageMetaSummary | null>(null);
  const [report, setReport] = useState<FullInspectionReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [colorHistory, setColorHistory] = useState<ColorEntry[]>([]);
  const [settings, setSettings] = useState<WebLensSettings | null>(null);
  const [copiedSwatch, setCopiedSwatch] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [activeTab, store] = await Promise.all([getActiveTab(), getAllStorage()]);
      setTab(activeTab);
      setColorHistory(store.colorHistory);
      setSettings(store.settings);
      applyThemeToDocument(store.settings.theme);

      const pageMeta = buildTabMeta(activeTab);
      setMeta(pageMeta);

      if (!activeTab?.id || pageMeta.isRestricted) {
        setReport(null);
        setLoading(false);
        return;
      }

      const res = await sendTabMessage<{
        ok: boolean;
        report?: FullInspectionReport;
        error?: string;
      }>(activeTab.id, { type: 'RUN_FULL_ANALYSIS' });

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
        setError(res?.error || 'Could not inspect this page. Try reloading the tab.');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to page. Reload the tab or check site permissions.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openSidePanel = async (targetTab: InspectorTab) => {
    await setActiveWorkspaceTab(targetTab);
    try {
      if (tab?.windowId !== undefined && chrome.sidePanel?.open) {
        await chrome.sidePanel.open({ windowId: tab.windowId });
        window.close();
      } else {
        await chrome.runtime.sendMessage({
          type: 'OPEN_SIDEPANEL',
          tab: targetTab,
          windowId: tab?.windowId,
        });
        window.close();
      }
    } catch {
      showToast('Open Side Panel from Chrome toolbar', 'info');
    }
  };

  const handlePickColor = async () => {
    if (window.EyeDropper) {
      try {
        const dropper = new window.EyeDropper();
        const result = await dropper.open();
        const fmt = formatColorFormats(result.sRGBHex);
        if (fmt) {
          const entry: ColorEntry = {
            ...fmt,
            usage: 'picked',
            source: meta?.domain || 'Eyedropper',
            timestamp: Date.now(),
          };
          const updated = await addColorToHistory(entry);
          setColorHistory(updated);
          const copyVal =
            settings?.defaultColorFormat === 'rgb'
              ? fmt.rgb
              : settings?.defaultColorFormat === 'hsl'
              ? fmt.hsl
              : fmt.hex;
          if (settings?.autoCopyOnPick ?? true) {
            await copyTextToClipboard(copyVal);
            showToast(`Copied ${copyVal}`);
          } else {
            showToast(`Picked ${fmt.hex}`);
          }
        }
        return;
      } catch {
        return;
      }
    }
    await triggerInteractiveMode('color-picker');
  };

  const triggerInteractiveMode = async (mode: InteractiveMode) => {
    if (!tab?.id || meta?.isRestricted) {
      showToast('Cannot run inspector on this page', 'error');
      return;
    }
    try {
      await sendTabMessage(tab.id, {
        type: 'START_MODE',
        mode,
        options: { keepActive: settings?.keepInspectorActive ?? false },
      });
      window.close();
    } catch {
      showToast('Reload page to activate inspector', 'error');
    }
  };

  const handleCopyUrl = async () => {
    if (!meta?.url) return;
    await copyTextToClipboard(meta.url);
    showToast('Page URL copied');
  };

  const handleCopyQuickCss = async () => {
    const store = await getAllStorage();
    if (store.lastInspectedCss) {
      const el = store.lastInspectedCss;
      const lines = Object.entries(el.categories.layout)
        .slice(0, 8)
        .map(([k, v]) => `  ${k}: ${v};`)
        .join('\n');
      const css = `${el.selector} {\n${lines}\n}`;
      await copyTextToClipboard(css);
      showToast(`Copied CSS for <${el.tag}>`);
    } else {
      await openSidePanel('css');
    }
  };

  const handleCaptureScreenshot = async () => {
    if (!tab?.id || meta?.isRestricted) {
      showToast('Cannot capture screenshot on this page', 'error');
      return;
    }
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'CAPTURE_VISIBLE_TAB',
        tabId: tab.id,
      });
      if (res?.ok && res.dataUrl) {
        const a = document.createElement('a');
        a.href = res.dataUrl;
        a.download = `weblens-${meta?.domain || 'page'}-${Date.now()}.png`;
        a.click();
        showToast('Screenshot saved');
      } else {
        showToast(res?.error || 'Screenshot failed', 'error');
      }
    } catch {
      showToast('Screenshot failed', 'error');
    }
  };

  const seoScore = report?.seo.overview.score ?? 0;
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - seoScore / 100);
  const scoreStroke =
    seoScore >= 80 ? '#10b981' : seoScore >= 60 ? '#f59e0b' : '#ef4444';

  const topSwatches = report?.colors.dominantColors.slice(0, 6) ?? [];
  const primaryFont = report?.fonts.detectedFonts[0];

  return (
    <div className="w-[388px] bg-[#f6f6f8] dark:bg-surface-950 text-[#111113] dark:text-zinc-100 flex flex-col">
      {/* Editorial Top Bar */}
      <header className="flex items-center justify-between gap-2 bg-white dark:bg-surface-900 px-4 py-3 border-b border-black/[0.06] dark:border-zinc-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[13px] font-bold tracking-tight">WebLens</span>
              <span className="text-zinc-300 dark:text-zinc-600">·</span>
              <span className="truncate text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                {meta?.favicon ? (
                  <img
                    src={meta.favicon}
                    alt=""
                    className="h-3.5 w-3.5 rounded-sm object-contain shrink-0"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <Globe className="h-3 w-3 shrink-0" />
                )}
                <span className="truncate font-medium text-zinc-700 dark:text-zinc-300">
                  {meta?.domain || 'Loading…'}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={loadData}
            className="wl-btn-ghost p-1.5"
            title="Refresh analysis"
            aria-label="Refresh analysis"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => chrome.runtime.openOptionsPage()}
            className="wl-btn-ghost p-1.5"
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <main className="p-3.5 space-y-3">
        {/* Tactile Live Action Bar */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePickColor}
            className="wl-btn-primary flex-1 py-2 text-[11.5px]"
          >
            <Pipette className="h-3.5 w-3.5" />
            Eyedropper
          </button>
          <button
            type="button"
            onClick={() => triggerInteractiveMode('font-inspector')}
            disabled={meta?.isRestricted}
            className="wl-btn-secondary py-2 px-2.5 text-[11.5px]"
            title="Hover & click to inspect font"
          >
            <Type className="h-3.5 w-3.5" />
            Font
          </button>
          <button
            type="button"
            onClick={() => triggerInteractiveMode('css-inspector')}
            disabled={meta?.isRestricted}
            className="wl-btn-secondary py-2 px-2.5 text-[11.5px]"
            title="Hover & click to inspect CSS box model"
          >
            <Code2 className="h-3.5 w-3.5" />
            CSS
          </button>
          <div className="flex items-center rounded-xl border border-black/[0.07] dark:border-zinc-800 bg-white dark:bg-surface-900 p-0.5">
            <button
              type="button"
              onClick={handleCaptureScreenshot}
              disabled={meta?.isRestricted}
              className="rounded-lg p-1.5 text-zinc-600 dark:text-zinc-400 hover:bg-[#f4f4f6] dark:hover:bg-surface-800 hover:text-zinc-950 dark:hover:text-white transition-colors"
              title="Capture visible screenshot"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="rounded-lg p-1.5 text-zinc-600 dark:text-zinc-400 hover:bg-[#f4f4f6] dark:hover:bg-surface-800 hover:text-zinc-950 dark:hover:text-white transition-colors"
              title="Copy page URL"
            >
              <Link2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCopyQuickCss}
              className="rounded-lg p-1.5 text-zinc-600 dark:text-zinc-400 hover:bg-[#f4f4f6] dark:hover:bg-surface-800 hover:text-zinc-950 dark:hover:text-white transition-colors"
              title="Copy last inspected CSS"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Main Bento Content */}
        {loading ? (
          <LoadingState label="Inspecting live page…" />
        ) : meta?.isRestricted ? (
          <RestrictedBanner
            reason={meta.restrictionReason || 'This page cannot be inspected.'}
            onRetry={loadData}
          />
        ) : error ? (
          <RestrictedBanner reason={error} onRetry={loadData} />
        ) : (
          <>
            {/* Live Swiss Bento Grid */}
            <div className="grid grid-cols-12 gap-2.5">
              {/* Left Bento: Live SEO Score Ring */}
              <button
                type="button"
                onClick={() => openSidePanel('seo')}
                className="wl-card col-span-5 group flex flex-col justify-between p-3 text-left transition-all hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-md"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[11px] font-semibold text-zinc-500">SEO</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
                </div>

                <div className="my-2 flex items-center justify-center">
                  <div className="relative flex h-16 w-16 items-center justify-center">
                    <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                      <circle
                        cx="32"
                        cy="32"
                        r={ringRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="5"
                        className="text-zinc-100 dark:text-zinc-800"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r={ringRadius}
                        fill="none"
                        stroke={scoreStroke}
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                      />
                    </svg>
                    <span className="absolute text-lg font-extrabold tracking-tight tabular-nums">
                      {seoScore}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 w-full">
                  <div className="flex items-center gap-1.5 text-[10.5px]">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        report?.seo.overview.indexable ? 'bg-emerald-500' : 'bg-red-500'
                      }`}
                    />
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      {report?.seo.overview.indexable ? 'Indexable' : 'Noindex'}
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-400">
                    {report?.seo.links.total ?? 0} links · {report?.seo.images.total ?? 0} imgs
                  </div>
                </div>
              </button>

              {/* Right Column: Live Palette + Live Font */}
              <div className="col-span-7 flex flex-col gap-2.5">
                {/* Live Colors Card */}
                <div
                  onClick={() => openSidePanel('color')}
                  className="wl-card cursor-pointer p-3 space-y-2 transition-all hover:border-zinc-300 dark:hover:border-zinc-700"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                        Palette
                      </span>
                      <span className="rounded-full bg-[#f4f4f6] dark:bg-surface-800 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-zinc-500">
                        {report?.colors.totalColorsFound ?? 0}
                      </span>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 text-zinc-300" />
                  </div>

                  {/* Interactive Swatch Pill Strip */}
                  <div className="flex h-7 w-full overflow-hidden rounded-lg border border-black/[0.08] dark:border-white/10">
                    {topSwatches.length > 0 ? (
                      topSwatches.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            await copyTextToClipboard(c.hex);
                            setCopiedSwatch(c.hex);
                            showToast(`Copied ${c.hex}`);
                            const updated = await addColorToHistory({
                              ...c,
                              usage: 'picked',
                              source: meta?.domain || 'Palette',
                              timestamp: Date.now(),
                            });
                            setColorHistory(updated);
                            setTimeout(() => setCopiedSwatch(null), 1500);
                          }}
                          title={`${c.hex} — Click to copy`}
                          className="flex-1 transition-all hover:flex-[1.6]"
                          style={{ backgroundColor: c.hex }}
                        />
                      ))
                    ) : (
                      <div className="flex-1 bg-zinc-100 dark:bg-surface-800" />
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[10px]">
                    <span
                      className={
                        copiedSwatch
                          ? 'font-mono font-semibold text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-400'
                      }
                    >
                      {copiedSwatch ? `Copied ${copiedSwatch}` : 'Click swatch to copy HEX'}
                    </span>
                    <span className="text-zinc-400">Open →</span>
                  </div>
                </div>

                {/* Live Typography Card */}
                <button
                  type="button"
                  onClick={() => openSidePanel('font')}
                  className="wl-card group flex-1 p-3 text-left transition-all hover:border-zinc-300 dark:hover:border-zinc-700"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                        Typography
                      </span>
                      <span className="rounded-full bg-[#f4f4f6] dark:bg-surface-800 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-zinc-500">
                        {report?.fonts.detectedFonts.length ?? 0}
                      </span>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
                  </div>
                  <div
                    className="mt-1.5 truncate text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
                    style={{ fontFamily: primaryFont?.family }}
                  >
                    {primaryFont?.primaryFamily || 'System UI'}
                  </div>
                  <div className="mt-0.5 text-[10px] text-zinc-400 truncate">
                    {primaryFont
                      ? `${primaryFont.isSystemFont ? 'System font' : 'Web font'} · ${
                          primaryFont.weights.length
                        } weights`
                      : 'Inspect page fonts'}
                  </div>
                </button>
              </div>
            </div>

            {/* Secondary Tools Strip */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => openSidePanel('css')}
                className="wl-card group flex items-center justify-between px-3 py-2.5 text-left transition-all hover:border-zinc-300 dark:hover:border-zinc-700"
              >
                <div>
                  <div className="text-[11px] font-semibold">CSS Box</div>
                  <div className="text-[10px] text-zinc-400">Styles</div>
                </div>
                <Code2 className="h-3.5 w-3.5 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
              </button>

              <button
                type="button"
                onClick={() => openSidePanel('page')}
                className="wl-card group flex items-center justify-between px-3 py-2.5 text-left transition-all hover:border-zinc-300 dark:hover:border-zinc-700"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold">Page</div>
                  <div className="truncate font-mono text-[10px] text-zinc-400">
                    {report?.page.domStats.totalElements ?? 0} DOM
                  </div>
                </div>
                <Layers className="h-3.5 w-3.5 shrink-0 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
              </button>

              <button
                type="button"
                onClick={() => openSidePanel('visual')}
                className="wl-card group flex items-center justify-between px-3 py-2.5 text-left transition-all hover:border-zinc-300 dark:hover:border-zinc-700"
              >
                <div>
                  <div className="text-[11px] font-semibold">Visual</div>
                  <div className="text-[10px] text-zinc-400">Ruler</div>
                </div>
                <Ruler className="h-3.5 w-3.5 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
              </button>
            </div>

            {/* Recent Picked Swatches (only if user has picked colors) */}
            {colorHistory.length > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-black/[0.06] dark:border-zinc-800 bg-white dark:bg-surface-900 px-3 py-2">
                <span className="text-[10.5px] font-medium text-zinc-500">Picked</span>
                <div className="flex items-center gap-1.5">
                  {colorHistory.slice(0, 7).map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={async () => {
                        await copyTextToClipboard(c.hex);
                        showToast(`Copied ${c.hex}`);
                      }}
                      title={`${c.hex} — Click to copy`}
                      className="h-4 w-4 rounded-full border border-black/15 dark:border-white/20 transition-transform hover:scale-125"
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Full-width Side Panel Dock Button */}
        <button
          type="button"
          onClick={() => openSidePanel('seo')}
          className="flex w-full items-center justify-between rounded-xl border border-black/[0.08] dark:border-zinc-800 bg-white dark:bg-surface-900 px-3.5 py-2.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100 shadow-sm transition-all hover:bg-[#111113] hover:text-white dark:hover:bg-white dark:hover:text-zinc-950 group"
        >
          <span className="flex items-center gap-2">
            <LayoutPanelLeft className="h-3.5 w-3.5" />
            Open Full Workspace
          </span>
          <span className="rounded-md bg-[#f4f4f6] dark:bg-surface-800 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-zinc-500 group-hover:bg-white/15 group-hover:text-white/80 dark:group-hover:bg-black/10 dark:group-hover:text-zinc-700">
            Side Panel
          </span>
        </button>
      </main>

      <ToastBanner toast={toast} />
    </div>
  );
};
