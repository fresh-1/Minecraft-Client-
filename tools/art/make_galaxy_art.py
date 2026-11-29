"""Generates the galaxy theme artwork for the launcher.

Run: python3 tools/art/make_galaxy_art.py
Needs: numpy, pillow. Output goes into launcher/app/assets/images and launcher/build.
Swap these images for your own art any time; the file names are what matter.
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2] / "launcher"
IMG = ROOT / "app" / "assets" / "images"

# Galaxy palette (deep space -> violet -> magenta -> cyan)
PALETTES = [
    [(5, 3, 20), (48, 16, 96), (140, 40, 160), (70, 140, 230)],
    [(3, 4, 18), (22, 30, 100), (90, 50, 190), (230, 90, 200)],
    [(6, 2, 16), (70, 10, 80), (190, 50, 140), (90, 200, 255)],
    [(2, 6, 20), (10, 50, 110), (60, 110, 210), (190, 120, 255)],
]


def fractal_noise(h, w, rng, octaves=6, persistence=0.55):
    out = np.zeros((h, w), np.float32)
    amp, total = 1.0, 0.0
    for o in range(octaves):
        gh, gw = max(2, h // (256 >> min(o, 7))), max(2, w // (256 >> min(o, 7)))
        grid = rng.random((gh, gw)).astype(np.float32)
        layer = np.asarray(Image.fromarray((grid * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
        out += layer * amp
        total += amp
        amp *= persistence
    return out / total


def colorize(t, palette):
    t = np.clip(t, 0, 1)
    stops = np.linspace(0, 1, len(palette))
    out = np.zeros(t.shape + (3,), np.float32)
    for c in range(3):
        out[..., c] = np.interp(t, stops, [p[c] for p in palette])
    return out


def add_stars(img, rng, count, max_r=1.6):
    h, w, _ = img.shape
    layer = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(layer)
    for _ in range(count):
        x, y = rng.integers(0, w), rng.integers(0, h)
        b = rng.random() ** 3
        r = 0.4 + b * max_r
        tint = rng.choice([(255, 255, 255), (200, 220, 255), (255, 220, 255), (220, 200, 255)])
        col = tuple(int(c * (0.35 + 0.65 * b)) for c in tint)
        d.ellipse([x - r, y - r, x + r, y + r], fill=col)
    glow = layer.filter(ImageFilter.GaussianBlur(2.5))
    s = np.asarray(layer, np.float32) + np.asarray(glow, np.float32) * 1.5
    return np.clip(img + s, 0, 255)


def background(seed, w=1920, h=1080):
    rng = np.random.default_rng(seed)
    pal = PALETTES[seed % len(PALETTES)]
    n1 = fractal_noise(h, w, rng)
    n2 = fractal_noise(h, w, rng)
    # A soft diagonal band so it reads like a galaxy arm, not flat noise.
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ang = rng.uniform(-0.6, 0.6)
    cx, cy = rng.uniform(0.3, 0.7) * w, rng.uniform(0.3, 0.7) * h
    dist = np.abs((yy - cy) * math.cos(ang) - (xx - cx) * math.sin(ang)) / h
    band = np.exp(-(dist ** 2) / 0.06)
    t = (n1 ** 2.2) * (0.35 + 0.9 * band) + 0.25 * band * n2
    t = t / t.max()
    img = colorize(t, pal)
    # Darken edges (vignette) so the UI text stays readable.
    vx, vy = (xx / w - 0.5), (yy / h - 0.5)
    img *= (1 - 0.9 * (vx ** 2 + vy ** 2))[..., None]
    img = add_stars(img, rng, 2600)
    return Image.fromarray(img.astype(np.uint8))


def planet_logo(size=512, seed=7):
    """Round logo: ringed violet planet on a starry disc."""
    rng = np.random.default_rng(seed)
    s = size
    bg = background(seed, s, s).convert("RGBA")
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).ellipse([4, 4, s - 4, s - 4], fill=255)
    logo = Image.new("RGBA", (s, s))
    logo.paste(bg, (0, 0), mask)
    d = ImageDraw.Draw(logo)
    # Planet with a vertical gradient.
    r = s * 0.24
    c = s / 2
    planet = Image.new("RGBA", (s, s))
    pd = ImageDraw.Draw(planet)
    for i in range(int(r * 2)):
        f = i / (r * 2)
        col = (int(120 + 120 * f), int(60 + 40 * f), int(230 - 60 * f), 255)
        pd.line([(c - r, c - r + i), (c + r, c - r + i)], fill=col)
    pmask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(pmask).ellipse([c - r, c - r, c + r, c + r], fill=255)
    # Ring (drawn as a tilted ellipse outline, back half then front half).
    ring = Image.new("RGBA", (s, s))
    rd = ImageDraw.Draw(ring)
    rd.ellipse([c - r * 1.9, c - r * 0.45, c + r * 1.9, c + r * 0.45], outline=(150, 220, 255, 230), width=max(3, s // 70))
    ring = ring.rotate(-18, resample=Image.BICUBIC, center=(c, c))
    logo.alpha_composite(ring)
    logo.paste(planet, (0, 0), pmask)
    front = ring.copy()
    fm = Image.new("L", (s, s), 0)
    ImageDraw.Draw(fm).rectangle([0, c, s, s], fill=255)
    logo.paste(front, (0, 0), Image.composite(front.split()[3], Image.new("L", (s, s), 0), fm))
    # Outer glow ring.
    d.ellipse([4, 4, s - 4, s - 4], outline=(190, 140, 255, 255), width=max(2, s // 100))
    return logo


def loading_ring(size=512):
    """Rotating dotted orbit used as the loading spinner."""
    img = Image.new("RGBA", (size, size))
    d = ImageDraw.Draw(img)
    c, r = size / 2, size * 0.46
    for i in range(48):
        a = i / 48 * 2 * math.pi
        k = i / 48
        rad = 2 + 6 * k
        x, y = c + r * math.cos(a), c + r * math.sin(a)
        d.ellipse([x - rad, y - rad, x + rad, y + rad], fill=(int(120 + 130 * k), int(120 + 60 * k), 255, int(60 + 195 * k)))
    return img


def main():
    bgs = IMG / "backgrounds"
    for i in range(8):
        background(i).save(bgs / f"{i}.jpg", quality=88)
    logo = planet_logo(512)
    logo.save(IMG / "SealCircle.png")
    logo.resize((256, 256), Image.LANCZOS).save(IMG / "SealCircle.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    planet_logo(512).save(IMG / "LoadingSeal.png")
    loading_ring(512).save(IMG / "LoadingText.png")
    planet_logo(1024).save(ROOT / "build" / "icon.png")
    # Tiny blurred preview shown while the real background loads.
    background(0).resize((112, 63)).filter(ImageFilter.GaussianBlur(2)).save(IMG / "backgrounds" / "preview.jpg", quality=60)
    print("art written")


if __name__ == "__main__":
    main()
