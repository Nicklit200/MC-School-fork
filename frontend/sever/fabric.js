// Woven cloth, knitted wool and leather for what he makes at the table. They are drawn here in grey, the colour comes from the
// thing itself, and only when something needs them for the first time. The same kind of material as metal and brick have, so the
// renderer needs no new program for them.
import * as T from "three";
import { M } from "./models.js";
import { TONES, spot } from "./camo.js";

const dice = (seed) => () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
// often: so much larger the picture is than those of the others.
function paper(n, fn, often = 1) {
  const c = document.createElement("canvas"), r = dice(77);
  c.width = c.height = n;
  fn(c.getContext("2d"), n, r);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  t.repeat.set(often, often);
  return t;
}
// Cloth with the spots of the army, see camo.js, and the threads one sees in it from near by. coat: 0: the first one, 1: ready.
let spots = null;
const army = (coat) => (c, n, r) => {
  spots ??= Uint8Array.from({ length: n * n }, (_, k) => { const [a, b] = spot((k % n) / n, Math.floor(k / n) / n); return a + b * 4; });
  const img = c.createImageData(n, n), hue = TONES.map((h) => [h >> 16, (h >> 8) & 255, h & 255]);
  for (let k = 0; k < n * n; k++) { const t = hue[coat ? spots[k] >> 2 : spots[k] & 3], w = ((k + Math.floor(k / n)) & 1 ? 1.05 : 0.95) * (0.95 + r() * 0.1); for (let i = 0; i < 3; i++) img.data[k * 4 + i] = Math.min(255, t[i] * w); img.data[k * 4 + 3] = 255; }
  c.putImageData(img, 0, 0);
};
const grey = (v, a = 1) => "rgba(" + [v, v, v].map(Math.round).join() + "," + a.toFixed(3) + ")";
const DRAW = {
  // Threads over and under each other.
  cloth: [128, (c, n, r) => {
    c.fillStyle = grey(226); c.fillRect(0, 0, n, n);
    for (let i = 0; i < n / 4; i++) for (let j = 0; j < n / 4; j++) { const over = (i + j) % 2, v = 214 + r() * 41; c.fillStyle = grey(v); if (over) c.fillRect(i * 4, j * 4 + 0.6, 4, 2.8); else c.fillRect(i * 4 + 0.6, j * 4, 2.8, 4); c.fillStyle = grey(120, 0.22); if (over) c.fillRect(i * 4, j * 4 + 3.2, 4, 0.8); else c.fillRect(i * 4 + 3.2, j * 4, 0.8, 4); }
    for (let i = 0; i < 40; i++) { c.fillStyle = r() < 0.5 ? grey(255, 0.14) : grey(90, 0.1); c.fillRect(r() * n, r() * n, 3 + r() * 22, 1); }
  }],
  // Stitch by stitch, each of them two leaning loops.
  knit: [128, (c, n, r) => {
    c.fillStyle = grey(128); c.fillRect(0, 0, n, n);
    const w = n / 8, h = n / 10;
    for (let i = 0; i < 8; i++) for (let j = -1; j < 11; j++) for (const s of [-1, 1]) { const v = 212 + ((i * 7 + ((j + 10) % 10) * 3 + s) % 5) * 9; c.save(); c.translate((i + 0.5) * w + s * w * 0.235, (j + 0.5) * h); c.rotate(s * -0.52); const g = c.createLinearGradient(-w * 0.2, 0, w * 0.2, 0); g.addColorStop(0, grey(v * 0.72)); g.addColorStop(0.5, grey(v)); g.addColorStop(1, grey(v * 0.76)); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, w * 0.2, h * 0.76, 0, 0, 7); c.fill(); c.restore(); }
    void r;
  }],
  // Fine wrinkles and pores.
  leather: [128, (c, n, r) => {
    c.fillStyle = grey(222); c.fillRect(0, 0, n, n);
    for (let i = 0; i < 46; i++) { const x = r() * n, y = r() * n, s = 9 + r() * 20, light = r() < 0.5; for (const [u, v] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) { const g = c.createRadialGradient(x + u, y + v, 0, x + u, y + v, s); g.addColorStop(0, grey(light ? 255 : 130, 0.17)); g.addColorStop(1, grey(light ? 255 : 130, 0)); c.fillStyle = g; c.fillRect(x + u - s, y + v - s, s * 2, s * 2); } }
    for (let i = 0; i < 260; i++) { const x = r() * n, y = r() * n, a = r() * 6.3, l = 2 + r() * 5; c.strokeStyle = grey(110, 0.2); c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 1, y + Math.sin(a) * l * 0.5 - 1, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    for (let i = 0; i < 420; i++) { c.fillStyle = grey(r() < 0.6 ? 100 : 255, 0.16); c.fillRect(r() * n, r() * n, 1, 1); }
  }],
  // The spots of the army: with the first coat of paint, and ready.
  camo0: [384, army(0), 0.36], camo: [384, army(1), 0.36],
};
// So many times the picture lies side by side on a metre.
export const FABRIC = { cloth: 4.2, knit: 5, leather: 3.4, camo0: 4.2, camo: 4.2 };
// models.js asks for it when it builds something, so nothing of this runs before the materials are there.
const mine = {};
export function fabric(k) {
  if (!DRAW[k]) return undefined;
  if (!mine[k]) { mine[k] = M.metal.clone(); Object.assign(mine[k], { map: paper(...DRAW[k]), roughness: k === "leather" ? 0.72 : 1, metalness: 0 }); }
  return mine[k];
}
