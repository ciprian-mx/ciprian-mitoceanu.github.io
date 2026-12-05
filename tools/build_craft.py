"""Build the handmade craft assets for Ciprian's String Theatre.

Writes:
  assets/img/craft/kraft.webp   tileable kraft cardboard (the desk under everything)
  assets/img/craft/grain.png    tileable paper grain, centred on mid-grey (use with background-blend-mode: overlay)
  assets/img/craft/cork.webp    tileable cork board
  assets/img/icons/*.png        the pixel icons from sprites_src.py, re-cut as paper stickers
  assets/img/cursors/*.png      crayon-and-paper cursors (1x and @2x)
  favicon.png, apple-touch-icon.png
Run:  python tools/build_craft.py   (needs numpy, pillow, scipy)
"""
import importlib.util, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'img')
os.makedirs(os.path.join(OUT, 'craft'), exist_ok=True)
spec = importlib.util.spec_from_file_location('s', os.path.join(ROOT, 'tools', 'sprites_src.py'))
S = importlib.util.module_from_spec(spec); spec.loader.exec_module(S)


def hexrgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)


def fnoise(n, beta, seed):
    """Tileable 1/f^beta noise in [0, 1]."""
    rng = np.random.default_rng(seed)
    F = np.fft.fft2(rng.standard_normal((n, n)))
    fx = np.fft.fftfreq(n)[:, None]; fy = np.fft.fftfreq(n)[None, :]
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1
    out = np.real(np.fft.ifft2(F / f ** beta))
    out -= out.min(); out /= out.max() or 1
    return out.astype(np.float32)


def fibres(n, count, seed, length=(6, 22), width=1, ss=2):
    """Tileable layer of short curved fibres (0..1)."""
    rng = np.random.default_rng(seed)
    big = Image.new('L', (n * ss, n * ss), 0); d = ImageDraw.Draw(big)
    for _ in range(count):
        x, y = rng.uniform(0, n), rng.uniform(0, n)
        a = rng.uniform(0, math.pi); L = rng.uniform(*length); bend = rng.uniform(-0.6, 0.6)
        pts = []
        for i in range(8):
            t = i / 7; ang = a + bend * (t - 0.5)
            pts.append((x + math.cos(ang) * L * (t - 0.5), y + math.sin(ang) * L * (t - 0.5)))
        val = int(rng.uniform(90, 255))
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                d.line([((px + ox) * ss, (py + oy) * ss) for px, py in pts], fill=val, width=width * ss)
    return np.asarray(big.resize((n, n), Image.LANCZOS), dtype=np.float32) / 255


def specks(n, count, seed, r=(0.4, 1.4)):
    rng = np.random.default_rng(seed)
    im = Image.new('L', (n * 2, n * 2), 0); d = ImageDraw.Draw(im)
    for _ in range(count):
        x, y, rr = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(*r)
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                cx, cy = (x + ox) * 2, (y + oy) * 2
                d.ellipse([cx - rr * 2, cy - rr * 2, cx + rr * 2, cy + rr * 2], fill=int(rng.uniform(120, 255)))
    return np.asarray(im.resize((n, n), Image.LANCZOS), dtype=np.float32) / 255


def save(arr, path, **kw):
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(path, **kw)


# ---------------- textures ----------------
def kraft():
    n = 512
    base = hexrgb('#c49a6c')
    mott = fnoise(n, 1.7, 1) - 0.5
    grain = fnoise(n, 0.6, 2) - 0.5
    fl = fibres(n, 900, 3, (8, 30)); fd = fibres(n, 700, 4, (6, 24))
    sp = specks(n, 260, 5, (0.3, 1.1))
    shade = 1 + mott * 0.16 + grain * 0.07 + fl * 0.10 - fd * 0.12 - sp * 0.22
    img = base[None, None, :] * shade[..., None]
    save(img, os.path.join(OUT, 'craft', 'kraft.webp'), quality=82, method=6)


