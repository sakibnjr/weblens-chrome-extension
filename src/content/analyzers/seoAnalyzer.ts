import type {
  SeoAdvancedData,
  SeoAnalysisResult,
  SeoHeadingItem,
  SeoHeadingsData,
  SeoHreflangItem,
  SeoImageItem,
  SeoImagesData,
  SeoIssue,
  SeoLinkItem,
  SeoLinksData,
  SeoOverviewData,
  SeoSchemaData,
  SeoSchemaItem,
  SeoSocialData,
} from '../../shared/types';
import { getUniqueSelector } from './cssExtractor';

function getMetaContent(selector: string): string {
  const el = document.querySelector<HTMLMetaElement>(selector);
  return el?.getAttribute('content')?.trim() ?? '';
}

function getFaviconUrl(): string {
  const link = document.querySelector<HTMLLinkElement>(
    'link[rel~="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]'
  );
  if (link?.href) return link.href;
  try {
    return `${window.location.origin}/favicon.ico`;
  } catch {
    return '';
  }
}

function countWords(): number {
  const text = document.body?.innerText ?? '';
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function extractOverview(): SeoOverviewData {
  const url = window.location.href;
  const domain = window.location.hostname;
  const protocol = window.location.protocol;
  const title = (document.title ?? '').trim();
  const description = getMetaContent('meta[name="description" i]');
  const canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical" i]');
  const canonical = canonicalEl?.href?.trim() ?? canonicalEl?.getAttribute('href')?.trim() ?? '';
  const robots = getMetaContent('meta[name="robots" i]');
  const googlebot = getMetaContent('meta[name="googlebot" i]');
  const viewport = getMetaContent('meta[name="viewport" i]');
  const author = getMetaContent('meta[name="author" i]');
  const keywords = getMetaContent('meta[name="keywords" i]');
  const generator = getMetaContent('meta[name="generator" i]');
  const lang = document.documentElement.getAttribute('lang')?.trim() ?? '';
  const charset = document.characterSet ?? '';
  const favicon = getFaviconUrl();
  const wordCount = countWords();

  const combinedRobots = `${robots} ${googlebot}`.toLowerCase();
  const hasNoindex = combinedRobots.includes('noindex') || combinedRobots.includes('none');
  const indexable = !hasNoindex;
  const indexabilityReason = hasNoindex
    ? `Blocked by meta robots directive (${robots || googlebot})`
    : 'No blocking meta robots directive detected in DOM';

  const issues: SeoIssue[] = [];
  let score = 100;

  // Title checks
  if (!title) {
    issues.push({
      severity: 'error',
      category: 'Title',
      title: 'Missing page title',
      detail: 'Add a unique, descriptive <title> tag between 30 and 60 characters.',
    });
    score -= 18;
  } else if (title.length < 30) {
    issues.push({
      severity: 'warning',
      category: 'Title',
      title: `Title is short (${title.length} chars)`,
      detail: 'Recommended length is 30–60 characters for optimal search snippet visibility.',
    });
    score -= 6;
  } else if (title.length > 60) {
    issues.push({
      severity: 'warning',
      category: 'Title',
      title: `Title may truncate (${title.length} chars)`,
      detail: 'Titles over 60 characters are frequently truncated in search results.',
    });
    score -= 5;
  } else {
    issues.push({
      severity: 'pass',
      category: 'Title',
      title: `Optimal title length (${title.length} chars)`,
      detail: 'Title fits cleanly within the recommended 30–60 character window.',
    });
  }

  // Meta description checks
  if (!description) {
    issues.push({
      severity: 'error',
      category: 'Description',
      title: 'Missing meta description',
      detail: 'Add a <meta name="description"> tag (120–160 characters) to summarize the page.',
    });
    score -= 14;
  } else if (description.length < 110) {
    issues.push({
      severity: 'warning',
      category: 'Description',
      title: `Meta description is short (${description.length} chars)`,
      detail: 'Aim for 120–160 characters to maximize click-through context.',
    });
    score -= 5;
  } else if (description.length > 165) {
    issues.push({
      severity: 'warning',
      category: 'Description',
      title: `Meta description may truncate (${description.length} chars)`,
      detail: 'Descriptions over ~160 characters may be clipped in SERPs.',
    });
    score -= 4;
  } else {
    issues.push({
      severity: 'pass',
      category: 'Description',
      title: `Optimal description length (${description.length} chars)`,
      detail: 'Meta description length is within the recommended range.',
    });
  }

  // Canonical
  if (!canonical) {
    issues.push({
      severity: 'warning',
      category: 'Canonical',
      title: 'Missing canonical URL',
      detail: 'Adding a <link rel="canonical"> helps prevent duplicate content ambiguity.',
    });
    score -= 8;
  } else {
    issues.push({
      severity: 'pass',
      category: 'Canonical',
      title: 'Canonical URL declared',
      detail: canonical,
    });
  }

  // Viewport
  if (!viewport) {
    issues.push({
      severity: 'warning',
      category: 'Mobile',
      title: 'Missing viewport meta tag',
      detail: 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> for mobile readiness.',
    });
    score -= 8;
  }

  // Lang
  if (!lang) {
    issues.push({
      severity: 'warning',
      category: 'Localization',
      title: 'Missing HTML lang attribute',
      detail: 'Declare <html lang="en"> (or appropriate locale) for search engines and screen readers.',
    });
    score -= 5;
  }

  // Indexability
  if (!indexable) {
    issues.push({
      severity: 'error',
      category: 'Indexability',
      title: 'Page marked noindex',
      detail: indexabilityReason,
    });
    score -= 20;
  }

  // HTTPS
  if (protocol !== 'https:') {
    issues.push({
      severity: 'warning',
      category: 'Security',
      title: 'Page is not served over HTTPS',
      detail: `Current protocol is ${protocol}. HTTPS is a confirmed ranking and trust signal.`,
    });
    score -= 8;
  }

  return {
    url,
    domain,
    protocol,
    title,
    titleLength: title.length,
    description,
    descriptionLength: description.length,
    canonical,
    robots,
    googlebot,
    indexable,
    indexabilityReason,
    lang,
    charset,
    viewport,
    favicon,
    wordCount,
    author,
    keywords,
    generator,
    issues,
    score: Math.max(0, Math.min(100, score)),
  };
}

function extractHeadings(): SeoHeadingsData {
  const nodes = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).filter(
    (el) => !el.closest('#weblens-overlay-root')
  );

  const counts: Record<string, number> = {
    h1: 0,
    h2: 0,
    h3: 0,
    h4: 0,
    h5: 0,
    h6: 0,
  };

  let prevLevel = 0;
  let skippedCount = 0;
  let emptyCount = 0;

  const items: SeoHeadingItem[] = nodes.map((el) => {
    const tag = el.tagName.toLowerCase();
    const level = parseInt(tag[1], 10);
    counts[tag] = (counts[tag] ?? 0) + 1;

    const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ');
    const isEmpty = text.length === 0;
    if (isEmpty) emptyCount++;

    const hasSkippedLevel = prevLevel > 0 && level > prevLevel + 1;
    if (hasSkippedLevel) skippedCount++;
    prevLevel = level;

    return {
      level,
      tag,
      text,
      selector: getUniqueSelector(el),
      isEmpty,
      hasSkippedLevel,
    };
  });

  const issues: SeoIssue[] = [];
  if (counts.h1 === 0) {
    issues.push({
      severity: 'error',
      category: 'Headings',
      title: 'Missing H1 heading',
      detail: 'Every page should have a clear primary H1 heading describing its main topic.',
    });
  } else if (counts.h1 > 1) {
    issues.push({
      severity: 'warning',
      category: 'Headings',
      title: `Multiple H1 headings detected (${counts.h1})`,
      detail: 'Prefer a single primary H1 heading for clearer document hierarchy.',
    });
  } else {
    issues.push({
      severity: 'pass',
      category: 'Headings',
      title: 'Single H1 heading present',
      detail: items.find((i) => i.level === 1)?.text || 'H1 found.',
    });
  }

  if (skippedCount > 0) {
    issues.push({
      severity: 'warning',
      category: 'Headings',
      title: `Skipped heading level${skippedCount > 1 ? 's' : ''} (${skippedCount})`,
      detail: 'Avoid jumping levels (e.g. H2 directly to H4) to keep outline hierarchy clean.',
    });
  }

  if (emptyCount > 0) {
    issues.push({
      severity: 'warning',
      category: 'Headings',
      title: `Empty heading tag${emptyCount > 1 ? 's' : ''} (${emptyCount})`,
      detail: 'Remove empty heading elements or provide meaningful text.',
    });
  }

  return { items, counts, issues };
}

