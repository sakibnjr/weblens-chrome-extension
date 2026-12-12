import React from 'react';
import { Gauge, Layers, Monitor } from 'lucide-react';
import { EmptyState, SectionHeader, StatCard } from '../../components/CommonUI';
import type { ColorAnalysisResult, PageAnalysisResult } from '../../shared/types';

interface Props {
  page: PageAnalysisResult | null;
  colors: ColorAnalysisResult | null;
}

export const PageAnalyzerTab: React.FC<Props> = ({ page, colors }) => {
  if (!page) {
    return (
      <EmptyState
        icon={<Layers className="h-5 w-5" />}
        title="No Page Analysis Data"
        description="Click Refresh to analyze DOM structure, viewport metrics, and performance."
      />
    );
  }

  const fmtMs = (val: number | null) => (val !== null ? `${val} ms` : '—');

  return (
    <div className="space-y-3">
      {/* Viewport & Breakpoint */}
      <div className="wl-card p-3.5 space-y-2.5">
        <SectionHeader
          title="Viewport & Document"
          right={
            <span className="wl-badge bg-[#111113] text-white dark:bg-white dark:text-zinc-950">
              <Monitor className="h-3 w-3" /> {page.dimensions.breakpoint}
            </span>
          }
        />
        <div className="grid grid-cols-2 gap-2">
          <StatCard
            label="Viewport"
            value={`${page.dimensions.viewportWidth} × ${page.dimensions.viewportHeight}`}
            sub={`${page.dimensions.devicePixelRatio}x DPR · ${page.dimensions.orientation}`}
          />
          <StatCard
            label="Document"
            value={`${page.dimensions.documentWidth} × ${page.dimensions.documentHeight}`}
            sub={`Scheme: ${page.dimensions.prefersColorScheme}`}
          />
        </div>
      </div>

      {/* Page Metrics */}
      <div className="wl-card p-3.5 space-y-2.5">
        <SectionHeader title="Structure Summary" />
        <div className="grid grid-cols-3 gap-1.5">
          <StatCard label="DOM Nodes" value={page.domStats.totalElements.toLocaleString()} />
          <StatCard label="Max Depth" value={page.domStats.maxDepth} />
          <StatCard label="Words" value={page.summary.wordCount.toLocaleString()} />
          <StatCard label="Images" value={page.summary.images} />
          <StatCard label="Links" value={page.summary.links} />
          <StatCard label="Headings" value={page.summary.headings} />
          <StatCard label="Fonts" value={page.summary.fonts} />
          <StatCard label="Colors" value={page.summary.colors} />
          <StatCard label="Scripts" value={page.domStats.scripts} />
        </div>
      </div>

      {/* Performance Timings */}
      <div className="wl-card p-3.5 space-y-2.5">
        <SectionHeader
          title="Performance Timings"
          subtitle="Measured via browser Performance API"
          right={<Gauge className="h-4 w-4 text-zinc-400" />}
        />
        <div className="grid grid-cols-2 gap-1.5">
          <StatCard
            label="TTFB"
            value={fmtMs(page.performance.ttfbMs)}
            accent={
              page.performance.ttfbMs !== null && page.performance.ttfbMs > 600
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }
          />
          <StatCard
            label="First Contentful Paint"
            value={fmtMs(page.performance.firstContentfulPaintMs)}
          />
          <StatCard
            label="DOM Content Loaded"
            value={fmtMs(page.performance.domContentLoadedMs)}
          />
          <StatCard label="Full Load" value={fmtMs(page.performance.loadCompleteMs)} />
          <StatCard label="Resources" value={page.performance.resourceCount} />
          <StatCard
            label="Transfer Size"
            value={
              page.performance.totalTransferSizeKb !== null
                ? `${page.performance.totalTransferSizeKb.toLocaleString()} KB`
                : '—'
            }
          />
        </div>
      </div>

      {/* Semantic Landmarks */}
      <div className="wl-card p-3.5 space-y-2">
        <SectionHeader title="Semantic Landmarks" />
        <div className="flex flex-wrap gap-1.5">
          {page.landmarks.map((l) => (
            <span
              key={l.tag}
              className={`wl-badge font-mono ${
                l.count > 0
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                  : 'bg-[#f4f4f6] text-zinc-400 dark:bg-surface-800 dark:text-zinc-500'
              }`}
            >
              &lt;{l.tag}&gt; {l.count}
            </span>
          ))}
        </div>
      </div>

      {/* Top Elements */}
      <div className="wl-card p-3.5 space-y-2.5">
        <SectionHeader title="Top HTML Elements" />
        <div className="space-y-2">
          {page.domStats.topTags.map((item) => {
            const pct = Math.min(
              100,
              Math.round((item.count / Math.max(1, page.domStats.totalElements)) * 100)
            );
            return (
              <div key={item.tag} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                    &lt;{item.tag}&gt;
                  </span>
                  <span className="font-mono text-zinc-400">
                    {item.count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ededf0] dark:bg-surface-800">
                  <div
                    className="h-full rounded-full bg-[#111113] dark:bg-zinc-200"
                    style={{ width: `${Math.max(3, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Palette Strip */}
      {colors && colors.dominantColors.length > 0 && (
        <div className="wl-card p-3.5 space-y-2">
          <SectionHeader title="Dominant Color Strip" />
          <div className="flex h-7 w-full overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/10">
            {colors.dominantColors.slice(0, 10).map((c) => (
              <div
                key={c.hex}
                title={`${c.hex} (${c.count}×)`}
                className="flex-1"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
