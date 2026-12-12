import React, { useMemo, useState } from 'react';
import { Code2, Crosshair, Search } from 'lucide-react';
import { CopyButton, EmptyState } from '../../components/CommonUI';
import type {
  InspectedElementCss,
  InteractiveMode,
  WebLensSettings,
} from '../../shared/types';

interface Props {
  element: InspectedElementCss | null;
  activeMode: InteractiveMode;
  settings: WebLensSettings;
  onStartMode: (mode: InteractiveMode) => void;
  showToast: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

type CssCat = 'layout' | 'flexGrid' | 'typography' | 'backgroundBorder' | 'effects';

export const CssInspectorTab: React.FC<Props> = ({
  element,
  activeMode,
  settings,
  onStartMode,
  showToast,
}) => {
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState<CssCat | 'all'>('layout');

  const formatCssBlock = (selector: string, props: Record<string, string>) => {
    const entries = Object.entries(props).filter(
      ([, v]) => v && v !== 'none' && v !== 'normal'
    );
    if (settings.cssCopyFormat === 'inline') {
      return entries.map(([k, v]) => `${k}: ${v};`).join(' ');
    }
    return `${selector} {\n${entries.map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}`;
  };

  const displayedProps = useMemo(() => {
    if (!element) return [];
    const source =
      activeCat === 'all' ? element.allComputed : element.categories[activeCat];
    const q = search.trim().toLowerCase();
    return Object.entries(source).filter(
      ([k, v]) => !q || k.toLowerCase().includes(q) || v.toLowerCase().includes(q)
    );
  }, [element, activeCat, search]);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() =>
          onStartMode(activeMode === 'css-inspector' ? 'none' : 'css-inspector')
        }
        className={
          activeMode === 'css-inspector'
            ? 'wl-btn bg-red-600 text-white hover:bg-red-700 w-full py-2'
            : 'wl-btn-primary w-full py-2'
        }
      >
        <Crosshair className="h-3.5 w-3.5" />
        {activeMode === 'css-inspector'
          ? 'Stop CSS Inspector (ESC)'
          : 'Pick Element on Page'}
      </button>

      {!element ? (
        <EmptyState
          icon={<Code2 className="h-5 w-5" />}
          title="No Element Selected"
          description="Click 'Pick Element on Page' above, hover to preview box model spacing, and click any element to inspect its computed styles."
        />
      ) : (
        <>
          {/* Element Selector Card */}
          <div className="wl-card p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="rounded-md bg-[#111113] dark:bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-white dark:text-zinc-950">
                    &lt;{element.tag}&gt;
                  </span>
                  {element.id && (
                    <span className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      #{element.id}
                    </span>
                  )}
                  <span className="font-mono text-[10.5px] text-zinc-400">
                    {element.boxModel.width} × {element.boxModel.height}px
                  </span>
                </div>
                <div className="mt-1 break-all font-mono text-[10px] text-zinc-500">
                  {element.selector}
                </div>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <CopyButton
                  text={element.selector}
                  label="Selector"
                  onCopied={() => showToast('Selector copied')}
                />
                <CopyButton
                  text={formatCssBlock(element.selector, element.allComputed)}
                  label="CSS"
                  onCopied={() => showToast('CSS block copied')}
                />
              </div>
            </div>

            {element.classes.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {element.classes.slice(0, 10).map((c) => (
                  <span
                    key={c}
                    className="rounded-md bg-[#f4f4f6] dark:bg-surface-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:text-zinc-300"
                  >
                    .{c}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Clean Pastel Box Model */}
          <div className="wl-card p-3">
            <div className="mb-2 flex items-center justify-between text-[10.5px] font-medium text-zinc-500">
              <span>Box Model</span>
              <span className="font-mono text-[10px] text-zinc-400">
                x:{element.rect.x} · y:{element.rect.y}
              </span>
            </div>
            <div className="rounded-xl border border-orange-200/90 dark:border-orange-500/35 bg-orange-50/60 dark:bg-orange-500/10 p-2 text-center font-mono text-[10px]">
              <div className="flex justify-between text-orange-700 dark:text-orange-400 mb-1">
                <span>margin</span>
                <span>{element.boxModel.margin.top}</span>
                <span className="w-8" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-6 text-orange-700 dark:text-orange-400">
                  {element.boxModel.margin.left}
                </span>
                <div className="flex-1 rounded-lg border border-amber-200/90 dark:border-amber-500/35 bg-amber-50/70 dark:bg-amber-500/10 p-2">
                  <div className="flex justify-between text-amber-700 dark:text-amber-400 mb-1">
                    <span>border</span>
                    <span>{element.boxModel.border.top}</span>
                    <span className="w-8" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 text-amber-700 dark:text-amber-400">
                      {element.boxModel.border.left}
                    </span>
                    <div className="flex-1 rounded-lg border border-emerald-200/90 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-500/10 p-2">
                      <div className="flex justify-between text-emerald-700 dark:text-emerald-400 mb-1">
                        <span>padding</span>
                        <span>{element.boxModel.padding.top}</span>
                        <span className="w-8" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-5 text-emerald-700 dark:text-emerald-400">
                          {element.boxModel.padding.left}
                        </span>
                        <div className="flex-1 rounded-md bg-[#111113] dark:bg-white py-2 font-semibold text-white dark:text-zinc-950">
                          {element.boxModel.width} × {element.boxModel.height}
                        </div>
                        <span className="w-5 text-emerald-700 dark:text-emerald-400">
                          {element.boxModel.padding.right}
                        </span>
                      </div>
                      <div className="mt-1 text-emerald-700 dark:text-emerald-400">
                        {element.boxModel.padding.bottom}
                      </div>
                    </div>
                    <span className="w-5 text-amber-700 dark:text-amber-400">
                      {element.boxModel.border.right}
                    </span>
                  </div>
                  <div className="mt-1 text-amber-700 dark:text-amber-400">
                    {element.boxModel.border.bottom}
                  </div>
                </div>
                <span className="w-6 text-orange-700 dark:text-orange-400">
                  {element.boxModel.margin.right}
                </span>
              </div>
              <div className="mt-1 text-orange-700 dark:text-orange-400">
                {element.boxModel.margin.bottom}
              </div>
            </div>
          </div>

          {/* Search & Category Pills */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter CSS properties…"
              className="wl-input pl-8"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'layout', label: 'Layout' },
                { id: 'flexGrid', label: 'Flex / Grid' },
                { id: 'typography', label: 'Type' },
                { id: 'backgroundBorder', label: 'BG & Border' },
                { id: 'effects', label: 'Effects' },
                { id: 'all', label: 'All' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCat(cat.id)}
                className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-all ${
                  activeCat === cat.id
                    ? 'bg-[#111113] dark:bg-white text-white dark:text-zinc-950'
                    : 'bg-white dark:bg-surface-850 border border-black/[0.06] dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Properties List */}
          <div className="wl-card divide-y divide-black/[0.05] dark:divide-zinc-800/80 overflow-hidden">
            {displayedProps.map(([prop, val]) => (
              <div
                key={prop}
                className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px] hover:bg-[#fafafa] dark:hover:bg-surface-850"
              >
                <span className="font-mono font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
                  {prop}
                </span>
                <div className="flex items-center gap-1 min-w-0">
                  <span className="truncate font-mono text-zinc-900 dark:text-zinc-100">
                    {val}
                  </span>
                  <CopyButton
                    text={`${prop}: ${val};`}
                    onCopied={() => showToast(`Copied ${prop}`)}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