function extractLinks(): SeoLinksData {
  const anchors = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]')).filter(
    (el) => !el.closest('#weblens-overlay-root')
  );

  const currentHost = window.location.hostname;
  let internal = 0;
  let external = 0;
  let nofollow = 0;
  let emptyAnchor = 0;

  const items: SeoLinkItem[] = anchors.slice(0, 600).map((a) => {
    const rawHref = a.getAttribute('href')?.trim() ?? '';
    const href = a.href || rawHref;
    const text = (a.textContent ?? '').trim().replace(/\s+/g, ' ') || a.getAttribute('aria-label')?.trim() || '';
    const rel = (a.getAttribute('rel') ?? '').trim();
    const relTokens = rel.toLowerCase().split(/\s+/).filter(Boolean);
    const target = a.getAttribute('target') ?? '';

    let type: SeoLinkItem['type'] = 'internal';
    if (rawHref.startsWith('#')) {
      type = 'anchor';
      internal++;
    } else if (rawHref.toLowerCase().startsWith('mailto:')) {
      type = 'mailto';
    } else if (rawHref.toLowerCase().startsWith('tel:')) {
      type = 'tel';
    } else if (rawHref.toLowerCase().startsWith('javascript:')) {
      type = 'javascript';
    } else {
      try {
        const u = new URL(href, window.location.href);
        if (u.hostname === currentHost) {
          type = 'internal';
          internal++;
        } else {
          type = 'external';
          external++;
        }
      } catch {
        type = 'internal';
        internal++;
      }
    }

    const isNofollow = relTokens.includes('nofollow');
    const isSponsored = relTokens.includes('sponsored');
    const isUgc = relTokens.includes('ugc');
    if (isNofollow) nofollow++;

    const hasEmptyText = text.length === 0 && !a.querySelector('img[alt]:not([alt=""])');
    if (hasEmptyText) emptyAnchor++;

    return {
      href,
      rawHref,
      text,
      type,
      target,
      rel,
      isNofollow,
      isSponsored,
      isUgc,
      hasEmptyText,
    };
  });

  return {
    items,
    total: anchors.length,
    internal,
    external,
    nofollow,
    emptyAnchor,
  };
}

