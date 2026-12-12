import React, { useState } from 'react';
import {
  Camera,
  Download,
  Grid,
  Loader2,
  Maximize2,
  Ruler,
  ScanEye,
  Monitor,
} from 'lucide-react';
import { SectionHeader, StatCard } from '../../components/CommonUI';
import { sendTabMessage } from '../../shared/chromeApi';
import type {
  HighlightPreset,
  InteractiveMode,
  PageAnalysisResult,
} from '../../shared/types';

interface Props {
  tabId: number | undefined;
  domain: string;
  page: PageAnalysisResult | null;
  activeMode: InteractiveMode;
  onStartMode: (mode: InteractiveMode) => void;
  showToast: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

export const VisualToolsTab: React.FC<Props> = ({
  tabId,
  domain,
  page,
  activeMode,
  onStartMode,
  showToast,
}) => {
  const [capturing, setCapturing] = useState<'none' | 'visible' | 'full'>('none');
  const [progress, setProgress] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [activeHighlight, setActiveHighlight] = useState<HighlightPreset>('none');

  const captureVisible = async () => {
    if (!tabId) return;
    setCapturing('visible');
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'CAPTURE_VISIBLE_TAB',
        tabId,
      });
      if (res?.ok && res.dataUrl) {
        setScreenshotUrl(res.dataUrl);
        showToast('Visible viewport captured');
      } else {
        showToast(res?.error || 'Failed to capture visible tab', 'error');
      }
    } catch {
      showToast('Screenshot failed', 'error');
    } finally {
      setCapturing('none');
    }
  };

  const captureFullPage = async () => {
    if (!tabId) return;
    setCapturing('full');
    setProgress('Measuring page height…');
    try {
      const metrics = await sendTabMessage<{
        ok: boolean;
        viewportWidth: number;
        viewportHeight: number;
        scrollHeight: number;
        devicePixelRatio: number;
      }>(tabId, { type: 'GET_SCROLL_METRICS' });

      if (!metrics?.ok) {
        throw new Error('Could not read scroll metrics from page.');
      }

      const maxCanvasHeight = 16000;
      const totalHeight = Math.min(metrics.scrollHeight, maxCanvasHeight);
      const viewportH = metrics.viewportHeight;

      const slices: Array<{ y: number; dataUrl: string }> = [];
      const positions: number[] = [];
      for (let y = 0; y < totalHeight; y += viewportH) {
        positions.push(Math.min(y, Math.max(0, totalHeight - viewportH)));
      }
      const uniquePositions = Array.from(new Set(positions));

      for (let i = 0; i < uniquePositions.length; i++) {
        const targetY = uniquePositions[i];
        setProgress(`Capturing frame ${i + 1} of ${uniquePositions.length}…`);
        if (i === 1) {
          await sendTabMessage(tabId, { type: 'PREPARE_FULL_SCREENSHOT', restore: false });
        }
        const scrollRes = await sendTabMessage<{ ok: boolean; actualY: number }>(tabId, {
          type: 'SCROLL_TO_Y',
          y: targetY,
        });
        await new Promise((r) => setTimeout(r, 560));
        const cap = await chrome.runtime.sendMessage({
          type: 'CAPTURE_VISIBLE_TAB',
          tabId,
        });
        if (!cap?.ok || !cap.dataUrl) {
          throw new Error(cap?.error || 'Capture failed during full-page stitch.');
        }
        slices.push({ y: scrollRes?.actualY ?? targetY, dataUrl: cap.dataUrl });
      }

      await sendTabMessage(tabId, { type: 'PREPARE_FULL_SCREENSHOT', restore: true });

      setProgress('Stitching PNG…');
      const loadedImages = await Promise.all(
        slices.map(
          (s) =>
            new Promise<{ y: number; img: HTMLImageElement }>((resolve, reject) => {
              const img = new Image();
              img.onload = () => resolve({ y: s.y, img });
              img.onerror = reject;
              img.src = s.dataUrl;
            })
        )
      );

      const firstImg = loadedImages[0].img;
      const scale = firstImg.width / metrics.viewportWidth;
      const canvas = document.createElement('canvas');
      canvas.width = firstImg.width;
      canvas.height = Math.round(totalHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');

      for (const item of loadedImages) {
        ctx.drawImage(item.img, 0, Math.round(item.y * scale));
      }

      setScreenshotUrl(canvas.toDataURL('image/png'));
      showToast(
        metrics.scrollHeight > maxCanvasHeight
          ? 'Captured (capped at 16,000px height)'
          : 'Full-page screenshot captured'
      );
    } catch (err) {
      await sendTabMessage(tabId, { type: 'PREPARE_FULL_SCREENSHOT', restore: true }).catch(
        () => {}
      );
      showToast(
        err instanceof Error ? err.message : 'Full-page capture failed',
        'error'
      );
    } finally {
      setCapturing('none');
      setProgress('');
    }
  };

  const downloadScreenshot = () => {
    if (!screenshotUrl) return;
    const a = document.createElement('a');
    a.href = screenshotUrl;
    a.download = `weblens-${domain || 'capture'}-${Date.now()}.png`;
    a.click();
    showToast('Downloaded PNG');
  };

  const toggleHighlight = async (preset: HighlightPreset) => {
    if (!tabId) return;
    const next = activeHighlight === preset ? 'none' : preset;
    try {
      await sendTabMessage(tabId, { type: 'SET_HIGHLIGHT_PRESET', preset: next });
      setActiveHighlight(next);
      showToast(next === 'none' ? 'Overlays cleared' : `Highlighting ${next}`);
    } catch {
      showToast('Could not apply highlight overlay', 'error');
    }
  };

  return (
    <div className="space-y-3">
      {/* Screenshot Studio */}
      <div className="wl-card p-3.5 space-y-2.5">
        <SectionHeader
          title="Screenshot Capture"
          subtitle="Visible viewport or full-page scroll stitch"
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={capturing !== 'none'}
            onClick={captureVisible}
            className="wl-btn-primary py-2"
          >
            {capturing === 'visible' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
            Visible Page
          </button>
          <button
            type="button"
            disabled={capturing !== 'none'}
            onClick={captureFullPage}
            className="wl-btn-secondary py-2"
          >
            {capturing === 'full' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            Full Page
          </button>
        </div>

        {progress && (
          <div className="rounded-xl bg-[#f4f4f6] dark:bg-surface-850 px-3 py-2 text-[11px] text-zinc-700 dark:text-zinc-300 flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{progress}</span>
          </div>
        )}

        {screenshotUrl && (
          <div className="space-y-2 pt-1">
            <div className="max-h-56 overflow-auto rounded-xl border border-black/[0.08] dark:border-zinc-800 bg-[#f4f4f6] dark:bg-surface-950">
              <img src={screenshotUrl} alt="Captured screenshot" className="w-full" />
            </div>
            <button
              type="button"
              onClick={downloadScreenshot}
              className="wl-btn-primary w-full py-2"
            >
              <Download className="h-3.5 w-3.5" /> Download PNG
            </button>
          </div>
        )}
      </div>

      {/* Interactive Ruler */}
      <div className="wl-card p-3.5 space-y-2.5">
        <SectionHeader
          title="Measurement Ruler"
          subtitle="Measure pixel distance between any two points or hover elements"
        />
        <button
          type="button"
          onClick={() => onStartMode(activeMode === 'measure' ? 'none' : 'measure')}
          className={
            activeMode === 'measure'
              ? 'wl-btn bg-red-600 text-white hover:bg-red-700 w-full py-2'
              : 'wl-btn-secondary w-full py-2'
          }
        >
          <Ruler className="h-3.5 w-3.5" />
          {activeMode === 'measure'
            ? 'Stop Measurement Tool (ESC)'
            : 'Activate Distance Ruler'}
        </button>
      </div>

      {/* Element Overlays */}
      <div className="wl-card p-3.5 space-y-2.5">
        <SectionHeader
          title="Page Overlays"
          subtitle="Highlight structure, Flex/Grid, headings, links, or images"
          right={
            activeHighlight !== 'none' && (
              <button
                type="button"
                onClick={() => toggleHighlight('none')}
                className="text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline"
              >
                Clear
              </button>
            )
          }
        />
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'layout', label: 'Landmarks', icon: <Grid className="h-3.5 w-3.5" /> },
              { id: 'flex-grid', label: 'Flex & Grid', icon: <ScanEye className="h-3.5 w-3.5" /> },
              { id: 'headings', label: 'Headings', icon: <ScanEye className="h-3.5 w-3.5" /> },
              { id: 'links', label: 'All Links', icon: <ScanEye className="h-3.5 w-3.5" /> },
              { id: 'images', label: 'Images & Alt', icon: <ScanEye className="h-3.5 w-3.5" /> },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleHighlight(item.id)}
              className={`wl-btn justify-start py-2 text-[11px] ${
                activeHighlight === item.id
                  ? 'bg-[#111113] dark:bg-white text-white dark:text-zinc-950'
                  : 'border border-black/[0.06] dark:border-zinc-800 bg-[#f6f6f8] dark:bg-surface-850 text-zinc-700 dark:text-zinc-300 hover:bg-[#ededf0] dark:hover:bg-surface-800'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Viewport Summary */}
      {page && (
        <div className="wl-card p-3.5 space-y-2">
          <SectionHeader
            title="Viewport Inspector"
            right={<Monitor className="h-4 w-4 text-zinc-400" />}
          />
          <div className="grid grid-cols-2 gap-1.5">
            <StatCard
              label="Window"
              value={`${page.dimensions.viewportWidth} × ${page.dimensions.viewportHeight}`}
            />
            <StatCard
              label="Breakpoint"
              value={page.dimensions.breakpoint}
              sub={`${page.dimensions.devicePixelRatio}x DPR`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
