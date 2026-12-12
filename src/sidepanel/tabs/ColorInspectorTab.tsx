import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Pipette,
  Plus,
  Trash2,
  Sparkles,
  Copy,
  Palette,
} from 'lucide-react';
import { CopyButton, EmptyState, SectionHeader } from '../../components/CommonUI';
import { copyTextToClipboard } from '../../shared/chromeApi';
import {
  formatColorFormats,
  generateShades,
  getContrastRatio,
  isLightColor,
} from '../../shared/colorUtils';
import {
  addColorToHistory,
  deletePalette,
  savePalette,
  setStorage,
} from '../../shared/storage';
import type {
  ColorAnalysisResult,
  ColorEntry,
  InteractiveMode,
  SavedPalette,
  WebLensSettings,
} from '../../shared/types';

interface Props {
  analysis: ColorAnalysisResult | null;
  colorHistory: ColorEntry[];
  savedPalettes: SavedPalette[];
  settings: WebLensSettings;
  activeMode: InteractiveMode;
  onStartMode: (mode: InteractiveMode) => void;
  onHistoryChange: (next: ColorEntry[]) => void;
  onPalettesChange: (next: SavedPalette[]) => void;
  showToast: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

type ColorSubTab = 'page' | 'history' | 'palettes' | 'gradient';

export const ColorInspectorTab: React.FC<Props> = ({
  analysis,
  colorHistory,
  savedPalettes,
  settings,
  activeMode,
  onStartMode,
  onHistoryChange,
  onPalettesChange,
  showToast,
}) => {
  const [subTab, setSubTab] = useState<ColorSubTab>('page');
  const [pageFilter, setPageFilter] = useState<
    'dominant' | 'background' | 'text' | 'border' | 'variables' | 'gradients'
  >('dominant');

  const initialHex =
    colorHistory[0]?.hex ||
    analysis?.dominantColors[0]?.hex ||
    '#111113';
  const [selectedHex, setSelectedHex] = useState<string>(initialHex);
  const [newPaletteName, setNewPaletteName] = useState('');

  // Gradient generator state
  const [gradType, setGradType] = useState<'linear' | 'radial' | 'conic'>('linear');
  const [gradAngle, setGradAngle] = useState<number>(135);
  const [gradStops, setGradStops] = useState<Array<{ color: string; pos: number }>>([
    { color: '#111113', pos: 0 },
    { color: '#4F46E5', pos: 50 },
    { color: '#06B6D4', pos: 100 },
  ]);

  const selectedColor = useMemo(() => {
    return (
      formatColorFormats(selectedHex) ?? {
        hex: '#111113',
        rgb: 'rgb(17, 17, 19)',
        hsl: 'hsl(240, 6%, 7%)',
      }
    );
  }, [selectedHex]);

  const shades = useMemo(() => generateShades(selectedColor.hex), [selectedColor.hex]);
  const contrastWhite = useMemo(
    () => getContrastRatio(selectedColor.hex, '#FFFFFF'),
    [selectedColor.hex]
  );
  const contrastBlack = useMemo(
    () => getContrastRatio(selectedColor.hex, '#000000'),
    [selectedColor.hex]
  );

  const generatedGradientCss = useMemo(() => {
    const stopsStr = gradStops.map((s) => `${s.color} ${s.pos}%`).join(', ');
    if (gradType === 'linear') return `linear-gradient(${gradAngle}deg, ${stopsStr})`;
    if (gradType === 'radial') return `radial-gradient(circle, ${stopsStr})`;
    return `conic-gradient(from ${gradAngle}deg, ${stopsStr})`;
  }, [gradType, gradAngle, gradStops]);

  const handleNativeEyeDropper = async () => {
    if (!window.EyeDropper) {
      showToast('Using interactive DOM color picker', 'info');
      onStartMode('color-picker');
      return;
    }
    try {
      const dropper = new window.EyeDropper();
      const result = await dropper.open();
      const fmt = formatColorFormats(result.sRGBHex);
      if (fmt) {
        setSelectedHex(fmt.hex);
        const updated = await addColorToHistory({
          ...fmt,
          usage: 'picked',
          source: 'Pixel Eyedropper',
          timestamp: Date.now(),
        });
        onHistoryChange(updated);
        const copyVal =
          settings.defaultColorFormat === 'rgb'
            ? fmt.rgb
            : settings.defaultColorFormat === 'hsl'
            ? fmt.hsl
            : fmt.hex;
        if (settings.autoCopyOnPick) {
          await copyTextToClipboard(copyVal);
          showToast(`Copied ${copyVal}`);
        } else {
          showToast(`Picked ${fmt.hex}`);
        }
      }
    } catch {
      // Cancelled
    }
  };

  const handleCopyColor = async (val: string) => {
    await copyTextToClipboard(val);
    if (settings.showCopyToasts) showToast(`Copied ${val}`);
  };

  const handleCreatePalette = async () => {
    const name = newPaletteName.trim() || `Palette ${savedPalettes.length + 1}`;
    const palette: SavedPalette = {
      id: `pal-${Date.now()}`,
      name,
      colors: [selectedColor.hex],
      createdAt: Date.now(),
    };
    const next = await savePalette(palette);
    onPalettesChange(next);
    setNewPaletteName('');
    showToast(`Created "${name}"`);
  };

  const handleAddColorToPalette = async (palette: SavedPalette) => {
    if (palette.colors.includes(selectedColor.hex)) {
      showToast('Already in palette', 'info');
      return;
    }
    const next = await savePalette({
      ...palette,
      colors: [...palette.colors, selectedColor.hex],
    });
    onPalettesChange(next);
    showToast(`Added ${selectedColor.hex}`);
  };

  const handleRemoveColorFromPalette = async (palette: SavedPalette, hex: string) => {
    const next = await savePalette({
      ...palette,
      colors: palette.colors.filter((c) => c !== hex),
    });
    onPalettesChange(next);
  };

  const handleDeletePalette = async (id: string) => {
    const next = await deletePalette(id);
    onPalettesChange(next);
    showToast('Palette deleted', 'info');
  };

  const handleClearHistory = async () => {
    await setStorage('colorHistory', []);
    onHistoryChange([]);
    showToast('Color history cleared', 'info');
  };

  const activeColorList: ColorEntry[] = useMemo(() => {
    if (!analysis) return [];
    switch (pageFilter) {
      case 'dominant':
        return analysis.dominantColors;
      case 'background':
        return analysis.backgroundColors;
      case 'text':
        return analysis.textColors;
      case 'border':
        return analysis.borderColors;
      case 'variables':
        return analysis.cssVariables;
      default:
        return [];
    }
  }, [analysis, pageFilter]);

  const badgeTone = (ratio: number) =>
    ratio >= 4.5
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
      : ratio >= 3
      ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
      : 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400';

  return (
    <div className="space-y-3">
      {/* Primary Action Strip */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleNativeEyeDropper}
          className="wl-btn-primary py-2"
        >
          <Pipette className="h-3.5 w-3.5" />
          Pixel Eyedropper
        </button>
        <button
          type="button"
          onClick={() =>
            onStartMode(activeMode === 'color-picker' ? 'none' : 'color-picker')
          }
          className={
            activeMode === 'color-picker'
              ? 'wl-btn bg-red-600 text-white hover:bg-red-700 py-2'
              : 'wl-btn-secondary py-2'
          }
        >
          <Crosshair className="h-3.5 w-3.5" />
          {activeMode === 'color-picker' ? 'Stop Picker' : 'Hover Picker'}
        </button>
      </div>

      {/* Studio Color Inspector Card */}
      <div className="wl-card overflow-hidden">
        {/* Swatch Hero + Values */}
        <div className="flex items-stretch gap-3 p-3">
          <div
            className="relative flex w-20 shrink-0 flex-col items-center justify-end rounded-xl border border-black/[0.08] dark:border-white/15 p-1.5 shadow-inner cursor-pointer"
            style={{ backgroundColor: selectedColor.hex }}
            title="Click to adjust color"
          >
            <input
              type="color"
              value={selectedColor.hex}
              onChange={(e) => setSelectedHex(e.target.value.toUpperCase())}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              aria-label="Adjust color"
            />
            <span
              className={`rounded-md px-1.5 py-0.5 font-mono text-[9.5px] font-bold tracking-tight ${
                isLightColor(selectedColor.hex)
                  ? 'bg-black/10 text-zinc-950'
                  : 'bg-white/20 text-white'
              }`}
            >
              {selectedColor.hex}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            {[
              { label: 'HEX', val: selectedColor.hex },
              { label: 'RGB', val: selectedColor.rgb },
              { label: 'HSL', val: selectedColor.hsl },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between rounded-lg bg-[#f4f4f6] dark:bg-surface-850 px-2.5 py-1"
              >
                <span className="text-[10px] font-semibold text-zinc-400 w-8">
                  {row.label}
                </span>
                <span className="truncate font-mono text-[11px] font-medium text-zinc-900 dark:text-zinc-100">
                  {row.val}
                </span>
                <CopyButton
                  text={row.val}
                  onCopied={() =>
                    settings.showCopyToasts && showToast(`Copied ${row.val}`)
                  }
                />
              </div>
            ))}
          </div>
        </div>

        {/* Contrast & Shade Ramp Footer */}
        <div className="border-t border-black/[0.05] dark:border-zinc-800/80 bg-[#fafafa] dark:bg-surface-900/60 px-3 py-2.5 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center justify-between rounded-lg bg-white dark:bg-surface-850 border border-black/[0.05] dark:border-zinc-800 px-2.5 py-1.5">
              <span className="text-[10.5px] text-zinc-500">On White</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold">
                  {contrastWhite}:1
                </span>
                <span className={`wl-badge ${badgeTone(contrastWhite)}`}>
                  {contrastWhite >= 7 ? 'AAA' : contrastWhite >= 4.5 ? 'AA' : contrastWhite >= 3 ? 'Lg' : 'Fail'}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-white dark:bg-surface-850 border border-black/[0.05] dark:border-zinc-800 px-2.5 py-1.5">
              <span className="text-[10.5px] text-zinc-500">On Black</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold">
                  {contrastBlack}:1
                </span>
                <span className={`wl-badge ${badgeTone(contrastBlack)}`}>
                  {contrastBlack >= 7 ? 'AAA' : contrastBlack >= 4.5 ? 'AA' : contrastBlack >= 3 ? 'Lg' : 'Fail'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex h-6 w-full overflow-hidden rounded-lg border border-black/[0.08] dark:border-white/10">
            {shades.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => {
                  setSelectedHex(hex);
                  handleCopyColor(hex);
                }}
                title={`${hex} — click to copy`}
                className="flex-1 transition-all hover:flex-[1.5]"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Segmented Sub-tabs */}
      <div className="grid grid-cols-4 gap-0.5 rounded-xl bg-[#ededf0] dark:bg-surface-900 p-0.5">
        {(
          [
            { id: 'page', label: 'Page' },
            { id: 'history', label: `History (${colorHistory.length})` },
            { id: 'palettes', label: `Palettes` },
            { id: 'gradient', label: 'Gradient' },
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

      {/* Page Colors View */}
      {subTab === 'page' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'dominant', label: `All (${analysis?.dominantColors.length ?? 0})` },
                { id: 'background', label: `BG (${analysis?.backgroundColors.length ?? 0})` },
                { id: 'text', label: `Text (${analysis?.textColors.length ?? 0})` },
                { id: 'border', label: `Border (${analysis?.borderColors.length ?? 0})` },
                { id: 'variables', label: `Vars (${analysis?.cssVariables.length ?? 0})` },
                { id: 'gradients', label: `Gradients (${analysis?.gradients.length ?? 0})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPageFilter(f.id)}
                className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-all ${
                  pageFilter === f.id
                    ? 'bg-[#111113] dark:bg-white text-white dark:text-zinc-950'
                    : 'bg-white dark:bg-surface-850 border border-black/[0.06] dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {pageFilter === 'gradients' ? (
            analysis?.gradients.length ? (
              <div className="space-y-2">
                {analysis.gradients.map((g, idx) => (
                  <div key={idx} className="wl-card p-2.5 space-y-2">
                    <div
                      className="h-11 w-full rounded-xl border border-black/[0.06] dark:border-white/10"
                      style={{ backgroundImage: g.css }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="wl-badge bg-zinc-100 dark:bg-surface-800 text-zinc-700 dark:text-zinc-300 uppercase">
                          {g.type}
                        </span>
                        <span className="truncate font-mono text-[10px] text-zinc-500">
                          {g.selector}
                        </span>
                      </div>
                      <CopyButton
                        text={`background-image: ${g.css};`}
                        label="CSS"
                        onCopied={() => showToast('Gradient CSS copied')}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Sparkles className="h-5 w-5" />}
                title="No CSS Gradients Found"
                description="No computed linear, radial, or conic gradients were detected on visible elements."
              />
            )
          ) : activeColorList.length > 0 ? (
            <div className="grid grid-cols-2 gap-1.5">
              {activeColorList.map((c, idx) => (
                <div
                  key={`${c.hex}-${c.variableName ?? idx}`}
                  onClick={() => setSelectedHex(c.hex)}
                  className={`wl-card flex cursor-pointer items-center gap-2 p-2 transition-all hover:border-zinc-300 dark:hover:border-zinc-700 ${
                    selectedColor.hex === c.hex
                      ? 'ring-1.5 ring-zinc-900 dark:ring-white border-zinc-900 dark:border-white'
                      : ''
                  }`}
                >
                  <span
                    className="h-7 w-7 shrink-0 rounded-lg border border-black/[0.08] dark:border-white/15"
                    style={{ backgroundColor: c.hex }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-[11px] font-semibold">
                      {c.hex}
                    </div>
                    <div className="truncate text-[10px] text-zinc-400">
                      {c.variableName ? c.variableName : `${c.count ?? 1}× used`}
                    </div>
                  </div>
                  <CopyButton
                    text={c.hex}
                    onCopied={() =>
                      settings.showCopyToasts && showToast(`Copied ${c.hex}`)
                    }
                  />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Palette className="h-5 w-5" />}
              title="No Colors in Category"
              description="Try another filter or use the Eyedropper above."
            />
          )}
        </div>
      )}

      {/* Color History View */}
      {subTab === 'history' && (
        <div className="space-y-2">
          <SectionHeader
            title="Picked History"
            subtitle="Saved locally in your browser"
            right={
              colorHistory.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="wl-btn-ghost text-red-600 dark:text-red-400 text-[11px]"
                >
                  <Trash2 className="h-3 w-3" /> Clear
                </button>
              )
            }
          />
          {colorHistory.length === 0 ? (
            <EmptyState
              icon={<Pipette className="h-5 w-5" />}
              title="No Picked Colors Yet"
              description="Use the Pixel Eyedropper or Hover Picker above to capture colors."
            />
          ) : (
            <div className="wl-card divide-y divide-black/[0.05] dark:divide-zinc-800/80 overflow-hidden">
              {colorHistory.map((c) => (
                <div
                  key={`${c.hex}-${c.timestamp}`}
                  onClick={() => setSelectedHex(c.hex)}
                  className="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-[#fafafa] dark:hover:bg-surface-850"
                >
                  <span
                    className="h-7 w-7 shrink-0 rounded-lg border border-black/[0.08] dark:border-white/15"
                    style={{ backgroundColor: c.hex }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold">{c.hex}</span>
                      <span className="font-mono text-[10px] text-zinc-400 truncate">
                        {c.rgb}
                      </span>
                    </div>
                    {c.source && (
                      <div className="truncate text-[10px] text-zinc-400">{c.source}</div>
                    )}
                  </div>
                  <CopyButton
                    text={c.hex}
                    onCopied={() => showToast(`Copied ${c.hex}`)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Saved Palettes View */}
      {subTab === 'palettes' && (
        <div className="space-y-2.5">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newPaletteName}
              onChange={(e) => setNewPaletteName(e.target.value)}
              placeholder="New palette name…"
              className="wl-input"
              onKeyDown={(e) => e.key === 'Enter' && handleCreatePalette()}
            />
            <button
              type="button"
              onClick={handleCreatePalette}
              className="wl-btn-primary shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Create
            </button>
          </div>

          <div className="space-y-2">
            {savedPalettes.map((pal) => {
              const cssExport = `:root {\n${pal.colors
                .map(
                  (hex, i) =>
                    `  --${pal.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i + 1}: ${hex};`
                )
                .join('\n')}\n}`;
              return (
                <div key={pal.id} className="wl-card p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{pal.name}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleAddColorToPalette(pal)}
                        className="wl-btn-secondary py-0.5 px-2 text-[10px]"
                      >
                        <Plus className="h-3 w-3" /> {selectedColor.hex}
                      </button>
                      <CopyButton
                        text={cssExport}
                        title="Copy palette as CSS variables"
                        onCopied={() => showToast('Copied CSS variables')}
                      />
                      <button
                        type="button"
                        onClick={() => handleDeletePalette(pal.id)}
                        className="wl-btn-ghost p-1 text-zinc-400 hover:text-red-500"
                        title="Delete palette"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {pal.colors.map((hex) => (
                      <div key={hex} className="group relative">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedHex(hex);
                            handleCopyColor(hex);
                          }}
                          title={`${hex} — click to copy`}
                          className="h-8 w-8 rounded-lg border border-black/[0.08] dark:border-white/15 shadow-sm transition-transform hover:scale-105"
                          style={{ backgroundColor: hex }}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveColorFromPalette(pal, hex)}
                          className="absolute -right-1 -top-1 hidden h-4 w-4 items-center justify-center rounded-full bg-zinc-900 text-[9px] text-white group-hover:flex"
                          title="Remove color"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CSS Gradient Studio */}
      {subTab === 'gradient' && (
        <div className="wl-card p-3 space-y-3">
          <div
            className="h-24 w-full rounded-xl border border-black/[0.08] dark:border-white/15 shadow-inner"
            style={{ background: generatedGradientCss }}
          />

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#ededf0] dark:bg-surface-850 p-0.5">
            {(['linear', 'radial', 'conic'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setGradType(t)}
                className={`rounded-[10px] py-1.5 text-[11px] font-medium capitalize transition-all ${
                  gradType === t
                    ? 'bg-white dark:bg-zinc-100 text-zinc-950 shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {gradType !== 'radial' && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-zinc-500">Angle</span>
                <span className="font-mono font-semibold">{gradAngle}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={gradAngle}
                onChange={(e) => setGradAngle(Number(e.target.value))}
                className="w-full accent-zinc-900 dark:accent-white"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-500">Color Stops</span>
              <button
                type="button"
                onClick={() =>
                  setGradStops([...gradStops, { color: selectedColor.hex, pos: 100 }])
                }
                className="wl-btn-ghost text-[10.5px] py-0.5 px-2"
              >
                <Plus className="h-3 w-3" /> Add Stop
              </button>
            </div>
            {gradStops.map((stop, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="color"
                  value={stop.color}
                  onChange={(e) =>
                    setGradStops(
                      gradStops.map((s, i) =>
                        i === idx ? { ...s, color: e.target.value.toUpperCase() } : s
                      )
                    )
                  }
                  className="h-6 w-8 cursor-pointer rounded-md border border-black/10 bg-transparent"
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={stop.pos}
                  onChange={(e) =>
                    setGradStops(
                      gradStops.map((s, i) =>
                        i === idx ? { ...s, pos: Number(e.target.value) } : s
                      )
                    )
                  }
                  className="flex-1 accent-zinc-900 dark:accent-white"
                />
                <span className="w-8 text-right font-mono text-[10px]">{stop.pos}%</span>
                {gradStops.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setGradStops(gradStops.filter((_, i) => i !== idx))}
                    className="text-zinc-400 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-[#f4f4f6] dark:bg-surface-950 px-3 py-2 font-mono text-[10.5px] text-zinc-700 dark:text-zinc-300 break-all">
            background: {generatedGradientCss};
          </div>

          <button
            type="button"
            onClick={() => handleCopyColor(`background: ${generatedGradientCss};`)}
            className="wl-btn-primary w-full py-2"
          >
            <Copy className="h-3.5 w-3.5" /> Copy Gradient CSS
          </button>
        </div>
      )}
    </div>
  );
};
