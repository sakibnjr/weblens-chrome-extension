// Core shared TypeScript types for WebLens

export type InspectorTab =
  | 'color'
  | 'font'
  | 'seo'
  | 'css'
  | 'page'
  | 'visual'
  | 'settings';

export type SeoSubTab =
  | 'overview'
  | 'headings'
  | 'links'
  | 'images'
  | 'schema'
  | 'social'
  | 'advanced';

export type InteractiveMode =
  | 'none'
  | 'color-picker'
  | 'font-inspector'
  | 'css-inspector'
  | 'measure';

export type HighlightPreset =
  | 'none'
  | 'layout'
  | 'flex-grid'
  | 'headings'
  | 'links'
  | 'images';

export type ColorFormat = 'hex' | 'rgb' | 'hsl';

export interface PageMetaSummary {
  url: string;
  domain: string;
  title: string;
  favicon: string;
  isRestricted: boolean;
  restrictionReason?: string;
}

// ─── Color Inspector Types ───────────────────────────────────────────────────

export interface ColorEntry {
  hex: string;
  rgb: string;
  hsl: string;
  count?: number;
  usage?: 'background' | 'text' | 'border' | 'variable' | 'picked';
  variableName?: string;
  source?: string;
  timestamp?: number;
}

export interface GradientEntry {
  css: string;
  type: 'linear' | 'radial' | 'conic';
  selector: string;
  count: number;
}

export interface ColorAnalysisResult {
  dominantColors: ColorEntry[];
  backgroundColors: ColorEntry[];
  textColors: ColorEntry[];
  borderColors: ColorEntry[];
  cssVariables: ColorEntry[];
  gradients: GradientEntry[];
  totalColorsFound: number;
}

export interface SavedPalette {
  id: string;
  name: string;
  colors: string[]; // HEX values
  createdAt: number;
}

// ─── Font Inspector Types ────────────────────────────────────────────────────

export interface DetectedFont {
  family: string;
  primaryFamily: string;
  count: number;
  weights: string[];
  sizes: string[];
  styles: string[];
  sampleText: string;
  isSystemFont: boolean;
}

export interface TypographyHierarchyItem {
  tag: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
  letterSpacing: string;
  color: string;
  sampleText: string;
  count: number;
}

export interface InspectedFontDetail {
  selector: string;
  tag: string;
  textPreview: string;
  fontFamily: string;
  primaryFamily: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
  letterSpacing: string;
  color: string;
  colorHex: string;
  backgroundColor: string;
  backgroundColorHex: string;
  textTransform: string;
  fontStyle: string;
  textDecoration: string;
  textAlign: string;
}

export interface FontAnalysisResult {
  detectedFonts: DetectedFont[];
  hierarchy: TypographyHierarchyItem[];
  totalTextElements: number;
  loadedWebFonts: string[];
}

export interface SavedFontCollection {
  id: string;
  name: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
  letterSpacing: string;
  sourceUrl?: string;
  createdAt: number;
}

// ─── SEO Analyzer Types ──────────────────────────────────────────────────────

export interface SeoIssue {
  severity: 'error' | 'warning' | 'info' | 'pass';
  category: string;
  title: string;
  detail: string;
}

export interface SeoOverviewData {
  url: string;
  domain: string;
  protocol: string;
  title: string;
  titleLength: number;
  description: string;
  descriptionLength: number;
  canonical: string;
  robots: string;
  googlebot: string;
  indexable: boolean;
  indexabilityReason: string;
  lang: string;
  charset: string;
  viewport: string;
  favicon: string;
  wordCount: number;
  author: string;
  keywords: string;
  generator: string;
  issues: SeoIssue[];
  score: number;
}

export interface SeoHeadingItem {
  level: number; // 1-6
  tag: string;
  text: string;
  selector: string;
  isEmpty: boolean;
  hasSkippedLevel: boolean;
}

export interface SeoHeadingsData {
  items: SeoHeadingItem[];
  counts: Record<string, number>;
  issues: SeoIssue[];
}

export interface SeoLinkItem {
  href: string;
  rawHref: string;
  text: string;
  type: 'internal' | 'external' | 'anchor' | 'mailto' | 'tel' | 'javascript';
  target: string;
  rel: string;
  isNofollow: boolean;
  isSponsored: boolean;
  isUgc: boolean;
  hasEmptyText: boolean;
}

export interface SeoLinksData {
  items: SeoLinkItem[];
  total: number;
  internal: number;
  external: number;
  nofollow: number;
  emptyAnchor: number;
}

export interface SeoImageItem {
  src: string;
  alt: string;
  hasAlt: boolean;
  isEmptyAlt: boolean;
  naturalWidth: number;
  naturalHeight: number;
  renderedWidth: number;
  renderedHeight: number;
  loading: string;
  decoding: string;
  isOversized: boolean;
  missingDimensions: boolean;
}

export interface SeoImagesData {
  items: SeoImageItem[];
  total: number;
  missingAlt: number;
  emptyAlt: number;
  lazyLoaded: number;
  oversized: number;
}

export interface SeoSchemaItem {
  format: 'JSON-LD' | 'Microdata' | 'RDFa';
  types: string[];
  raw: string;
  parsed?: unknown;
  error?: string;
}

export interface SeoSchemaData {
  items: SeoSchemaItem[];
  total: number;
  errors: number;
}

export interface SeoSocialData {
  openGraph: Record<string, string>;
  twitter: Record<string, string>;
  facebook: Record<string, string>;
  missingRecommended: string[];
}

export interface SeoHreflangItem {
  hreflang: string;
  href: string;
}

