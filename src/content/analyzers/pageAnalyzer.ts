import type { PageAnalysisResult, PagePerformanceMetrics } from '../../shared/types';

function computeMaxDepth(root: Element): number {
  let maxDepth = 0;
  const stack: Array<{ node: Element; depth: number }> = [{ node: root, depth: 1 }];
  let visited = 0;

  while (stack.length > 0 && visited < 3000) {
    const { node, depth } = stack.pop()!;
    visited++;
    if (depth > maxDepth) maxDepth = depth;
    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      if (children[i].id === 'weblens-overlay-root') continue;
      stack.push({ node: children[i], depth: depth + 1 });
    }
  }
  return maxDepth;
}

function getPerformanceMetrics(): PagePerformanceMetrics {
  try {
    const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    const nav = navEntries[0];
    const paintEntries = performance.getEntriesByType('paint');
    const fcp = paintEntries.find((e) => e.name === 'first-contentful-paint');
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];

    let totalBytes = 0;
    let hasTransferInfo = false;
    for (const r of resources) {
      if (typeof r.transferSize === 'number' && r.transferSize > 0) {
        totalBytes += r.transferSize;
        hasTransferInfo = true;
      }
    }

    return {
      ttfbMs: nav ? Math.max(0, Math.round(nav.responseStart - nav.requestStart)) : null,
      domContentLoadedMs: nav && nav.domContentLoadedEventEnd > 0
        ? Math.round(nav.domContentLoadedEventEnd)
        : null,
      loadCompleteMs: nav && nav.loadEventEnd > 0 ? Math.round(nav.loadEventEnd) : null,
      domInteractiveMs: nav && nav.domInteractive > 0 ? Math.round(nav.domInteractive) : null,
      firstContentfulPaintMs: fcp ? Math.round(fcp.startTime) : null,
      resourceCount: resources.length,
      totalTransferSizeKb: hasTransferInfo ? Math.round(totalBytes / 1024) : null,
    };
  } catch {
    return {
      ttfbMs: null,
      domContentLoadedMs: null,
      loadCompleteMs: null,
      domInteractiveMs: null,
      firstContentfulPaintMs: null,
      resourceCount: 0,
      totalTransferSizeKb: null,
    };
  }
}

export function analyzePageStructure(counts: {
  images: number;
  links: number;
  headings: number;
  fonts: number;
  colors: number;
  wordCount: number;
}): PageAnalysisResult {
  const allElements = Array.from(document.querySelectorAll('*')).filter(
    (el) => !el.closest('#weblens-overlay-root')
  );

  const tagCounts = new Map<string, number>();
  for (const el of allElements) {
    const tag = el.tagName.toLowerCase();
    tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }

  const topTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([tag, count]) => ({ tag, count }));

  const landmarkTags = ['header', 'nav', 'main', 'article', 'section', 'aside', 'footer'];
  const landmarks = landmarkTags.map((tag) => ({
    tag,
    count: tagCounts.get(tag) ?? 0,
  }));

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const documentWidth = Math.max(
    document.documentElement.scrollWidth,
    document.body?.scrollWidth ?? 0
  );
  const documentHeight = Math.max(
    document.documentElement.scrollHeight,
    document.body?.scrollHeight ?? 0
  );

  let breakpoint: PageAnalysisResult['dimensions']['breakpoint'] = 'Desktop';
  if (viewportWidth < 640) breakpoint = 'Mobile';
  else if (viewportWidth < 1024) breakpoint = 'Tablet';
  else if (viewportWidth >= 1440) breakpoint = 'Wide';

  return {
    domStats: {
      totalElements: allElements.length,
      maxDepth: document.body ? computeMaxDepth(document.body) : 0,
      scripts: tagCounts.get('script') ?? 0,
      stylesheets: document.querySelectorAll('link[rel="stylesheet"], style').length,
      iframes: tagCounts.get('iframe') ?? 0,
      forms: tagCounts.get('form') ?? 0,
      svgs: tagCounts.get('svg') ?? 0,
      buttons: tagCounts.get('button') ?? 0,
      inputs: tagCounts.get('input') ?? 0,
      topTags,
    },
    landmarks,
    dimensions: {
      viewportWidth,
      viewportHeight,
      documentWidth,
      documentHeight,
      devicePixelRatio: window.devicePixelRatio || 1,
      breakpoint,
      orientation: viewportWidth >= viewportHeight ? 'landscape' : 'portrait',
      prefersColorScheme: window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light',
    },
    summary: counts,
    performance: getPerformanceMetrics(),
  };
}
