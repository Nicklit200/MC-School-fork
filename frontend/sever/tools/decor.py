"""Draws decor.webp: everything that is used once and not repeated. Plants for cards, stains and
marks for the ground, signs, posters, goods on the shelves.

Run: python3 tools/decor.py FONT_DIR   (numpy, Pillow; OFL fonts from @fontsource)
"""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from signs import Pen, noise, signs, shelves

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.dirname(HERE)
pen = Pen(sys.argv[1] if len(sys.argv) > 1 else "fonts")
S = 3
R = np.random.default_rng(11)
PI = np.pi
pieces = {}


def tone(c, k):
    return tuple(int(max(0, min(255, v * k))) for v in c[:3])


def piece(name, w, h):
    def deco(f):
        im = Image.new("RGBA", (w * S, h * S), (0, 0, 0, 0))
        out = f(ImageDraw.Draw(im), w * S, h * S, im) or im
        a = np.asarray(out, np.float32)
        a[..., :3] *= a[..., 3:] / 255
        small = np.stack([np.asarray(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)], -1)
        al = np.clip(small[..., 3:], 0, 255)
        pieces[name] = np.concatenate([np.where(al > 0.5, small[..., :3] / np.maximum(al, 1) * 255, 0), al], -1).clip(0, 255)
    return deco


def curve(x, y, a, l, bend, n=14):
    """A line that bends as it goes on: points and headings."""
    pts = []
    for i in range(n + 1):
        pts.append((x, y, a))
        x += np.cos(a) * l / n
        y += np.sin(a) * l / n
        a += bend / n
    return pts


def blade(d, x, y, a, l, w, c, bend=0.0, rib=True, tip=1.0):
    p = curve(x, y, a, l, bend)
    n = len(p) - 1
    wd = lambda i: w * (np.sin(PI * min(1, (i / n) ** 0.6 * 0.98 + 0.02)) ** 0.8) * (1 if i < n else 0)
    left = [(q[0] - np.sin(q[2]) * wd(i), q[1] + np.cos(q[2]) * wd(i)) for i, q in enumerate(p)]
    right = [(q[0] + np.sin(q[2]) * wd(i), q[1] - np.cos(q[2]) * wd(i)) for i, q in enumerate(p)]
    mid = [(q[0], q[1]) for q in p]
    d.polygon(left + mid[::-1], fill=tone(c, 0.82) + (255,))
    d.polygon(right + mid[::-1], fill=tone(c, 1.08) + (255,))
    if rib:
        d.line(mid, fill=tone(c, 1.32) + (255,), width=max(1, int(w * 0.16)))


def leaf(d, x, y, a, l, w, c, veins=3):
    n = 12
    p = curve(x, y, a, l, 0.2)
    wd = lambda i: w * np.sin(PI * (i / 14) ** 0.72)
    left = [(q[0] - np.sin(q[2]) * wd(i), q[1] + np.cos(q[2]) * wd(i)) for i, q in enumerate(p)]
    right = [(q[0] + np.sin(q[2]) * wd(i), q[1] - np.cos(q[2]) * wd(i)) for i, q in enumerate(p)]
    mid = [(q[0], q[1]) for q in p]
    d.polygon(left + mid[::-1], fill=tone(c, 0.84) + (255,))
    d.polygon(right + mid[::-1], fill=tone(c, 1.1) + (255,))
    d.line(mid, fill=tone(c, 1.3) + (255,), width=max(1, int(w * 0.12)))
    for v in range(veins):
        i = 3 + v * 3
        for s in (left, right):
            j = min(14, i + 2)
            d.line([mid[i], (mid[i][0] * 0.25 + s[j][0] * 0.75, mid[i][1] * 0.25 + s[j][1] * 0.75)], fill=tone(c, 1.2) + (255,), width=max(1, int(w * 0.07)))


MAPLE = [(0, 0), (0.1, -0.12), (0.42, -0.1), (0.3, -0.26), (0.62, -0.36), (0.48, -0.44), (0.86, -0.7), (0.52, -0.62), (0.5, -0.78), (0.26, -0.6), (0.3, -0.92), (0.18, -0.86), (0, -1.18)]


def maple(d, x, y, a, l, c):
    pts = MAPLE + [(-px, py) for px, py in MAPLE[::-1]]
    turn = lambda p: (x + (p[0] * np.cos(a) - p[1] * np.sin(a)) * l, y + (p[0] * np.sin(a) + p[1] * np.cos(a)) * l)
    d.polygon([turn(p) for p in pts], fill=tone(c, 0.94) + (255,))
    d.polygon([turn(p) for p in MAPLE + [(0, 0)]], fill=tone(c, 1.1) + (255,))
    for p in ((0, -1.05), (0.7, -0.6), (-0.7, -0.6), (0.36, -0.14), (-0.36, -0.14)):
        d.line([turn((0, 0)), turn(p)], fill=tone(c, 1.3) + (255,), width=max(1, int(l * 0.05)))
    d.line([turn((0, 0)), turn((0.05, 0.4))], fill=tone(c, 0.7) + (255,), width=max(1, int(l * 0.06)))


