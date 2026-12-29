"""Everything with letters on it: shop signs, posters, notes, plates, and the goods on the shelves."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

N, S = 512, 3
FILES = {"russo": "russo-one-400-normal", "oswald": "oswald-700-normal", "thin": "oswald-500-normal", "lobster": "lobster-400-normal", "caveat": "caveat-700-normal", "sans": "roboto-condensed-700-normal", "text": "roboto-condensed-400-normal", "serif": "pt-serif-700-normal"}


class Pen:
    def __init__(self, folder):
        self.folder, self.cache = folder, {}

    def font(self, name, size, cyr):
        key = (name, size, cyr)
        if key not in self.cache:
            self.cache[key] = ImageFont.truetype(os.path.join(self.folder, "_%s-%s.ttf" % (FILES[name], "cyrillic" if cyr else "latin")), size)
        return self.cache[key]

    def runs(self, text):
        out = []
        for ch in text:
            c = "\u0400" <= ch <= "\u04ff" or ch == "\u2116"
            if ch == " " and out:
                c = out[-1][0]
            if out and out[-1][0] == c:
                out[-1][1] += ch
            else:
                out.append([c, ch])
        return out

    def width(self, name, size, text, gap=0):
        return sum(self.font(name, size, c).getlength(t) for c, t in self.runs(text)) + gap * (len(text) - 1)

    def text(self, d, x, y, text, name, size, fill, anchor="mm", gap=0, fit=None):
        while fit and self.width(name, size, text, gap) > fit and size > 6:
            size -= 1
        w = self.width(name, size, text, gap)
        x -= {"l": 0, "m": w / 2, "r": w}[anchor[0]]
        for c, t in self.runs(text):
            f = self.font(name, size, c)
            for ch in ([t] if not gap else t):
                d.text((x, y), ch, font=f, fill=fill, anchor="l" + anchor[1])
                x += f.getlength(ch) + gap


def noise(h, w, beta, seed):
    r = np.random.default_rng(seed)
    f = np.fft.fft2(r.standard_normal((h, w)))
    k = np.hypot(np.fft.fftfreq(h)[:, None] * h, np.fft.fftfreq(w)[None] * w)
    k[0, 0] = 1
    v = np.real(np.fft.ifft2(f / k ** (beta / 2)))
    return np.clip((v - np.percentile(v, 1)) / (np.percentile(v, 99) - np.percentile(v, 1)), 0, 1)


def wear(im, seed, rust=0.0, dirt=0.25, tone=(120, 104, 80)):
    a = np.asarray(im.convert("RGB"), np.float32)
    h, w = a.shape[:2]
    a *= (0.86 + 0.16 * noise(h, w, 1.6, seed))[..., None]
    t = np.clip((noise(h, w, 2.6, seed + 1) - 0.5) * 2, 0, 1)[..., None] * dirt
    a = a * (1 - t) + np.array(tone, np.float32) * t
    if rust:
        q = np.clip((noise(h, w, 2.4, seed + 2) + 0.2 * noise(h, w, 1, seed + 3) - (1.12 - rust)) * 9, 0, 1)[..., None]
        a = a * (1 - q) + np.array((116, 66, 40), np.float32) * (0.8 + 0.4 * noise(h, w, 1.2, seed + 4))[..., None] * q
    return Image.fromarray(np.clip(a, 0, 255).astype("uint8"))


def signs(folder):
    pen = Pen(folder)
    out = {}

    def place(name, im):
        out[name] = im

    def board(name, w, h, bg, draw, seed, rust=0.12, dirt=0.25):
        im = Image.new("RGB", (w * S, h * S), bg)
        draw(ImageDraw.Draw(im), w * S, h * S)
        place(name, wear(im.resize((w, h), Image.LANCZOS), seed, rust, dirt))

    def frame(d, w, h, c, t=5, o=6):
        d.rectangle([o * S, o * S, w - o * S, h - o * S], outline=c, width=t)


    # Long shop signs, one unit of height for five of width.
    def shop(text, font, fg, size, sub=None, gap=6, line=None):
        def draw(d, w, h):
            if line:
                d.rectangle([0, h * 0.86, w, h], fill=line)
                d.rectangle([0, 0, w, h * 0.07], fill=line)
            pen.text(d, w / 2, h * (0.42 if sub else 0.5), text, font, size * S, fg, gap=gap, fit=w * 0.9)
            if sub:
                pen.text(d, w / 2, h * 0.76, sub, "sans", int(size * 0.3) * S, fg, gap=4, fit=w * 0.9)
        return draw
    board("shop", 420, 82, (150, 44, 36), shop("ПРОДУКТЫ", "russo", (244, 232, 206), 52, line=(226, 190, 96)), 1)
    board("pharmacy", 420, 82, (38, 110, 84), shop("АПТЕКА", "russo", (238, 244, 236), 54, gap=26), 2)
    board("police", 420, 82, (38, 60, 106), shop("ПОЛИЦИЯ", "oswald", (236, 238, 244), 54, gap=26, line=(206, 212, 226)), 3)
    board("cafe", 420, 82, (92, 52, 36), shop("Кафе «Уют»", "lobster", (246, 214, 142), 58, gap=0), 4)
    board("garage", 420, 82, (42, 44, 48), shop("АВТОСЕРВИС", "russo", (240, 178, 52), 46, "ШИНОМОНТАЖ  РЕМОНТ  МОЙКА", line=(240, 178, 52)), 5, 0.2)
    board("hospital", 420, 82, (232, 234, 230), shop("БОЛЬНИЦА", "oswald", (176, 40, 36), 58, gap=20), 6, 0.16)
    board("emergency", 300, 58, (176, 40, 36), shop("ПРИЁМНОЕ ОТДЕЛЕНИЕ", "sans", (246, 240, 232), 30), 7)
    board("fuel", 300, 58, (36, 88, 150), shop("АЗС  СЕВЕРНАЯ", "russo", (244, 244, 240), 34, gap=4, line=(236, 190, 60)), 8, 0.2)
    board("farm", 300, 58, (120, 82, 50), shop("Тихая ферма", "lobster", (250, 232, 190), 42, gap=2), 9, 0)
    board("bor", 300, 58, (112, 78, 46), shop("Сосновый бор", "lobster", (250, 236, 196), 42, gap=2), 12, 0)
    board("quarry", 300, 58, (206, 160, 52), shop("РЖАВЫЙ КАРЬЕР", "oswald", (44, 36, 28), 34, gap=4), 13, 0.34)
    board("depot", 300, 58, (52, 74, 92), shop("ГРУЗОВОЕ ДЕПО", "oswald", (236, 232, 216), 34, gap=4), 14, 0.26)
    board("town", 196, 58, (40, 84, 160), lambda d, w, h: (frame(d, w, h, (240, 242, 246), 6, 3), pen.text(d, w / 2, h / 2, "СЕВЕРСК", "sans", 34 * S, (244, 246, 250), gap=6, fit=w * 0.86)), 10)
    board("library", 300, 58, (70, 74, 66), shop("ГАРАЖ № 7", "oswald", (226, 220, 196), 36, gap=10), 11, 0.2)
    board("kiosk", 196, 58, (196, 84, 40), shop("ПРЕССА", "russo", (250, 236, 206), 34, gap=8), 12)
    board("house12", 96, 58, (36, 66, 120), lambda d, w, h: (pen.text(d, w / 2, h * 0.3, "ул. Лесная", "sans", 14 * S, (240, 242, 246)), pen.text(d, w / 2, h * 0.68, "12", "russo", 27 * S, (240, 242, 246))), 13)
    board("tickets", 196, 40, (238, 206, 92), shop("АВТОБУС  № 7", "sans", (40, 40, 44), 24, gap=4), 14)
    board("exit", 118, 40, (26, 120, 76), shop("ВЫХОД", "sans", (238, 248, 240), 24, gap=6), 15, 0)
    board("ward", 118, 40, (226, 232, 230), shop("ПАЛАТА", "sans", (40, 80, 96), 24, gap=5), 16, 0)
    board("surgery", 196, 40, (226, 232, 230), shop("ОПЕРАЦИОННАЯ", "sans", (170, 40, 36), 23, gap=3), 17, 0)
    board("xray", 118, 40, (226, 232, 230), shop("РЕНТГЕН", "sans", (40, 80, 96), 23, gap=3), 18, 0)
    board("lab", 196, 40, (226, 232, 230), shop("ЛАБОРАТОРИЯ", "sans", (40, 80, 96), 23, gap=3), 19, 0)
    board("reception", 196, 40, (226, 232, 230), shop("РЕГИСТРАТУРА", "sans", (40, 80, 96), 23, gap=3), 20, 0)

    # Warning plates.
    def danger(text, sub, bg, fg):
        return lambda d, w, h: (frame(d, w, h, fg, 8, 4), pen.text(d, w / 2, h * 0.36, text, "russo", 26 * S, fg, fit=w * 0.82), pen.text(d, w / 2, h * 0.7, sub, "sans", 15 * S, fg, fit=w * 0.82))
    board("quarantine", 160, 80, (236, 190, 52), danger("КАРАНТИН", "ВХОД ЗАПРЕЩЁН", 0, (30, 28, 26)), 21, 0.2)
    board("stopsign", 160, 80, (176, 40, 34), danger("СТОЙ", "ПРЕДЪЯВИ ПРОПУСК", 0, (246, 238, 226)), 22, 0.18)
    board("noentry", 160, 80, (226, 226, 220), danger("НЕ ВХОДИТЬ", "ОПАСНАЯ ЗОНА", 0, (176, 40, 34)), 23, 0.18)

    # Posters and papers.
    def poster(bg, title, sub, fg, art=None):
        def draw(d, w, h):
            if art:
                art(d, w, h)
            pen.text(d, w / 2, h * 0.12, title, "russo", 22 * S, fg, fit=w * 0.88)
            pen.text(d, w / 2, h * 0.92, sub, "sans", 12 * S, fg, fit=w * 0.88)
        return draw

    def cross(d, w, h):
        c, r, t = (184, 40, 36), w * 0.27, w * 0.1
        d.rectangle([w / 2 - r, h * 0.5 - t, w / 2 + r, h * 0.5 + t], fill=c)
        d.rectangle([w / 2 - t, h * 0.5 - r, w / 2 + t, h * 0.5 + r], fill=c)

    def hill(d, w, h):
        d.rectangle([0, h * 0.2, w, h * 0.84], fill=(240, 196, 120))
        d.ellipse([w * 0.55, h * 0.26, w * 0.83, h * 0.46], fill=(250, 238, 190))
        d.polygon([(0, h * 0.7), (w * 0.3, h * 0.42), (w * 0.62, h * 0.72), (w, h * 0.5), (w, h * 0.84), (0, h * 0.84)], fill=(74, 100, 84))
        d.polygon([(0, h * 0.78), (w * 0.5, h * 0.64), (w, h * 0.8), (w, h * 0.84), (0, h * 0.84)], fill=(48, 72, 62))

    def face(d, w, h):
        d.rectangle([w * 0.2, h * 0.22, w * 0.8, h * 0.72], fill=(196, 188, 172))
        d.ellipse([w * 0.36, h * 0.27, w * 0.64, h * 0.52], fill=(110, 96, 84))
        d.pieslice([w * 0.25, h * 0.5, w * 0.75, h * 0.98], 180, 360, fill=(78, 74, 72))

    def eyes(d, w, h):
        for i, (t, s) in enumerate((("Ш Б", 34), ("М Н К", 25), ("Ы М Б Ш", 18), ("Б Ы Н К М", 13), ("И Н Ш М К Ы", 9))):
            pen.text(d, w / 2, h * (0.17 + i * 0.165), t, "sans", s * S, (30, 30, 32))

    def bones(d, w, h):
        d.rectangle([0, 0, w, h], fill=(18, 26, 36))
        c = (176, 200, 214)
        d.rectangle([w * 0.47, h * 0.12, w * 0.53, h * 0.88], fill=c)
        for i in range(7):
            y = h * (0.2 + i * 0.085)
            for m in (-1, 1):
                x0, x1 = sorted((w / 2, w / 2 + m * w * 0.36))
                d.arc([x0 - w * 0.1, y - h * 0.05, x1 + w * 0.02, y + h * 0.12], 180 if m < 0 else 270, 270 if m < 0 else 360, fill=c, width=9)
        d.ellipse([w * 0.3, h * 0.74, w * 0.7, h * 0.92], outline=c, width=10)

    def plan(d, w, h):
        d.rectangle([w * 0.06, h * 0.2, w * 0.94, h * 0.86], fill=(206, 214, 186))
        for a, b in (((0.06, 0.5), (0.94, 0.58)), ((0.42, 0.2), (0.5, 0.86)), ((0.5, 0.56), (0.9, 0.24))):
            d.line([w * a[0], h * a[1], w * b[0], h * b[1]], fill=(244, 240, 220), width=16)
        for x, y in ((0.14, 0.26), (0.24, 0.28), (0.56, 0.3), (0.2, 0.64), (0.6, 0.66), (0.72, 0.7), (0.32, 0.7)):
            d.rectangle([w * x, h * y, w * (x + 0.08), h * (y + 0.08)], fill=(150, 120, 100))
        d.ellipse([w * 0.7, h * 0.36, w * 0.8, h * 0.44], outline=(190, 40, 34), width=9)
        d.line([w * 0.47, h * 0.52, w * 0.72, h * 0.42], fill=(190, 40, 34), width=7)

    def sums(d, w, h):
        for i, t in enumerate(("Молоко 45", "Хлеб 30", "Мука 62", "Соль 18", "Чай 90")):
            pen.text(d, w * 0.14, h * (0.36 + i * 0.13), t, "caveat", 17 * S, (238, 238, 228), "lm")
    board("wash", 92, 124, (222, 230, 226), poster(0, "МОЙТЕ РУКИ", "Берегите себя", (40, 84, 96), cross), 24, 0)
    board("travel", 92, 124, (236, 226, 200), poster(0, "СЕВЕР ЖДЁТ", "Озеро. Лес. Тишина.", (60, 74, 66), hill), 25, 0)
    board("missing", 92, 124, (230, 224, 208), poster(0, "ПРОПАЛ", "Помогите найти", (34, 32, 32), face), 26, 0)
    board("eyes", 92, 124, (240, 240, 234), eyes, 27, 0, 0.12)
    board("bones", 92, 124, (18, 26, 36), bones, 28, 0, 0.1)
    board("plan", 160, 116, (234, 228, 206), poster(0, "ПЛАН РАЙОНА", "Вы здесь", (50, 56, 60), plan), 29, 0)
    board("menu", 116, 116, (34, 44, 40), lambda d, w, h: (frame(d, w, h, (150, 110, 70), 14, 2), pen.text(d, w / 2, h * 0.17, "Сегодня", "lobster", 25 * S, (244, 230, 190)), sums(d, w, h)), 30, 0, 0.14)
    board("kitchen", 92, 116, (238, 230, 210), lambda d, w, h: (pen.text(d, w / 2, h * 0.14, "ОКТЯБРЬ", "sans", 15 * S, (176, 40, 34)), [pen.text(d, w * (0.14 + (i % 7) * 0.12), h * (0.3 + i // 7 * 0.13), str(i + 1), "text", 9 * S, (176, 40, 34) if i % 7 > 4 else (50, 50, 52)) for i in range(31)], [d.line([w * (0.1 + (i % 7) * 0.12), h * (0.27 + i // 7 * 0.13), w * (0.18 + (i % 7) * 0.12), h * (0.33 + i // 7 * 0.13)], fill=(40, 60, 130), width=4) for i in range(17)]), 31, 0, 0.12)

    # Pictures, screens, papers.
    def lake(d, w, h):
        d.rectangle([0, 0, w, h], fill=(150, 184, 200))
        d.polygon([(0, h * 0.5), (w * 0.25, h * 0.25), (w * 0.5, h * 0.5), (w * 0.72, h * 0.3), (w, h * 0.52), (w, h), (0, h)], fill=(92, 116, 110))
        d.rectangle([0, h * 0.58, w, h], fill=(110, 156, 176))
        for i in range(8):
            d.line([w * (0.1 + 0.1 * i), h * (0.64 + (i * 37 % 10) * 0.03), w * (0.2 + 0.1 * i), h * (0.64 + (i * 37 % 10) * 0.03)], fill=(190, 214, 222), width=5)
        for i in range(6):
            x = w * (0.04 + i * 0.05)
            d.polygon([(x, h * 0.36), (x + w * 0.035, h * 0.62), (x - w * 0.035, h * 0.62)], fill=(44, 70, 56))
        frame(d, w, h, (120, 84, 48), 22, 1)

    def still(d, w, h):
        d.rectangle([0, 0, w, h], fill=(96, 74, 60))
        d.rectangle([0, h * 0.68, w, h], fill=(150, 112, 76))
        d.polygon([(w * 0.38, h * 0.72), (w * 0.62, h * 0.72), (w * 0.66, h * 0.44), (w * 0.34, h * 0.44)], fill=(70, 110, 130))
        for i, (x, y, c) in enumerate(((0.36, 0.34, (222, 150, 160)), (0.5, 0.24, (236, 206, 120)), (0.63, 0.34, (222, 120, 90)), (0.44, 0.4, (240, 236, 226)), (0.57, 0.42, (190, 120, 170)))):
            d.ellipse([w * (x - 0.09), h * (y - 0.09), w * (x + 0.09), h * (y + 0.09)], fill=c)
        frame(d, w, h, (190, 150, 80), 22, 1)

    def people(d, w, h):
        d.rectangle([0, 0, w, h], fill=(204, 188, 160))
        for x, y, r, c in ((0.3, 0.4, 0.1, (90, 70, 56)), (0.54, 0.34, 0.11, (70, 56, 46)), (0.74, 0.5, 0.075, (110, 84, 62))):
            d.ellipse([w * (x - r), h * (y - r * 0.8), w * (x + r), h * (y + r * 0.8)], fill=(214, 176, 146))
            d.pieslice([w * (x - r), h * (y - r * 0.95), w * (x + r), h * (y + r * 0.7)], 180, 360, fill=c)
            d.pieslice([w * (x - r * 1.9), h * (y + r * 0.7), w * (x + r * 1.9), h * (y + r * 4.6)], 180, 360, fill=c)
        frame(d, w, h, (60, 46, 36), 22, 1)

    def screen(d, w, h):
        d.rectangle([0, 0, w, h], fill=(14, 40, 44))
        for i in range(9):
            d.line([w * 0.08, h * (0.14 + i * 0.09), w * (0.3 + (i * 53 % 60) / 100), h * (0.14 + i * 0.09)], fill=(80, 206, 170), width=7)

    def pulse(d, w, h):
        d.rectangle([0, 0, w, h], fill=(10, 24, 28))
        pts = [(0, .4), (.18, .4), (.23, .3), (.28, .4), (.34, .46), (.38, .1), (.43, .66), (.48, .4), (.62, .4), (.68, .32), (.74, .4), (1, .4)]
        d.line([(w * x, h * y) for x, y in pts], fill=(90, 240, 150), width=9)
        d.line([(0, h * 0.8), (w * 0.3, h * 0.74), (w * 0.5, h * 0.82), (w * 0.8, h * 0.75), (w, h * 0.8)], fill=(90, 190, 240), width=7)

    def clock(d, w, h):
        d.rectangle([0, 0, w, h], fill=(196, 188, 174))
        d.ellipse([w * 0.03, h * 0.03, w * 0.97, h * 0.97], fill=(70, 54, 44))
        d.ellipse([w * 0.1, h * 0.1, w * 0.9, h * 0.9], fill=(240, 236, 222))
        for i in range(12):
            a = i * 0.5236
            d.line([w / 2 + np.sin(a) * w * 0.31, h / 2 - np.cos(a) * h * 0.31, w / 2 + np.sin(a) * w * 0.37, h / 2 - np.cos(a) * h * 0.37], fill=(40, 38, 38), width=7)
        d.line([w / 2, h / 2, w * 0.36, h * 0.34], fill=(30, 28, 28), width=11)
        d.line([w / 2, h / 2, w * 0.56, h * 0.17], fill=(30, 28, 28), width=7)

    def note(lines, bg=(238, 230, 200)):
        def draw(d, w, h):
            for i, t in enumerate(lines):
                pen.text(d, w * 0.08, h * (0.17 + i * 0.7 / max(1, len(lines) - 1)), t, "caveat", 17 * S, (44, 54, 96), "lm", fit=w * 0.86)
        return draw

    def cork(d, w, h):
        frame(d, w, h, (120, 84, 50), 16, 1)
        r = np.random.default_rng(5)
        spots = [(0.1, 0.16), (0.34, 0.12), (0.6, 0.18), (0.8, 0.14), (0.16, 0.54), (0.42, 0.52), (0.68, 0.56)]
        for x, y in spots:
            c = [(238, 234, 220), (226, 214, 170), (206, 220, 226)][r.integers(0, 3)]
            d.rectangle([w * x, h * y, w * (x + 0.15), h * (y + 0.28)], fill=c)
            for k in range(4):
                d.line([w * (x + 0.02), h * (y + 0.05 + k * 0.055), w * (x + 0.12), h * (y + 0.05 + k * 0.055)], fill=(120, 120, 124), width=3)
            d.ellipse([w * (x + 0.066), h * (y - 0.01), w * (x + 0.09), h * (y + 0.03)], fill=(190, 40, 34))
        for a, b in ((0, 5), (5, 3), (1, 5), (5, 6)):
            d.line([w * (spots[a][0] + 0.078), h * (spots[a][1] + 0.01), w * (spots[b][0] + 0.078), h * (spots[b][1] + 0.01)], fill=(190, 40, 34), width=4)

    def lines(d, w, h):
        r = np.random.default_rng(9)
        for i in range(13):
            d.line([w * 0.1, h * (0.12 + i * 0.062), w * (0.6 + r.random() * 0.3), h * (0.12 + i * 0.062)], fill=(96, 98, 104), width=4)

    def news(d, w, h):
        pen.text(d, w / 2, h * 0.12, "СЕВЕРНЫЙ КРАЙ", "serif", 14 * S, (30, 30, 30), fit=w * 0.9)
        pen.text(d, w / 2, h * 0.27, "ГОРОД ЗАКРЫТ", "russo", 15 * S, (30, 30, 30), fit=w * 0.9)
        d.rectangle([w * 0.08, h * 0.38, w * 0.5, h * 0.66], fill=(120, 118, 112))
        for i in range(9):
            for a, b in ((0.55, 0.92),) + (((0.08, 0.5),) if i > 5 else ()):
                d.line([w * a, h * (0.4 + i * 0.062), w * b, h * (0.4 + i * 0.062)], fill=(120, 118, 114), width=3)
    board("lake", 124, 88, (0, 0, 0), lake, 41, 0, 0.12)
    board("still", 88, 110, (0, 0, 0), still, 42, 0, 0.12)
    board("family", 110, 88, (0, 0, 0), people, 43, 0, 0.18)
    board("screen", 88, 70, (14, 40, 44), screen, 44, 0, 0.05)
    board("pulse", 88, 70, (10, 24, 28), pulse, 45, 0, 0.03)
    board("clock", 72, 72, (0, 0, 0), clock, 46, 0, 0.08)
    board("note", 80, 80, (238, 230, 200), note(("Мы ушли", "на север.", "Не ждите.", "Мама")), 47, 0, 0.16)
    board("note2", 80, 80, (226, 232, 214), note(("Ключ под", "ковриком", "Семья", "Орловых")), 48, 0, 0.16)
    board("cork", 196, 108, (186, 144, 96), cork, 49, 0, 0.12)
    board("sheet1", 66, 88, (238, 236, 226), lines, 50, 0, 0.12)
    board("news", 88, 108, (226, 220, 204), news, 51, 0, 0.2)
    board("plateA", 118, 26, (236, 236, 232), lambda d, w, h: (frame(d, w, h, (30, 30, 32), 4, 1), pen.text(d, w / 2, h / 2, "А 417 МК 29", "sans", 19 * S, (26, 26, 28), fit=w * 0.88)), 52, 0.1)
    board("plateB", 118, 26, (236, 236, 232), lambda d, w, h: (frame(d, w, h, (30, 30, 32), 4, 1), pen.text(d, w / 2, h / 2, "Н 208 ОР 29", "sans", 19 * S, (26, 26, 28), fit=w * 0.88)), 53, 0.1)
    board("price", 118, 90, (30, 40, 60), lambda d, w, h: [(pen.text(d, w * 0.1, h * (0.2 + i * 0.3), a, "russo", 17 * S, (244, 196, 60), "lm"), pen.text(d, w * 0.92, h * (0.2 + i * 0.3), b, "sans", 19 * S, (240, 240, 236), "rm")) for i, (a, b) in enumerate((("АИ 92", "00.00"), ("АИ 95", "00.00"), ("ДТ", "00.00")))], 54, 0.14)
    board("ambulance", 150, 36, (240, 240, 236), lambda d, w, h: pen.text(d, w / 2, h / 2, "СКОРАЯ ПОМОЩЬ", "sans", 21 * S, (186, 40, 36), gap=2, fit=w * 0.92), 55, 0)
    board("copcar", 118, 36, (240, 240, 238), lambda d, w, h: pen.text(d, w / 2, h / 2, "ПОЛИЦИЯ", "oswald", 24 * S, (36, 60, 120), gap=4, fit=w * 0.9), 56, 0)
    board("redcross", 72, 72, (240, 240, 236), lambda d, w, h: (d.rectangle([w * 0.16, h * 0.4, w * 0.84, h * 0.6], fill=(190, 38, 34)), d.rectangle([w * 0.4, h * 0.16, w * 0.6, h * 0.84], fill=(190, 38, 34))), 57, 0.06)
    board("bus", 60, 72, (240, 208, 80), lambda d, w, h: (pen.text(d, w / 2, h * 0.28, "А", "russo", 34 * S, (40, 40, 44)), pen.text(d, w / 2, h * 0.7, "7  12", "sans", 17 * S, (40, 40, 44))), 58, 0.1)
    return out


def shelves():
    """Eight strips, 512 px wide: books, files, tins, packs, bottles, medicine, jars, tools."""
    r = np.random.default_rng(3)
    W, H = N * S, 64 * S
    out = {}
    books = [(120, 44, 38), (44, 70, 92), (70, 92, 66), (172, 132, 70), (88, 60, 84), (196, 186, 160), (52, 52, 58), (140, 88, 52), (40, 96, 92), (184, 96, 60)]

    def row(i, name, bg, draw):
        im = Image.new("RGB", (W, H), bg)
        draw(ImageDraw.Draw(im))
        out[name] = wear(im.resize((N, 64), Image.LANCZOS), 300 + i, 0, 0.12)

    def spines(d):
        x = 0
        while x < W:
            w, h, c = int(r.integers(7, 17)) * S, int(r.integers(42, 61)) * S, books[r.integers(0, 10)]
            d.rectangle([x, H - h, x + w - 3, H], fill=c)
            d.rectangle([x, H - h, x + 3, H], fill=tuple(min(255, int(q * 1.35)) for q in c))
            g = (226, 206, 150) if sum(c) < 360 else (90, 70, 50)
            for y in (0.16, 0.24, 0.8):
                d.line([x + 5, H - h * (1 - y), x + w - 8, H - h * (1 - y)], fill=g, width=4)
            x += w

    def folders(d):
        for x in range(0, W, 21 * S):
            c = [(44, 74, 120), (150, 48, 40), (60, 100, 76), (54, 54, 60), (206, 160, 70)][r.integers(0, 5)]
            if r.random() < 0.12:
                continue
            d.rectangle([x, 5 * S, x + 20 * S, H], fill=c)
            d.rectangle([x + 4 * S, 14 * S, x + 16 * S, 38 * S], fill=(236, 232, 220))
            for k in range(3):
                d.line([x + 6 * S, (19 + k * 6) * S, x + 14 * S, (19 + k * 6) * S], fill=(120, 120, 126), width=3)
            d.ellipse([x + 7 * S, 46 * S, x + 13 * S, 52 * S], fill=(30, 30, 34))

    def tins(d):
        for x in range(0, W, 26 * S):
            if r.random() < 0.1:
                continue
            c = [(176, 48, 40), (60, 110, 150), (206, 160, 60), (76, 124, 76), (214, 206, 190), (196, 96, 44)][r.integers(0, 6)]
            for y0, y1 in ((8, 35), (36, 63)):
                if y0 == 8 and r.random() < 0.3:
                    continue
                d.rectangle([(x + 2 * S), y0 * S, x + 24 * S, y1 * S], fill=(190, 192, 192))
                d.rectangle([(x + 2 * S), (y0 + 3) * S, x + 24 * S, (y1 - 3) * S], fill=c)
                d.rectangle([(x + 2 * S), (y0 + 3) * S, x + 5 * S, (y1 - 3) * S], fill=tuple(int(q * 0.7) for q in c))
                d.ellipse([x + 8 * S, (y0 + 7) * S, x + 19 * S, (y0 + 19) * S], fill=(244, 236, 214))

    def packs(d):
        x = 0
        while x < W:
            w, h = int(r.integers(22, 40)) * S, int(r.integers(38, 60)) * S
            c = [(214, 90, 48), (232, 190, 70), (70, 120, 170), (196, 60, 60), (240, 232, 214), (90, 140, 90), (150, 84, 130)][r.integers(0, 7)]
            if r.random() > 0.08:
                d.rectangle([x + 3, H - h, x + w - 4, H], fill=c)
                q = (250, 244, 226) if sum(c) < 560 else (150, 60, 44)
                d.rectangle([x + w * 0.14, H - h * 0.82, x + w * 0.86, H - h * 0.58], fill=q)
                d.ellipse([x + w * 0.28, H - h * 0.46, x + w * 0.72, H - h * 0.14], fill=tuple(int(v * 0.72) for v in c))
            x += w

    def bottles(d):
        for x in range(0, W, 17 * S):
            if r.random() < 0.12:
                continue
            c = [(60, 104, 72), (120, 74, 38), (170, 200, 206), (200, 170, 80), (150, 50, 44)][r.integers(0, 5)]
            h = int(r.integers(46, 58)) * S
            d.rounded_rectangle([x + 2 * S, H - h * 0.68, x + 15 * S, H], 3 * S, fill=c)
            d.rectangle([x + 6 * S, H - h, x + 11 * S, H - h * 0.6], fill=c)
            d.rectangle([x + 6 * S, H - h, x + 11 * S, H - h + 4 * S], fill=(210, 60, 50))
            d.rectangle([x + 2 * S, H - h * 0.48, x + 15 * S, H - h * 0.18], fill=(238, 230, 208))
            d.line([x + 4 * S, H - h * 0.64, x + 4 * S, H - 4 * S], fill=tuple(min(255, int(q * 1.5)) for q in c), width=3)

    def medicine(d):
        x = 0
        while x < W:
            w, h = int(r.integers(16, 34)) * S, int(r.integers(22, 54)) * S
            c = [(240, 240, 236), (226, 238, 240), (244, 236, 226)][r.integers(0, 3)]
            q = [(40, 120, 150), (190, 50, 46), (70, 140, 90), (220, 140, 50)][r.integers(0, 4)]
            if r.random() > 0.1:
                d.rectangle([x + 3, H - h, x + w - 4, H], fill=c)
                d.rectangle([x + 3, H - h, x + w - 4, H - h * 0.72], fill=q)
                d.line([x + w * 0.2, H - h * 0.5, x + w * 0.8, H - h * 0.5], fill=(90, 96, 104), width=5)
                d.line([x + w * 0.2, H - h * 0.34, x + w * 0.6, H - h * 0.34], fill=(150, 156, 160), width=4)
            x += w

    def jars(d):
        for x in range(0, W, 30 * S):
            c = [(176, 44, 40), (206, 130, 44), (120, 140, 60), (110, 50, 70), (226, 190, 90)][r.integers(0, 5)]
            if r.random() < 0.1:
                continue
            d.rounded_rectangle([x + 2 * S, 18 * S, x + 27 * S, H], 5 * S, fill=tuple(int(q * 0.8) for q in c))
            for k in range(9):
                px, py = x + int(r.integers(5, 22)) * S, int(r.integers(24, 56)) * S
                d.ellipse([px - 4 * S, py - 4 * S, px + 4 * S, py + 4 * S], fill=tuple(min(255, int(q * (0.9 + 0.4 * r.random()))) for q in c))
            d.rectangle([x + 5 * S, 9 * S, x + 24 * S, 19 * S], fill=(206, 196, 170))
            d.line([x + 5 * S, 24 * S, x + 5 * S, 58 * S], fill=(236, 226, 206), width=5)

    def parts(d):
        x = 0
        while x < W:
            w = int(r.integers(26, 46)) * S
            c = [(70, 78, 84), (176, 60, 44), (54, 84, 116), (150, 120, 80), (110, 114, 116)][r.integers(0, 5)]
            h = int(r.integers(26, 52)) * S
            if r.random() > 0.14:
                d.rectangle([x + 4, H - h, x + w - 6, H], fill=c)
                d.rectangle([x + 4, H - h, x + w - 6, H - h + 6 * S], fill=tuple(int(q * 0.7) for q in c))
                d.rectangle([x + w * 0.3, H - h * 0.6, x + w * 0.7, H - h * 0.34], fill=(226, 214, 180))
            x += w
    dark = (44, 34, 28)
    row(0, "books", dark, spines)
    row(1, "folders", (52, 54, 58), folders)
    row(2, "tins", dark, tins)
    row(3, "packs", dark, packs)
    row(4, "bottles", dark, bottles)
    row(5, "medicine", (96, 112, 116), medicine)
    row(6, "jars", dark, jars)
    row(7, "parts", (48, 48, 52), parts)
    return out
