"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import FrameCanvas, { type FrameCanvasHandle } from "./FrameCanvas";
import HeroContent from "./HeroContent";
import { useScrollProgress } from "./useScrollProgress";
import { HERO_BG, POSTER, SEQUENCE, type SequenceSet } from "./manifest";
import { hero } from "@/lib/content";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * Orchestrates the scroll-driven hero: a tall scroll region with a sticky stage that pins
 * for the scrub. The bouquet frame sequence renders to a retina canvas; the editorial type
 * enters on load and recedes as the sequence plays, then a closing caption hands off below.
 *
 * Robust on a plain refresh: SSR / no-JS / loading show the poster + visible copy; the canvas
 * paints frame 0 as soon as it hydrates and only then is the poster faded out; scroll drives
 * frames synchronously (no rAF dependency). A dev debug overlay shows the live frame index.
 */
export default function HeroSequence() {
  const regionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<FrameCanvasHandle>(null);
  const progressRef = useRef(0);
  const debugRef = useRef<HTMLDivElement>(null);
  const paintedRef = useRef(false);

  const [set, setSet] = useState<SequenceSet | null>(null);
  const setRef = useRef<SequenceSet | null>(null);
  setRef.current = set;
  const [reduced, setReduced] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [posterHidden, setPosterHidden] = useState(false);
  const [debug, setDebug] = useState(false);

  useEffect(() => {
    setMounted(true);
    setDebug(
      process.env.NODE_ENV !== "production" ||
        new URLSearchParams(window.location.search).has("debug"),
    );
    const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileMq = window.matchMedia("(max-width: 767px)");
    // Re-evaluate on breakpoint / preference changes so resizing across 768px swaps the frame
    // set and a transient narrow first paint self-corrects. Reduced motion is read live, so it
    // only ever engages when the user actually has it enabled.
    const apply = () => {
      setReduced(reduceMq.matches);
      setSet(mobileMq.matches ? "mobile" : "desktop");
    };
    apply();
    mobileMq.addEventListener("change", apply);
    reduceMq.addEventListener("change", apply);
    return () => {
      mobileMq.removeEventListener("change", apply);
      reduceMq.removeEventListener("change", apply);
    };
  }, []);

  const onChange = useCallback((p: number) => {
    progressRef.current = p;
    canvasRef.current?.render(p);
    const stage = stageRef.current;
    if (stage) {
      // Lede (headline/rating/CTA) clears early so the quote emerges into a calm scene.
      const ledeExit = smooth(clamp01(p / 0.28));
      stage.style.setProperty("--lede-op", String(1 - ledeExit));
      stage.style.setProperty("--lede-y", `${-70 * ledeExit}px`);
      stage.style.setProperty("--cue-op", String(1 - smooth(clamp01(p / 0.07))));

      // Editorial quote as an integral beat, not a final slide:
      //  emerge 0.30→0.50 (slow rise+fade), hold to 0.86, then lift away with the bouquet.
      const emerge = smooth(clamp01((p - 0.3) / 0.2));
      const exit = smooth(clamp01((p - 0.86) / 0.14));
      stage.style.setProperty("--closer-op", String(emerge * (1 - exit)));
      stage.style.setProperty("--closer-y", `${(1 - emerge) * 24 + exit * -32}px`);
    }
    const dbg = debugRef.current;
    const s = setRef.current;
    if (dbg && s) {
      const c = SEQUENCE[s].count;
      dbg.textContent = `frame ${Math.round(p * (c - 1))} / ${c - 1}  ·  ${(p * 100).toFixed(
        0,
      )}%  ·  ${s}${reduced ? " · reduced" : ""}`;
    }
  }, [reduced]);

  const handlePaint = useCallback(() => {
    if (!paintedRef.current) {
      paintedRef.current = true;
      setPosterHidden(true);
    }
  }, []);

  const scrubbing = mounted && set !== null && !reduced;
  useScrollProgress(regionRef, onChange, scrubbing);

  // Region height sets how much scroll the pin absorbs. Reduced motion → no extra travel.
  const height = !mounted
    ? "320vh"
    : reduced
      ? "100svh"
      : set === "mobile"
        ? "240vh"
        : "320vh";

  const staticFrame = reduced ? Math.round(SEQUENCE.desktop.count * 0.5) : undefined;

  return (
    <section id="top" ref={regionRef} className="relative" style={{ height }}>
      <div
        ref={stageRef}
        className="sticky top-0 h-[100svh] overflow-hidden"
        style={{ backgroundColor: HERO_BG }}
      >
        {/* Base layer: poster (SSR / no-JS / while frames stream). Frame 0 == poster.
            Faded out only once the canvas has actually painted a real frame. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={POSTER}
          alt={hero.image.alt}
          aria-hidden
          className={`pointer-events-none absolute inset-0 z-0 h-full w-full object-contain transition-opacity duration-500 ${
            posterHidden ? "opacity-0" : "opacity-100"
          }`}
          fetchPriority="high"
        />

        {/* Frame sequence canvas (client only) */}
        {set && (
          <FrameCanvas
            ref={canvasRef}
            set={reduced ? "desktop" : set}
            staticFrame={staticFrame}
            onPaint={handlePaint}
            className="absolute inset-0 z-10 h-full w-full"
          />
        )}

        {/* Soft scrim for type legibility over the brightest flowers — never a hard box */}
        <div className="hero-scrim pointer-events-none absolute inset-0 z-[15]" aria-hidden />

        <HeroContent animateIn={scrubbing} />
      </div>

      {debug && (
        <div
          ref={debugRef}
          className="pointer-events-none fixed bottom-3 left-3 z-[100] rounded bg-black/75 px-2.5 py-1.5 font-mono text-[11px] leading-none text-white shadow-lg"
        >
          hero debug — scroll to update
        </div>
      )}
    </section>
  );
}