def corn(d, w, h, green, dry):
    for y in range(9):
        a, b = h * (1 - y * 0.098), h * (1 - (y + 1) * 0.098)
        t = w * (0.03 - y * 0.0016)
        d.polygon([(w / 2 - t, a), (w / 2 + t, a), (w / 2 + t, b), (w / 2 - t, b)], fill=tone(green, 0.95) + (255,))
        d.polygon([(w / 2, a), (w / 2 + t, a), (w / 2 + t, b), (w / 2, b)], fill=tone(green, 1.2) + (255,))
        d.line([w / 2 - t, b, w / 2 + t, b], fill=tone(dry, 0.8) + (255,), width=4)
    for i in range(9):
        y, m = h * (0.9 - i * 0.092), 1 if i % 2 else -1
        c = dry if i < 2 or R.random() < 0.2 else green
        a = -PI / 2 + m * (0.5 + R.random() * 0.25)
        blade(d, w / 2, y, a, w * (0.62 - abs(i - 4) * 0.045), w * 0.052, tone(c, 0.85 + R.random() * 0.35), m * (1.5 + R.random() * 0.7))
    for y, m in ((0.52, 1), (0.43, -1)):
        x = w / 2 + m * w * 0.06
        blade(d, x, h * (y + 0.05), -PI / 2 + m * 0.3, h * 0.13, w * 0.055, tone(dry, 1.1), m * 0.1, False)
        blade(d, x + m * 6, h * (y + 0.03), -PI / 2 + m * 0.34, h * 0.13, w * 0.03, (232, 190, 74), 0, False)
        for k in range(6):
            p = curve(x + m * h * 0.035, h * (y - 0.07), -PI / 2 + m * 0.4 + (k - 3) * 0.2, h * 0.05, m * 0.8, 6)
            d.line([(q[0], q[1]) for q in p], fill=(140, 84, 50, 255), width=4)
    for k in range(9):
        p = curve(w / 2, h * 0.12, -PI / 2 + (k - 4) * 0.15, h * 0.11, (k - 4) * 0.12, 8)
        d.line([(q[0], q[1]) for q in p], fill=tone((206, 170, 100), 0.8 + 0.05 * k) + (255,), width=6)


@piece("corn", 210, 400)
def _(d, w, h, im):
    corn(d, w, h, (112, 138, 56), (186, 160, 84))


@piece("corndry", 210, 400)
def _(d, w, h, im):
    corn(d, w, h, (176, 154, 78), (206, 174, 104))


@piece("wheat", 220, 190)
def _(d, w, h, im):
    for i in range(46):
        x = w * (0.12 + 0.76 * R.random())
        a = -PI / 2 + (x / w - 0.5) * 0.5 + (R.random() - 0.5) * 0.2
        l = h * (0.55 + R.random() * 0.25)
        c = tone((206, 168, 84), 0.65 + 0.5 * i / 46)
        p = curve(x * 0.7 + w * 0.15, h, a, l, (R.random() - 0.5) * 0.5, 8)
        d.line([(q[0], q[1]) for q in p], fill=c + (255,), width=4)
        x, y, a = p[-1]
        for k in range(7):
            for m in (-1, 1):
                blade(d, x + np.cos(a) * k * 9, y + np.sin(a) * k * 9, a + m * 0.5, 22, 5, tone(c, 1.12), 0, False)
        for m in (-1, 0, 1):
            d.line([x + np.cos(a) * 50, y + np.sin(a) * 50, x + np.cos(a + m * 0.25) * 88, y + np.sin(a + m * 0.25) * 88], fill=c + (255,), width=2)


@piece("sunstem", 180, 400)
def _(d, w, h, im):
    p = curve(w / 2, h, -PI / 2, h * 0.97, 0.12, 12)
    for i in range(12):
        d.line([p[i][:2], p[i + 1][:2]], fill=(110, 130, 62, 255), width=16 - i // 2)
        d.line([(p[i][0] + 3, p[i][1]), (p[i + 1][0] + 3, p[i + 1][1])], fill=(146, 164, 84, 255), width=5)
    for i in range(8):
        q = p[2 + i]
        m = 1 if i % 2 else -1
        leaf(d, q[0], q[1], -PI / 2 + m * (1.05 + R.random() * 0.3), w * (0.44 - i * 0.02), w * 0.16, tone((100, 128, 54), 0.8 + R.random() * 0.4), 4)


@piece("sunhead", 180, 180)
def _(d, w, h, im):
    for ring in range(3):
        n = 26
        for k in range(n):
            a = (k + ring * 0.33) / n * 2 * PI
            blade(d, w / 2 + np.cos(a) * w * 0.2, h / 2 + np.sin(a) * h * 0.2, a, w * (0.29 - ring * 0.035), w * 0.036, tone((246, 184, 36), 0.78 + ring * 0.13), 0.1, True)
    for rad, c in ((0.25, (92, 60, 30)), (0.2, (66, 42, 24)), (0.12, (110, 84, 36))):
        d.ellipse([w * (0.5 - rad), h * (0.5 - rad), w * (0.5 + rad), h * (0.5 + rad)], fill=c + (255,))
    for k in range(230):
        a, r = k * 2.39996, np.sqrt(k / 230) * w * 0.24
        x, y = w / 2 + np.cos(a) * r, h / 2 + np.sin(a) * r
        d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=tone((150, 104, 50), 0.5 + (k % 5) * 0.14) + (255,))


