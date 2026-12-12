import type {
  DetectedFont,
  FontAnalysisResult,
  TypographyHierarchyItem,
} from '../../shared/types';

const SYSTEM_FONTS = new Set([
  'arial',
  'helvetica',
  'helvetica neue',
  'times new roman',
  'times',
  'georgia',
  'verdana',
  'tahoma',
  'trebuchet ms',
  'courier new',
  'courier',
  'system-ui',
  '-apple-system',
  'blinkmacsystemfont',
  'segoe ui',
  'roboto',
  'sans-serif',
  'serif',
  'monospace',
  'ui-sans-serif',
  'ui-serif',
  'ui-monospace',
  'cambria',
  'calibri',
  'consolas',
]);

export function extractPrimaryFontFamily(fontFamily: string): string {
  const first = fontFamily.split(',')[0] ?? fontFamily;
  return first.trim().replace(/^["']|["']$/g, '');
}

function hasDirectText(el: Element): boolean {
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
      return true;
    }
  }
  return false;
}

export function analyzePageFonts(): FontAnalysisResult {
  const fontMap = new Map<
    string,
    {
      family: string;
      primaryFamily: string;
      count: number;
      weights: Set<string>;
      sizes: Set<string>;
      styles: Set<string>;
      sampleText: string;
    }
  >();

  const hierarchyTags = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'a', 'button', 'small', 'code'];
  const hierarchyMap = new Map<string, TypographyHierarchyItem>();

  const elements = document.querySelectorAll('body *');
  let totalTextElements = 0;
  const maxScan = 1800;
  const step = elements.length > maxScan ? Math.ceil(elements.length / maxScan) : 1;

  for (let i = 0; i < elements.length; i += step) {
    const el = elements[i];
    if (el.id === 'weblens-overlay-root') continue;
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'svg' || tag === 'path') {
      continue;
    }
    if (!hasDirectText(el)) continue;

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
      continue;
    }

    totalTextElements++;
    const rawFamily = style.fontFamily || 'system-ui';
    const primary = extractPrimaryFontFamily(rawFamily);
    const key = primary.toLowerCase();
    const textSample = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 72);

    const existing = fontMap.get(key);
    if (existing) {
      existing.count += 1;
      existing.weights.add(style.fontWeight);
      existing.sizes.add(style.fontSize);
      existing.styles.add(style.fontStyle);
    } else {
      fontMap.set(key, {
        family: rawFamily,
        primaryFamily: primary,
        count: 1,
        weights: new Set([style.fontWeight]),
        sizes: new Set([style.fontSize]),
        styles: new Set([style.fontStyle]),
        sampleText: textSample || 'The quick brown fox jumps over the lazy dog',
      });
    }

    if (hierarchyTags.includes(tag)) {
      const hItem = hierarchyMap.get(tag);
      if (hItem) {
        hItem.count += 1;
      } else {
        hierarchyMap.set(tag, {
          tag,
          fontFamily: rawFamily,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          lineHeight: style.lineHeight,
          letterSpacing: style.letterSpacing,
          color: style.color,
          sampleText: textSample || `<${tag}> element`,
          count: 1,
        });
      }
    }
  }

  const detectedFonts: DetectedFont[] = Array.from(fontMap.values())
    .sort((a, b) => b.count - a.count)
    .map((f) => ({
      family: f.family,
      primaryFamily: f.primaryFamily,
      count: f.count,
      weights: Array.from(f.weights).sort((a, b) => Number(a) - Number(b)),
      sizes: Array.from(f.sizes)
        .sort((a, b) => parseFloat(b) - parseFloat(a))
        .slice(0, 12),
      styles: Array.from(f.styles),
      sampleText: f.sampleText,
      isSystemFont: SYSTEM_FONTS.has(f.primaryFamily.toLowerCase()),
    }));

  const hierarchy: TypographyHierarchyItem[] = hierarchyTags
    .map((t) => hierarchyMap.get(t))
    .filter((item): item is TypographyHierarchyItem => Boolean(item));

  const loadedWebFontsSet = new Set<string>();
  if (document.fonts) {
    document.fonts.forEach((face) => {
      if (face.status === 'loaded') {
        loadedWebFontsSet.add(face.family.replace(/^["']|["']$/g, ''));
      }
    });
  }

  return {
    detectedFonts,
    hierarchy,
    totalTextElements,
    loadedWebFonts: Array.from(loadedWebFontsSet),
  };
}