def grain():
    n = 320
    g = 0.5 + (fnoise(n, 0.9, 11) - 0.5) * 0.10 + (fnoise(n, 0.2, 12) - 0.5) * 0.06
    g += fibres(n, 420, 13, (5, 18)) * 0.10 - fibres(n, 260, 14, (4, 14)) * 0.08 - specks(n, 90, 15, (0.3, 0.8)) * 0.16
    v = np.clip(g, 0, 1) * 255
    save(np.repeat(v[..., None], 3, axis=2), os.path.join(OUT, 'craft', 'grain.png'), optimize=True)
    # the same grain as see-through specks, for places where blend modes are not available (text-clipped letters)
    d = np.clip(g, 0, 1) - 0.5
    rgb = np.where(d[..., None] > 0, 255.0, 30.0) * np.ones((n, n, 3))
    a = np.clip(np.abs(d) * 4.2, 0, 1) * 255
    Image.fromarray(np.dstack([rgb, a]).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'craft', 'grain-a.png'), optimize=True)


def cork():
    n = 384
    base = hexrgb('#c78f57')
    blot = fnoise(n, 1.1, 21) - 0.5
    gran = specks(n, 2600, 22, (0.5, 1.8)); dark = specks(n, 900, 23, (0.4, 1.3))
    shade = 1 + blot * 0.22 + gran * 0.14 - dark * 0.30
    save(base[None, None, :] * shade[..., None], os.path.join(OUT, 'craft', 'cork.webp'), quality=80, method=6)


# ---------------- paper stickers from pixel icons ----------------
def smooth_cut(grid, pal, out=96, pad=10, seed=0, border=7):
    h, w = len(grid), len(grid[0])
    colours = sorted({c for row in grid for c in row if c != '.'})
    cls = np.zeros((h, w), np.int32)
    for y, row in enumerate(grid):
        for x, c in enumerate(row):
            cls[y, x] = 0 if c == '.' else colours.index(c) + 1
    k = 16; H, W = h * k, w * k
    big = np.kron(cls, np.ones((k, k), np.int32))
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rng = np.random.default_rng(seed)
    nx = ndimage.gaussian_filter(rng.standard_normal((H, W)), 9) * 60
    ny = ndimage.gaussian_filter(rng.standard_normal((H, W)), 9) * 60
    best = np.zeros((H, W), np.float32) - 1; lab = np.zeros((H, W), np.int32)
    for i in range(len(colours) + 1):
        m = ndimage.gaussian_filter((big == i).astype(np.float32), 5.5)
        m = ndimage.map_coordinates(m, [np.clip(yy + ny, 0, H - 1), np.clip(xx + nx, 0, W - 1)], order=1)
        upd = m > best; best[upd] = m[upd]; lab[upd] = i
    S2 = H + pad * 2 * k // 4
    canvas = np.zeros((S2, S2, 4), np.float32); off = (S2 - H) // 2
    alpha = (lab > 0).astype(np.float32)
    # the sticker's white paper margin
    marg = ndimage.binary_dilation(alpha > 0, iterations=border * k // 6)
    marg = ndimage.gaussian_filter(marg.astype(np.float32), 2.2) > 0.5
    full = np.zeros((S2, S2), np.float32); full[off:off + H, off:off + W] = marg
    shadow = ndimage.gaussian_filter(np.roll(np.roll(full, 7, 0), 5, 1), 6) * 0.38
    col = np.zeros((S2, S2, 3), np.float32)
    canvas[..., 3] = shadow; col[...] = np.array([70, 40, 20], np.float32)
    paper = np.array([255, 251, 240], np.float32)
    wm = full > 0.5
    col[wm] = paper; canvas[..., 3][wm] = 1
    inner = np.zeros((S2, S2), np.int32); inner[off:off + H, off:off + W] = lab
    edges = ndimage.morphological_gradient(inner, size=3) > 0
    for i, c in enumerate(colours):
        m = inner == i + 1
        col[m] = hexrgb(pal[c])
    ed = ndimage.binary_dilation(edges, iterations=2) & (inner > 0)
    col[ed] *= 0.82
    g = fnoise(S2, 0.8, seed + 7)
    col *= (0.94 + g * 0.1)[..., None]
    canvas[..., :3] = col
    im = Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8) if False else
                         np.dstack([np.clip(col, 0, 255), np.clip(canvas[..., 3] * 255, 0, 255)]).astype(np.uint8), 'RGBA')
    return im.resize((out, out), Image.LANCZOS)