@piece("tomato", 180, 300)
def _(d, w, h, im):
    d.line([w / 2, h, w / 2, h * 0.03], fill=(156, 124, 84, 255), width=12)
    p = curve(w * 0.48, h, -PI / 2, h * 0.88, 0.2, 12)
    d.line([(q[0] + np.sin(i) * 9, q[1]) for i, q in enumerate(p)], fill=(96, 120, 56, 255), width=11)
    for i in range(26):
        y = h * (0.93 - i * 0.034)
        a = -PI / 2 + (1 if i % 2 else -1) * (0.7 + R.random() * 0.9)
        l = w * (0.24 + R.random() * 0.17)
        c = tone((84, 118, 48), 0.72 + R.random() * 0.5)
        q = curve(w / 2, y, a, l, 0.3 if i % 2 else -0.3, 5)
        d.line([(k[0], k[1]) for k in q], fill=c + (255,), width=4)
        for k in q[2:]:
            for m in (-0.9, 0, 0.9):
                leaf(d, k[0], k[1], k[2] + m, w * 0.12, w * 0.042, c, 0)
    for i in range(9):
        x, y = w * (0.26 + 0.48 * R.random()), h * (0.3 + 0.55 * R.random())
        c = (206, 52, 34) if i % 3 else (222, 150, 50)
        for k in range(1 + i % 2):
            q = w * 0.062
            d.ellipse([x - q + k * 20, y - q + k * 26, x + q + k * 20, y + q + k * 26], fill=c + (255,))
            d.ellipse([x - q * 0.5 + k * 20, y - q * 0.6 + k * 26, x + k * 20, y - q * 0.1 + k * 26], fill=tone(c, 1.5) + (255,))


@piece("cabbage", 150, 150)
def _(d, w, h, im):
    for ring, (n, l, c) in enumerate(((8, 0.47, (104, 138, 92)), (7, 0.38, (126, 160, 106)), (6, 0.28, (154, 184, 124)), (5, 0.18, (190, 210, 150)))):
        for k in range(n):
            a = (k + ring * 0.4) / n * 2 * PI
            leaf(d, w / 2, h / 2, a, w * l, w * l * 0.44, tone(c, 0.86 + 0.22 * R.random()), 3)


@piece("tops", 170, 130)
def _(d, w, h, im):
    for i in range(24):
        a = -PI / 2 + (R.random() - 0.5) * 2
        c = tone((92, 134, 54), 0.7 + 0.55 * i / 24)
        p = curve(w * (0.4 + 0.2 * R.random()), h, a, h * (0.6 + 0.3 * R.random()), (a + PI / 2) * 0.6, 8)
        d.line([(q[0], q[1]) for q in p], fill=c + (255,), width=5)
        for q in p[3:]:
            for m in (-0.8, 0.8):
                leaf(d, q[0], q[1], q[2] + m, w * 0.075, w * 0.026, c, 0)


@piece("vineleaf", 150, 150)
def _(d, w, h, im):
    for k, (x, y, a, l) in enumerate(((0.5, 0.62, 0, 0.44), (0.3, 0.42, -0.9, 0.3), (0.72, 0.4, 0.8, 0.32))):
        c = tone((98, 128, 58), 0.86 + 0.14 * k)
        d.line([w / 2, h * 0.98, w * x, h * y], fill=tone(c, 0.8) + (255,), width=8)
        maple(d, w * x, h * y, a, w * l, c)


@piece("reed", 190, 330)
def _(d, w, h, im):
    for i in range(30):
        x = w * (0.2 + 0.6 * R.random())
        blade(d, x, h, -PI / 2 + (x / w - 0.5) * 0.4, h * (0.5 + 0.42 * R.random()), w * 0.017, tone((138, 146, 76), 0.65 + 0.5 * i / 30), (x / w - 0.5) * 1.6, False)
    for i in range(5):
        x = w * (0.28 + 0.11 * i)
        p = curve(x, h, -PI / 2 + (i - 2) * 0.06, h * (0.72 + 0.05 * (i * 3 % 4)), (i - 2) * 0.1, 8)
        d.line([(q[0], q[1]) for q in p], fill=(150, 140, 84, 255), width=6)
        x, y, a = p[-1]
        d.line([x, y, x + np.cos(a) * 60, y + np.sin(a) * 60], fill=(104, 62, 36, 255), width=24)
        d.line([x + 5, y, x + 5 + np.cos(a) * 60, y + np.sin(a) * 60], fill=(142, 90, 54, 255), width=7)
        d.line([x + np.cos(a) * 60, y + np.sin(a) * 60, x + np.cos(a) * 92, y + np.sin(a) * 92], fill=(170, 150, 96, 255), width=4)


@piece("fern", 260, 190)
def _(d, w, h, im):
    for i in range(11):
        a = -PI / 2 + (i - 5) * 0.27
        c = tone((108, 132, 62), 0.7 + 0.45 * (i * 7 % 11) / 11)
        p = curve(w / 2, h, a, w * 0.5, (i - 5) * 0.16, 17)
        d.line([(q[0], q[1]) for q in p], fill=tone(c, 0.8) + (255,), width=5)
        for k, q in enumerate(p[2:]):
            l = w * 0.085 * (1 - k / 17) + 6
            for m in (-1.25, 1.25):
                blade(d, q[0], q[1], q[2] + m, l, l * 0.17, c, 0, False)


def tuft(d, w, h, base, flowers=()):
    for i in range(64):
        x = w * (0.32 + 0.36 * R.random())
        a = -PI / 2 + (x / w - 0.5) * 2.6 + (R.random() - 0.5) * 0.5
        blade(d, x, h, a, h * (0.45 + 0.5 * R.random()), w * 0.011, tone(base[i % len(base)], 0.6 + 0.55 * i / 64), (x / w - 0.5) * 1.6, False)
    for i, c in enumerate(flowers):
        a = -PI / 2 + (i / max(1, len(flowers) - 1) - 0.5) * 1.5
        p = curve(w / 2, h, a, h * (0.6 + 0.3 * R.random()), (a + PI / 2) * 0.5, 7)
        d.line([(q[0], q[1]) for q in p], fill=(110, 130, 66, 255), width=4)
        x, y, _ = p[-1]
        for k in range(8):
            t = k / 8 * 2 * PI
            d.ellipse([x + np.cos(t) * 12 - 8, y + np.sin(t) * 10 - 7, x + np.cos(t) * 12 + 8, y + np.sin(t) * 10 + 7], fill=tone(c, 0.86 + 0.03 * k) + (255,))
        d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=((236, 186, 60) if sum(c) > 500 else (90, 60, 40)) + (255,))


