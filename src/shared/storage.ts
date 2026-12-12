import type {
  ColorEntry,
  InspectedElementCss,
  InspectedFontDetail,
  InspectionHistoryItem,
  InspectorTab,
  SavedFontCollection,
  SavedPalette,
  WebLensSettings,
  WebLensStorageSchema,
} from './types';

export const DEFAULT_SETTINGS: WebLensSettings = {
  theme: 'light',
  defaultColorFormat: 'hex',
  autoCopyOnPick: true,
  keepInspectorActive: false,
  showCopyToasts: true,
  cssCopyFormat: 'block',
  maxHistoryItems: 50,
  saveInspectionHistory: true,
};

export const DEFAULT_STORAGE: WebLensStorageSchema = {
  settings: DEFAULT_SETTINGS,
  colorHistory: [],
  savedPalettes: [
    {
      id: 'default-indigo',
      name: 'WebLens Accent',
      colors: ['#6366F1', '#8B5CF6', '#06B6D4', '#10B981', '#09090B'],
      createdAt: Date.now(),
    },
  ],
  savedFonts: [],
  inspectionHistory: [],
  lastInspectedFont: null,
  lastInspectedCss: null,
  activeTab: 'color',
};

const hasChromeStorage = () =>
  typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);

export async function getStorage<K extends keyof WebLensStorageSchema>(
  key: K
): Promise<WebLensStorageSchema[K]> {
  if (!hasChromeStorage()) {
    return DEFAULT_STORAGE[key];
  }
  const result = await chrome.storage.local.get(key);
  if (result[key] === undefined) {
    return DEFAULT_STORAGE[key];
  }
  if (key === 'settings') {
    return { ...DEFAULT_SETTINGS, ...(result[key] as Partial<WebLensSettings>) } as WebLensStorageSchema[K];
  }
  return result[key] as WebLensStorageSchema[K];
}

export async function setStorage<K extends keyof WebLensStorageSchema>(
  key: K,
  value: WebLensStorageSchema[K]
): Promise<void> {
  if (!hasChromeStorage()) return;
  await chrome.storage.local.set({ [key]: value });
}

export async function getAllStorage(): Promise<WebLensStorageSchema> {
  if (!hasChromeStorage()) return DEFAULT_STORAGE;
  const raw = await chrome.storage.local.get(null);
  return {
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
    colorHistory: raw.colorHistory ?? DEFAULT_STORAGE.colorHistory,
    savedPalettes: raw.savedPalettes ?? DEFAULT_STORAGE.savedPalettes,
    savedFonts: raw.savedFonts ?? DEFAULT_STORAGE.savedFonts,
    inspectionHistory: raw.inspectionHistory ?? DEFAULT_STORAGE.inspectionHistory,
    lastInspectedFont: raw.lastInspectedFont ?? null,
    lastInspectedCss: raw.lastInspectedCss ?? null,
    activeTab: raw.activeTab ?? 'color',
  };
}

export async function updateSettings(
  patch: Partial<WebLensSettings>
): Promise<WebLensSettings> {
  const current = await getStorage('settings');
  const next = { ...current, ...patch };
  await setStorage('settings', next);
  return next;
}

export async function addColorToHistory(color: ColorEntry): Promise<ColorEntry[]> {
  const [history, settings] = await Promise.all([
    getStorage('colorHistory'),
    getStorage('settings'),
  ]);
  const entry: ColorEntry = {
    ...color,
    hex: color.hex.toUpperCase(),
    timestamp: color.timestamp ?? Date.now(),
  };
  const filtered = history.filter((c) => c.hex.toUpperCase() !== entry.hex);
  const updated = [entry, ...filtered].slice(0, settings.maxHistoryItems);
  await setStorage('colorHistory', updated);
  return updated;
}

export async function savePalette(palette: SavedPalette): Promise<SavedPalette[]> {
  const palettes = await getStorage('savedPalettes');
  const idx = palettes.findIndex((p) => p.id === palette.id);
  const next =
    idx >= 0
      ? palettes.map((p) => (p.id === palette.id ? palette : p))
      : [palette, ...palettes];
  await setStorage('savedPalettes', next);
  return next;
}

export async function deletePalette(id: string): Promise<SavedPalette[]> {
  const palettes = await getStorage('savedPalettes');
  const next = palettes.filter((p) => p.id !== id);
  await setStorage('savedPalettes', next);
  return next;
}

export async function saveFontCollection(
  item: SavedFontCollection
): Promise<SavedFontCollection[]> {
  const fonts = await getStorage('savedFonts');
  const next = [item, ...fonts.filter((f) => f.id !== item.id)];
  await setStorage('savedFonts', next);
  return next;
}

export async function deleteFontCollection(
  id: string
): Promise<SavedFontCollection[]> {
  const fonts = await getStorage('savedFonts');
  const next = fonts.filter((f) => f.id !== id);
  await setStorage('savedFonts', next);
  return next;
}

export async function recordInspectionHistory(
  item: InspectionHistoryItem
): Promise<void> {
  const settings = await getStorage('settings');
  if (!settings.saveInspectionHistory) return;
  const history = await getStorage('inspectionHistory');
  const filtered = history.filter((h) => h.url !== item.url);
  const next = [item, ...filtered].slice(0, settings.maxHistoryItems);
  await setStorage('inspectionHistory', next);
}

export async function setLastInspectedFont(font: InspectedFontDetail | null) {
  await setStorage('lastInspectedFont', font);
}

export async function setLastInspectedCss(el: InspectedElementCss | null) {
  await setStorage('lastInspectedCss', el);
}

export async function setActiveWorkspaceTab(tab: InspectorTab) {
  await setStorage('activeTab', tab);
}

export async function exportAllDataJson(): Promise<string> {
  const all = await getAllStorage();
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: '1.0.0',
      data: {
        settings: all.settings,
        colorHistory: all.colorHistory,
        savedPalettes: all.savedPalettes,
        savedFonts: all.savedFonts,
        inspectionHistory: all.inspectionHistory,
      },
    },
    null,
    2
  );
}

export async function importAllDataJson(jsonText: string): Promise<void> {
  const parsed = JSON.parse(jsonText);
  const data = parsed?.data ?? parsed;
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid WebLens backup file format.');
  }
  if (data.settings) {
    await setStorage('settings', { ...DEFAULT_SETTINGS, ...data.settings });
  }
  if (Array.isArray(data.colorHistory)) {
    await setStorage('colorHistory', data.colorHistory);
  }
  if (Array.isArray(data.savedPalettes)) {
    await setStorage('savedPalettes', data.savedPalettes);
  }
  if (Array.isArray(data.savedFonts)) {
    await setStorage('savedFonts', data.savedFonts);
  }
  if (Array.isArray(data.inspectionHistory)) {
    await setStorage('inspectionHistory', data.inspectionHistory);
  }
}