function extractImages(): SeoImagesData {
  const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('img')).filter(
    (el) => !el.closest('#weblens-overlay-root')
  );

  let missingAlt = 0;
  let emptyAlt = 0;
  let lazyLoaded = 0;
  let oversized = 0;

  const items: SeoImageItem[] = imgs.slice(0, 400).map((img) => {
    const src = img.currentSrc || img.src || img.getAttribute('data-src') || '';
    const hasAlt = img.hasAttribute('alt');
    const alt = img.getAttribute('alt') ?? '';
    const isEmptyAlt = hasAlt && alt.trim() === '';
    if (!hasAlt) missingAlt++;
    if (isEmptyAlt) emptyAlt++;

    const loading = img.getAttribute('loading') ?? 'auto';
    if (loading.toLowerCase() === 'lazy') lazyLoaded++;
    const decoding = img.getAttribute('decoding') ?? 'auto';

    const rect = img.getBoundingClientRect();
    const renderedWidth = Math.round(rect.width);
    const renderedHeight = Math.round(rect.height);
    const naturalWidth = img.naturalWidth || 0;
    const naturalHeight = img.naturalHeight || 0;

    const isOversized =
      renderedWidth > 20 &&
      naturalWidth > 0 &&
      naturalWidth > renderedWidth * 2.2;
    if (isOversized) oversized++;

    const missingDimensions =
      !img.hasAttribute('width') && !img.hasAttribute('height');

    return {
      src,
      alt,
      hasAlt,
      isEmptyAlt,
      naturalWidth,
      naturalHeight,
      renderedWidth,
      renderedHeight,
      loading,
      decoding,
      isOversized,
      missingDimensions,
    };
  });

  return {
    items,
    total: imgs.length,
    missingAlt,
    emptyAlt,
    lazyLoaded,
    oversized,
  };
}

function collectTypesFromJsonLd(obj: unknown, types: Set<string>) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    obj.forEach((item) => collectTypesFromJsonLd(item, types));
    return;
  }
  const rec = obj as Record<string, unknown>;
  if (typeof rec['@type'] === 'string') {
    types.add(rec['@type']);
  } else if (Array.isArray(rec['@type'])) {
    rec['@type'].forEach((t) => {
      if (typeof t === 'string') types.add(t);
    });
  }
  if (Array.isArray(rec['@graph'])) {
    collectTypesFromJsonLd(rec['@graph'], types);
  }
}

