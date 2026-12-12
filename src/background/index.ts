import {
  addColorToHistory,
  setActiveWorkspaceTab,
  setLastInspectedCss,
  setLastInspectedFont,
} from '../shared/storage';
import { ensureContentScript, isRestrictedUrl } from '../shared/chromeApi';
import type { InspectorTab, InteractiveMode, MessageAction } from '../shared/types';

// Setup context menus on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'weblens-root',
      title: 'WebLens Inspector',
      contexts: ['page', 'selection', 'image', 'link'],
    });
    chrome.contextMenus.create({
      id: 'weblens-pick-color',
      parentId: 'weblens-root',
      title: 'Pick Color from Page',
      contexts: ['page', 'selection', 'image', 'link'],
    });
    chrome.contextMenus.create({
      id: 'weblens-inspect-font',
      parentId: 'weblens-root',
      title: 'Inspect Font',
      contexts: ['page', 'selection', 'link'],
    });
    chrome.contextMenus.create({
      id: 'weblens-inspect-element',
      parentId: 'weblens-root',
      title: 'Inspect CSS & Box Model',
      contexts: ['page', 'selection', 'image', 'link'],
    });
    chrome.contextMenus.create({
      id: 'weblens-analyze-seo',
      parentId: 'weblens-root',
      title: 'Analyze SEO in Side Panel',
      contexts: ['page', 'selection', 'image', 'link'],
    });
    chrome.contextMenus.create({
      id: 'weblens-open-sidepanel',
      parentId: 'weblens-root',
      title: 'Open WebLens Side Panel',
      contexts: ['page', 'selection', 'image', 'link'],
    });
  });
});

async function startInteractiveModeOnTab(
  tabId: number,
  url: string | undefined,
  mode: InteractiveMode
) {
  const check = isRestrictedUrl(url);
  if (check.restricted) return;
  try {
    await ensureContentScript(tabId);
    await chrome.tabs.sendMessage(tabId, { type: 'START_MODE', mode });
  } catch (err) {
    console.warn('[WebLens] Could not start interactive mode:', err);
  }
}

async function openSidePanelForTab(tab: chrome.tabs.Tab, targetTab?: InspectorTab) {
  if (targetTab) {
    await setActiveWorkspaceTab(targetTab);
  }
  if (chrome.sidePanel?.open) {
    try {
      if (tab.windowId !== undefined) {
        await chrome.sidePanel.open({ windowId: tab.windowId });
      } else if (tab.id !== undefined) {
        await chrome.sidePanel.open({ tabId: tab.id });
      }
    } catch (err) {
      console.warn('[WebLens] Side panel open failed:', err);
    }
  }
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  switch (info.menuItemId) {
    case 'weblens-pick-color':
      await startInteractiveModeOnTab(tab.id, tab.url, 'color-picker');
      break;
    case 'weblens-inspect-font':
      await startInteractiveModeOnTab(tab.id, tab.url, 'font-inspector');
      break;
    case 'weblens-inspect-element':
      await startInteractiveModeOnTab(tab.id, tab.url, 'css-inspector');
      break;
    case 'weblens-analyze-seo':
      await openSidePanelForTab(tab, 'seo');
      break;
    case 'weblens-open-sidepanel':
      await openSidePanelForTab(tab);
      break;
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id) return;

  switch (command) {
    case 'pick-color':
      await startInteractiveModeOnTab(tab.id, tab.url, 'color-picker');
      break;
    case 'inspect-font':
      await startInteractiveModeOnTab(tab.id, tab.url, 'font-inspector');
      break;
    case 'inspect-element':
      await startInteractiveModeOnTab(tab.id, tab.url, 'css-inspector');
      break;
    case 'open-sidepanel':
      await openSidePanelForTab(tab);
      break;
  }
});

chrome.runtime.onMessage.addListener((message: MessageAction, sender, sendResponse) => {
  (async () => {
    try {
      switch (message.type) {
        case 'CAPTURE_VISIBLE_TAB': {
          let windowId: number | undefined;
          if (message.tabId) {
            const tab = await chrome.tabs.get(message.tabId);
            windowId = tab.windowId;
          } else {
            const [active] = await chrome.tabs.query({
              active: true,
              lastFocusedWindow: true,
            });
            windowId = active?.windowId;
          }
          if (windowId === undefined) {
            sendResponse({ ok: false, error: 'No active window found to capture.' });
            return;
          }
          const dataUrl = await chrome.tabs.captureVisibleTab(windowId, {
            format: 'png',
          });
          sendResponse({ ok: true, dataUrl });
          return;
        }

        case 'OPEN_SIDEPANEL': {
          if (message.tab) {
            await setActiveWorkspaceTab(message.tab);
          }
          let windowId = message.windowId;
          if (windowId === undefined) {
            const [active] = await chrome.tabs.query({
              active: true,
              lastFocusedWindow: true,
            });
            windowId = active?.windowId;
          }
          if (windowId !== undefined && chrome.sidePanel?.open) {
            await chrome.sidePanel.open({ windowId });
            sendResponse({ ok: true });
          } else {
            sendResponse({ ok: false, error: 'Side Panel API is not available.' });
          }
          return;
        }

        case 'COLOR_PICKED': {
          await addColorToHistory(message.color);
          sendResponse({ ok: true });
          return;
        }

        case 'FONT_INSPECTED': {
          await setLastInspectedFont(message.font);
          sendResponse({ ok: true });
          return;
        }

        case 'ELEMENT_INSPECTED': {
          await setLastInspectedCss(message.element);
          sendResponse({ ok: true });
          return;
        }

        default:
          sendResponse({ ok: true });
      }
    } catch (err) {
      sendResponse({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  })();

  return true; // keep message channel open for async response
});
