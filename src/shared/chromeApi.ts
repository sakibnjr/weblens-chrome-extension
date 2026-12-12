import type { MessageAction, PageMetaSummary } from './types';

export function isRestrictedUrl(url?: string): { restricted: boolean; reason?: string } {
  if (!url) {
    return { restricted: true, reason: 'No active tab URL detected.' };
  }
  const lower = url.toLowerCase();
  if (
    lower.startsWith('chrome://') ||
    lower.startsWith('edge://') ||
    lower.startsWith('brave://') ||
    lower.startsWith('about:') ||
    lower.startsWith('devtools://') ||
    lower.startsWith('chrome-extension://') ||
    lower.startsWith('view-source:')
  ) {
    return {
      restricted: true,
      reason: 'Chrome restricts extensions from inspecting browser internal pages.',
    };
  }
  if (
    lower.startsWith('https://chrome.google.com/webstore') ||
    lower.startsWith('https://chromewebstore.google.com')
  ) {
    return {
      restricted: true,
      reason: 'Chrome Web Store pages are protected and cannot be inspected by extensions.',
    };
  }
  if (lower.startsWith('file://')) {
    return {
      restricted: false,
      reason:
        'Local file URLs require "Allow access to file URLs" to be enabled in chrome://extensions.',
    };
  }
  return { restricted: false };
}

export async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab ?? null;
}

export function extractDomain(url?: string): string {
  if (!url) return 'Unknown';
  try {
    const parsed = new URL(url);
    return parsed.hostname || parsed.protocol.replace(':', '');
  } catch {
    return 'Unknown';
  }
}

export function buildTabMeta(tab: chrome.tabs.Tab | null): PageMetaSummary {
  const url = tab?.url ?? '';
  const check = isRestrictedUrl(url);
  return {
    url,
    domain: extractDomain(url),
    title: tab?.title ?? 'Untitled Page',
    favicon: tab?.favIconUrl ?? '',
    isRestricted: check.restricted,
    restrictionReason: check.reason,
  };
}

export async function ensureContentScript(tabId: number): Promise<void> {
  try {
    const pong = await chrome.tabs.sendMessage(tabId, { type: 'PING' });
    if (pong?.ok) return;
  } catch {
    // Content script not injected yet — inject cleanly via chrome.scripting
  }
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['content.js'],
  });
}

export async function sendTabMessage<T = unknown>(
  tabId: number,
  message: MessageAction
): Promise<T> {
  await ensureContentScript(tabId);
  return (await chrome.tabs.sendMessage(tabId, message)) as T;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function applyThemeToDocument(theme: 'dark' | 'light' | 'system') {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else if (theme === 'light') {
    root.classList.remove('dark');
  } else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.classList.toggle('dark', prefersDark);
  }
}
