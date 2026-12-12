import {
  formatColorFormats,
  hexToRgb,
  rgbToHex,
  rgbToHsl,
} from '../../shared/colorUtils';
import type { ColorAnalysisResult, ColorEntry, GradientEntry } from '../../shared/types';

const MAX_ELEMENTS_TO_SCAN = 1500;

// Offscreen 1x1 canvas to natively resolve modern CSS Color 4 formats
// (oklch, oklab, lab, lch, color(srgb ...), color-mix, named colors)
let resolverCtx: CanvasRenderingContext2D | null = null;
const resolvedCache = new Map<string, { hex: string; rgb: string; hsl: string } | null>();

function resolveAnyCssColor(
  rawColor: string
): { hex: string; rgb: string; hsl: string } | null {
  if (!rawColor) return null;
  const trimmed = rawColor.trim();
  if (
    !trimmed ||
    trimmed === 'transparent' ||
    trimmed === 'none' ||
    trimmed === 'rgba(0, 0, 0, 0)' ||
    trimmed === 'rgb(0 0 0 / 0)'
  ) {
    return null;
  }

  const cached = resolvedCache.get(trimmed);
  if (cached !== undefined) return cached;

  // Fast path for hex / rgb / hsl
  const fast = formatColorFormats(trimmed);
  if (fast) {
    resolvedCache.set(trimmed, fast);
    return fast;
  }

  // Fallback: let Chrome's Canvas 2D engine resolve oklch/lab/color()/named colors
  try {
    if (!resolverCtx) {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      resolverCtx = canvas.getContext('2d', { willReadFrequently: true });
    }
    if (!resolverCtx) return null;
    resolverCtx.clearRect(0, 0, 1, 1);
    resolverCtx.fillStyle = 'rgba(0, 0, 0, 0)';
    resolverCtx.fillStyle = trimmed;
    resolverCtx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = resolverCtx.getImageData(0, 0, 1, 1).data;
    if (a <= 3) {
      resolvedCache.set(trimmed, null);
      return null;
    }
    const hex = rgbToHex(r, g, b);
    const hslObj = rgbToHsl(r, g, b);
    const result = {
      hex,
      rgb: `rgb(${r}, ${g}, ${b})`,
      hsl: `hsl(${hslObj.h}, ${hslObj.s}%, ${hslObj.l}%)`,
    };
    resolvedCache.set(trimmed, result);
    return result;
  } catch {
    resolvedCache.set(trimmed, null);
    return null;
  }
}

function addToMap(
  map: Map<string, ColorEntry>,
  rawColor: string,
  usage: ColorEntry['usage'],
  weight = 1
) {
  const formatted = resolveAnyCssColor(rawColor);
  if (!formatted) return;
  const existing = map.get(formatted.hex);
  if (existing) {
    existing.count = (existing.count ?? 1) + weight;
  } else {
    map.set(formatted.hex, {
      ...formatted,
      count: weight,
      usage,
    });
  }
}

function extractColorsFromGradient(gradientCss: string): string[] {
  // Match rgb(...), rgba(...), hsl(...), hsla(...), oklch(...), oklab(...), color(...), or #hex
  const matches = gradientCss.match(
    /(?:rgba?|hsla?|oklch|oklab|lch|lab|color)\([^)]+\)|#[0-9a-fA-F]{3,8}\b/g
  );
  return matches ?? [];
}

function colorDistance(hex1: string, hex2: string): number {
  const a = hexToRgb(hex1);
  const b = hexToRgb(hex2);
  if (!a || !b) return 999;
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function getSaturation(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return rgbToHsl(rgb.r, rgb.g, rgb.b).s;
}

function isNearWhiteOrBlack(hex: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const { s, l } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  return l >= 95 || l <= 6 || s <= 8;
}

/**
 * Deduplicate near-identical colors and surface distinct brand/accent colors
 * alongside key neutral colors so the palette reflects the real site design.
 */
function buildSmartDominantPalette(entries: ColorEntry[]): ColorEntry[] {
  const sortedByFreq = [...entries].sort((a, b) => (b.count ?? 0) - (a.count ?? 0));

  // Deduplicate very close shades (RGB distance < 18)
  const distinct: ColorEntry[] = [];
  for (const entry of sortedByFreq) {
    const tooClose = distinct.some((d) => colorDistance(d.hex, entry.hex) < 18);
    if (!tooClose) {
      distinct.push(entry);
    }
  }

  // Partition into vibrant/chromatic brand colors vs neutral grays/whites/blacks
  const vibrant = distinct
    .filter((c) => !isNearWhiteOrBlack(c.hex) && getSaturation(c.hex) >= 22)
    .sort((a, b) => {
      // Score combines usage frequency and visual vibrancy
      const scoreA = Math.log2((a.count ?? 1) + 1) * 1.4 + getSaturation(a.hex) / 45;
      const scoreB = Math.log2((b.count ?? 1) + 1) * 1.4 + getSaturation(b.hex) / 45;
      return scoreB - scoreA;
    });

  const neutrals = distinct.filter((c) => !vibrant.includes(c));

  // Put top brand/accent colors first (up to 4), then top neutrals, then the rest
  const featured = [
    ...vibrant.slice(0, 4),
    ...neutrals.slice(0, 2),
    ...vibrant.slice(4),
    ...neutrals.slice(2),
  ];

  return featured.slice(0, 48);
}

function extractCssColorVariables(): ColorEntry[] {
  const results: ColorEntry[] = [];
  const seen = new Set<string>();
  const rootStyles = window.getComputedStyle(document.documentElement);

  const inspectProps = (styleDecl: CSSStyleDeclaration) => {
    for (let i = 0; i < styleDecl.length; i++) {
      const prop = styleDecl[i];
      if (!prop || !prop.startsWith('--') || seen.has(prop)) continue;
      const val = rootStyles.getPropertyValue(prop).trim();
      const formatted = resolveAnyCssColor(val);
      if (formatted) {
        seen.add(prop);
        results.push({
          ...formatted,
          usage: 'variable',
          variableName: prop,
          count: 1,
        });
      }
    }
  };

  inspectProps(rootStyles);

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSStyleRule && rule.selectorText?.includes(':root')) {
          inspectProps(rule.style);
        }
      }
    } catch {
      // Cross-origin stylesheet — safely ignored
    }
  }

  return results.slice(0, 80);
}

