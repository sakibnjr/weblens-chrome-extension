import { formatColorFormats } from '../../shared/colorUtils';
import type { HighlightPreset, InteractiveMode } from '../../shared/types';
import {
  extractBoxModel,
  extractElementCss,
  extractElementFontDetail,
  getUniqueSelector,
} from '../analyzers/cssExtractor';

const OVERLAY_HOST_ID = 'weblens-overlay-root';

const OVERLAY_STYLES = `
  :host {
    all: initial;
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    pointer-events: none;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  * {
    box-sizing: border-box;
  }
  .wl-hud {
    position: fixed;
    top: 14px;
    left: 50%;
    transform: translateX(-50%);
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 14px;
    border-radius: 999px;
    background: rgba(15, 16, 22, 0.94);
    color: #f4f4f5;
    border: 1px solid rgba(99, 102, 241, 0.45);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255,255,255,0.06) inset;
    font-size: 12px;
    font-weight: 500;
    backdrop-filter: blur(10px);
    user-select: none;
  }
  .wl-hud-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: #6366f1;
    box-shadow: 0 0 10px #6366f1;
  }
  .wl-hud-kbd {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10px;
    padding: 2px 6px;
    border-radius: 5px;
    background: rgba(255,255,255,0.1);
    color: #cbd5e1;
  }
  .wl-hud-btn {
    border: none;
    background: rgba(239, 68, 68, 0.16);
    color: #fca5a5;
    font-size: 11px;
    font-weight: 600;
    padding: 3px 9px;
    border-radius: 999px;
    cursor: pointer;
  }
  .wl-hud-btn:hover {
    background: rgba(239, 68, 68, 0.3);
    color: #fff;
  }
  .wl-box-layer {
    position: fixed;
    pointer-events: none;
    transition: all 40ms linear;
  }
  .wl-margin { background: rgba(249, 115, 22, 0.24); }
  .wl-border { background: rgba(234, 179, 8, 0.28); }
  .wl-padding { background: rgba(34, 197, 94, 0.24); }
  .wl-content {
    background: rgba(99, 102, 241, 0.24);
    outline: 1.5px solid #6366f1;
  }
  .wl-tooltip {
    position: fixed;
    pointer-events: none;
    max-width: 320px;
    background: rgba(15, 16, 22, 0.96);
    color: #f4f4f5;
    border: 1px solid rgba(113, 113, 122, 0.45);
    border-radius: 10px;
    padding: 9px 11px;
    font-size: 11.5px;
    line-height: 1.45;
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(8px);
  }
  .wl-tt-title {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    font-weight: 600;
    color: #a5b4fc;
    margin-bottom: 4px;
    word-break: break-all;
  }
  .wl-tt-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 2px;
  }
  .wl-tt-label {
    color: #a1a1aa;
    font-size: 11px;
  }
  .wl-tt-val {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    color: #f4f4f5;
    font-size: 11px;
  }
  .wl-swatch {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 3px;
    border: 1px solid rgba(255,255,255,0.35);
    vertical-align: middle;
    margin-right: 5px;
  }
  .wl-toast {
    position: fixed;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(15, 16, 22, 0.95);
    color: #f4f4f5;
    border: 1px solid rgba(16, 185, 129, 0.5);
    padding: 8px 14px;
    border-radius: 10px;
    font-size: 12px;
    font-weight: 500;
    box-shadow: 0 10px 28px rgba(0,0,0,0.45);
  }
  .wl-measure-svg {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    pointer-events: none;
  }
  .wl-highlight-rect {
    position: fixed;
    pointer-events: none;
    border: 1.5px solid;
    background: rgba(99, 102, 241, 0.06);
  }
  .wl-highlight-tag {
    position: absolute;
    top: -15px;
    left: -1px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 9px;
    font-weight: 700;
    padding: 1px 4px;
    border-radius: 3px;
    color: #fff;
    white-space: nowrap;
  }
  .wl-pulse {
    position: fixed;
    pointer-events: none;
    border: 2.5px solid #6366f1;
    background: rgba(99, 102, 241, 0.16);
    border-radius: 6px;
    box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.25);
    transition: opacity 400ms ease;
  }
`;

export class OverlayManager {
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private mode: InteractiveMode = 'none';
  private keepActive = false;
  private currentTarget: Element | null = null;
  private highlightPreset: HighlightPreset = 'none';
  private measureStart: { x: number; y: number } | null = null;
  private measureEnd: { x: number; y: number } | null = null;

