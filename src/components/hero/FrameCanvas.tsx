"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { HERO_BG, SEQUENCE, type SequenceSet } from "./manifest";
import { useSequenceLoader } from "./useSequenceLoader";

export interface FrameCanvasHandle {
  /** Draw the frame for scroll progress 0..1. Synchronous — no rAF dependency. */
  render: (progress: number) => void;
}

interface FrameCanvasProps {
  set: SequenceSet;
  /** When set, render this fixed frame and ignore scroll (reduced motion). */
  staticFrame?: number;
  /** Called after a real frame is painted (integer index) — drives poster hand-off + debug. */
  onPaint?: (frame: number) => void;
  className?: string;
}

const DPR_CAP = 2;
const isDev = process.env.NODE_ENV !== "production";
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

// Same hue as HERO_BG but fully transparent, so the feather gradient varies only alpha
// (never tints toward a stale colour). Derived from HERO_BG so a clip swap stays correct.
const HERO_BG_TRANSPARENT = (() => {
  const n = parseInt(HERO_BG.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, 0)`;
})();

/**
 * Retina canvas that draws the flower frame sequence contain-fit, filling the letterbox
 * with the clip's studio terracotta so the bouquet floats seamlessly.
 *
 * Correctness does NOT depend on requestAnimationFrame: every scroll update calls `render()`
 * which snaps straight to the target frame and paints synchronously. That makes the scrub work
 * on a plain page refresh (and in headless/background tabs, where rAF is throttled) — the exact
 * code path verified in-browser is the one users run. With 84/60 dense frames, snapping reads
 * smooth without any easing loop.
 */
const FrameCanvas = forwardRef<FrameCanvasHandle, FrameCanvasProps>(function FrameCanvas(
  { set, staticFrame, onPaint, className },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastProgressRef = useRef(
    staticFrame != null ? staticFrame / Math.max(1, SEQUENCE[set].count - 1) : 0,
  );
  const warnedRef = useRef(false);
  const count = SEQUENCE[set].count;

  const onPaintRef = useRef(onPaint);
  onPaintRef.current = onPaint;

  const draw = useCallback(
    (progress: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        if (!warnedRef.current) {
          console.warn("[hero] 2D canvas context unavailable — keeping poster fallback.");
          warnedRef.current = true;
        }
        return;
      }
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (cw === 0 || ch === 0) return;

      const p = clamp01(progress);
      const frame = Math.round(p * (count - 1));
      const img = nearestRef.current(frame);

      ctx.fillStyle = HERO_BG;
      ctx.fillRect(0, 0, cw, ch);
      if (!img) return; // nothing loaded yet — poster stays visible beneath the canvas

      // Contain-fit with a whisper of scroll-linked zoom (subtle depth, never a crop jump).
      const base = Math.min(cw / img.width, ch / img.height);
      const scale = base * (1 + p * 0.04);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (cw - dw) / 2;
      const dy = (ch - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);

      // Feather the frame's studio-bg margins back into the fill — no hard rectangle seam.
      const fx = dw * 0.16;
      const fy = dh * 0.08;
      const feather = (x0: number, y0: number, x1: number, y1: number, w: number, h: number) => {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, HERO_BG);
        g.addColorStop(1, HERO_BG_TRANSPARENT);
        ctx.fillStyle = g;
        ctx.fillRect(x0, y0, w, h);
      };
      feather(dx, dy, dx + fx, dy, fx, dh);
      feather(dx + dw, dy, dx + dw - fx, dy, -fx, dh);
      feather(dx, dy, dx, dy + fy, dw, fy);
      feather(dx, dy + dh, dx, dy + dh - fy, dw, -fy);

      onPaintRef.current?.(frame);
    },
    [count],
  );

  const loader = useSequenceLoader(set, () => draw(lastProgressRef.current));
  const nearestRef = useRef(loader.nearest);
  nearestRef.current = loader.nearest;

  // Retina backing store, kept in sync with the element's CSS box.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(lastProgressRef.current);
    };
    resize();
    if (isDev) {
      console.info(
        `[hero] canvas hydrated (set "${set}", ${count} frames, dpr ${Math.min(
          DPR_CAP,
          window.devicePixelRatio || 1,
        )})`,
      );
    }
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [draw, set, count]);

  useImperativeHandle(ref, () => ({
    render: (progress: number) => {
      lastProgressRef.current = progress;
      draw(progress);
    },
  }));

  // Static (reduced-motion) mode: paint the chosen frame once available.
  useEffect(() => {
    if (staticFrame == null) return;
    draw(lastProgressRef.current);
  }, [staticFrame, draw, loader.ready]);

  return <canvas ref={canvasRef} className={className} aria-hidden />;
});

export default FrameCanvas;
