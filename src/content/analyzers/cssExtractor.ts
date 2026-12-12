import { formatColorFormats } from '../../shared/colorUtils';
import type {
  BoxModelMetrics,
  InspectedElementCss,
  InspectedFontDetail,
} from '../../shared/types';
import { extractPrimaryFontFamily } from './fontAnalyzer';

export function getUniqueSelector(el: Element): string {
  if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) {
    return `#${el.id}`;
  }

  const parts: string[] = [];
  let current: Element | null = el;
  let depth = 0;

  while (current && current.nodeType === Node.ELEMENT_NODE && depth < 5) {
    const tag = current.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body') {
      parts.unshift(tag);
      break;
    }

    if (current.id && /^[A-Za-z][\w-]*$/.test(current.id)) {
      parts.unshift(`${tag}#${current.id}`);
      break;
    }

    let part = tag;
    if (typeof current.className === 'string' && current.className.trim()) {
      const validClasses = current.className
        .trim()
        .split(/\s+/)
        .filter((c) => /^[A-Za-z_-][\w-]*$/.test(c))
        .slice(0, 2);
      if (validClasses.length) {
        part += '.' + validClasses.join('.');
      }
    }

    const parent: Element | null = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (child) => child.tagName === current!.tagName
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        part += `:nth-of-type(${index})`;
      }
    }

    parts.unshift(part);
    current = parent;
    depth++;
  }

  return parts.join(' > ');
}

function px(val: string): number {
  const n = parseFloat(val);
  return Number.isNaN(n) ? 0 : Math.round(n * 10) / 10;
}

export function extractBoxModel(el: Element, style: CSSStyleDeclaration): BoxModelMetrics {
  const rect = el.getBoundingClientRect();
  return {
    width: Math.round(rect.width),
    height: Math.round(rect.height),
    margin: {
      top: px(style.marginTop),
      right: px(style.marginRight),
      bottom: px(style.marginBottom),
      left: px(style.marginLeft),
    },
    border: {
      top: px(style.borderTopWidth),
      right: px(style.borderRightWidth),
      bottom: px(style.borderBottomWidth),
      left: px(style.borderLeftWidth),
    },
    padding: {
      top: px(style.paddingTop),
      right: px(style.paddingRight),
      bottom: px(style.paddingBottom),
      left: px(style.paddingLeft),
    },
  };
}

export function extractElementFontDetail(el: Element): InspectedFontDetail {
  const style = window.getComputedStyle(el);
  const colorFmt = formatColorFormats(style.color);
  const bgFmt = formatColorFormats(style.backgroundColor);

  return {
    selector: getUniqueSelector(el),
    tag: el.tagName.toLowerCase(),
    textPreview: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 120) || `<${el.tagName.toLowerCase()}>`,
    fontFamily: style.fontFamily,
    primaryFamily: extractPrimaryFontFamily(style.fontFamily),
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    color: style.color,
    colorHex: colorFmt?.hex ?? '#000000',
    backgroundColor: style.backgroundColor,
    backgroundColorHex: bgFmt?.hex ?? 'transparent',
    textTransform: style.textTransform,
    fontStyle: style.fontStyle,
    textDecoration: style.textDecorationLine || style.textDecoration,
    textAlign: style.textAlign,
  };
}

export function extractElementCss(el: Element): InspectedElementCss {
  const style = window.getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  const boxModel = extractBoxModel(el, style);

  const classes =
    typeof el.className === 'string'
      ? el.className.trim().split(/\s+/).filter(Boolean)
      : [];

  const pick = (props: string[]) => {
    const out: Record<string, string> = {};
    for (const p of props) {
      const v = style.getPropertyValue(p);
      if (v) out[p] = v;
    }
    return out;
  };

  const layout = pick([
    'display',
    'position',
    'top',
    'right',
    'bottom',
    'left',
    'z-index',
    'box-sizing',
    'width',
    'height',
    'min-width',
    'max-width',
    'min-height',
    'max-height',
    'overflow',
    'margin',
    'padding',
  ]);

  const flexGrid = pick([
    'flex-direction',
    'flex-wrap',
    'justify-content',
    'align-items',
    'align-content',
    'gap',
    'row-gap',
    'column-gap',
    'flex-grow',
    'flex-shrink',
    'flex-basis',
    'grid-template-columns',
    'grid-template-rows',
    'grid-auto-flow',
    'place-items',
  ]);

  const typography = pick([
    'font-family',
    'font-size',
    'font-weight',
    'font-style',
    'line-height',
    'letter-spacing',
    'text-align',
    'text-transform',
    'text-decoration',
    'white-space',
    'color',
  ]);

  const backgroundBorder = pick([
    'background-color',
    'background-image',
    'background-size',
    'background-position',
    'border-width',
    'border-style',
    'border-color',
    'border-radius',
    'outline',
  ]);

  const effects = pick([
    'opacity',
    'box-shadow',
    'filter',
    'backdrop-filter',
    'transform',
    'transition',
    'cursor',
    'pointer-events',
  ]);

  const allComputed: Record<string, string> = {
    ...layout,
    ...flexGrid,
    ...typography,
    ...backgroundBorder,
    ...effects,
  };

  const bgFmt = formatColorFormats(style.backgroundColor);
  const colorFmt = formatColorFormats(style.color);

  return {
    tag: el.tagName.toLowerCase(),
    id: el.id || '',
    classes,
    selector: getUniqueSelector(el),
    textPreview: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 90),
    boxModel,
    rect: {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    },
    categories: {
      layout,
      flexGrid,
      typography,
      backgroundBorder,
      effects,
    },
    allComputed,
    hoverColors: {
      background: bgFmt?.hex ?? 'transparent',
      color: colorFmt?.hex ?? '#000000',
    },
  };
}