function extractSchema(): SeoSchemaData {
  const items: SeoSchemaItem[] = [];
  let errors = 0;

  // 1. JSON-LD
  const scripts = Array.from(
    document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]')
  );
  scripts.forEach((script) => {
    const raw = (script.textContent ?? '').trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const types = new Set<string>();
      collectTypesFromJsonLd(parsed, types);
      items.push({
        format: 'JSON-LD',
        types: Array.from(types).length ? Array.from(types) : ['Unknown'],
        raw,
        parsed,
      });
    } catch (err) {
      errors++;
      items.push({
        format: 'JSON-LD',
        types: ['ParseError'],
        raw,
        error: err instanceof Error ? err.message : 'Invalid JSON-LD syntax',
      });
    }
  });

  // 2. Microdata
  const microNodes = Array.from(document.querySelectorAll('[itemscope]')).filter(
    (el) => !el.parentElement?.closest('[itemscope]')
  );
  microNodes.slice(0, 30).forEach((el) => {
    const itemType = el.getAttribute('itemtype') || 'Microdata';
    const shortType = itemType.split('/').pop() || itemType;
    const props: Record<string, string[]> = {};
    el.querySelectorAll('[itemprop]').forEach((propEl) => {
      const name = propEl.getAttribute('itemprop');
      if (!name) return;
      const val =
        propEl.getAttribute('content') ||
        propEl.getAttribute('href') ||
        propEl.getAttribute('src') ||
        (propEl.textContent ?? '').trim().slice(0, 140);
      if (!props[name]) props[name] = [];
      props[name].push(val);
    });
    const parsed = { '@type': itemType, properties: props };
    items.push({
      format: 'Microdata',
      types: [shortType],
      raw: JSON.stringify(parsed, null, 2),
      parsed,
    });
  });

  // 3. RDFa
  const rdfaNodes = Array.from(document.querySelectorAll('[typeof]')).filter(
    (el) => !el.parentElement?.closest('[typeof]')
  );
  rdfaNodes.slice(0, 20).forEach((el) => {
    const typeofVal = el.getAttribute('typeof') || 'RDFa';
    const props: Record<string, string[]> = {};
    el.querySelectorAll('[property]').forEach((propEl) => {
      const name = propEl.getAttribute('property');
      if (!name) return;
      const val =
        propEl.getAttribute('content') ||
        propEl.getAttribute('href') ||
        (propEl.textContent ?? '').trim().slice(0, 140);
      if (!props[name]) props[name] = [];
      props[name].push(val);
    });
    const parsed = { typeof: typeofVal, properties: props };
    items.push({
      format: 'RDFa',
      types: [typeofVal],
      raw: JSON.stringify(parsed, null, 2),
      parsed,
    });
  });

  return { items, total: items.length, errors };
}

function extractSocial(): SeoSocialData {
  const openGraph: Record<string, string> = {};
  const twitter: Record<string, string> = {};
  const facebook: Record<string, string> = {};

  document.querySelectorAll<HTMLMetaElement>('meta').forEach((meta) => {
    const prop = meta.getAttribute('property') || '';
    const name = meta.getAttribute('name') || '';
    const content = meta.getAttribute('content') || '';
    if (!content) return;

    if (prop.startsWith('og:') || name.startsWith('og:')) {
      openGraph[prop || name] = content;
    } else if (name.startsWith('twitter:') || prop.startsWith('twitter:')) {
      twitter[name || prop] = content;
    } else if (prop.startsWith('fb:') || name.startsWith('fb:')) {
      facebook[prop || name] = content;
    }
  });

  const recommended = [
    'og:title',
    'og:description',
    'og:image',
    'og:url',
    'twitter:card',
    'twitter:title',
  ];
  const missingRecommended = recommended.filter(
    (key) => !(key in openGraph) && !(key in twitter)
  );

  return { openGraph, twitter, facebook, missingRecommended };
}