@piece("grass", 230, 170)
def _(d, w, h, im):
    tuft(d, w, h, [(112, 134, 56), (138, 148, 70), (92, 116, 50)])


@piece("hay", 230, 170)
def _(d, w, h, im):
    tuft(d, w, h, [(196, 166, 92), (172, 142, 78), (212, 186, 112)])


@piece("meadow", 230, 170)
def _(d, w, h, im):
    tuft(d, w, h, [(108, 132, 58), (128, 142, 66)], [(244, 240, 232), (150, 104, 186), (240, 238, 226), (236, 190, 66), (170, 120, 200), (246, 242, 236), (232, 180, 60)])


@piece("bloom", 170, 130)
def _(d, w, h, im):
    for i in range(34):
        leaf(d, w * (0.3 + 0.4 * R.random()), h, -PI / 2 + (R.random() - 0.5) * 2.2, h * (0.4 + 0.35 * R.random()), w * 0.055, tone((84, 118, 58), 0.7 + 0.5 * i / 34), 2)
    for i in range(17):
        x, y = w * (0.14 + 0.72 * R.random()), h * (0.12 + 0.42 * R.random())
        for k in range(6):
            t = k * 1.05
            d.ellipse([x + np.cos(t) * 11 - 10, y + np.sin(t) * 10 - 9, x + np.cos(t) * 11 + 10, y + np.sin(t) * 10 + 9], fill=tone((255, 255, 255), 0.76 + 0.05 * (k % 4)) + (255,))
        d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(206, 170, 96, 255))


