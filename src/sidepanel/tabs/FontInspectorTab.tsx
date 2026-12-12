import React, { useState } from 'react';
import {
  Bookmark,
  Crosshair,
  Trash2,
  Type,
  Sparkles,
} from 'lucide-react';
import { CopyButton, EmptyState, SectionHeader } from '../../components/CommonUI';
import { deleteFontCollection, saveFontCollection } from '../../shared/storage';
import type {
  FontAnalysisResult,
  InspectedFontDetail,
  InteractiveMode,
  SavedFontCollection,
} from '../../shared/types';

interface Props {
  analysis: FontAnalysisResult | null;
  lastInspectedFont: InspectedFontDetail | null;
  savedFonts: SavedFontCollection[];
  activeMode: InteractiveMode;
  pageUrl: string;
  onStartMode: (mode: InteractiveMode) => void;
  onSavedFontsChange: (next: SavedFontCollection[]) => void;
  showToast: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export const FontInspectorTab: React.FC<Props> = ({
  analysis,
  lastInspectedFont,
  savedFonts,
  activeMode,
  pageUrl,
  onStartMode,
  onSavedFontsChange,
  showToast,
}) => {
  const [subTab, setSubTab] = useState<'detected' | 'hierarchy' | 'saved'>('detected');
  const [previewText, setPreviewText] = useState(
    'The quick brown fox jumps over the lazy dog 0123456789'
  );

  const buildFontCss = (f: {
    fontFamily: string;
    fontSize?: string;
    fontWeight?: string;
    lineHeight?: string;
    letterSpacing?: string;
    color?: string;
    textTransform?: string;
    fontStyle?: string;
  }) => {
    const lines = [`font-family: ${f.fontFamily};`];
    if (f.fontSize) lines.push(`font-size: ${f.fontSize};`);
    if (f.fontWeight) lines.push(`font-weight: ${f.fontWeight};`);
    if (f.lineHeight) lines.push(`line-height: ${f.lineHeight};`);
    if (f.letterSpacing && f.letterSpacing !== 'normal') {
      lines.push(`letter-spacing: ${f.letterSpacing};`);
    }
    if (f.fontStyle && f.fontStyle !== 'normal') {
      lines.push(`font-style: ${f.fontStyle};`);
    }
    if (f.textTransform && f.textTransform !== 'none') {
      lines.push(`text-transform: ${f.textTransform};`);
    }
    if (f.color) lines.push(`color: ${f.color};`);
    return lines.join('\n');
  };

  const handleSaveFont = async (font: {
    name: string;
    fontFamily: string;
    fontSize: string;
    fontWeight: string;
    lineHeight: string;
    letterSpacing: string;
  }) => {
    const item: SavedFontCollection = {
      id: `font-${Date.now()}`,
      ...font,
      sourceUrl: pageUrl,
      createdAt: Date.now(),
    };
    const next = await saveFontCollection(item);
    onSavedFontsChange(next);
    showToast(`Saved "${font.name}"`);
  };

  const handleDeleteSavedFont = async (id: string) => {
    const next = await deleteFontCollection(id);
    onSavedFontsChange(next);
    showToast('Removed from saved fonts', 'info');
  };

  return (
    <div className="space-y-3">
      {/* Interactive Trigger */}
      <button
        type="button"
        onClick={() =>
          onStartMode(activeMode === 'font-inspector' ? 'none' : 'font-inspector')
        }
        className={
          activeMode === 'font-inspector'
            ? 'wl-btn bg-red-600 text-white hover:bg-red-700 w-full py-2'
            : 'wl-btn-primary w-full py-2'
        }
      >
        <Crosshair className="h-3.5 w-3.5" />
        {activeMode === 'font-inspector'
          ? 'Stop Font Inspector (ESC)'
          : 'Inspect Font on Page'}
      </button>

      {/* Last Inspected Typography Specimen */}
      {lastInspectedFont && (
        <div className="wl-card p-3 space-y-2.5 border-zinc-900/15 dark:border-white/15">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="wl-badge bg-[#111113] text-white dark:bg-white dark:text-zinc-950 font-mono">
                  &lt;{lastInspectedFont.tag}&gt;
                </span>
                <span className="truncate font-mono text-[10px] text-zinc-400">
                  {lastInspectedFont.selector}
                </span>
              </div>
              <div
                className="mt-1.5 text-base font-bold tracking-tight text-zinc-950 dark:text-white truncate"
                style={{ fontFamily: lastInspectedFont.fontFamily }}
              >
                {lastInspectedFont.primaryFamily}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  handleSaveFont({
                    name: lastInspectedFont.primaryFamily,
                    fontFamily: lastInspectedFont.fontFamily,
                    fontSize: lastInspectedFont.fontSize,
                    fontWeight: lastInspectedFont.fontWeight,
                    lineHeight: lastInspectedFont.lineHeight,
                    letterSpacing: lastInspectedFont.letterSpacing,
                  })
                }
                className="wl-btn-ghost p-1"
                title="Save to collection"
              >
                <Bookmark className="h-3.5 w-3.5" />
              </button>
              <CopyButton
                text={buildFontCss(lastInspectedFont)}
                label="CSS"
                onCopied={() => showToast('Font CSS copied')}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {[
              { k: 'Size', v: lastInspectedFont.fontSize },
              { k: 'Weight', v: lastInspectedFont.fontWeight },
              { k: 'Line Height', v: lastInspectedFont.lineHeight },
              { k: 'Spacing', v: lastInspectedFont.letterSpacing },
              { k: 'Transform', v: lastInspectedFont.textTransform },
              { k: 'Style', v: lastInspectedFont.fontStyle },
            ].map((item) => (
              <div key={item.k} className="wl-panel-subtle px-2.5 py-1.5">
                <div className="text-[9.5px] text-zinc-400">{item.k}</div>
                <div className="truncate font-mono text-[11px] font-semibold">
                  {item.v}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[#f4f4f6] dark:bg-surface-950 px-2.5 py-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/15 dark:border-white/20"
                style={{ backgroundColor: lastInspectedFont.colorHex }}
              />
              <span className="font-mono font-medium">{lastInspectedFont.colorHex}</span>
            </div>
            <span className="truncate max-w-[180px] text-[10px] text-zinc-500 font-mono">
              {lastInspectedFont.fontFamily}
            </span>
          </div>
        </div>
      )}

      {/* Segmented Sub-tabs */}
      <div className="grid grid-cols-3 gap-0.5 rounded-xl bg-[#ededf0] dark:bg-surface-900 p-0.5">
        {(
          [
            { id: 'detected', label: `Detected (${analysis?.detectedFonts.length ?? 0})` },
            { id: 'hierarchy', label: `Scale (${analysis?.hierarchy.length ?? 0})` },
            { id: 'saved', label: `Saved (${savedFonts.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-[10px] py-1.5 text-[11px] font-medium transition-all ${
              subTab === t.id
                ? 'bg-white dark:bg-surface-800 text-zinc-950 dark:text-white shadow-sm'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Detected Fonts */}
      {subTab === 'detected' && (
        <div className="space-y-2.5">
          <input
            type="text"
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            placeholder="Type custom specimen preview…"
            className="wl-input"
          />

          {analysis?.loadedWebFonts.length ? (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] text-zinc-400 mr-1">Web Fonts:</span>
              {analysis.loadedWebFonts.slice(0, 8).map((wf) => (
                <span
                  key={wf}
                  className="wl-badge bg-white dark:bg-surface-850 border border-black/[0.06] dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                >
                  {wf}
                </span>
              ))}
            </div>
          ) : null}

          {analysis?.detectedFonts.length ? (
            <div className="space-y-2.5">
              {analysis.detectedFonts.map((f) => (
                <div key={f.primaryFamily} className="wl-card overflow-hidden">
                  <div className="p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold tracking-tight">
                            {f.primaryFamily}
                          </span>
                          <span
                            className={`wl-badge ${
                              f.isSystemFont
                                ? 'bg-[#f4f4f6] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                            }`}
                          >
                            {f.isSystemFont ? 'System' : 'Web Font'}
                          </span>
                          <span className="text-[10.5px] text-zinc-400">
                            {f.count} uses
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-zinc-400">
                          {f.family}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveFont({
                              name: f.primaryFamily,
                              fontFamily: f.family,
                              fontSize: f.sizes[0] || '16px',
                              fontWeight: f.weights[0] || '400',
                              lineHeight: 'normal',
                              letterSpacing: 'normal',
                            })
                          }
                          className="wl-btn-ghost p-1"
                          title="Save font"
                        >
                          <Bookmark className="h-3.5 w-3.5" />
                        </button>
                        <CopyButton
                          text={`font-family: ${f.family};`}
                          label="CSS"
                          onCopied={() => showToast(`Copied ${f.primaryFamily} CSS`)}
                        />
                      </div>
                    </div>

                    {/* Editorial Specimen Preview */}
                    <div
                      className="rounded-xl bg-[#f6f6f8] dark:bg-surface-950 px-3 py-2.5 text-[15px] text-zinc-900 dark:text-zinc-100 truncate"
                      style={{ fontFamily: f.family }}
                    >
                      {previewText || f.sampleText}
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {f.weights.map((w) => (
                        <span
                          key={w}
                          className="rounded-md bg-[#f4f4f6] dark:bg-surface-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:text-zinc-300"
                        >
                          w{w}
                        </span>
                      ))}
                      {f.sizes.slice(0, 6).map((s) => (
                        <span
                          key={s}
                          className="rounded-md border border-black/[0.06] dark:border-zinc-700 bg-white dark:bg-surface-850 px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 dark:text-zinc-300"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Type className="h-5 w-5" />}
              title="No Fonts Detected"
              description="Click Refresh or Inspect Font on Page to analyze typography."
            />
          )}
        </div>
      )}

      {/* Typography Scale / Hierarchy */}
      {subTab === 'hierarchy' && (
        <div className="space-y-2">
          <SectionHeader
            title="Typography Scale"
            subtitle="Computed styles for semantic elements"
          />
          {analysis?.hierarchy.length ? (
            <div className="wl-card divide-y divide-black/[0.05] dark:divide-zinc-800/80 overflow-hidden">
              {analysis.hierarchy.map((h) => (
                <div key={h.tag} className="p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[#111113] dark:bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white dark:text-zinc-950">
                        {h.tag}
                      </span>
                      <span className="font-mono text-[11px] font-semibold">
                        {h.fontSize} · w{h.fontWeight}
                      </span>
                      <span className="text-[10px] text-zinc-400">LH {h.lineHeight}</span>
                    </div>
                    <CopyButton
                      text={buildFontCss(h)}
                      onCopied={() => showToast(`Copied <${h.tag}> CSS`)}
                    />
                  </div>
                  <div
                    className="truncate text-xs text-zinc-800 dark:text-zinc-200"
                    style={{ fontFamily: h.fontFamily }}
                  >
                    {h.sampleText}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="No Scale Data"
              description="No standard heading or paragraph elements were found."
            />
          )}
        </div>
      )}

      {/* Saved Collections */}
      {subTab === 'saved' && (
        <div className="space-y-2">
          {savedFonts.length === 0 ? (
            <EmptyState
              icon={<Bookmark className="h-5 w-5" />}
              title="No Saved Fonts"
              description="Bookmark any detected or inspected font to save it locally."
            />
          ) : (
            savedFonts.map((f) => (
              <div key={f.id} className="wl-card p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{f.name}</span>
                  <div className="flex items-center gap-1">
                    <CopyButton
                      text={buildFontCss(f)}
                      label="CSS"
                      onCopied={() => showToast('Font CSS copied')}
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedFont(f.id)}
                      className="wl-btn-ghost p-1 text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="font-mono text-[10px] text-zinc-400 truncate">
                  {f.fontFamily}
                </div>
                <div className="flex gap-2 text-[10px] font-mono text-zinc-500">
                  <span>{f.fontSize}</span>
                  <span>w{f.fontWeight}</span>
                  <span>lh {f.lineHeight}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
