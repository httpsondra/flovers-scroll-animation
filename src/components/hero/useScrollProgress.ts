"use client";

import { useEffect } from "react";

/**
 * Maps window scroll within a tall region to a 0..1 progress value while the region's sticky
 * stage is pinned. Computes **directly on each scroll event** (no rAF gate) so a stalled or
 * throttled rAF can never lock the handler — the draw it triggers is a single cheap drawImage,
 * and browsers already coalesce scroll events to the frame rate. Reads live geometry every tick,
 * so it survives layout changes and resizes.
 */
export function useScrollProgress(
  regionRef: React.RefObject<HTMLElement | null>,
  onChange: (p: number) => void,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled) return;
    const region = regionRef.current;
    if (!region) return;

    const compute = () => {
      const rect = region.getBoundingClientRect();
      const travel = region.offsetHeight - window.innerHeight;
      const p = travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 0;
      onChange(p);
    };

    compute();
    window.addEventListener("scroll", compute, { passive: true });
    window.addEventListener("resize", compute);
    return () => {
      window.removeEventListener("scroll", compute);
      window.removeEventListener("resize", compute);
    };
  }, [regionRef, onChange, enabled]);
}
