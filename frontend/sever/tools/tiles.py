"""Draws tiles.webp: every repeating surface of the new places, 512 px each.

Run: python3 tools/tiles.py   (numpy, Pillow)
Everything is drawn here or cut from our own atlas.webp, nothing is downloaded.
"""
import os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(HERE)
N = 512
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)


# ---------- noise, all of it wraps around ----------
def fbm(beta, seed, ax=1.0, ay=1.0):
    r = np.random.default_rng(seed)
    f = np.fft.fft2(r.standard_normal((N, N)))
    fy, fx = np.fft.fftfreq(N)[:, None] * N * ay, np.fft.fftfreq(N)[None] * N * ax
    k = np.sqrt(fx * fx + fy * fy)
    k[0, 0] = 1
    f /= k ** (beta / 2)
    f[0, 0] = 0
    v = np.real(np.fft.ifft2(f))
    lo, hi = np.percentile(v, [0.5, 99.5])
    return np.clip((v - lo) / (hi - lo), 0, 1).astype(np.float32)


def rank(v):
    """Evens the values out, so a threshold is the covered share."""
    o = np.empty(v.size, np.float32)
    o[np.argsort(v, axis=None)] = np.linspace(0, 1, v.size, dtype=np.float32)
    return o.reshape(v.shape)


def blur(v, r):
    fy, fx = np.fft.fftfreq(N)[:, None], np.fft.fftfreq(N)[None]
    g = np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy))
    if v.ndim == 3:
        return np.stack([np.real(np.fft.ifft2(np.fft.fft2(v[..., i]) * g)) for i in range(v.shape[2])], -1).astype(np.float32)
    return np.real(np.fft.ifft2(np.fft.fft2(v) * g)).astype(np.float32)


def worley(n, seed, wx=0, wy=0):
    r = np.random.default_rng(seed)
    p = r.random((n, 2)) * N
    a = np.full((N, N), 1e9, np.float32)
    b = a.copy()
    who = np.zeros((N, N), np.int32)
    X, Y = (xx + wx) % N, (yy + wy) % N
    for i, (px, py) in enumerate(p):
        dx, dy = np.abs(X - px), np.abs(Y - py)
        dx, dy = np.minimum(dx, N - dx), np.minimum(dy, N - dy)
        d = np.sqrt(dx * dx + dy * dy)
        near = d < a
        b = np.where(near, a, np.minimum(b, d))
        who[near] = i
        a = np.where(near, d, a)
    return a, b, who


def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    t = t[..., None] if np.ndim(t) == 2 and (np.ndim(a) == 3 or np.ndim(b) == 3) else t
    return a * (1 - t) + b * t


def rgb(*c):
    return np.array(c, np.float32) / 255 * np.ones((N, N, 3), np.float32)


def relief(h, k):
    """Light from the upper left baked into the colour."""
    return 1 + k * ((np.roll(h, 1, 1) - np.roll(h, -1, 1)) + (np.roll(h, 1, 0) - np.roll(h, -1, 0)))


def cracks(n, seed, width=1.2, keep=0.5):
    wx, wy = (fbm(3, seed + 1) - 0.5) * 60, (fbm(3, seed + 2) - 0.5) * 60
    a, b, _ = worley(n, seed, wx, wy)
    line = 1 - step(0, width, (b - a) * (0.6 + fbm(2, seed + 3)))
    return line * step(1 - keep - 0.12, 1 - keep + 0.12, rank(fbm(3, seed + 4)))


# ---------- pieces of our own photo atlas ----------
atlas = Image.open(os.path.join(ART, "atlas.webp")).convert("RGB")
Q = 627


def quad(i, j):
    return np.asarray(atlas.crop((i * Q + 6, j * Q + 6, (i + 1) * Q - 6, (j + 1) * Q - 6)), np.float32) / 255