@piece("ivy", 400, 400)
def _(d, w, h, im):
    m = noise(h // 6, w // 6, 2.6, 71)
    pts = []
    for i in range(1500):
        x, y = R.random(), R.random()
        # Grows from the bottom and thins out upwards.
        edge = min(x, 1 - x) * 3.4
        if m[int(y * (h // 6 - 1)), int(x * (w // 6 - 1))] * 0.8 + y * 0.75 + min(0.2, edge * 0.2) < 0.72:
            continue
        pts.append((x, y))
    for k in range(18):
        p = curve(w * (0.08 + k * 0.05), h, -PI / 2 + (R.random() - 0.5) * 0.5, h * (0.5 + 0.4 * R.random()), (R.random() - 0.5) * 1.4, 16)
        d.line([(q[0], q[1]) for q in p], fill=(84, 66, 46, 255), width=5)
        pts += [(q[0] / w + (R.random() - 0.5) * 0.05, q[1] / h + (R.random() - 0.5) * 0.05) for q in p[::1]]
    order = R.permutation(len(pts))
    for i, j in enumerate(order):
        x, y = pts[j]
        c = [(74, 98, 48), (92, 116, 54), (112, 126, 60), (150, 96, 50), (140, 60, 42)][int(R.choice(5, p=[0.32, 0.34, 0.2, 0.08, 0.06]))]
        maple(d, x * w, y * h, PI + (R.random() - 0.5) * 1.3, w * 0.028 * (0.8 + 0.5 * R.random()), tone(c, 0.62 + 0.55 * i / len(pts)))


@piece("clump", 300, 300)
def _(d, w, h, im):
    for i in range(300):
        a, r = R.random() * 2 * PI, np.sqrt(R.random()) * w * 0.4
        v = 0.5 + 0.5 * i / 300
        leaf(d, w / 2 + np.cos(a) * r, h / 2 + np.sin(a) * r, R.random() * 2 * PI, w * 0.085, w * 0.03, tone((236, 238, 226), v * (0.85 + 0.2 * R.random())), 2)


@piece("maples", 300, 300)
def _(d, w, h, im):
    for i in range(190):
        a, r = R.random() * 2 * PI, np.sqrt(R.random()) * w * 0.4
        v = 0.52 + 0.48 * i / 190
        maple(d, w / 2 + np.cos(a) * r, h / 2 + np.sin(a) * r, R.random() * 2 * PI, w * 0.062, tone((240, 236, 226), v * (0.85 + 0.2 * R.random())))


@piece("twigs", 280, 320)
def _(d, w, h, im):
    def grow(x, y, a, l, t, deep):
        p = curve(x, y, a, l, (R.random() - 0.5) * 0.7, 7)
        for i in range(7):
            d.line([p[i][:2], p[i + 1][:2]], fill=(98, 84, 74, 255), width=max(2, int(t * (1 - i * 0.07))))
            d.line([(p[i][0] + t * 0.2, p[i][1]), (p[i + 1][0] + t * 0.2, p[i + 1][1])], fill=(136, 120, 106, 255), width=max(1, int(t * 0.3)))
        if deep:
            for k in range(3 + (deep > 2)):
                q = p[3 + k % 5]
                grow(q[0], q[1], q[2] + (1 if k % 2 else -1) * (0.45 + 0.5 * R.random()), l * (0.55 + 0.2 * R.random()), t * 0.55, deep - 1)
    grow(w / 2, h, -PI / 2, h * 0.42, 22, 4)


@piece("mesh", 256, 226)
def _(d, w, h, im):
    s = 40
    for k in range(-h // s - 1, w // s + 2):
        for m in (0, 1):
            x0, x1 = k * s, k * s + h
            a, b = ((x0, 0), (x1, h)) if m else ((x1, 0), (x0, h))
            d.line([a, b], fill=(120, 128, 132, 255), width=7)
            d.line([(a[0] - 1, a[1]), (b[0] - 1, b[1])], fill=(176, 184, 188, 255), width=3)
    for y in (4, h // 2, h - 5):
        d.line([0, y, w, y], fill=(150, 158, 162, 255), width=9)


@piece("wire", 256, 84)
def _(d, w, h, im):
    for k in range(9):
        x = k * w / 8 - 30
        d.ellipse([x, h * 0.05, x + 110, h * 0.95], outline=(112, 104, 98, 255), width=7)
        d.arc([x, h * 0.05, x + 110, h * 0.95], 160, 280, fill=(176, 170, 162, 255), width=4)
        for q in range(9):
            a = q * 0.7
            px, py = x + 55 + np.cos(a) * 55, h / 2 + np.sin(a) * h * 0.45
            d.line([px - 10, py - 8, px + 10, py + 8], fill=(150, 144, 136, 255), width=4)
            d.line([px - 9, py + 9, px + 9, py - 9], fill=(120, 112, 106, 255), width=4)


@piece("web", 150, 150)
def _(d, w, h, im):
    c = (230, 230, 226, 190)
    ends = [(np.cos(a) * w * 1.1, np.sin(a) * w * 1.1) for a in np.linspace(0.02, PI / 2 - 0.02, 8)]
    for e in ends:
        d.line([0, 0, e[0], e[1]], fill=c, width=3)
    for r in np.linspace(0.12, 0.86, 9):
        for a, b in zip(ends, ends[1:]):
            d.line([a[0] * r, a[1] * r, (a[0] + b[0]) / 2 * r * 0.93, (a[1] + b[1]) / 2 * r * 0.93, b[0] * r, b[1] * r], fill=c, width=2)


@piece("clothes", 250, 130)
def _(d, w, h, im):
    def fold(pts, c):
        d.polygon([(w * x, h * y) for x, y in pts], fill=c + (255,))
        x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
        for k in range(3):
            x = x0 + (x1 - x0) * (0.3 + k * 0.2)
            d.line([w * x, h * 0.3, w * (x + 0.01), h * 0.62], fill=tone(c, 0.8) + (255,), width=6)
    fold([(0.06, 0.02), (0.26, 0.02), (0.32, 0.3), (0.25, 0.36), (0.24, 0.72), (0.08, 0.74), (0.07, 0.36), (0.0, 0.3)], (74, 108, 146))
    fold([(0.4, 0.02), (0.58, 0.02), (0.6, 0.96), (0.52, 0.96), (0.49, 0.36), (0.46, 0.97), (0.38, 0.96)], (92, 84, 74))
    fold([(0.7, 0.02), (0.9, 0.02), (0.99, 0.28), (0.92, 0.33), (0.92, 0.66), (0.98, 0.8), (0.63, 0.8), (0.69, 0.64), (0.68, 0.33), (0.61, 0.28)], (176, 64, 54))


# ---------- flat things for the ground and the walls ----------
def soft(w, h, a, c=(0, 0, 0)):
    out = np.zeros((h, w, 4), np.float32)
    out[..., :3] = c
    out[..., 3] = np.clip(a, 0, 1) * 255
    return Image.fromarray(out.astype("uint8"), "RGBA")


def raw(name, w, h):
    """Drawn at its final size from numbers."""
    def deco(f):
        pieces[name] = np.asarray(f(w, h, *np.mgrid[0:h, 0:w].astype(np.float32)), np.float32)
    return deco


def sm(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


@raw("shade", 96, 96)
def _(w, h, y, x):
    dx, dy = np.maximum(0, np.abs(x - 47.5) - 24) / 23, np.maximum(0, np.abs(y - 47.5) - 24) / 23
    return soft(w, h, (1 - sm(0, 1, np.hypot(dx, dy))) * 0.9)


@raw("edge", 32, 64)
def _(w, h, y, x):
    return soft(w, h, (1 - y / 63) ** 2 * 0.85)


def blot(w, h, y, x, seed, cover=0.5, beta=2.6, edge=0.05):
    n = noise(h, w, beta, seed) + 0.25 * noise(h, w, 1.3, seed + 1)
    r = np.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2))
    v = n * 0.8 - r * 0.95
    return sm(0, edge, v + cover - 0.4), v


@raw("oil", 200, 200)
def _(w, h, y, x):
    a, v = blot(w, h, y, x, 81, 0.62, 2.8, 0.12)
    return soft(w, h, a * 0.72, (16, 14, 14))


@raw("blood", 200, 200)
def _(w, h, y, x):
    a, v = blot(w, h, y, x, 85, 0.5, 2.7, 0.03)
    for i in range(34):
        t, q = R.random() * 6.3, 30 + R.random() * 66
        a = np.maximum(a, sm(1, 0, np.hypot(x - w / 2 - np.cos(t) * q, y - h / 2 - np.sin(t) * q) / (1 + 5 * R.random() ** 2)))
    out = np.asarray(soft(w, h, a * 0.86, (74, 12, 10)), np.float32).copy()
    out[..., 0] = 60 + 40 * noise(h, w, 2, 87)
    return Image.fromarray(out.astype("uint8"), "RGBA")


@raw("smear", 130, 300)
def _(w, h, y, x):
    n = noise(h, w, 1.6, 91)
    s = noise(1, w, 1.4, 92)
    a = sm(1, 0.55, np.abs(x - w / 2 - np.sin(y / 60) * 10) / (w * 0.42)) * sm(0, 30, y) * sm(300, 90, y) * sm(0.3, 0.8, s * 0.7 + n * 0.5)
    return soft(w, h, a * 0.8, (82, 16, 12))


@raw("soot", 240, 240)
def _(w, h, y, x):
    r = np.hypot(x - 120, y - 120) / 120
    return soft(w, h, sm(1, 0.1, r + (noise(h, w, 2.4, 95) - 0.5) * 0.5) * 0.9, (14, 12, 12))


@raw("moss", 220, 220)
def _(w, h, y, x):
    a, v = blot(w, h, y, x, 101, 0.62, 2.2, 0.16)
    out = np.asarray(soft(w, h, a * 0.8 * (0.5 + 0.5 * noise(h, w, 0.8, 103)), (84, 98, 44)), np.float32).copy()
    out[..., :3] *= (0.7 + 0.6 * noise(h, w, 0.8, 104))[..., None]
    return Image.fromarray(out.clip(0, 255).astype("uint8"), "RGBA")


@raw("sand", 260, 260)
def _(w, h, y, x):
    a, v = blot(w, h, y, x, 111, 0.66, 2.8, 0.3)
    out = np.asarray(soft(w, h, a * 0.9, (150, 128, 98)), np.float32).copy()
    out[..., :3] *= (0.8 + 0.35 * noise(h, w, 0.6, 113))[..., None]
    return Image.fromarray(out.clip(0, 255).astype("uint8"), "RGBA")


def fissure(d, x, y, a, l, t, deep):
    for i in range(int(l / 14)):
        a += (R.random() - 0.5) * 0.9
        nx, ny = x + np.cos(a) * 14, y + np.sin(a) * 14
        d.line([x, y, nx, ny], fill=(18, 16, 15, 235), width=max(2, int(t)))
        d.line([x + t * 0.7, y + t * 0.7, nx + t * 0.7, ny + t * 0.7], fill=(214, 206, 196, 70), width=max(1, int(t * 0.5)))
        if deep and R.random() < 0.16:
            fissure(d, x, y, a + (1 if R.random() < 0.5 else -1) * (0.6 + R.random() * 0.7), l * 0.5, t * 0.65, deep - 1)
        x, y = nx, ny
        t = max(2, t * 0.985)


@piece("crackA", 256, 256)
def _(d, w, h, im):
    for k in range(5):
        fissure(d, w / 2, h / 2, k * 1.26 + R.random() * 0.5, w * 0.47, 11, 2)


@piece("crackB", 256, 256)
def _(d, w, h, im):
    fissure(d, w * 0.03, h * 0.3, 0.3, w * 1.0, 12, 3)
    fissure(d, w * 0.5, h * 0.4, 1.4, w * 0.5, 9, 2)


FALL = [(196, 122, 44), (214, 156, 58), (164, 78, 38), (146, 96, 50), (188, 60, 40), (222, 182, 78), (122, 84, 50)]


def litter(d, w, h, n):
    for i in range(n):
        a, r = R.random() * 2 * PI, np.sqrt(R.random()) * w * 0.47 * (0.5 + 0.5 * R.random())
        x, y, c = w / 2 + np.cos(a) * r, h / 2 + np.sin(a) * r, FALL[R.integers(0, 7)]
        t = R.random() * 2 * PI
        s = w * (0.024 + 0.014 * R.random())
        (lambda q: maple(d, x + 5, y + 6, t, s, (30, 24, 18)) if q else leaf(d, x + 5, y + 6, t, s * 1.5, s * 0.5, (30, 24, 18), 0))(i % 3 == 0)
        (lambda q: maple(d, x, y, t, s, tone(c, 0.8 + 0.4 * R.random())) if q else leaf(d, x, y, t, s * 1.5, s * 0.5, tone(c, 0.8 + 0.4 * R.random()), 2))(i % 3 == 0)


@piece("leavesA", 300, 300)
def _(d, w, h, im):
    litter(d, w, h, 95)


@piece("leavesB", 300, 300)
def _(d, w, h, im):
    litter(d, w, h, 42)


@piece("papers", 230, 230)
def _(d, w, h, im):
    for i in range(9):
        a, r, t = i * 2.4, w * (0.08 + 0.036 * i), R.random() * 3
        x, y, u, v = w / 2 + np.cos(a) * r, h / 2 + np.sin(a) * r, w * 0.062, w * 0.084
        q = lambda px, py: (x + px * np.cos(t) - py * np.sin(t), y + px * np.sin(t) + py * np.cos(t))
        d.polygon([(p[0] + 6, p[1] + 7) for p in (q(-u, -v), q(u, -v), q(u, v), q(-u, v))], fill=(20, 18, 16, 110))
        d.polygon([q(-u, -v), q(u, -v), q(u, v), q(-u, v)], fill=tone((232, 228, 214), 0.84 + 0.02 * i) + (255,))
        for k in range(6):
            d.line([q(-u * 0.75, -v * 0.75 + k * v * 0.27), q(u * (0.3 + 0.45 * R.random()), -v * 0.75 + k * v * 0.27)], fill=(120, 120, 126, 255), width=3)


@piece("shards", 170, 170)
def _(d, w, h, im):
    for i in range(46):
        a, r, t, s = R.random() * 2 * PI, np.sqrt(R.random()) * w * 0.44, R.random() * 6, w * (0.012 + 0.04 * R.random() ** 2)
        x, y = w / 2 + np.cos(a) * r, h / 2 + np.sin(a) * r
        d.polygon([(x + np.cos(t + k) * s, y + np.sin(t + k) * s) for k in (0, 1.6 + R.random(), 3.6 + R.random())], fill=(196, 222, 228, int(110 + 120 * R.random())))


@piece("rubble", 250, 250)
def _(d, w, h, im):
    for i in range(170):
        a, r = R.random() * 2 * PI, R.random() ** 0.8 * w * 0.45
        s, t = w * (0.006 + 0.03 * R.random() ** 3), R.random() * 6
        x, y = w / 2 + np.cos(a) * r, h / 2 + np.sin(a) * r
        c = [(176, 170, 160), (150, 144, 136), (164, 96, 72), (120, 114, 108)][R.integers(0, 4)]
        shape = lambda o: [(x + o + np.cos(t + k * 1.25) * s * (0.8 + 0.3 * np.sin(k * 7 + i)), y + o + np.sin(t + k * 1.25) * s) for k in range(5)]
        d.polygon(shape(s * 0.4), fill=(16, 14, 12, 120))
        d.polygon(shape(0), fill=tone(c, 0.8 + 0.3 * R.random()) + (255,))


@piece("manhole", 130, 130)
def _(d, w, h, im):
    d.ellipse([4, 4, w - 4, h - 4], fill=(48, 46, 46, 255))
    d.ellipse([18, 18, w - 18, h - 18], fill=(104, 100, 98, 255), outline=(66, 62, 60, 255), width=8)
    for i in range(9):
        for j in range(9):
            x, y = w * (0.18 + i * 0.08), h * (0.18 + j * 0.08)
            if np.hypot(x - w / 2, y - h / 2) < w * 0.34:
                d.rectangle([x - 9, y - 9, x + 9, y + 9], fill=(128, 122, 118, 255) if (i + j) % 2 else (78, 74, 72, 255))


@piece("drain", 80, 120)
def _(d, w, h, im):
    d.rectangle([2, 2, w - 2, h - 2], fill=(92, 88, 86, 255))
    for i in range(8):
        d.rectangle([w * 0.14, h * (0.08 + i * 0.108), w * 0.86, h * (0.14 + i * 0.108)], fill=(14, 13, 13, 255))


def worn(im, seed, keep=0.72):
    a = np.asarray(im, np.float32).copy()
    h, w = a.shape[:2]
    n = noise(h, w, 1.3, seed) * 0.6 + noise(h, w, 2.6, seed + 1) * 0.4
    a[..., 3] *= sm(1 - keep - 0.12, 1 - keep + 0.1, n)
    return Image.fromarray(a.astype("uint8"), "RGBA")


@piece("stripe", 44, 200)
def _(d, w, h, im):
    d.rectangle([4, 4, w - 4, h - 4], fill=(226, 222, 210, 235))
    return worn(im, 121)


@piece("yellow", 44, 200)
def _(d, w, h, im):
    d.rectangle([4, 4, w - 4, h - 4], fill=(222, 170, 52, 235))
    return worn(im, 123)


@piece("arrow", 80, 220)
def _(d, w, h, im):
    d.polygon([(w * 0.5, 4), (w * 0.95, h * 0.36), (w * 0.64, h * 0.36), (w * 0.64, h - 4), (w * 0.36, h - 4), (w * 0.36, h * 0.36), (w * 0.05, h * 0.36)], fill=(226, 222, 210, 235))
    return worn(im, 125)


@piece("pad", 300, 300)
def _(d, w, h, im):
    d.ellipse([10, 10, w - 10, h - 10], outline=(230, 226, 214, 245), width=34)
    for x in (0.31, 0.59):
        d.rectangle([w * x, h * 0.25, w * (x + 0.1), h * 0.75], fill=(230, 226, 214, 245))
    d.rectangle([w * 0.31, h * 0.45, w * 0.69, h * 0.55], fill=(230, 226, 214, 245))
    return worn(im, 127, 0.78)


@piece("tyres", 130, 256)
def _(d, w, h, im):
    for x in (0.1, 0.66):
        for i in range(32):
            y = i * h / 32
            for k in (0, 1):
                a = x + k * 0.12
                d.polygon([(w * a, y + (0 if k else 10)), (w * (a + 0.11), y + (10 if k else 0)), (w * (a + 0.11), y + (22 if k else 12)), (w * a, y + (12 if k else 22))], fill=(26, 20, 16, 170))
    return worn(im, 129, 0.62)


def spray(name, w, h, text, c, seed, font="caveat", size=60, arrow=False):
    @piece(name, w, h)
    def _(d, W, H, im):
        glow = Image.new("RGBA", im.size, c + (0,))
        g = ImageDraw.Draw(glow)
        for q, k in ((g, 1), (d, 0)):
            pen.text(q, W * (0.42 if arrow else 0.5), H * 0.42, text, font, size * S, c + (255,), fit=W * (0.74 if arrow else 0.92))
            if arrow:
                q.line([W * 0.82, H * 0.44, W * 0.97, H * 0.44], fill=c + (255,), width=20)
                q.line([W * 0.9, H * 0.28, W * 0.97, H * 0.44, W * 0.9, H * 0.6], fill=c + (255,), width=20)
        for i in range(9):
            x = W * (0.08 + 0.8 * R.random())
            col = np.asarray(im)[:, int(x), 3]
            y = np.nonzero(col > 128)[0]
            if len(y):
                d.line([x, y.max() - 6, x, min(H - 6, y.max() + H * (0.1 + 0.3 * R.random()))], fill=c + (235,), width=8)
        halo = glow.filter(ImageFilter.GaussianBlur(14))
        a = np.asarray(halo, np.float32).copy()
        a[..., :3] = c
        a[..., 3] *= 0.6
        return worn(Image.alpha_composite(Image.fromarray(a.astype("uint8"), "RGBA"), im), seed, 0.86)


spray("tagExit", 300, 110, "ВЫХОДА НЕТ", (196, 36, 32), 131, size=72)
spray("tagAlive", 270, 110, "МЫ ЖИВЫ", (236, 232, 220), 133, size=76)
spray("tagShelter", 320, 100, "УБЕЖИЩЕ", (232, 176, 48), 135, size=66, arrow=True)
spray("tagStay", 300, 110, "НЕ СПИ", (60, 150, 160), 137, "lobster", 74)


@piece("hopscotch", 110, 330)
def _(d, w, h, im):
    c = (236, 232, 224, 235)
    y = h * 0.985
    n = 1
    for k in (1, 1, 2, 1, 2, 1):
        s = h * 0.15
        for i in range(k):
            x = w / 2 - k * w * 0.24 + i * w * 0.48
            d.rectangle([x, y - s, x + w * 0.48, y], outline=c, width=7)
            pen.text(d, x + w * 0.24, y - s / 2, str(n), "caveat", 34 * S, c)
            n += 1
        y -= s
    d.pieslice([w * 0.2, y - h * 0.09, w * 0.8, y + h * 0.09], 180, 360, outline=c, width=7)
    return worn(im, 141, 0.68)


# ---------- packing ----------
@piece("spruce", 178, 226)
def _(d, w, h, im):
    """A fir branch from its thick end at the bottom to the tip."""
    def twig(x, y, a, l, t, c):
        p = curve(x, y, a, l, 0.16 if a > -PI / 2 else -0.16, 12)
        d.line([(q[0], q[1]) for q in p], fill=(92, 70, 52, 255), width=max(3, int(t)))
        for i in range(1, 13):
            q = p[i]
            for k in range(3):
                u, v = q[0] - np.cos(q[2]) * k * l / 38, q[1] - np.sin(q[2]) * k * l / 38
                for m in (-1, 1):
                    n = curve(u, v, q[2] + m * (0.95 - 0.35 * i / 12), w * 0.062 * (1 - 0.35 * i / 12), m * -0.3, 4)
                    d.line([(g[0], g[1]) for g in n], fill=tone(c, 0.72 + 0.5 * R.random()) + (255,), width=6)
    green = (92, 124, 66)
    for i in range(9):
        y, k = h * (0.93 - i * 0.092), 1 - abs(i - 2.4) / 9
        for m in (-1, 1):
            twig(w / 2, y, -PI / 2 + m * (0.98 - i * 0.05), w * 0.52 * k, 7, tone(green, 0.72 + i * 0.045))
    twig(w / 2, h, -PI / 2, h * 0.95, 14, tone(green, 1.16))


for name, im in {**signs(pen.folder), **shelves()}.items():
    a = np.full((im.height, im.width, 4), 255, np.float32)
    a[..., :3] = np.asarray(im, np.float32)
    pieces[name] = a
W, H = 2048, 2048
sheet = np.zeros((H, W, 4), np.float32)
# Skyline packing: every piece goes where it ends up highest on the sheet.
sky, rects, P = np.zeros(W + 1, int), {}, 5
for name, a in sorted(pieces.items(), key=lambda p: (-p[1].shape[0], -p[1].shape[1])):
    h, w = a.shape[0] + P * 2, a.shape[1] + P * 2
    y, x = min((sky[x:x + w].max(), x) for x in range(0, W - w + 1, 2))
    assert y + h <= H, name
    sky[x:x + w] = y + h
    # Edge pixels repeat outwards for the pieces that run to their border.
    sheet[y:y + h, x:x + w] = np.pad(a, ((P, P), (P, P), (0, 0)), mode="edge")
    rects[name] = [int(x + P), int(y + P), w - P * 2, h - P * 2]
print("used", sky.max(), "of", H)

# Colour spreads into the empty parts, so leaves get no dark rim.
rgb, al = sheet[..., :3] * sheet[..., 3:] / 255, sheet[..., 3]


def smooth(v, r):
    g = np.exp(-2 * (np.pi * r) ** 2 * (np.fft.fftfreq(H)[:, None] ** 2 + np.fft.rfftfreq(W)[None] ** 2))
    return np.fft.irfft2(np.fft.rfft2(v) * g, s=v.shape)


out = np.where(al[..., None] > 8, sheet[..., :3], 0)
done = al > 8
for r in (2, 6, 20):
    c, w = np.stack([smooth(rgb[..., i], r) for i in range(3)], -1), smooth(al, r)
    ok = ~done & (w > 0.4)
    out[ok] = (c / np.maximum(w, 1e-3)[..., None] * 255)[ok]
    done |= ok
im = Image.fromarray(np.concatenate([out, al[..., None]], -1).clip(0, 255).astype("uint8"), "RGBA")
im.save(os.path.join(ART, "decor.webp"), quality=78, method=4, exact=True, alpha_quality=88)
json.dump({"w": W, "h": H, "rects": rects}, open(os.path.join(ART, "decor.json"), "w"), separators=(",", ":"))
print(len(rects), os.path.getsize(os.path.join(ART, "decor.webp")) // 1024, "KB")