def icons():
    names = {'resume': 'ICON_RESUME', 'tv': 'ICON_TV', 'mail': 'ICON_MAIL', 'gus': 'ICON_GUS', 'mic': 'ICON_MIC',
             'coin': 'ICON_COIN', 'chart': 'ICON_CHART', 'flask': 'ICON_FLASK', 'bell': 'ICON_BELL', 'bars': 'ICON_BARS',
             'notebook': 'ICON_NOTEBOOK', 'pot': 'ICON_POT', 'ball': 'ICON_BALL', 'speaker': 'ICON_SPEAKER',
             'control': 'ICON_CONTROL', 'film': 'ICON_FILM'}
    for i, (name, key) in enumerate(names.items()):
        smooth_cut(getattr(S, key), S.PAL, out=96, seed=40 + i).save(os.path.join(OUT, 'icons', name + '.png'), optimize=True)


# ---------------- cursors: paper and crayon ----------------
def wobble_poly(pts, amp, seed, step=6):
    rng = np.random.default_rng(seed); out = []
    for i in range(len(pts)):
        a, b = np.array(pts[i], float), np.array(pts[(i + 1) % len(pts)], float)
        L = np.linalg.norm(b - a); n = max(1, int(L / step))
        nrm = np.array([-(b - a)[1], (b - a)[0]]) / (L or 1)
        for k in range(n):
            t = k / n; out.append(tuple(a + (b - a) * t + nrm * rng.uniform(-amp, amp)))
    return out


def cursor(name, poly, fill, hot, seed, extra=None):
    ss = 8; size = 32
    im = Image.new('RGBA', (size * ss, size * ss), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    P = [(x * ss, y * ss) for x, y in wobble_poly(poly, 0.35, seed, 3)]
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).polygon([(x + 1.4 * ss, y + 1.8 * ss) for x, y in P], fill=(60, 30, 10, 110))
    im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(1.2 * ss))); d = ImageDraw.Draw(im)
    d.polygon(P, fill=fill)
    rng = np.random.default_rng(seed)
    for k in range(3):  # crayon outline: a few jittery passes
        Q = [(x + rng.uniform(-0.25, 0.25) * ss, y + rng.uniform(-0.25, 0.25) * ss) for x, y in P]
        d.line(Q + [Q[0]], fill=(43, 36, 32, 190 if k == 0 else 120), width=int(1.15 * ss), joint='curve')
    if extra: extra(d, ss)
    for s, suffix in ((size, ''), (size * 2, '@2x')):
        im.resize((s, s), Image.LANCZOS).save(os.path.join(OUT, 'cursors', name + suffix + '.png'), optimize=True)