BARK, ROCK, WOOD, CANVAS = quad(0, 0), quad(1, 0), quad(0, 1), quad(1, 1)
FINE = np.asarray(Image.fromarray((WOOD * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(26)), np.float32) / 255


def strip(w, h, r, flat=0.75, knots=0.06):
    """A piece of board, grain along y, with the large blotches evened out."""
    H, W = WOOD.shape[:2]
    for _ in range(40):
        x, y = r.integers(0, W - w), r.integers(0, max(1, H - h))
        # Knots look odd on every board, so most cuts avoid them.
        knot = (abs(x + w / 2 - 158) < w / 2 + 50 and y < 480 and y + h > 330) or (abs(x + w / 2 - 480) < w / 2 + 30 and y < 140)
        if not knot or r.random() < knots:
            break
    p = WOOD[y:y + h, x:x + w]
    p = p / (FINE[y:y + h, x:x + w] * flat + FINE.mean((0, 1)) * (1 - flat))
    if p.shape[0] < h:
        p = np.concatenate([p, p[::-1]], 0)[:h]
    return p[:, ::-1] if r.random() < 0.5 else p


def boards(width, lengths, seed, gap=2.2, tone=0.16, contrast=0.8, soft=0.35):
    """Boards along x, staggered. Returns grain, height and who is who."""
    r = np.random.default_rng(seed)
    out, h, who = np.ones((N, N, 3), np.float32), np.ones((N, N), np.float32), np.zeros((N, N), np.int32)
    n = 0
    for row in range(N // width):
        x = int(r.integers(0, N))
        cuts, left = [], N
        while left > 0:
            l = int(r.integers(*lengths))
            if left - l < lengths[0] * 0.6:
                l = left
            cuts.append(l)
            left -= l
        for l in cuts:
            p = 1 + (np.transpose(strip(width, l, r), (1, 0, 2)) - 1) * contrast
            p = p * (1 - tone + 2 * tone * r.random()) * (1 + (r.random(3) - 0.5) * 0.05)
            cols = (np.arange(l) + x) % N
            out[row * width:(row + 1) * width, cols] = p
            e = np.minimum(np.minimum(np.arange(width), width - 1 - np.arange(width))[:, None], np.minimum(np.arange(l), l - 1 - np.arange(l))[None]).astype(np.float32)
            h[row * width:(row + 1) * width, cols] = step(-soft, gap, e)
            who[row * width:(row + 1) * width, cols] = n
            n += 1
            x += l
    return out, h, who


L = {}  # name: picture


def layer(name):
    def deco(f):
        v = f()
        L[name] = np.clip(v if v.ndim == 3 else np.repeat(v[..., None], 3, 2), 0, 1)
    return deco


@layer("plain")
def _():
    return 0.955 + 0.045 * fbm(1.2, 1) - 0.05 * step(0.7, 1, fbm(2.6, 2))


@layer("bark")
def _():
    return np.asarray(Image.fromarray((BARK * 255).astype("uint8")).resize((N, N), Image.LANCZOS), np.float32) / 255


@layer("rock")
def _():
    return np.asarray(Image.fromarray((ROCK * 255).astype("uint8")).resize((N, N), Image.LANCZOS), np.float32) / 255


@layer("wood")
def _():
    return np.asarray(Image.fromarray((WOOD * 255).astype("uint8")).resize((N, N), Image.LANCZOS), np.float32) / 255


@layer("canvas")
def _():
    return np.asarray(Image.fromarray((CANVAS * 255).astype("uint8")).resize((N, N), Image.LANCZOS), np.float32) / 255


@layer("metal")
def _():
    v = rgb(214, 219, 222) * (0.93 + 0.1 * fbm(2.4, 11))[..., None]
    v *= (1 - 0.12 * step(0.55, 1, fbm(2.2, 12, 0.12, 1)))[..., None]
    scr = step(0.985, 1, fbm(0.4, 13, 0.05, 1)) * 0.25
    v = mix(v, rgb(150, 156, 160), scr)
    rust = step(0.9, 0.965, rank(fbm(2.6, 14) + 0.25 * fbm(1, 15)))
    halo = step(0.8, 0.96, rank(fbm(2.6, 14) + 0.25 * fbm(1, 15)))
    v = mix(v, rgb(170, 128, 96), halo * 0.35)
    return mix(v, mix(rgb(112, 62, 38), rgb(150, 88, 50), fbm(1.4, 16)), rust * 0.92)


@layer("brick")
def _():
    cols, rows, r = 8, 16, np.random.default_rng(21)
    wx, wy = (fbm(2, 22) - 0.5) * 4, (fbm(2, 23) - 0.5) * 4
    Y = (yy + wy) % N
    row = (Y // (N / rows)).astype(int)
    X = (xx + wx + (row % 2) * N / cols / 2) % N
    col = (X // (N / cols)).astype(int)
    u, v = X % (N / cols), Y % (N / rows)
    e = np.minimum(np.minimum(u, N / cols - u), np.minimum(v, N / rows - v))
    h = step(1.6, 4.6, e + (fbm(1.4, 24) - 0.5) * 2)
    tone = r.random((rows, cols, 3)).astype(np.float32)[row, col]
    base = mix(rgb(168, 92, 70), rgb(196, 122, 92), tone[..., 0])
    base = mix(base, rgb(120, 70, 60), step(0.8, 0.95, tone[..., 1]) * 0.8)
    base = mix(base, rgb(214, 160, 128), step(0.86, 1, tone[..., 2]) * 0.6)
    base = mix(base, np.repeat(base.mean(2, keepdims=True), 3, 2), 0.18 * np.ones((N, N), np.float32))
    base *= (0.78 + 0.36 * fbm(1.1, 25))[..., None]
    mortar = rgb(150, 140, 132) * (0.8 + 0.3 * fbm(1.2, 26))[..., None]
    out = mix(mortar, base, h) * relief(blur(h, 1.1), 0.35)[..., None]
    return out * (1 - 0.22 * step(0.5, 1, fbm(2.8, 27)))[..., None]


@layer("plaster")
def _():
    v = rgb(232, 226, 214) * (0.9 + 0.12 * fbm(2.2, 31))[..., None]
    v *= (0.965 + 0.06 * fbm(0.6, 32))[..., None]
    run = step(0.45, 1, fbm(2.4, 33, 0.09, 1))
    v = mix(v, rgb(150, 138, 118), run * 0.26)
    # Where the coat has come off, bricks look through.
    area = rank(fbm(3.2, 34) + 0.12 * fbm(1.4, 35))
    hole, edge = step(0.955, 0.965, area), step(0.93, 0.956, area)
    v = mix(v, rgb(196, 182, 160), edge * 0.7)
    v = mix(v, L["brick"] * 0.86, hole)
    c = cracks(11, 36, 1.5, 0.4) * (1 - hole)
    v = mix(v, rgb(96, 86, 76), c * 0.75)
    return v * relief(blur(1 - hole, 1.3), 0.3)[..., None]


@layer("siding")
def _():
    g, _, who = boards(32, (260, 480), 41, tone=0.05, contrast=0.85)
    v = (yy % 32) / 32
    paint = rgb(238, 236, 228) * (0.94 + 0.08 * fbm(2, 42))[..., None] * (0.55 + 0.45 * g.mean(2))[..., None]
    raw = rgb(150, 122, 96) * g
    peel = step(0.86, 0.9, rank(fbm(2.2, 43, 0.35, 1) + 0.3 * fbm(0.8, 44, 0.3, 1)))
    out = mix(paint, raw, peel)
    # Every board overlaps the next one: shadow above, bright lower edge.
    out *= (0.6 + 0.4 * step(0, 0.16, v))[..., None] * (1 + 0.1 * step(0.8, 0.93, v))[..., None] * (1 - 0.35 * step(0.955, 1, v))[..., None]
    grime = step(0.5, 1, fbm(2.4, 45, 0.12, 1))
    return mix(out, rgb(120, 112, 96), grime * 0.2)


@layer("plank")
def _():
    g, h, who = boards(64, (512, 513), 51, gap=3.4, tone=0.13, contrast=1.05)
    g, h = np.transpose(g, (1, 0, 2)), h.T
    v = rgb(214, 208, 200) * g
    v *= (0.86 + 0.2 * fbm(2.2, 52, 0.15, 1))[..., None]
    r = np.random.default_rng(53)
    im = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(im)
    for i in range(8):
        for y in (26, 30, 280, 284):
            for dx in (16, 46):
                d.ellipse([i * 64 + dx - 2, y - 2 + r.integers(-2, 3), i * 64 + dx + 2, y + 2], fill=255)
    nail = np.asarray(im, np.float32) / 255
    v = mix(v, rgb(60, 52, 48), nail * 0.8)
    v = mix(v, rgb(120, 78, 52), blur(np.roll(nail, 5, 0), 3) * 1.4)
    return v * (0.12 + 0.88 * h)[..., None]


@layer("floor")
def _():
    g, h, who = boards(32, (150, 330), 61, gap=1.7, tone=0.15, contrast=0.62)
    r = np.random.default_rng(62)
    hue = r.random(who.max() + 1).astype(np.float32)[who]
    v = mix(rgb(176, 122, 76), rgb(206, 156, 104), hue) * g
    v *= (0.86 + 0.18 * fbm(2.4, 63))[..., None]
    worn = step(0.6, 0.95, fbm(2.4, 64, 0.4, 1))
    v = mix(v, rgb(170, 144, 116), worn * 0.28)
    return v * (0.3 + 0.7 * h)[..., None]


@layer("grain")
def _():
    r = np.random.default_rng(71)
    out = np.zeros((N, N, 3), np.float32)
    for i in range(4):
        out[:, i * 128:(i + 1) * 128] = 1 + (np.concatenate([p := strip(128, 256, r, flat=0.9, knots=0), p[::-1]], 0) - 1) * 0.6
    out = mix(out, blur(out, 5), step(6, 0, np.abs((xx + 64) % 128 - 64)) * 0.7)
    return rgb(226, 214, 200) * out * (0.95 + 0.08 * fbm(2.2, 72))[..., None]


@layer("shingle")
def _():
    r = np.random.default_rng(81)
    v, H = np.zeros((N, N, 3), np.float32), 32
    h = np.zeros((N, N), np.float32)
    noise, wood = fbm(0.9, 82), None
    for row in range(16):
        x = int(r.integers(0, N))
        left = N
        while left > 0:
            w = int(r.integers(26, 52))
            if left - w < 22:
                w = left
            c = (np.arange(w) + x) % N
            low = int(r.integers(0, 4))
            t = 0.72 + 0.3 * r.random()
            p = np.transpose(strip(w, H, r), (0, 1, 2))
            v[row * H:(row + 1) * H, c] = (1 + (p - 1) * 0.8) * t * (1 + (r.random(3) - 0.5) * 0.06)
            e = np.minimum(np.arange(w), w - 1 - np.arange(w))[None].astype(np.float32)
            y = np.arange(H)[:, None].astype(np.float32)
            h[row * H:(row + 1) * H, c] = step(-0.5, 1.8, e) * step(0, 2.6, H - low - y) * (0.62 + 0.38 * step(0, 11, y))
            x += w
            left -= w
    v = rgb(208, 204, 200) * v * (0.75 + 0.4 * noise)[..., None] * (0.16 + 0.84 * h)[..., None]
    moss = step(0.86, 0.95, rank(fbm(2.4, 83) + 0.2 * noise))
    return mix(v, rgb(112, 124, 66) * (0.6 + 0.6 * noise)[..., None] * (0.4 + 0.6 * h)[..., None], moss * 0.75)


@layer("claytile")
def _():
    cols, rows, r = 16, 12, np.random.default_rng(91)
    W, H = N / cols, N / rows
    row = (yy // H).astype(int)
    col = (xx // W).astype(int)
    u, v = (xx % W) / W, (yy % H) / H
    wave = 0.5 + 0.5 * np.sin(u * 2 * np.pi)
    t = r.random((rows, cols, 2)).astype(np.float32)[row, col]
    c = mix(rgb(178, 92, 60), rgb(214, 128, 86), t[..., 0])
    c = mix(c, rgb(140, 84, 66), step(0.78, 0.95, t[..., 1]) * 0.8)
    out = c * (0.5 + 0.62 * wave)[..., None] * (0.45 + 0.55 * step(0, 0.2, v))[..., None] * (1 + 0.14 * step(0.8, 0.95, v))[..., None]
    n = fbm(1.3, 92)
    out *= (0.82 + 0.3 * n)[..., None]
    moss = step(0.88, 0.96, rank(fbm(2.6, 93) + 0.2 * n))
    return mix(out, rgb(104, 112, 62) * (0.5 + 0.8 * wave * n)[..., None], moss * 0.8)


@layer("sheet")
def _():
    w = 0.5 + 0.5 * np.sin(xx / 32 * 2 * np.pi)
    v = rgb(206, 210, 212) * (0.62 + 0.46 * w ** 0.8)[..., None] * (0.9 + 0.14 * fbm(2.2, 101))[..., None]
    streak = rank(fbm(2.4, 102, 0.1, 1) + 0.35 * fbm(2.6, 103))
    rust, light = step(0.84, 0.95, streak), step(0.62, 0.95, streak)
    v = mix(v, rgb(176, 132, 100) * (0.7 + 0.4 * w)[..., None], light * 0.4)
    v = mix(v, mix(rgb(120, 66, 40), rgb(158, 92, 54), fbm(1.2, 104)) * (0.6 + 0.5 * w)[..., None], rust * 0.85)
    for y in (6, 262):
        for i in range(16):
            d = np.hypot((xx - (i * 32 + 8)), yy - y)
            v = mix(v, rgb(90, 82, 78), step(3.4, 2.2, d))
    return v * (1 - 0.45 * step(2.2, 0, np.abs(yy - 250)))[..., None]


@layer("concrete")
def _():
    v = rgb(186, 184, 178) * (0.82 + 0.24 * fbm(2.4, 111))[..., None] * (0.95 + 0.09 * fbm(0.5, 112))[..., None]
    run = step(0.5, 1, fbm(2.4, 113, 0.08, 1))
    v = mix(v, rgb(110, 106, 98), run * 0.32)
    pores = step(0.975, 0.995, rank(fbm(0.2, 114)))
    v = mix(v, rgb(96, 94, 90), blur(pores, 0.8) * 0.9)
    return mix(v, rgb(80, 77, 72), cracks(9, 115, 1.4, 0.45) * 0.8)


@layer("tile")
def _():
    n, r = 8, np.random.default_rng(121)
    W = N / n
    i, j = (xx // W).astype(int), (yy // W).astype(int)
    u, v = xx % W, yy % W
    e = np.minimum(np.minimum(u, W - u), np.minimum(v, W - v))
    h = step(1.2, 3.6, e)
    t = r.random((n, n, 2)).astype(np.float32)[j, i]
    c = rgb(236, 238, 234) * (0.92 + 0.09 * t[..., 0])[..., None] * (1.02 - 0.07 * (u + v) / (2 * W))[..., None]
    c = mix(c, rgb(150, 140, 122), step(0.6, 1, fbm(2.4, 122)) * 0.22)
    line = cracks(26, 123, 1.3, 0.32)
    c = mix(c, rgb(110, 104, 96), line * 0.65)
    grout = rgb(140, 134, 122) * (0.7 + 0.4 * fbm(1.5, 124))[..., None]
    gone = (t[..., 1] > 0.965)
    c = np.where(gone[..., None], rgb(150, 142, 130) * (0.6 + 0.5 * fbm(1.4, 125))[..., None], c)
    return mix(grout, c, h) * relief(blur(h, 1), 0.12)[..., None]


@layer("checker")
def _():
    n, r = 8, np.random.default_rng(131)
    W = N / n
    i, j = (xx // W).astype(int), (yy // W).astype(int)
    u, v = xx % W, yy % W
    h = step(0.4, 1.8, np.minimum(np.minimum(u, W - u), np.minimum(v, W - v)))
    t = r.random((n, n)).astype(np.float32)[j, i]
    c = np.where(((i + j) % 2 == 0)[..., None], rgb(232, 226, 208), rgb(96, 88, 84)) * (0.9 + 0.12 * t)[..., None]
    c = mix(c, rgb(150, 138, 118), step(0.45, 1, fbm(2.4, 132)) * 0.35)
    scuff = step(0.975, 1, fbm(0.5, 133, 0.06, 1)) * 0.4
    c = mix(c, rgb(180, 172, 156), scuff)
    c = mix(c, rgb(70, 64, 58), cracks(18, 134, 1.2, 0.25) * 0.8)
    return c * (0.45 + 0.55 * h)[..., None]


@layer("terrazzo")
def _():
    a, b, who = worley(1500, 141)
    r = np.random.default_rng(142)
    pal = np.array([[206, 198, 182], [232, 226, 212], [150, 142, 130], [178, 128, 104], [116, 124, 122], [222, 206, 176]], np.float32) / 255
    chip = pal[r.integers(0, 6, 1500)][who]
    size = r.random(1500).astype(np.float32)[who] * 5 + 1.5
    v = mix(rgb(196, 190, 176), chip, step(0.8, -0.8, a - size))
    v *= (0.9 + 0.14 * fbm(2.4, 143))[..., None]
    line = step(2.4, 1, np.minimum(xx % 256, 256 - xx % 256)) + step(2.4, 1, np.minimum(yy % 256, 256 - yy % 256))
    v = mix(v, rgb(132, 118, 88), np.clip(line, 0, 1) * 0.8)
    v = mix(v, rgb(140, 130, 112), step(0.6, 1, fbm(2.6, 144)) * 0.3)
    return mix(v, rgb(90, 84, 76), cracks(8, 145, 1.3, 0.35) * 0.7)


def worn_paper(v, seed):
    v = v * (0.92 + 0.1 * fbm(2.2, seed))[..., None]
    v = mix(v, rgb(156, 132, 92), step(0.6, 1, fbm(2.8, seed + 1)) * 0.32)
    area = rank(fbm(3, seed + 2, 1, 0.45) + 0.05 * fbm(1, seed + 3))
    v = mix(v, rgb(246, 240, 226), step(0.945, 0.952, area))
    return mix(v, rgb(176, 166, 150) * (0.85 + 0.2 * fbm(1.4, seed + 4))[..., None], step(0.956, 0.962, area))


@layer("stripes")
def _():
    v = np.where(((xx // 32) % 2 == 0)[..., None], rgb(238, 230, 212), rgb(206, 194, 172))
    line = step(1.6, 0.6, np.abs(xx % 32 - 16)) * ((xx // 32) % 2 == 0)
    v = mix(v, rgb(186, 168, 138), line * 0.7)
    im = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(im)
    for i in range(8):
        for j in range(8):
            cx, cy = i * 64 + 48, j * 64 + (32 if i % 2 else 0)
            for q in (0, N):
                for a in range(5):
                    x, y = cx + np.cos(a * 1.257 - 1.57) * 6, cy + q + np.sin(a * 1.257 - 1.57) * 6
                    d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=255)
                d.line([cx, cy + q + 8, cx - 2, cy + q + 22], fill=200, width=2)
    v = mix(v, rgb(150, 120, 92), blur(np.asarray(im, np.float32) / 255, 0.7) * 0.75)
    return worn_paper(v, 151)


@layer("damask")
def _():
    # One ornament, mirrored and shifted by half: a classic wallpaper.
    W, H = 128, 256
    r = np.random.default_rng(161)
    im = Image.new("L", (W * 4, H * 4), 0)
    d = ImageDraw.Draw(im)

    def leaf(x, y, a, l, w):
        pts = [(x + np.cos(a) * l * t - np.sin(a) * w * np.sin(np.pi * t) * s, y + np.sin(a) * l * t + np.cos(a) * w * np.sin(np.pi * t) * s) for s, ts in ((1, np.linspace(0, 1, 14)), (-1, np.linspace(1, 0, 14))) for t in ts]
        for m in (False, True):
            d.polygon([((W * 4 - px) if m else px, py) for px, py in pts], fill=255)
    cx = W * 2
    for y, a, l, w in ((520, -1.57, 300, 58), (560, -0.9, 250, 34), (640, -0.35, 220, 34), (700, 0.25, 190, 28), (420, -0.6, 170, 26), (330, -1.0, 150, 22), (760, 0.9, 170, 24), (800, 1.57, 180, 30), (250, -1.57, 180, 26)):
        leaf(cx, y, a, l, w)
    for k in range(14):
        a = k / 14 * 6.283
        d.ellipse([cx + np.cos(a) * 214 - 9, 540 + np.sin(a) * 380 - 9, cx + np.cos(a) * 214 + 9, 540 + np.sin(a) * 380 + 9], fill=230)
    m = np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255
    t = np.tile(m, (2, 4))
    t = np.maximum(t, np.roll(np.roll(t, 64, 1), 128, 0))
    v = mix(rgb(214, 206, 190), rgb(246, 240, 226), t * 0.85)
    return worn_paper(v, 162)


@layer("fabric")
def _():
    w = 0.5 + 0.25 * np.sin(xx * np.pi / 2) * np.sign(np.sin(yy * np.pi / 4 + 0.1)) + 0.25 * np.sin(yy * np.pi / 2)
    v = 0.8 + 0.12 * w + 0.12 * fbm(1.6, 171) - 0.12 * step(0.6, 1, fbm(2.8, 172))
    return rgb(240, 238, 232) * v[..., None]


@layer("rug")
def _():
    r = np.random.default_rng(181)
    S = 4
    im = Image.new("RGB", (N, N), (112, 34, 32))
    d = ImageDraw.Draw(im)
    navy, cream, gold, red, green = (30, 40, 66), (222, 204, 168), (190, 140, 70), (146, 44, 38), (70, 86, 66)
    for i, (c, w) in enumerate(((cream, 10), (navy, 44), (gold, 6), (red, 26), (cream, 5), (navy, 7))):
        o = [0, 10, 54, 60, 86, 91][i]
        d.rectangle([o, o, N - 1 - o, N - 1 - o], fill=c)
    d.rectangle([98, 98, N - 99, N - 99], fill=(128, 38, 34))

    def flower(x, y, s, a, b, n=8):
        for k in range(n):
            t = k / n * 6.283
            px, py = x + np.cos(t) * s * 0.62, y + np.sin(t) * s * 0.62
            d.ellipse([px - s * 0.34, py - s * 0.34, px + s * 0.34, py + s * 0.34], fill=a)
        d.ellipse([x - s * 0.36, y - s * 0.36, x + s * 0.36, y + s * 0.36], fill=b)
    for k in range(10):
        p = 32 + k * 49.7
        for x, y in ((p, 32), (p, N - 32), (32, p), (N - 32, p)):
            flower(x, y, 15, cream if k % 2 else gold, red)
    for k in range(18):
        p = 73 + k * 21.5
        for x, y in ((p, 73), (p, N - 73), (73, p), (N - 73, p)):
            d.polygon([(x, y - 8), (x + 8, y), (x, y + 8), (x - 8, y)], fill=gold if k % 2 else cream)
    c = N / 2
    for rad, col in ((120, navy), (108, gold), (102, (120, 36, 34)), (70, cream), (62, navy), (36, gold), (28, red)):
        d.polygon([(c + np.cos(t) * rad * (1 + 0.1 * np.cos(8 * t)), c + np.sin(t) * rad * (1 + 0.1 * np.cos(8 * t))) for t in np.linspace(0, 6.283, 90)], fill=col)
    for k in range(8):
        t = k / 8 * 6.283
        flower(c + np.cos(t) * 86, c + np.sin(t) * 86, 12, cream, navy, 6)
    for sx in (-1, 1):
        for sy in (-1, 1):
            flower(c + sx * 126, c + sy * 126, 24, gold, navy)
            for k in range(6):
                t = k * 1.05
                flower(c + sx * 126 + np.cos(t) * 32, c + sy * 126 + np.sin(t) * 32, 8, cream, green, 5)
    for k in range(4):
        t = k * 1.571
        flower(c + np.cos(t) * 148, c + np.sin(t) * 148, 18, cream, green)
    v = np.asarray(im.filter(ImageFilter.GaussianBlur(0.7)), np.float32) / 255
    weave = 0.86 + 0.14 * np.sin(xx * np.pi / 2) * np.sin(yy * np.pi / 2)
    v = v * (weave * (0.82 + 0.26 * fbm(1.6, 182)))[..., None]
    return mix(v, rgb(140, 120, 98), step(0.62, 1, fbm(2.6, 183)) * 0.35)


@layer("paving")
def _():
    n, r = 4, np.random.default_rng(191)
    W = N / n
    row = (yy // W).astype(int)
    X = (xx + (row % 2) * W / 2) % N
    i = (X // W).astype(int)
    u, v = X % W, yy % W
    e = np.minimum(np.minimum(u, W - u), np.minimum(v, W - v)) + (fbm(1.6, 192) - 0.5) * 4
    h = step(1.5, 4.4, e)
    t = r.random((n, n)).astype(np.float32)[row, i]
    c = rgb(184, 178, 170) * (0.84 + 0.2 * t)[..., None] * (0.84 + 0.26 * fbm(1.2, 193))[..., None]
    c = mix(c, rgb(120, 114, 106), step(0.5, 1, fbm(2.4, 194)) * 0.4)
    c = mix(c, rgb(70, 66, 60), cracks(16, 195, 1.8, 0.45) * 0.85)
    joint = mix(rgb(70, 66, 58), rgb(88, 98, 52), step(0.4, 0.7, fbm(1.6, 196)))
    return mix(joint, c, h) * relief(blur(h, 1.2), 0.22)[..., None]


@layer("asphalt")
def _():
    v = 0.36 + 0.1 * fbm(0.35, 201) + 0.1 * fbm(2.2, 202)
    a, b, who = worley(2200, 203)
    r = np.random.default_rng(204)
    stone = r.random(2200).astype(np.float32)[who]
    v += step(2.4, 0.8, a) * (stone - 0.35) * 0.26
    c = cracks(9, 205, 2, 0.6)
    fine = cracks(60, 206, 1.4, 0.16)
    out = rgb(224, 222, 226) * v[..., None]
    out = mix(out, rgb(34, 33, 34), np.clip(c * 0.9 + fine * 0.7, 0, 1))
    return out


@layer("dirt")
def _():
    n = fbm(2, 211)
    v = mix(rgb(104, 78, 54), rgb(150, 118, 84), n) * (0.72 + 0.5 * fbm(0.7, 212))[..., None]
    a, b, who = worley(420, 213, (fbm(2, 214) - 0.5) * 10)
    r = np.random.default_rng(215)
    t, size = r.random(420).astype(np.float32)[who], (r.random(420).astype(np.float32) ** 4)[who] * 11 + 0.6
    peb = step(0.8, -0.8, a - size)
    v = mix(v, mix(rgb(128, 118, 106), rgb(178, 166, 150), t) * (0.8 + 0.3 * n)[..., None], peb * 0.9)
    v *= relief(blur(peb * size / 6, 1.2), 0.5)[..., None]
    return v * (1 - 0.35 * step(0.7, 1, fbm(2.2, 216)))[..., None]


@layer("straw")
def _():
    r = np.random.default_rng(221)
    im = Image.new("RGB", (N, N), (96, 70, 30))
    d = ImageDraw.Draw(im)
    for i in range(5200):
        x, y, a, l = r.random() * N, r.random() * N, r.normal(0, 0.55), 24 + r.random() * 60
        t = (0.35 + 0.65 * i / 5200) * (0.75 + 0.35 * r.random())
        c = tuple(int(q * t) for q in (238, 200, 118))
        dx, dy = np.cos(a) * l / 2, np.sin(a) * l / 2
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                if -80 < x + ox < N + 80 and -80 < y + oy < N + 80:
                    d.line([x + ox - dx, y + oy - dy, x + ox + dx, y + oy + dy], fill=c, width=1 + (i % 3 == 0))
    return np.asarray(im, np.float32) / 255 * (0.88 + 0.2 * fbm(2, 222))[..., None]


@layer("gravel")
def _():
    a, b, who = worley(1500, 231)
    r = np.random.default_rng(232)
    t = r.random((1500, 3)).astype(np.float32)[who]
    v = mix(rgb(112, 108, 104), rgb(184, 178, 170), t[..., 0]) * (1 + (t[..., 1:2] - 0.5) * 0.12)
    v *= (0.35 + 0.65 * step(0.2, 3.4, b - a))[..., None]
    return v * (0.75 + 0.35 * fbm(2.2, 233))[..., None]


@layer("herring")
def _():
    # Short oak strips in a zigzag, five of them make one block.
    W, K = 16, 4
    r = np.random.default_rng(241)
    i, j = (xx // W).astype(int), (yy // W).astype(int)
    k = (i - j) % (2 * K)
    flat = k < K
    a = np.where(flat, (i - k), i)
    b = np.where(flat, j, j - (k - K) - 0)
    b = np.where(flat, j, j + (k - 2 * K + 1))
    u = np.where(flat, xx - a * W, yy - b * W)
    v = np.where(flat, yy - j * W, xx - i * W)
    who = ((a % 32) * 37 + (b % 32) * 101 + flat * 53) % 997
    tone = r.random((997, 2)).astype(np.float32)[who]
    e = np.minimum(np.minimum(v, W - v), np.minimum(u, W * K - u))
    g = np.transpose(1 + (strip(256, 512, r, flat=0.95, knots=0) - 1) * 0.55, (1, 0, 2))
    g = np.concatenate([g, g[::-1]], 0)
    g = np.where(flat[..., None], g, np.transpose(g, (1, 0, 2)))
    c = mix(rgb(158, 108, 68), rgb(200, 150, 100), tone[..., 0]) * g
    c = mix(c, rgb(168, 146, 120), step(0.62, 1, fbm(2.4, 242)) * 0.3)
    return c * (0.35 + 0.65 * step(-0.4, 1.4, e))[..., None]


@layer("drape")
def _():
    f = fbm(2.4, 251, 1, 12) - 0.5
    w = np.sin((xx / 64 + f * 0.9) * 2 * np.pi) * 0.6 + np.sin((xx / 25.6 + f * 1.3) * 2 * np.pi) * 0.25
    v = 0.76 + 0.2 * w + 0.04 * np.sin(yy * np.pi / 2)
    return rgb(244, 242, 236) * (v * (0.94 + 0.08 * fbm(2.2, 252)))[..., None]


@layer("plaid")
def _():
    def band(t):
        t = t % 128
        return (t < 44) * 1.0 + ((t > 58) & (t < 66)) * 0.7 + ((t > 92) & (t < 96)) * 0.5
    a, b = band(xx), band(yy)
    c = mix(rgb(224, 210, 186), rgb(150, 52, 44), a * 0.55)
    c = mix(c, rgb(38, 58, 76), b * 0.5)
    weave = 0.87 + 0.13 * np.sin((xx + yy) * np.pi / 2)
    return c * (weave * (0.86 + 0.18 * fbm(2, 262)))[..., None]


@layer("leafage")
def _():
    # A closed carpet of leaves for hedges and tree crowns, pale so the tint decides.
    r = np.random.default_rng(271)
    S = 2
    im = Image.new("RGB", (N * S, N * S), (52, 56, 44))
    d = ImageDraw.Draw(im)
    for i in range(3400):
        x, y, a, l = r.random() * N * S, r.random() * N * S, r.random() * 6.283, (15 + r.random() * 12) * S
        v = (0.34 + 0.66 * i / 3400) * (0.8 + 0.28 * r.random())
        c, k = (232 * v, 238 * v, 206 * v), 0.34
        for ox in (-N * S, 0, N * S):
            for oy in (-N * S, 0, N * S):
                X, Y = x + ox, y + oy
                if not (-80 < X < N * S + 80 and -80 < Y < N * S + 80):
                    continue
                tip = (X + np.cos(a) * l, Y + np.sin(a) * l)
                for m, q in ((1, 0.86), (-1, 1.08)):
                    mid = (X + np.cos(a) * l * 0.45 - np.sin(a) * l * k * m, Y + np.sin(a) * l * 0.45 + np.cos(a) * l * k * m)
                    far = (X + np.cos(a) * l * 0.8 - np.sin(a) * l * k * 0.55 * m, Y + np.sin(a) * l * 0.8 + np.cos(a) * l * k * 0.55 * m)
                    d.polygon([(X, Y), mid, far, tip], fill=tuple(int(min(255, t * q)) for t in c))
                d.line([(X, Y), tip], fill=tuple(int(min(255, t * 1.2)) for t in c), width=S)
    return np.asarray(im.resize((N, N), Image.LANCZOS), np.float32) / 255


if __name__ == "__main__":
    names = list(L)
    COLS = 8
    rows = -(-len(names) // COLS)
    sheet = Image.new("RGB", (COLS * N, rows * N))
    for i, k in enumerate(names):
        sheet.paste(Image.fromarray((L[k] * 255 + 0.5).astype("uint8")), (i % COLS * N, i // COLS * N))
    sheet.save(os.path.join(ART, "tiles.webp"), quality=74, method=4)
    json.dump({"size": N, "cols": COLS, "names": names}, open(os.path.join(ART, "tiles.json"), "w"), separators=(",", ":"))
    print(len(names), sheet.size, os.path.getsize(os.path.join(ART, "tiles.webp")) // 1024, "KB")