function extractAdvanced(overview: SeoOverviewData, schema: SeoSchemaData): SeoAdvancedData {
  const robotsRaw = `${overview.robots},${overview.googlebot}`;
  const robotsDirectives = Array.from(
    new Set(
      robotsRaw
        .split(/[\s,]+/)
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean)
    )
  );

  let canonicalStatus: SeoAdvancedData['canonicalStatus'] = 'missing';
  if (overview.canonical) {
    try {
      const cUrl = new URL(overview.canonical, window.location.href);
      const curr = new URL(window.location.href);
      canonicalStatus =
        cUrl.origin === curr.origin && cUrl.pathname === curr.pathname
          ? 'self'
          : 'different';
    } catch {
      canonicalStatus = 'different';
    }
  }

  const hreflangs: SeoHreflangItem[] = Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]')
  ).map((el) => ({
    hreflang: el.getAttribute('hreflang') ?? '',
    href: el.href || el.getAttribute('href') || '',
  }));

  const sitemaps = Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel="sitemap"]')
  )
    .map((el) => el.href || el.getAttribute('href') || '')
    .filter(Boolean);

  const hasFeeds = Array.from(
    document.querySelectorAll<HTMLLinkElement>(
      'link[rel="alternate"][type*="rss"], link[rel="alternate"][type*="atom"]'
    )
  ).map((el) => ({
    type: el.getAttribute('type') ?? 'feed',
    href: el.href || el.getAttribute('href') || '',
    title: el.getAttribute('title') ?? 'Feed',
  }));

  const httpEquivTags = Array.from(
    document.querySelectorAll<HTMLMetaElement>('meta[http-equiv]')
  ).map((el) => ({
    name: el.getAttribute('http-equiv') ?? '',
    content: el.getAttribute('content') ?? '',
  }));

  const referrerPolicy = getMetaContent('meta[name="referrer" i]');
  const cspTag = httpEquivTags.find(
    (t) => t.name.toLowerCase() === 'content-security-policy'
  );
  const hasManifest = Boolean(document.querySelector('link[rel="manifest"]'));
  const hasAmpLink = Boolean(document.querySelector('link[rel="amphtml"]'));
  const dir = document.documentElement.getAttribute('dir') ?? 'ltr';
  const isHttps = window.location.protocol === 'https:';

  const technicalWarnings: SeoIssue[] = [];
  if (canonicalStatus === 'missing') {
    technicalWarnings.push({
      severity: 'warning',
      category: 'Canonical',
      title: 'No canonical link tag found',
      detail: 'Add a self-referencing canonical URL to consolidate link equity.',
    });
  } else if (canonicalStatus === 'different') {
    technicalWarnings.push({
      severity: 'info',
      category: 'Canonical',
      title: 'Canonical points to a different URL',
      detail: `Canonical URL is ${overview.canonical}. Verify this is intentional.`,
    });
  }

  if (robotsDirectives.includes('noindex') || robotsDirectives.includes('nofollow')) {
    technicalWarnings.push({
      severity: 'warning',
      category: 'Robots',
      title: `Restrictive robots directives: ${robotsDirectives.join(', ')}`,
      detail: 'Search engines are instructed not to index or follow links on this page.',
    });
  }

  if (schema.total === 0) {
    technicalWarnings.push({
      severity: 'info',
      category: 'Structured Data',
      title: 'No structured data (JSON-LD, Microdata, RDFa) detected',
      detail: 'Consider adding relevant Schema.org JSON-LD markup for rich results.',
    });
  } else if (schema.errors > 0) {
    technicalWarnings.push({
      severity: 'error',
      category: 'Structured Data',
      title: `${schema.errors} JSON-LD parsing error(s) detected`,
      detail: 'Malformed JSON-LD will be ignored by search engines.',
    });
  }

  if (!isHttps) {
    technicalWarnings.push({
      severity: 'error',
      category: 'Protocol',
      title: 'Insecure HTTP connection',
      detail: 'Migrate to HTTPS to protect user data and avoid browser warnings.',
    });
  }

  if (!overview.lang) {
    technicalWarnings.push({
      severity: 'warning',
      category: 'Language',
      title: 'Missing <html lang> declaration',
      detail: 'Set a valid BCP-47 language code on the root <html> element.',
    });
  }

  return {
    robotsDirectives,
    canonicalStatus,
    canonicalUrl: overview.canonical,
    hreflangs,
    sitemaps,
    protocol: window.location.protocol,
    isHttps,
    referrerPolicy,
    contentSecurityPolicy: cspTag?.content ?? '',
    httpEquivTags,
    lang: overview.lang,
    dir,
    hasManifest,
    hasAmpLink,
    hasFeeds,
    technicalWarnings,
  };
}

export function analyzePageSeo(): SeoAnalysisResult {
  const overview = extractOverview();
  const headings = extractHeadings();
  const links = extractLinks();
  const images = extractImages();
  const schema = extractSchema();
  const social = extractSocial();
  const advanced = extractAdvanced(overview, schema);

  return {
    overview,
    headings,
    links,
    images,
    schema,
    social,
    advanced,
  };
}
