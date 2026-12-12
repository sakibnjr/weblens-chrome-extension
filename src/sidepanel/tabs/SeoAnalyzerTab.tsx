import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Code,
  Download,
  FileSearch,
  Image as ImageIcon,
  Info,
  Link2,
  Search,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { CopyButton, EmptyState, StatCard } from '../../components/CommonUI';
import type { SeoAnalysisResult, SeoIssue, SeoSubTab } from '../../shared/types';

interface Props {
  seo: SeoAnalysisResult | null;
  onScrollToSelector: (selector: string) => void;
  showToast: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export const SeoAnalyzerTab: React.FC<Props> = ({
  seo,
  onScrollToSelector,
  showToast,
}) => {
  const [subTab, setSubTab] = useState<SeoSubTab>('overview');
  const [linkFilter, setLinkFilter] = useState<
    'all' | 'internal' | 'external' | 'nofollow' | 'empty'
  >('all');
  const [linkQuery, setLinkQuery] = useState('');
  const [imgFilter, setImgFilter] = useState<'all' | 'missing-alt' | 'lazy' | 'oversized'>(
    'all'
  );
  const [expandedSchema, setExpandedSchema] = useState<Record<number, boolean>>({ 0: true });

  const filteredLinks = useMemo(() => {
    if (!seo) return [];
    const q = linkQuery.trim().toLowerCase();
    return seo.links.items.filter((l) => {
      if (linkFilter === 'internal' && l.type !== 'internal' && l.type !== 'anchor') return false;
      if (linkFilter === 'external' && l.type !== 'external') return false;
      if (linkFilter === 'nofollow' && !l.isNofollow) return false;
      if (linkFilter === 'empty' && !l.hasEmptyText) return false;
      if (q && !l.href.toLowerCase().includes(q) && !l.text.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [seo, linkFilter, linkQuery]);

  const filteredImages = useMemo(() => {
    if (!seo) return [];
    return seo.images.items.filter((img) => {
      if (imgFilter === 'missing-alt') return !img.hasAlt || img.isEmptyAlt;
      if (imgFilter === 'lazy') return img.loading.toLowerCase() === 'lazy';
      if (imgFilter === 'oversized') return img.isOversized;
      return true;
    });
  }, [seo, imgFilter]);

  if (!seo) {
    return (
      <EmptyState
        icon={<FileSearch className="h-5 w-5" />}
        title="No SEO Data Yet"
        description="Click Refresh to run a complete SEO audit on the current webpage."
      />
    );
  }

  const exportLinksCsv = () => {
    const header = 'Type,Anchor Text,URL,Target,Rel,Nofollow\n';
    const rows = filteredLinks
      .map((l) =>
        [
          l.type,
          `"${l.text.replace(/"/g, '""')}"`,
          `"${l.href.replace(/"/g, '""')}"`,
          l.target,
          `"${l.rel}"`,
          l.isNofollow ? 'yes' : 'no',
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `weblens-links-${seo.overview.domain}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported links CSV');
  };

  const tabs: Array<{ id: SeoSubTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'headings', label: 'Headings', count: seo.headings.items.length },
    { id: 'links', label: 'Links', count: seo.links.total },
    { id: 'images', label: 'Images', count: seo.images.total },
    { id: 'schema', label: 'Schema', count: seo.schema.total },
    { id: 'social', label: 'Social' },
    { id: 'advanced', label: 'Advanced' },
  ];

  const score = seo.overview.score;
  const r = 22;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);
  const stroke = score >= 80 ? '#10b981' : score >= 60 ? '#f59e0b' : '#ef4444';

  return (
    <div className="space-y-3">
      {/* Sleek Single-Row Scrollable Pill Bar */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                active
                  ? 'bg-[#111113] dark:bg-white text-white dark:text-zinc-950 shadow-sm'
                  : 'bg-white dark:bg-surface-900 border border-black/[0.06] dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span
                  className={`font-mono text-[9.5px] ${
                    active ? 'opacity-75' : 'text-zinc-400'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 1. OVERVIEW */}
      {subTab === 'overview' && (
        <div className="space-y-3">
          {/* Circular Score Hero Card */}
          <div className="wl-card p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
                <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56">
                  <circle
                    cx="28"
                    cy="28"
                    r={r}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    className="text-zinc-100 dark:text-zinc-800"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r={r}
                    fill="none"
                    stroke={stroke}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={offset}
                  />
                </svg>
                <span className="absolute text-base font-extrabold tracking-tight tabular-nums">
                  {score}
                </span>
              </div>
              <div>
                <div className="text-xs font-bold tracking-tight">On-Page SEO Health</div>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`wl-badge ${
                      seo.overview.indexable
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                        : 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        seo.overview.indexable ? 'bg-emerald-500' : 'bg-red-500'
                      }`}
                    />
                    {seo.overview.indexable ? 'Indexable' : 'Noindex'}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {seo.overview.wordCount.toLocaleString()} words
                  </span>
                </div>
              </div>
            </div>
            {seo.overview.favicon && (
              <img
                src={seo.overview.favicon}
                alt="Favicon"
                className="h-8 w-8 rounded-lg border border-black/[0.06] dark:border-zinc-800 bg-[#fafafa] dark:bg-surface-850 p-1 object-contain shrink-0"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            )}
          </div>

          {/* Title & Description */}
          <div className="wl-card p-3.5 space-y-3">
            <MetaField
              label="Page Title"
              value={seo.overview.title || 'Missing <title> tag'}
              length={seo.overview.titleLength}
              idealMin={30}
              idealMax={60}
              isMissing={!seo.overview.title}
              onCopy={() => showToast('Title copied')}
            />
            <div className="border-t border-black/[0.05] dark:border-zinc-800 pt-3">
              <MetaField
                label="Meta Description"
                value={seo.overview.description || 'Missing meta description'}
                length={seo.overview.descriptionLength}
                idealMin={120}
                idealMax={160}
                isMissing={!seo.overview.description}
                onCopy={() => showToast('Description copied')}
              />
            </div>
          </div>

          {/* Key Metadata Table */}
          <div className="wl-card divide-y divide-black/[0.05] dark:divide-zinc-800/80 overflow-hidden">
            {[
              { k: 'URL', v: seo.overview.url, isUrl: true },
              { k: 'Canonical', v: seo.overview.canonical || 'Not specified', isUrl: Boolean(seo.overview.canonical) },
              { k: 'Robots', v: seo.overview.robots || 'Default (index, follow)', isUrl: false },
              { k: 'Language', v: seo.overview.lang || 'Not declared', isUrl: false },
              { k: 'Viewport', v: seo.overview.viewport || 'Missing', isUrl: false },
              { k: 'Charset', v: seo.overview.charset || 'Unknown', isUrl: false },
              ...(seo.overview.generator ? [{ k: 'Generator', v: seo.overview.generator, isUrl: false }] : []),
            ].map((row) => (
              <div
                key={row.k}
                className="flex items-start justify-between gap-2.5 px-3.5 py-2 text-[11px]"
              >
                <span className="w-20 shrink-0 font-medium text-zinc-400">{row.k}</span>
                <span
                  className={`flex-1 font-mono text-[10.5px] text-zinc-800 dark:text-zinc-200 ${
                    row.isUrl ? 'break-all' : 'break-words'
                  }`}
                >
                  {row.v}
                </span>
                <CopyButton
                  text={row.v}
                  onCopied={() => showToast(`Copied ${row.k}`)}
                />
              </div>
            ))}
          </div>

          {/* Audit Findings */}
          <div className="space-y-2">
            <div className="px-0.5 text-[11px] font-semibold text-zinc-500">
              Audit Findings
            </div>
            {seo.overview.issues.map((issue, idx) => (
              <IssueCard key={idx} issue={issue} />
            ))}
          </div>
        </div>
      )}

      {/* 2. HEADINGS */}
      {subTab === 'headings' && (
        <div className="space-y-3">
          <div className="grid grid-cols-6 gap-1.5">
            {(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const).map((tag) => (
              <div key={tag} className="wl-card py-2 text-center">
                <div className="font-mono text-[10px] font-bold uppercase text-zinc-400">
                  {tag}
                </div>
                <div className="mt-0.5 text-sm font-bold tabular-nums">
                  {seo.headings.counts[tag] ?? 0}
                </div>
              </div>
            ))}
          </div>

          {seo.headings.issues.length > 0 && (
            <div className="space-y-1.5">
              {seo.headings.issues.map((issue, i) => (
                <IssueCard key={i} issue={issue} />
              ))}
            </div>
          )}

          {seo.headings.items.length === 0 ? (
            <EmptyState
              icon={<FileSearch className="h-5 w-5" />}
              title="No Headings Found"
              description="This page contains no H1–H6 heading elements."
            />
          ) : (
            <div className="wl-card divide-y divide-black/[0.05] dark:divide-zinc-800/80 overflow-hidden">
              {seo.headings.items.map((h, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onScrollToSelector(h.selector)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-[#fafafa] dark:hover:bg-surface-850"
                  style={{ paddingLeft: `${12 + (h.level - 1) * 12}px` }}
                  title="Click to scroll to heading on page"
                >
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase shrink-0 ${
                      h.level === 1
                        ? 'bg-[#111113] text-white dark:bg-white dark:text-zinc-950'
                        : 'bg-[#f4f4f6] dark:bg-surface-800 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {h.tag}
                  </span>
                  <span
                    className={`flex-1 truncate text-[11.5px] ${
                      h.isEmpty
                        ? 'italic text-amber-600 dark:text-amber-400'
                        : 'text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    {h.isEmpty ? '(Empty heading)' : h.text}
                  </span>
                  {h.hasSkippedLevel && (
                    <span className="wl-badge bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400 shrink-0">
                      Skipped
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. LINKS */}
      {subTab === 'links' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-4 gap-1.5">
            <StatCard label="Total" value={seo.links.total} />
            <StatCard label="Internal" value={seo.links.internal} />
            <StatCard label="External" value={seo.links.external} />
            <StatCard
              label="Nofollow"
              value={seo.links.nofollow}
              accent={seo.links.nofollow > 0 ? 'text-amber-600 dark:text-amber-400' : undefined}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={linkQuery}
                onChange={(e) => setLinkQuery(e.target.value)}
                placeholder="Search anchor text or URL…"
                className="wl-input pl-8"
              />
            </div>
            <button
              type="button"
              onClick={exportLinksCsv}
              className="wl-btn-secondary shrink-0"
              title="Export filtered links to CSV"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>

          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'internal', label: 'Internal' },
                { id: 'external', label: 'External' },
                { id: 'nofollow', label: 'Nofollow' },
                { id: 'empty', label: `Empty (${seo.links.emptyAnchor})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLinkFilter(f.id)}
                className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-all ${
                  linkFilter === f.id
                    ? 'bg-[#111113] dark:bg-white text-white dark:text-zinc-950'
                    : 'bg-white dark:bg-surface-850 border border-black/[0.06] dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredLinks.length === 0 ? (
            <EmptyState
              icon={<Link2 className="h-5 w-5" />}
              title="No Matching Links"
              description="Try clearing the search query or selecting a different filter."
            />
          ) : (
            <div className="wl-card divide-y divide-black/[0.05] dark:divide-zinc-800/80 overflow-hidden">
              {filteredLinks.slice(0, 120).map((l, idx) => (
                <div key={idx} className="flex items-start justify-between gap-2 p-2.5">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1 flex-wrap">
                      <span
                        className={`wl-badge uppercase ${
                          l.type === 'external'
                            ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400'
                            : 'bg-[#f4f4f6] text-zinc-600 dark:bg-surface-800 dark:text-zinc-300'
                        }`}
                      >
                        {l.type}
                      </span>
                      {l.isNofollow && (
                        <span className="wl-badge bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                          nofollow
                        </span>
                      )}
                      {l.isSponsored && (
                        <span className="wl-badge bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-400">
                          sponsored
                        </span>
                      )}
                      {l.target && (
                        <span className="wl-badge bg-[#f4f4f6] text-zinc-500 dark:bg-surface-800 dark:text-zinc-400">
                          {l.target}
                        </span>
                      )}
                    </div>
                    <div
                      className={`truncate text-xs font-medium ${
                        l.hasEmptyText ? 'italic text-amber-600 dark:text-amber-400' : ''
                      }`}
                    >
                      {l.text || '(No anchor text)'}
                    </div>
                    <div className="truncate font-mono text-[10px] text-zinc-400">
                      {l.href}
                    </div>
                  </div>
                  <CopyButton
                    text={l.href}
                    onCopied={() => showToast('Link URL copied')}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. IMAGES */}
      {subTab === 'images' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-4 gap-1.5">
            <StatCard label="Total" value={seo.images.total} />
            <StatCard
              label="No Alt"
              value={seo.images.missingAlt}
              accent={
                seo.images.missingAlt > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }
            />
            <StatCard label="Lazy" value={seo.images.lazyLoaded} />
            <StatCard
              label="Oversized"
              value={seo.images.oversized}
              accent={
                seo.images.oversized > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'missing-alt', label: 'Missing Alt' },
                { id: 'lazy', label: 'Lazy' },
                { id: 'oversized', label: 'Oversized' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setImgFilter(f.id)}
                className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-all ${
                  imgFilter === f.id
                    ? 'bg-[#111113] dark:bg-white text-white dark:text-zinc-950'
                    : 'bg-white dark:bg-surface-850 border border-black/[0.06] dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredImages.length === 0 ? (
            <EmptyState
              icon={<ImageIcon className="h-5 w-5" />}
              title="No Images in Filter"
              description="No images match the selected filter on this page."
            />
          ) : (
            <div className="space-y-2">
              {filteredImages.slice(0, 80).map((img, idx) => (
                <div key={idx} className="wl-card flex items-start gap-2.5 p-2.5">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-black/[0.06] dark:border-zinc-800 bg-[#f4f4f6] dark:bg-surface-950 flex items-center justify-center">
                    {img.src ? (
                      <img
                        src={img.src}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <ImageIcon className="h-4 w-4 text-zinc-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1 flex-wrap">
                      {!img.hasAlt ? (
                        <span className="wl-badge bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400">
                          Missing alt
                        </span>
                      ) : img.isEmptyAlt ? (
                        <span className="wl-badge bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                          Empty alt
                        </span>
                      ) : (
                        <span className="wl-badge bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                          Alt OK
                        </span>
                      )}
                      <span className="wl-badge bg-[#f4f4f6] text-zinc-600 dark:bg-surface-800 dark:text-zinc-400">
                        {img.loading}
                      </span>
                      {img.isOversized && (
                        <span className="wl-badge bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                          Oversized
                        </span>
                      )}
                    </div>
                    {img.alt && (
                      <div className="truncate text-[11px] font-medium">"{img.alt}"</div>
                    )}
                    <div className="font-mono text-[10px] text-zinc-400">
                      {img.naturalWidth}×{img.naturalHeight} nat · {img.renderedWidth}×
                      {img.renderedHeight} ren
                    </div>
                    <div className="truncate font-mono text-[10px] text-zinc-400">
                      {img.src || '(No src)'}
                    </div>
                  </div>
                  {img.src && (
                    <CopyButton
                      text={img.src}
                      onCopied={() => showToast('Image URL copied')}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. SCHEMA */}
      {subTab === 'schema' && (
        <div className="space-y-2.5">
          {seo.schema.items.length === 0 ? (
            <EmptyState
              icon={<Code className="h-5 w-5" />}
              title="No Structured Data Found"
              description="No JSON-LD, Microdata, or RDFa schema markup was detected in the DOM."
            />
          ) : (
            seo.schema.items.map((item, idx) => (
              <div key={idx} className="wl-card overflow-hidden">
                <div
                  onClick={() =>
                    setExpandedSchema((prev) => ({ ...prev, [idx]: !prev[idx] }))
                  }
                  className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5 hover:bg-[#fafafa] dark:hover:bg-surface-850"
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="wl-badge bg-[#111113] text-white dark:bg-white dark:text-zinc-950">
                      {item.format}
                    </span>
                    {item.types.map((t) => (
                      <span
                        key={t}
                        className="wl-badge bg-[#f4f4f6] dark:bg-surface-800 text-zinc-700 dark:text-zinc-200"
                      >
                        {t}
                      </span>
                    ))}
                    {item.error && (
                      <span className="wl-badge bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400">
                        Parse Error
                      </span>
                    )}
                  </div>
                  <CopyButton
                    text={item.raw}
                    onCopied={() => showToast('Schema JSON copied')}
                  />
                </div>
                {item.error && (
                  <div className="border-t border-red-200 dark:border-red-500/20 bg-red-50 dark:bg-red-500/10 px-3 py-1.5 text-[11px] text-red-700 dark:text-red-300">
                    {item.error}
                  </div>
                )}
                {expandedSchema[idx] && (
                  <pre className="max-h-60 overflow-auto border-t border-black/[0.05] dark:border-zinc-800 bg-[#f6f6f8] dark:bg-surface-950 p-3 font-mono text-[10px] text-zinc-800 dark:text-zinc-300">
                    {item.parsed ? JSON.stringify(item.parsed, null, 2) : item.raw}
                  </pre>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* 6. SOCIAL */}
      {subTab === 'social' && (
        <div className="space-y-3">
          <div className="wl-card overflow-hidden">
            <div className="border-b border-black/[0.05] dark:border-zinc-800 px-3.5 py-2 text-[10.5px] font-semibold text-zinc-500 flex items-center gap-1.5">
              <Share2 className="h-3 w-3" /> Social Share Preview
            </div>
            {(seo.social.openGraph['og:image'] || seo.social.twitter['twitter:image']) && (
              <div className="h-36 w-full overflow-hidden bg-zinc-100 dark:bg-surface-950">
                <img
                  src={
                    seo.social.openGraph['og:image'] ||
                    seo.social.twitter['twitter:image']
                  }
                  alt="Social preview"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="p-3.5 space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                {seo.overview.domain}
              </div>
              <div className="text-xs font-bold leading-snug">
                {seo.social.openGraph['og:title'] ||
                  seo.social.twitter['twitter:title'] ||
                  seo.overview.title ||
                  'No social title set'}
              </div>
              <div className="line-clamp-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                {seo.social.openGraph['og:description'] ||
                  seo.social.twitter['twitter:description'] ||
                  seo.overview.description ||
                  'No social description set'}
              </div>
            </div>
          </div>

          {seo.social.missingRecommended.length > 0 && (
            <div className="wl-card p-3 space-y-1.5">
              <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                Missing Recommended Tags
              </div>
              <div className="flex flex-wrap gap-1">
                {seo.social.missingRecommended.map((m) => (
                  <span
                    key={m}
                    className="wl-badge bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 font-mono"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}

          <MetaKeyValueCard
            title="Open Graph"
            data={seo.social.openGraph}
            showToast={showToast}
          />
          <MetaKeyValueCard
            title="Twitter / X Card"
            data={seo.social.twitter}
            showToast={showToast}
          />
          {Object.keys(seo.social.facebook).length > 0 && (
            <MetaKeyValueCard
              title="Facebook"
              data={seo.social.facebook}
              showToast={showToast}
            />
          )}
        </div>
      )}

      {/* 7. ADVANCED */}
      {subTab === 'advanced' && (
        <div className="space-y-3">
          <div className="wl-card divide-y divide-black/[0.05] dark:divide-zinc-800/80 text-[11px] overflow-hidden">
            {[
              {
                k: 'Protocol',
                v: seo.advanced.isHttps ? 'HTTPS (Secure)' : `${seo.advanced.protocol} (Insecure)`,
              },
              {
                k: 'Canonical',
                v:
                  seo.advanced.canonicalStatus === 'self'
                    ? 'Self-referencing'
                    : seo.advanced.canonicalStatus === 'different'
                    ? `Different (${seo.advanced.canonicalUrl})`
                    : 'Missing',
              },
              {
                k: 'Robots',
                v: seo.advanced.robotsDirectives.length
                  ? seo.advanced.robotsDirectives.join(', ')
                  : 'None declared in DOM meta',
              },
              {
                k: 'Locale',
                v: `${seo.advanced.lang || 'unset'} · ${seo.advanced.dir}`,
              },
              {
                k: 'Referrer',
                v: seo.advanced.referrerPolicy || 'Browser default',
              },
              {
                k: 'Manifest / AMP',
                v: `Manifest: ${seo.advanced.hasManifest ? 'Yes' : 'No'} · AMP: ${
                  seo.advanced.hasAmpLink ? 'Yes' : 'No'
                }`,
              },
            ].map((row) => (
              <div key={row.k} className="flex items-start justify-between gap-2.5 px-3.5 py-2">
                <span className="w-24 shrink-0 text-zinc-400">{row.k}</span>
                <span className="flex-1 break-words font-mono text-[10.5px]">{row.v}</span>
              </div>
            ))}
          </div>

          <div className="wl-card p-3.5 space-y-2">
            <div className="text-xs font-semibold">
              Hreflang Alternates ({seo.advanced.hreflangs.length})
            </div>
            {seo.advanced.hreflangs.length === 0 ? (
              <p className="text-[11px] text-zinc-400">
                No hreflang alternate links detected.
              </p>
            ) : (
              <div className="space-y-1.5">
                {seo.advanced.hreflangs.map((h, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="wl-badge bg-[#f4f4f6] dark:bg-surface-800 text-zinc-800 dark:text-zinc-200 font-mono">
                      {h.hreflang}
                    </span>
                    <span className="truncate flex-1 font-mono text-[10px] text-zinc-500">
                      {h.href}
                    </span>
                    <CopyButton text={h.href} onCopied={() => showToast('Copied URL')} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {seo.advanced.technicalWarnings.length > 0 && (
            <div className="space-y-2">
              <div className="px-0.5 text-[11px] font-semibold text-zinc-500">
                Technical Signals
              </div>
              {seo.advanced.technicalWarnings.map((w, i) => (
                <IssueCard key={i} issue={w} />
              ))}
            </div>
          )}

          <div className="wl-panel-subtle p-3 text-[10.5px] text-zinc-500 dark:text-zinc-400 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-zinc-700 dark:text-zinc-300 mt-0.5" />
            <span>
              WebLens inspects live DOM signals locally. Server-only HTTP response headers
              (like <code>X-Robots-Tag</code>) are not exposed to page scripts.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

const MetaField: React.FC<{
  label: string;
  value: string;
  length: number;
  idealMin: number;
  idealMax: number;
  isMissing: boolean;
  onCopy: () => void;
}> = ({ label, value, length, idealMin, idealMax, isMissing, onCopy }) => {
  const statusColor = isMissing
    ? 'text-red-600 dark:text-red-400'
    : length >= idealMin && length <= idealMax
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-amber-600 dark:text-amber-400';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-semibold text-zinc-400">{label}</span>
        <div className="flex items-center gap-1.5">
          <span className={`font-mono text-[10px] font-semibold ${statusColor}`}>
            {length} chars ({idealMin}–{idealMax})
          </span>
          {!isMissing && <CopyButton text={value} onCopied={onCopy} />}
        </div>
      </div>
      <p
        className={`text-xs leading-relaxed ${
          isMissing ? 'italic text-red-600 dark:text-red-400' : 'text-zinc-900 dark:text-zinc-100'
        }`}
      >
        {value}
      </p>
    </div>
  );
};

const IssueCard: React.FC<{ issue: SeoIssue }> = ({ issue }) => {
  const iconTone =
    issue.severity === 'error'
      ? 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400'
      : issue.severity === 'warning'
      ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
      : issue.severity === 'pass'
      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
      : 'bg-[#f4f4f6] text-zinc-600 dark:bg-surface-800 dark:text-zinc-300';

  const Icon =
    issue.severity === 'error'
      ? AlertCircle
      : issue.severity === 'warning'
      ? AlertTriangle
      : issue.severity === 'pass'
      ? CheckCircle2
      : Info;

  return (
    <div className="wl-card p-3 flex items-start gap-2.5">
      <div
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${iconTone}`}
      >
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          {issue.title}
        </div>
        <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
          {issue.detail}
        </div>
      </div>
    </div>
  );
};

const MetaKeyValueCard: React.FC<{
  title: string;
  data: Record<string, string>;
  showToast: (msg: string) => void;
}> = ({ title, data, showToast }) => {
  const entries = Object.entries(data);
  return (
    <div className="wl-card overflow-hidden">
      <div className="border-b border-black/[0.05] dark:border-zinc-800 px-3.5 py-2 text-xs font-semibold">
        {title} <span className="font-mono text-[10px] text-zinc-400 ml-1">{entries.length}</span>
      </div>
      {entries.length === 0 ? (
        <div className="px-3.5 py-3 text-[11px] text-zinc-400">None detected.</div>
      ) : (
        <div className="divide-y divide-black/[0.05] dark:divide-zinc-800/80">
          {entries.map(([k, v]) => (
            <div
              key={k}
              className="flex items-start justify-between gap-2 px-3.5 py-2 text-[11px]"
            >
              <span className="font-mono text-zinc-500 shrink-0">{k}</span>
              <span className="flex-1 break-words text-right text-zinc-800 dark:text-zinc-200">
                {v}
              </span>
              <CopyButton text={v} onCopied={() => showToast(`Copied ${k}`)} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
