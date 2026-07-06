"use client";

import { useEffect, useRef, useState } from "react";
import { framePath, SEQUENCE, type SequenceSet } from "./manifest";

export interface SequenceLoader {
  /** Nearest already-loaded frame to `idx` (searches outward), or null if none yet. */
  nearest: (idx: number) => HTMLImageElement | null;
  /** True once frame 0 is decoded — safe to paint without a flash. */
  ready: boolean;
  /** How many frames have finished loading (for debug / progress UI). */
  loadedRef: React.MutableRefObject<number>;
}

const isDev = process.env.NODE_ENV !== "production";

/**
 * Preloads a frame set as HTMLImageElements. Frame 0 loads first (so the initial paint
 * matches the SSR poster with no swap), then the rest stream in. The canvas always has
 * something to draw via `nearest()` — slow networks never blank it. Load failures are
 * logged with a clear warning instead of silently leaving gaps.
 */
export function useSequenceLoader(
  set: SequenceSet | null,
  onFirstFrame?: () => void,
): SequenceLoader {
  const imagesRef = useRef<(HTMLImageElement | null)[]>([]);
  const loadedRef = useRef(0);
  const [ready, setReady] = useState(false);
  const firstCb = useRef(onFirstFrame);
  firstCb.current = onFirstFrame;

  useEffect(() => {
    if (!set) return;
    const { count } = SEQUENCE[set];
    const images: (HTMLImageElement | null)[] = new Array(count).fill(null);
    imagesRef.current = images;
    loadedRef.current = 0;
    setReady(false);
    let cancelled = false;
    let failures = 0;

    const load = (i: number, onDone?: () => void) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (cancelled) return;
        images[i] = img;
        loadedRef.current += 1;
        if (isDev && loadedRef.current === count) {
          console.info(`[hero] sequence "${set}" fully loaded (${count} frames)`);
        }
        onDone?.();
      };
      img.onerror = () => {
        if (cancelled) return;
        failures += 1;
        console.warn(
          `[hero] frame failed to load: ${framePath(set, i)} (${failures} total). ` +
            `Canvas will fall back to the nearest loaded frame.`,
        );
        // Still advance the first-frame gate so we don't hang if frame 0 is missing.
        onDone?.();
      };
      img.src = framePath(set, i);
    };

    // Frame 0 first — it is pixel-identical to the poster, so no visible swap.
    load(0, () => {
      if (cancelled) return;
      setReady(true);
      firstCb.current?.();
      for (let i = 1; i < count; i++) load(i);
    });

    return () => {
      cancelled = true;
    };
  }, [set]);

  const nearest = (idx: number): HTMLImageElement | null => {
    const images = imagesRef.current;
    if (!images.length) return null;
    const clamped = Math.max(0, Math.min(images.length - 1, Math.round(idx)));
    if (images[clamped]) return images[clamped];
    for (let d = 1; d < images.length; d++) {
      const lo = clamped - d;
      const hi = clamped + d;
      if (lo >= 0 && images[lo]) return images[lo];
      if (hi < images.length && images[hi]) return images[hi];
    }
    return null;
  };

  return { nearest, ready, loadedRef };
}
