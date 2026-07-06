#!/usr/bin/env python3
"""
Extract the scroll-driven hero frame sequence from `flower - video.mp4`.

Renders two WebP sets into public/hero/ plus a poster (pixel-identical to desktop frame 000)
and a manifest.json. Uses OpenCV (no ffmpeg dependency): `pip install opencv-python`.

Run from the project root:  python3 scripts/extract-frames.py

If you change DESKTOP/MOBILE counts here, update src/components/hero/manifest.ts to match.
"""
import cv2, numpy as np, os, json

SRC = "fina_flower_video_gwr_video_mvp.mp4"
OUT = "public/hero"
DESKTOP = dict(name="desktop", count=84, width=720, quality=78)
MOBILE = dict(name="mobile", count=60, width=450, quality=78)


def main():
    cap = cv2.VideoCapture(SRC)
    N = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    srcW = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    srcH = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    def read(i):
        cap.set(cv2.CAP_PROP_POS_FRAMES, i)
        ok, fr = cap.read()
        return fr

    # Sample the studio background colour so the canvas can fill its letterbox seamlessly.
    cols = []
    for i in (0, N // 2, N - 1):
        fr = read(i)
        for (y, x) in [(10, 10), (10, srcW - 40), (srcH // 2, 10), (srcH // 2, srcW - 40)]:
            cols.append(fr[y : y + 20, x : x + 20].reshape(-1, 3).mean(0))
    bgr = np.mean(cols, 0)
    bg = "#%02x%02x%02x" % (int(bgr[2]), int(bgr[1]), int(bgr[0]))

    def export(spec):
        H = int(round(spec["width"] * srcH / srcW))
        d = f"{OUT}/{spec['name']}"
        os.makedirs(d, exist_ok=True)
        for f in os.listdir(d):
            if f.endswith(".webp"):
                os.remove(os.path.join(d, f))
        idxs = [int(round(x)) for x in np.linspace(0, N - 1, spec["count"])]
        total = 0
        for j, si in enumerate(idxs):
            r = cv2.resize(read(si), (spec["width"], H), interpolation=cv2.INTER_AREA)
            p = f"{d}/{j:03d}.webp"
            cv2.imwrite(p, r, [cv2.IMWRITE_WEBP_QUALITY, spec["quality"]])
            total += os.path.getsize(p)
        print(f"{spec['name']}: {spec['count']} frames {spec['width']}x{H} -> {total/1e6:.2f}MB")
        return {"count": spec["count"], "width": spec["width"], "height": H,
                "pattern": f"/hero/{spec['name']}/{{i}}.webp"}

    manifest = {"bg": bg, "src": {"width": srcW, "height": srcH}}
    manifest["desktop"] = export(DESKTOP)
    manifest["mobile"] = export(MOBILE)

    H = int(round(720 * srcH / srcW))
    cv2.imwrite(f"{OUT}/poster.webp",
                cv2.resize(read(0), (720, H), interpolation=cv2.INTER_AREA),
                [cv2.IMWRITE_WEBP_QUALITY, 82])

    with open(f"{OUT}/manifest.json", "w") as f:
        json.dump(manifest, f, indent=2)
    cap.release()
    print("bg =", bg)


if __name__ == "__main__":
    main()
