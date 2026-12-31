"""Puts the painted pictures into one sheet, things.webp: called by pictures.js with the folder, the size of a cell, the names in order and
the names that were painted just now.

Eight cells in a row. Every other cell stays as it is in the sheet of today, so one thing can be painted anew by itself, and a quick look
that still lies in the folder never gets into the sheet."""
import os, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SHEET = os.path.join(os.path.dirname(HERE), "things.webp")
folder, cell, names = sys.argv[1], int(sys.argv[2]), sys.argv[3].split(",")
fresh = set(sys.argv[4].split(",")) if len(sys.argv) > 4 else set(names)
COLS = 8


def blur(a, r):
    k = np.exp(-0.5 * (np.arange(-int(r * 3) - 1, int(r * 3) + 2) / r) ** 2)
    k /= k.sum()
    p = len(k) // 2
    for axis in (0, 1):
        a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, p, mode="edge"), k, "valid"), axis, a)
    return a


def small(path):
    # Colours weighted with how much is there, or every edge would get a dark seam; then a little crisper, as if drawn with a fine brush.
    im = Image.open(path).convert("RGBa").resize((cell, cell), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    alpha = a[..., 3:] / 255
    # What lies outside of the thing counts as nothing for the brush, so its edge does not become a border.
    def smear(r):
        return blur(a[..., :3], r) / np.maximum(blur(alpha, r), 1e-3)
    rgb = a[..., :3] / np.maximum(alpha, 1e-3)
    out = np.clip(rgb + ((rgb - smear(cell / 26)) * 0.16 + (rgb - smear(0.8)) * 0.4) * (alpha > 0.5), 0, 255) * (alpha > 0.004)
    return Image.fromarray(np.concatenate([out, alpha * 255], -1).round().astype(np.uint8), "RGBA")


rows = (len(names) + COLS - 1) // COLS
sheet = Image.new("RGBA", (COLS * cell, rows * cell))
old = Image.open(SHEET).convert("RGBA") if os.path.exists(SHEET) else None
for i, k in enumerate(names):
    at, path = ((i % COLS) * cell, (i // COLS) * cell), os.path.join(folder, k + ".png")
    if k in fresh and os.path.exists(path):
        sheet.paste(small(path), at)
    elif old and old.width == COLS * cell and at[1] + cell <= old.height:
        sheet.paste(old.crop((*at, at[0] + cell, at[1] + cell)), at)
    else:
        print("no picture of", k)
sheet.save(SHEET, quality=84, alpha_quality=88, method=6)
print(SHEET, sheet.size, os.path.getsize(SHEET) // 1024, "KB")
