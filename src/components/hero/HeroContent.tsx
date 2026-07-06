"use client";

import { useEffect, useRef } from "react";
import { animate, stagger, cubicBezier } from "animejs";
import { hero, story } from "@/lib/content";
import { StarRating } from "../icons";

const EASE = cubicBezier(0.16, 1, 0.3, 1);

/**
 * The editorial type layer over the frame sequence.
 * Two independent motion layers, so they never fight:
 *  - Entrance: a staggered fade+rise on the [data-reveal] leaves (anime.js, once on load).
 *  - Scroll exit/parallax: the parent writes CSS custom properties on the stage
 *    (--lede-op / --lede-y / --cue-op / --closer-op); the wrapper layers below read them.
 */
export default function HeroContent({ animateIn }: { animateIn: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!animateIn) return;
    const root = rootRef.current;
    if (!root) return;
    const targets = root.querySelectorAll<HTMLElement>("[data-reveal]");
    animate(targets, {
      opacity: [0, 1],
      translateY: [22, 0],
      duration: 1100,
      delay: stagger(90, { start: 200 }),
      ease: EASE,
    });
  }, [animateIn]);

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0 z-20">
      {/* Lede layer — exits together on scroll (--lede-op / --lede-y).
          Anchored bottom-left like a fashion-campaign cover; the bouquet owns the field. */}
      <div className="hero-fx-lede absolute inset-x-0 bottom-0 flex flex-col px-6 pb-[16vh] md:px-12">
        <p data-reveal className="eyebrow mb-5 text-blush">
          {hero.eyebrow}
        </p>
        <h1
          data-reveal
          className="max-w-xl font-display text-[42px] leading-[1.03] text-cream sm:text-[60px] lg:text-[70px]"
        >
          {hero.headlineTop}
          <br />
          <span className="italic text-blush">{hero.headlineAccent}</span>
        </h1>
        <div
          data-reveal
          className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3"
        >
          <span className="inline-flex items-center gap-2">
            <StarRating className="inline-flex gap-[3px] text-blush" />
            <span className="text-sm text-cream-80">
              <strong className="text-cream">{hero.ratingStrong}</strong> · {hero.ratingRest}
            </span>
          </span>
          <a
            href="#kontakt"
            className="pointer-events-auto inline-flex items-center gap-2 border-b border-cream-20 pb-1 text-sm font-semibold uppercase tracking-[0.18em] text-cream transition-colors hover:border-blush hover:text-blush"
          >
            Objednat kytici
            <span aria-hidden>→</span>
          </a>
        </div>
      </div>

      {/* Scroll cue — fades fast as the sequence begins (--cue-op) */}
      <div className="hero-fx-cue pointer-events-none absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 text-cream-65">
        <span className="text-[10px] uppercase tracking-[0.4em]">Scroll</span>
        <span className="hero-cue-line" aria-hidden />
      </div>

      {/* Closing caption — resolves near the end of the pin to hand off (--closer-op) */}
      <p className="hero-fx-closer pointer-events-none absolute inset-x-0 bottom-[14vh] px-6 text-center font-display text-[26px] italic text-cream sm:text-[34px]">
        {story.headline[0]} {story.headline[1]}
      </p>
    </div>
  );
}