  private hudEl: HTMLDivElement | null = null;
  private tooltipEl: HTMLDivElement | null = null;
  private marginEl: HTMLDivElement | null = null;
  private borderEl: HTMLDivElement | null = null;
  private paddingEl: HTMLDivElement | null = null;
  private contentEl: HTMLDivElement | null = null;
  private measureSvg: SVGSVGElement | null = null;
  private highlightsContainer: HTMLDivElement | null = null;

  private ensureRoot(): ShadowRoot {
    if (this.host && this.shadow && document.documentElement.contains(this.host)) {
      return this.shadow;
    }
    const existing = document.getElementById(OVERLAY_HOST_ID);
    if (existing) existing.remove();

    this.host = document.createElement('div');
    this.host.id = OVERLAY_HOST_ID;
    this.shadow = this.host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = OVERLAY_STYLES;
    this.shadow.appendChild(style);

    this.highlightsContainer = document.createElement('div');
    this.shadow.appendChild(this.highlightsContainer);

    this.marginEl = this.createBox('wl-box-layer wl-margin');
    this.borderEl = this.createBox('wl-box-layer wl-border');
    this.paddingEl = this.createBox('wl-box-layer wl-padding');
    this.contentEl = this.createBox('wl-box-layer wl-content');

    this.measureSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.measureSvg.setAttribute('class', 'wl-measure-svg');
    this.shadow.appendChild(this.measureSvg);

    this.tooltipEl = document.createElement('div');
    this.tooltipEl.className = 'wl-tooltip';
    this.tooltipEl.style.display = 'none';
    this.shadow.appendChild(this.tooltipEl);

    document.documentElement.appendChild(this.host);
    return this.shadow;
  }

  private createBox(className: string): HTMLDivElement {
    const div = document.createElement('div');
    div.className = className;
    div.style.display = 'none';
    this.shadow!.appendChild(div);
    return div;
  }

  public getMode(): InteractiveMode {
    return this.mode;
  }

  public startMode(mode: InteractiveMode, options?: { keepActive?: boolean }) {
    this.stopMode();
    if (mode === 'none') return;

    this.ensureRoot();
    this.mode = mode;
    this.keepActive = Boolean(options?.keepActive);
    this.measureStart = null;
    this.measureEnd = null;

    this.renderHud(mode);

    document.addEventListener('mousemove', this.onMouseMove, true);
    document.addEventListener('click', this.onClick, true);
    document.addEventListener('keydown', this.onKeyDown, true);
    document.documentElement.style.cursor = mode === 'measure' ? 'crosshair' : 'crosshair';
  }

  public stopMode() {
    if (this.mode === 'none') return;
    this.mode = 'none';
    this.currentTarget = null;
    this.measureStart = null;
    this.measureEnd = null;

    document.removeEventListener('mousemove', this.onMouseMove, true);
    document.removeEventListener('click', this.onClick, true);
    document.removeEventListener('keydown', this.onKeyDown, true);
    document.documentElement.style.cursor = '';

    this.hideBoxLayers();
    if (this.tooltipEl) this.tooltipEl.style.display = 'none';
    if (this.measureSvg) this.measureSvg.innerHTML = '';
    if (this.hudEl) {
      this.hudEl.remove();
      this.hudEl = null;
    }

    chrome.runtime.sendMessage({ type: 'MODE_CHANGED', mode: 'none' }).catch(() => {});
  }