export interface SeoAdvancedData {
  robotsDirectives: string[];
  canonicalStatus: 'self' | 'different' | 'missing';
  canonicalUrl: string;
  hreflangs: SeoHreflangItem[];
  sitemaps: string[];
  protocol: string;
  isHttps: boolean;
  referrerPolicy: string;
  contentSecurityPolicy: string;
  httpEquivTags: Array<{ name: string; content: string }>;
  lang: string;
  dir: string;
  hasManifest: boolean;
  hasAmpLink: boolean;
  hasFeeds: Array<{ type: string; href: string; title: string }>;
  technicalWarnings: SeoIssue[];
}

export interface SeoAnalysisResult {
  overview: SeoOverviewData;
  headings: SeoHeadingsData;
  links: SeoLinksData;
  images: SeoImagesData;
  schema: SeoSchemaData;
  social: SeoSocialData;
  advanced: SeoAdvancedData;
}

// ─── CSS Inspector Types ─────────────────────────────────────────────────────

export interface BoxModelMetrics {
  width: number;
  height: number;
  margin: { top: number; right: number; bottom: number; left: number };
  border: { top: number; right: number; bottom: number; left: number };
  padding: { top: number; right: number; bottom: number; left: number };
}

export interface InspectedElementCss {
  tag: string;
  id: string;
  classes: string[];
  selector: string;
  textPreview: string;
  boxModel: BoxModelMetrics;
  rect: { x: number; y: number; width: number; height: number };
  categories: {
    layout: Record<string, string>;
    flexGrid: Record<string, string>;
    typography: Record<string, string>;
    backgroundBorder: Record<string, string>;
    effects: Record<string, string>;
  };
  allComputed: Record<string, string>;
  hoverColors?: {
    background: string;
    color: string;
  };
}

// ─── Page Analyzer Types ─────────────────────────────────────────────────────

export interface PagePerformanceMetrics {
  ttfbMs: number | null;
  domContentLoadedMs: number | null;
  loadCompleteMs: number | null;
  firstContentfulPaintMs: number | null;
  resourceCount: number;
  totalTransferSizeKb: number | null;
  domInteractiveMs: number | null;
}

export interface PageAnalysisResult {
  domStats: {
    totalElements: number;
    maxDepth: number;
    scripts: number;
    stylesheets: number;
    iframes: number;
    forms: number;
    svgs: number;
    buttons: number;
    inputs: number;
    topTags: Array<{ tag: string; count: number }>;
  };
  landmarks: Array<{ tag: string; count: number }>;
  dimensions: {
    viewportWidth: number;
    viewportHeight: number;
    documentWidth: number;
    documentHeight: number;
    devicePixelRatio: number;
    breakpoint: 'Mobile' | 'Tablet' | 'Desktop' | 'Wide';
    orientation: 'portrait' | 'landscape';
    prefersColorScheme: 'dark' | 'light';
  };
  summary: {
    images: number;
    links: number;
    headings: number;
    fonts: number;
    colors: number;
    wordCount: number;
  };
  performance: PagePerformanceMetrics;
}

// ─── Full Page Snapshot ──────────────────────────────────────────────────────

export interface FullInspectionReport {
  meta: PageMetaSummary;
  timestamp: number;
  colors: ColorAnalysisResult;
  fonts: FontAnalysisResult;
  seo: SeoAnalysisResult;
  page: PageAnalysisResult;
}

// ─── Settings & Storage Types ────────────────────────────────────────────────

export interface WebLensSettings {
  theme: 'dark' | 'light' | 'system';
  defaultColorFormat: ColorFormat;
  autoCopyOnPick: boolean;
  keepInspectorActive: boolean;
  showCopyToasts: boolean;
  cssCopyFormat: 'block' | 'inline';
  maxHistoryItems: number;
  saveInspectionHistory: boolean;
}

export interface InspectionHistoryItem {
  url: string;
  domain: string;
  title: string;
  favicon: string;
  timestamp: number;
  seoScore?: number;
}

export interface WebLensStorageSchema {
  settings: WebLensSettings;
  colorHistory: ColorEntry[];
  savedPalettes: SavedPalette[];
  savedFonts: SavedFontCollection[];
  inspectionHistory: InspectionHistoryItem[];
  lastInspectedFont?: InspectedFontDetail | null;
  lastInspectedCss?: InspectedElementCss | null;
  activeTab?: InspectorTab;
}

// ─── Chrome Runtime Messaging ────────────────────────────────────────────────

export type MessageAction =
  | { type: 'PING' }
  | { type: 'RUN_FULL_ANALYSIS' }
  | { type: 'START_MODE'; mode: InteractiveMode; options?: { keepActive?: boolean } }
  | { type: 'STOP_MODE' }
  | { type: 'SET_HIGHLIGHT_PRESET'; preset: HighlightPreset }
  | { type: 'SCROLL_TO_SELECTOR'; selector: string }
  | { type: 'GET_SCROLL_METRICS' }
  | { type: 'SCROLL_TO_Y'; y: number }
  | { type: 'PREPARE_FULL_SCREENSHOT'; restore?: boolean }
  | { type: 'CAPTURE_VISIBLE_TAB'; tabId?: number }
  | { type: 'OPEN_SIDEPANEL'; tab?: InspectorTab; tabId?: number; windowId?: number }
  | { type: 'COLOR_PICKED'; color: ColorEntry }
  | { type: 'FONT_INSPECTED'; font: InspectedFontDetail }
  | { type: 'ELEMENT_INSPECTED'; element: InspectedElementCss }
  | { type: 'MODE_CHANGED'; mode: InteractiveMode };
