// Hero frame-sequence manifest.
// Frames are pre-rendered from `flower - video.mp4` by scripts/extract-frames.py into
// public/hero/{desktop,mobile}/NNN.webp. Keep the counts here in sync with that script.
// The studio background of the source clip is a warm terracotta (#7f4e38) — the canvas fills
// its letterbox with this exact color so the bouquet floats in a seamless field.

export type SequenceSet = "desktop" | "mobile";

export interface SequenceSpec {
  count: number;
  width: number;
  height: number;
  dir: string;
}

export const HERO_BG = "#713e28";

export const SEQUENCE: Record<SequenceSet, SequenceSpec> = {
  desktop: { count: 84, width: 720, height: 1280, dir: "/hero/desktop" },
  mobile: { count: 60, width: 450, height: 800, dir: "/hero/mobile" },
};

// Bump when frames are regenerated so browsers can't serve stale cached WebPs.
export const ASSET_VERSION = 3;

export const POSTER = `/hero/poster.webp?v=${ASSET_VERSION}`;

// Native aspect ratio of every frame (portrait 9:16).
export const FRAME_ASPECT = SEQUENCE.desktop.width / SEQUENCE.desktop.height;

/** Zero-padded, cache-busted frame URL, e.g. "/hero/desktop/003.webp?v=1" */
export function framePath(set: SequenceSet, i: number): string {
  return `${SEQUENCE[set].dir}/${String(i).padStart(3, "0")}.webp?v=${ASSET_VERSION}`;
}