function detectGradientType(css: string): GradientEntry['type'] | null {
  if (/repeating-linear-gradient|linear-gradient/i.test(css)) return 'linear';
  if (/repeating-radial-gradient|radial-gradient/i.test(css)) return 'radial';
  if (/repeating-conic-gradient|conic-gradient/i.test(css)) return 'conic';
  return null;
}

function shortSelector(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (el.id) return `${tag}#${el.id}`;
  const cls =
    typeof el.className === 'string'
      ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.')
      : '';
  return cls ? `${tag}.${cls}` : tag;
}

export function analyzePageColors(): ColorAnalysisResult {
  const dominantMap = new Map<string, ColorEntry>();
  const bgMap = new Map<string, ColorEntry>();
  const textMap = new Map<string, ColorEntry>();
  const borderMap = new Map<string, ColorEntry>();
  const gradientMap = new Map<string, GradientEntry>();

  const elements = document.querySelectorAll('body, body *');
  const step =
    elements.length > MAX_ELEMENTS_TO_SCAN
      ? Math.ceil(elements.length / MAX_ELEMENTS_TO_SCAN)
      : 1;

  for (let i = 0; i < elements.length; i += step) {
    const el = elements[i];
    if (el.id === 'weblens-overlay-root') continue;
    const tag = el.tagName;
    if (
      tag === 'SCRIPT' ||
      tag === 'STYLE' ||
      tag === 'NOSCRIPT' ||
      tag === 'META' ||
      tag === 'LINK'
    ) {
      continue;
    }

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;

    // Give interactive buttons/headers slightly higher weight for brand accuracy
    const weight =
      tag === 'BUTTON' || tag === 'A' || tag === 'HEADER' || tag === 'NAV' ? 2 : 1;

    if (style.backgroundColor) {
      addToMap(bgMap, style.backgroundColor, 'background', weight);
      addToMap(dominantMap, style.backgroundColor, 'background', weight);
    }

    if (style.color && el.textContent?.trim()) {
      addToMap(textMap, style.color, 'text', 1);
      addToMap(dominantMap, style.color, 'text', 1);
    }

    if (
      parseFloat(style.borderTopWidth) > 0 ||
      parseFloat(style.borderBottomWidth) > 0 ||
      parseFloat(style.borderLeftWidth) > 0 ||
      parseFloat(style.borderRightWidth) > 0
    ) {
      if (style.borderTopColor) {
        addToMap(borderMap, style.borderTopColor, 'border', 1);
        addToMap(dominantMap, style.borderTopColor, 'border', 1);
      }
    }

    // SVG icon fills & strokes
    if (tag === 'SVG' || tag === 'PATH' || tag === 'CIRCLE' || tag === 'RECT') {
      if (style.fill && style.fill !== 'none') {
        addToMap(dominantMap, style.fill, 'background', 1);
      }
      if (style.stroke && style.stroke !== 'none') {
        addToMap(dominantMap, style.stroke, 'border', 1);
      }
    }

    // Gradients + extract their color stops into dominant & background maps!
    const bgImage = style.backgroundImage;
    if (bgImage && bgImage !== 'none' && bgImage.includes('gradient(')) {
      const gType = detectGradientType(bgImage);
      if (gType) {
        const stopColors = extractColorsFromGradient(bgImage);
        for (const sc of stopColors) {
          addToMap(bgMap, sc, 'background', weight);
          addToMap(dominantMap, sc, 'background', weight);
        }

        const existing = gradientMap.get(bgImage);
        if (existing) {
          existing.count += 1;
        } else {
          gradientMap.set(bgImage, {
            css: bgImage,
            type: gType,
            selector: shortSelector(el),
            count: 1,
          });
        }
      }
    }
  }

  const sortDesc = (a: ColorEntry, b: ColorEntry) => (b.count ?? 0) - (a.count ?? 0);
  const dominantColors = buildSmartDominantPalette(Array.from(dominantMap.values()));
  const backgroundColors = Array.from(bgMap.values()).sort(sortDesc).slice(0, 32);
  const textColors = Array.from(textMap.values()).sort(sortDesc).slice(0, 32);
  const borderColors = Array.from(borderMap.values()).sort(sortDesc).slice(0, 24);
  const cssVariables = extractCssColorVariables();
  const gradients = Array.from(gradientMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  return {
    dominantColors,
    backgroundColors,
    textColors,
    borderColors,
    cssVariables,
    gradients,
    totalColorsFound: dominantMap.size,
  };
}
