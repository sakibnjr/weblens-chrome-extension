import type { FullInspectionReport, MessageAction } from '../shared/types';
import { analyzePageColors } from './analyzers/colorAnalyzer';
import { analyzePageFonts } from './analyzers/fontAnalyzer';
import { analyzePageStructure } from './analyzers/pageAnalyzer';
import { analyzePageSeo } from './analyzers/seoAnalyzer';
import { OverlayManager } from './overlay/OverlayManager';

declare global {
  interface Window {
    __WEBLENS_INITIALIZED__?: boolean;
  }
}

if (!window.__WEBLENS_INITIALIZED__) {
  window.__WEBLENS_INITIALIZED__ = true;
  const overlay = new OverlayManager();
  let originalScrollY = 0;
  const hiddenFixedElements: Array<{ el: HTMLElement; prevVisibility: string }> = [];

  const runFullAnalysis = (): FullInspectionReport => {
    const colors = analyzePageColors();
    const fonts = analyzePageFonts();
    const seo = analyzePageSeo();
    const page = analyzePageStructure({
      images: seo.images.total,
      links: seo.links.total,
      headings: seo.headings.items.length,
      fonts: fonts.detectedFonts.length,
      colors: colors.totalColorsFound,
      wordCount: seo.overview.wordCount,
    });

    return {
      meta: {
        url: window.location.href,
        domain: window.location.hostname || window.location.protocol.replace(':', ''),
        title: document.title || 'Untitled Page',
        favicon: seo.overview.favicon,
        isRestricted: false,
      },
      timestamp: Date.now(),
      colors,
      fonts,
      seo,
      page,
    };
  };

  const toggleFixedElementsForStitch = (hide: boolean) => {
    if (hide) {
      hiddenFixedElements.length = 0;
      document.querySelectorAll<HTMLElement>('body *').forEach((el) => {
        if (el.id === 'weblens-overlay-root') return;
        const pos = window.getComputedStyle(el).position;
        if (pos === 'fixed' || pos === 'sticky') {
          hiddenFixedElements.push({ el, prevVisibility: el.style.visibility });
          el.style.visibility = 'hidden';
        }
      });
    } else {
      hiddenFixedElements.forEach(({ el, prevVisibility }) => {
        el.style.visibility = prevVisibility;
      });
      hiddenFixedElements.length = 0;
    }
  };

  chrome.runtime.onMessage.addListener(
    (message: MessageAction, _sender, sendResponse) => {
      try {
        switch (message.type) {
          case 'PING':
            sendResponse({ ok: true, mode: overlay.getMode() });
            return false;

          case 'RUN_FULL_ANALYSIS': {
            const report = runFullAnalysis();
            sendResponse({ ok: true, report });
            return false;
          }

          case 'START_MODE':
            overlay.startMode(message.mode, message.options);
            sendResponse({ ok: true, mode: overlay.getMode() });
            return false;

          case 'STOP_MODE':
            overlay.stopMode();
            sendResponse({ ok: true });
            return false;

          case 'SET_HIGHLIGHT_PRESET':
            overlay.setHighlightPreset(message.preset);
            sendResponse({ ok: true });
            return false;

          case 'SCROLL_TO_SELECTOR': {
            const found = overlay.scrollToSelector(message.selector);
            sendResponse({ ok: found });
            return false;
          }

          case 'GET_SCROLL_METRICS':
            originalScrollY = window.scrollY;
            sendResponse({
              ok: true,
              viewportWidth: window.innerWidth,
              viewportHeight: window.innerHeight,
              scrollHeight: Math.max(
                document.documentElement.scrollHeight,
                document.body?.scrollHeight ?? 0
              ),
              devicePixelRatio: window.devicePixelRatio || 1,
              originalScrollY,
            });
            return false;

          case 'SCROLL_TO_Y':
            window.scrollTo({ top: message.y, behavior: 'instant' as ScrollBehavior });
            sendResponse({ ok: true, actualY: window.scrollY });
            return false;

          case 'PREPARE_FULL_SCREENSHOT':
            if (message.restore) {
              toggleFixedElementsForStitch(false);
              window.scrollTo({ top: originalScrollY, behavior: 'instant' as ScrollBehavior });
            } else {
              toggleFixedElementsForStitch(true);
            }
            sendResponse({ ok: true });
            return false;

          default:
            sendResponse({ ok: false, error: 'Unknown message type' });
            return false;
        }
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
        return false;
      }
    }
  );
}