  private renderHud(mode: InteractiveMode) {
    if (!this.shadow) return;
    if (this.hudEl) this.hudEl.remove();

    const labels: Record<InteractiveMode, string> = {
      none: '',
      'color-picker': 'Color Picker — Click to pick background (Shift+Click for text)',
      'font-inspector': 'Font Inspector — Hover & click any text element',
      'css-inspector': 'CSS Inspector — Hover & click any element',
      measure: 'Measurement Tool — Click two points to measure distance',
    };

    const hud = document.createElement('div');
    hud.className = 'wl-hud';
    hud.innerHTML = `
      <span class="wl-hud-dot"></span>
      <span>${labels[mode]}</span>
      <span class="wl-hud-kbd">ESC</span>
      <button class="wl-hud-btn" type="button">Exit</button>
    `;
    const btn = hud.querySelector('button');
    btn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.stopMode();
    });
    this.shadow.appendChild(hud);
    this.hudEl = hud;
  }

  private hideBoxLayers() {
    [this.marginEl, this.borderEl, this.paddingEl, this.contentEl].forEach((el) => {
      if (el) el.style.display = 'none';
    });
  }

  private setRect(el: HTMLDivElement | null, x: number, y: number, w: number, h: number) {
    if (!el) return;
    el.style.display = 'block';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.width = `${Math.max(0, w)}px`;
    el.style.height = `${Math.max(0, h)}px`;
  }

  private positionTooltip(clientX: number, clientY: number) {
    if (!this.tooltipEl) return;
    this.tooltipEl.style.display = 'block';
    const pad = 16;
    const rect = this.tooltipEl.getBoundingClientRect();
    let x = clientX + pad;
    let y = clientY + pad;
    if (x + rect.width > window.innerWidth - 10) {
      x = Math.max(10, clientX - rect.width - pad);
    }
    if (y + rect.height > window.innerHeight - 10) {
      y = Math.max(10, clientY - rect.height - pad);
    }
    this.tooltipEl.style.left = `${x}px`;
    this.tooltipEl.style.top = `${y}px`;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.stopMode();
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.mode === 'none') return;

    const target = document.elementFromPoint(e.clientX, e.clientY);
    if (!target || target.id === OVERLAY_HOST_ID || target.closest(`#${OVERLAY_HOST_ID}`)) {
      return;
    }
    this.currentTarget = target;

    if (this.mode === 'measure') {
      this.renderMeasurePreview(e.clientX, e.clientY, target);
      return;
    }

    const style = window.getComputedStyle(target);
    const rect = target.getBoundingClientRect();
    const box = extractBoxModel(target, style);

    if (this.mode === 'css-inspector') {
      this.setRect(
        this.marginEl,
        rect.left - box.margin.left,
        rect.top - box.margin.top,
        rect.width + box.margin.left + box.margin.right,
        rect.height + box.margin.top + box.margin.bottom
      );
      this.setRect(this.borderEl, rect.left, rect.top, rect.width, rect.height);
      this.setRect(
        this.paddingEl,
        rect.left + box.border.left,
        rect.top + box.border.top,
        rect.width - box.border.left - box.border.right,
        rect.height - box.border.top - box.border.bottom
      );
      this.setRect(
        this.contentEl,
        rect.left + box.border.left + box.padding.left,
        rect.top + box.border.top + box.padding.top,
        rect.width - box.border.left - box.border.right - box.padding.left - box.padding.right,
        rect.height - box.border.top - box.border.bottom - box.padding.top - box.padding.bottom
      );

      if (this.tooltipEl) {
        this.tooltipEl.innerHTML = `
          <div class="wl-tt-title">${escapeHtml(getUniqueSelector(target))}</div>
          <div class="wl-tt-row"><span class="wl-tt-label">Size</span><span class="wl-tt-val">${Math.round(rect.width)} × ${Math.round(rect.height)}px</span></div>
          <div class="wl-tt-row"><span class="wl-tt-label">Display</span><span class="wl-tt-val">${escapeHtml(style.display)}</span></div>
          <div class="wl-tt-row"><span class="wl-tt-label">Padding</span><span class="wl-tt-val">${box.padding.top} ${box.padding.right} ${box.padding.bottom} ${box.padding.left}</span></div>
          <div class="wl-tt-row"><span class="wl-tt-label">Margin</span><span class="wl-tt-val">${box.margin.top} ${box.margin.right} ${box.margin.bottom} ${box.margin.left}</span></div>
        `;
        this.positionTooltip(e.clientX, e.clientY);
      }
      return;
    }

    // Simple outline for font & color modes
    this.hideBoxLayers();
    this.setRect(this.contentEl, rect.left, rect.top, rect.width, rect.height);

    if (this.mode === 'font-inspector' && this.tooltipEl) {
      const font = extractElementFontDetail(target);
      this.tooltipEl.innerHTML = `
        <div class="wl-tt-title">${escapeHtml(font.primaryFamily)}</div>
        <div class="wl-tt-row"><span class="wl-tt-label">Size / Weight</span><span class="wl-tt-val">${escapeHtml(font.fontSize)} / ${escapeHtml(font.fontWeight)}</span></div>
        <div class="wl-tt-row"><span class="wl-tt-label">Line Height</span><span class="wl-tt-val">${escapeHtml(font.lineHeight)}</span></div>
        <div class="wl-tt-row"><span class="wl-tt-label">Spacing</span><span class="wl-tt-val">${escapeHtml(font.letterSpacing)}</span></div>
        <div class="wl-tt-row"><span class="wl-tt-label">Color</span><span class="wl-tt-val"><span class="wl-swatch" style="background:${font.colorHex}"></span>${font.colorHex}</span></div>
      `;
      this.positionTooltip(e.clientX, e.clientY);
    } else if (this.mode === 'color-picker' && this.tooltipEl) {
      const bg = formatColorFormats(style.backgroundColor);
      const fg = formatColorFormats(style.color);
      this.tooltipEl.innerHTML = `
        <div class="wl-tt-title">${escapeHtml(target.tagName.toLowerCase())} (hover state)</div>
        <div class="wl-tt-row"><span class="wl-tt-label">Background</span><span class="wl-tt-val">${
          bg ? `<span class="wl-swatch" style="background:${bg.hex}"></span>${bg.hex}` : 'transparent'
        }</span></div>
        <div class="wl-tt-row"><span class="wl-tt-label">Text Color</span><span class="wl-tt-val">${
          fg ? `<span class="wl-swatch" style="background:${fg.hex}"></span>${fg.hex}` : 'none'
        }</span></div>
      `;
      this.positionTooltip(e.clientX, e.clientY);
    }
  };

  private renderMeasurePreview(clientX: number, clientY: number, target: Element) {
    this.hideBoxLayers();
    const rect = target.getBoundingClientRect();
    this.setRect(this.contentEl, rect.left, rect.top, rect.width, rect.height);

    if (this.measureStart && this.measureSvg) {
      const x1 = this.measureStart.x;
      const y1 = this.measureStart.y;
      const x2 = clientX;
      const y2 = clientY;
      const dx = Math.abs(Math.round(x2 - x1));
      const dy = Math.abs(Math.round(y2 - y1));
      const dist = Math.round(Math.hypot(x2 - x1, y2 - y1));

      this.measureSvg.innerHTML = `
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#6366f1" stroke-width="2" stroke-dasharray="4 3" />
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y1}" stroke="#06b6d4" stroke-width="1" opacity="0.7" />
        <line x1="${x2}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#06b6d4" stroke-width="1" opacity="0.7" />
        <circle cx="${x1}" cy="${y1}" r="4" fill="#6366f1" />
        <circle cx="${x2}" cy="${y2}" r="4" fill="#06b6d4" />
      `;
      if (this.tooltipEl) {
        this.tooltipEl.innerHTML = `
          <div class="wl-tt-title">Distance Measurement</div>
          <div class="wl-tt-row"><span class="wl-tt-label">Distance</span><span class="wl-tt-val">${dist}px</span></div>
          <div class="wl-tt-row"><span class="wl-tt-label">ΔX × ΔY</span><span class="wl-tt-val">${dx}px × ${dy}px</span></div>
        `;
        this.positionTooltip(clientX, clientY);
      }
    } else if (this.tooltipEl) {
      this.tooltipEl.innerHTML = `
        <div class="wl-tt-title">${escapeHtml(getUniqueSelector(target))}</div>
        <div class="wl-tt-row"><span class="wl-tt-label">Dimensions</span><span class="wl-tt-val">${Math.round(rect.width)} × ${Math.round(rect.height)}px</span></div>
        <div class="wl-tt-row"><span class="wl-tt-label">Position</span><span class="wl-tt-val">x:${Math.round(rect.left)} y:${Math.round(rect.top)}</span></div>
      `;
      this.positionTooltip(clientX, clientY);
    }
  }

  private onClick = (e: MouseEvent) => {
    if (this.mode === 'none') return;
    const clickedInHud = this.hudEl && e.composedPath().includes(this.hudEl);
    if (clickedInHud) return;

    e.preventDefault();
    e.stopPropagation();

    if (this.mode === 'measure') {
      if (!this.measureStart || this.measureEnd) {
        this.measureStart = { x: e.clientX, y: e.clientY };
        this.measureEnd = null;
        this.showToast('Start point set — click second point to measure');
      } else {
        this.measureEnd = { x: e.clientX, y: e.clientY };
        const dx = Math.abs(Math.round(this.measureEnd.x - this.measureStart.x));
        const dy = Math.abs(Math.round(this.measureEnd.y - this.measureStart.y));
        const dist = Math.round(Math.hypot(dx, dy));
        this.showToast(`Measured: ${dist}px (ΔX ${dx}px, ΔY ${dy}px)`);
      }
      return;
    }

    const target = this.currentTarget || document.elementFromPoint(e.clientX, e.clientY);
    if (!target || target.id === OVERLAY_HOST_ID) return;

    if (this.mode === 'color-picker') {
      const style = window.getComputedStyle(target);
      const raw = e.shiftKey
        ? style.color
        : formatColorFormats(style.backgroundColor)
        ? style.backgroundColor
        : style.color;
      const fmt = formatColorFormats(raw);
      if (fmt) {
        const entry = {
          ...fmt,
          usage: 'picked' as const,
          source: getUniqueSelector(target),
          timestamp: Date.now(),
        };
        chrome.runtime.sendMessage({ type: 'COLOR_PICKED', color: entry }).catch(() => {});
        navigator.clipboard?.writeText(fmt.hex).catch(() => {});
        this.showToast(`Picked ${fmt.hex} (copied to clipboard)`);
      }
    } else if (this.mode === 'font-inspector') {
      const font = extractElementFontDetail(target);
      chrome.runtime.sendMessage({ type: 'FONT_INSPECTED', font }).catch(() => {});
      this.showToast(`Captured font: ${font.primaryFamily} ${font.fontSize}`);
    } else if (this.mode === 'css-inspector') {
      const element = extractElementCss(target);
      chrome.runtime.sendMessage({ type: 'ELEMENT_INSPECTED', element }).catch(() => {});
      this.showToast(`Inspected ${element.tag} (${element.boxModel.width}×${element.boxModel.height})`);
    }

    if (!this.keepActive) {
      this.stopMode();
    }
  };

  public showToast(text: string) {
    this.ensureRoot();
    if (!this.shadow) return;
    const toast = document.createElement('div');
    toast.className = 'wl-toast';
    toast.textContent = text;
    this.shadow.appendChild(toast);
    setTimeout(() => toast.remove(), 2200);
  }

  public setHighlightPreset(preset: HighlightPreset) {
    this.highlightPreset = preset;
    this.ensureRoot();
    if (!this.highlightsContainer) return;
    this.highlightsContainer.innerHTML = '';

    if (preset === 'none') return;

    const configs: Record<
      Exclude<HighlightPreset, 'none'>,
      { selector: string; color: string; labelFn: (el: Element) => string }
    > = {
      layout: {
        selector: 'header, nav, main, section, article, aside, footer',
        color: '#6366f1',
        labelFn: (el) => el.tagName.toLowerCase(),
      },
      'flex-grid': {
        selector: 'body *',
        color: '#06b6d4',
        labelFn: (el) => window.getComputedStyle(el).display,
      },
      headings: {
        selector: 'h1, h2, h3, h4, h5, h6',
        color: '#f59e0b',
        labelFn: (el) => el.tagName.toUpperCase(),
      },
      links: {
        selector: 'a[href]',
        color: '#10b981',
        labelFn: () => 'A',
      },
      images: {
        selector: 'img',
        color: '#ec4899',
        labelFn: (el) => {
          const img = el as HTMLImageElement;
          return img.hasAttribute('alt') ? 'IMG' : 'NO ALT';
        },
      },
    };

    const cfg = configs[preset];
    const nodes = Array.from(document.querySelectorAll(cfg.selector)).filter((el) => {
      if (el.id === OVERLAY_HOST_ID || el.closest(`#${OVERLAY_HOST_ID}`)) return false;
      if (preset === 'flex-grid') {
        const d = window.getComputedStyle(el).display;
        return d.includes('flex') || d.includes('grid');
      }
      return true;
    });

    nodes.slice(0, 120).forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;
      const box = document.createElement('div');
      box.className = 'wl-highlight-rect';
      box.style.left = `${rect.left}px`;
      box.style.top = `${rect.top}px`;
      box.style.width = `${rect.width}px`;
      box.style.height = `${rect.height}px`;
      box.style.borderColor = cfg.color;

      const tag = document.createElement('span');
      tag.className = 'wl-highlight-tag';
      tag.style.background = cfg.color;
      tag.textContent = cfg.labelFn(el);
      box.appendChild(tag);
      this.highlightsContainer!.appendChild(box);
    });
  }

  public scrollToSelector(selector: string): boolean {
    try {
      const el = document.querySelector(selector);
      if (!el) return false;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      this.ensureRoot();
      setTimeout(() => {
        const rect = el.getBoundingClientRect();
        const pulse = document.createElement('div');
        pulse.className = 'wl-pulse';
        pulse.style.left = `${rect.left - 3}px`;
        pulse.style.top = `${rect.top - 3}px`;
        pulse.style.width = `${rect.width + 6}px`;
        pulse.style.height = `${rect.height + 6}px`;
        this.shadow?.appendChild(pulse);
        setTimeout(() => {
          pulse.style.opacity = '0';
          setTimeout(() => pulse.remove(), 420);
        }, 1200);
      }, 350);
      return true;
    } catch {
      return false;
    }
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