def cursors():
    os.makedirs(os.path.join(OUT, 'cursors'), exist_ok=True)
    arrow = [(2, 2), (2, 22), (7.5, 17), (11.5, 26), (15, 24.5), (11.2, 16), (18.5, 15.5)]
    cursor('arrow', arrow, (255, 252, 242, 255), (2, 2), 1)
    hand = [(9.5, 2.2), (12.6, 2.6), (13, 12), (14.5, 11), (16.6, 11.6), (17.2, 13), (19, 12.6), (21, 13.6), (21.4, 15.4),
            (23.2, 15.2), (24.6, 16.6), (24.4, 23), (21.8, 28.6), (12.2, 28.6), (7.4, 22.4), (5, 17.6), (6.4, 16.2), (9.4, 18.4)]
    cursor('hand', hand, (247, 197, 69, 255), (11, 2), 2,
           lambda d, ss: [d.line([(x * ss, y * ss) for x, y in seg], fill=(43, 36, 32, 150), width=int(0.8 * ss)) for seg in
                          (((13.3, 12.4), (13.6, 17)), ((17.2, 13.2), (17.3, 17.4)), ((21.2, 15.4), (21.1, 18.6)))])
    grab = [(8, 11), (10.4, 9.8), (12.6, 10.6), (14.6, 9.4), (16.8, 10.2), (18.8, 9.6), (21, 10.8), (23.4, 11.4), (24.4, 13.4),
            (24.4, 21.6), (21.8, 27.6), (12.6, 27.6), (8, 22), (6.6, 15.4)]
    cursor('grab', grab, (247, 197, 69, 255), (15, 15), 3,
           lambda d, ss: [d.line([(x * ss, y * ss) for x, y in seg], fill=(43, 36, 32, 150), width=int(0.8 * ss)) for seg in
                          (((12.4, 11), (12.4, 14.6)), ((16.6, 10.6), (16.6, 14.6)), ((20.8, 11.2), (20.8, 14.8)))])
    beam = [(11, 3), (21, 3), (21, 5.2), (17.4, 5.6), (17.4, 26.4), (21, 26.8), (21, 29), (11, 29), (11, 26.8), (14.6, 26.4),
            (14.6, 5.6), (11, 5.2)]
    cursor('text', beam, (43, 36, 32, 255), (16, 16), 4)
    seed = [(16, 3), (21.4, 9), (22.6, 18), (19.2, 26.6), (16, 28.6), (12.8, 26.6), (9.4, 18), (10.6, 9)]
    cursor('seed', seed, (64, 58, 52, 255), (16, 16), 5,
           lambda d, ss: [d.line([(x * ss, y * ss) for x, y in seg], fill=(236, 230, 214, 230), width=int(1.4 * ss)) for seg in
                          (((16, 6), (16, 25)), ((12.5, 10), (12.2, 22)), ((19.5, 10), (19.8, 22)))])


# ---------------- favicon: a paper C with a googly eye ----------------
def favicon():
    ss = 8; n = 64
    im = Image.new('RGBA', (n * ss, n * ss), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    sq = wobble_poly([(4, 4), (60, 4), (60, 60), (4, 60)], 0.8, 9, 5)
    d.polygon([(x * ss, y * ss) for x, y in sq], fill=(214, 64, 56, 255))
    ring = []
    for i in range(48):
        a = math.radians(40 + i * (280 / 47)); ring.append((32 + math.cos(a) * 22, 33 + math.sin(a) * 22))
    for i in range(48):
        a = math.radians(320 - i * (280 / 47)); ring.append((32 + math.cos(a) * 11.5, 33 + math.sin(a) * 11.5))
    sh = [(x * ss + 2 * ss, y * ss + 2.6 * ss) for x, y in wobble_poly(ring, 0.5, 10, 4)]
    shadow = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(shadow).polygon(sh, fill=(70, 20, 15, 120))
    im = Image.alpha_composite(im, shadow.filter(ImageFilter.GaussianBlur(1.6 * ss))); d = ImageDraw.Draw(im)
    d.polygon([(x * ss, y * ss) for x, y in wobble_poly(ring, 0.5, 10, 4)], fill=(247, 197, 69, 255))
    ex, ey, er = 47 * ss, 15 * ss, 9 * ss
    d.ellipse([ex - er, ey - er, ex + er, ey + er], fill=(255, 255, 255, 255), outline=(43, 36, 32, 255), width=int(1.4 * ss))
    pr = 4.6 * ss; px, py = ex - 1.4 * ss, ey + 3.4 * ss
    d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=(30, 26, 24, 255))
    d.ellipse([ex - 5 * ss, ey - 6 * ss, ex - 2 * ss, ey - 3.6 * ss], fill=(255, 255, 255, 220))
    im.resize((64, 64), Image.LANCZOS).save(os.path.join(ROOT, 'favicon.png'), optimize=True)
    touch = Image.new('RGBA', (180, 180), (196, 154, 108, 255))
    touch.alpha_composite(im.resize((150, 150), Image.LANCZOS), (15, 15))
    touch.convert('RGB').save(os.path.join(ROOT, 'apple-touch-icon.png'), optimize=True)


if __name__ == '__main__':
    kraft(); grain(); cork(); icons(); cursors(); favicon()
    print('craft assets built')
