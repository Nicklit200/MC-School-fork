// What grows in the cloth on the loom: twelve rows of stitches, the lowest one first. Half of every row is written down, the other half is its
// mirror. The picture is painted as it is woven, thread over thread, row by row: a clean one lies straight, a spoilt one is crooked and has
// holes.
import * as T from "three";

// . the ground, 1 red, 2 blue, 3 gold, 4 green. Twenty-one stitches and the one in the middle, from above downwards.
const PICTURES = [
  // Two deer before a spruce under a star.
  ["1.1.1.1.1.1.1.1.1.1.1.", "......................", "..3...2.2.2..........3", "......22222.........33", ".......222.........444", "........2222......4444", ".......222.......44444", "...2222222........4444", "...2222222......444444", "...2.2.2.2.........44.", "......................", "1.1.1.1.1.1.1.1.1.1.1."],
  // Spruces in a row.
  ["1111111111111111111111", "......................", ".....4..........4.....", "3...444...3....444...3", "...44444......44444...", "....444........444....", "...44444......44444...", "..4444444....4444444..", ".444444444..444444444.", ".....1..........1.....", "......................", "1111111111111111111111"],
  // Wolves, as on his cap: two ears, two eyes.
  ["2.2.2.2.2.2.2.2.2.2.2.", "......................", "...2.....2.......2....", "...22...22.......22..2", "3..2222222....3..22222", "...22.2.22.......22.22", "...2222222.......22222", "....22222.........2222", ".....222...........222", "......1.............11", "......................", "2.2.2.2.2.2.2.2.2.2.2."],
  // Stars of eight points.
  ["1..1..1..1..1..1..1..1", ".11.11.11.11.11.11.11.", "....2.2.......2.2.....", "..2..2..2...2..2..2...", "...22222.....22222...3", "2222.2.2222222.2.22222", "...22222.....22222...3", "..2..2..2...2..2..2...", "....2.2.......2.2.....", "......................", ".11.11.11.11.11.11.11.", "1..1..1..1..1..1..1..1"],
];
export const ROWS = 12, COLS = 43, MANY = PICTURES.length;
const HUE = { ".": "#efe3c8", 1: "#b5382b", 2: "#2f5578", 3: "#e2a93a", 4: "#4d7a4a" }, GOLD = { ".": "#f4cf6a", 1: "#e8992c", 2: "#c8842a", 3: "#fff0b0", 4: "#dca83c" };
// The thread of a row: the colour there is most of beside the ground.
const WEFT = { 1: 0xb5382b, 2: 0x2f5578, 3: 0xe2a93a, 4: 0x4d7a4a, ".": 0xefe3c8 };
const rowOf = (n, r) => { const half = PICTURES[n % MANY][ROWS - 1 - (r % ROWS)]; return half + [...half.slice(0, -1)].reverse().join(""); };
export const threadOf = (n, r) => { const many = {}; for (const c of rowOf(n, r)) if (c !== ".") many[c] = (many[c] || 0) + 1; return WEFT[Object.entries(many).sort((a, b) => b[1] - a[1])[0]?.[0] || "."]; };
// So large one stitch is on the sheet.
const S = 22;
export function sheet(n) {
  const c = document.createElement("canvas");
  c.width = COLS * S; c.height = ROWS * S;
  const g = c.getContext("2d"), tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  // how: "": clean, "bad": spoilt, "gold": with the golden thread.
  function row(r, how = "") {
    const text = rowOf(n, r), y0 = (ROWS - 1 - r) * S, hue = how === "gold" ? GOLD : HUE;
    for (let i = 0; i < COLS; i++) {
      // Nothing of a spoilt one is where it belongs.
      const off = how === "bad" ? Math.round(Math.sin(i * 1.7 + r) * 5 + Math.sin(i * 0.6) * 4) : 0, hole = how === "bad" && Math.sin(i * 2.3 + r * 1.3) > 0.72, x = i * S, y = y0 + off;
      g.fillStyle = hole ? "#2a2018" : hue[text[i]] || hue["."];
      g.fillRect(x, y, S, S);
      if (hole) continue;
      // Two threads over, two under: small cushions with a light upper edge.
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const X = x + (a * S) / 2, Y = y + (b * S) / 2, over = (a + b) % 2;
        g.fillStyle = over ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.13)"; g.fillRect(X + 1, Y + 1, S / 2 - 2, S / 2 - 2);
        g.fillStyle = over ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.05)"; g.fillRect(X + 2, Y + 1, S / 2 - 4, 2);
        g.fillStyle = "rgba(0,0,0,0.24)"; g.fillRect(X, Y + S / 2 - 1, S / 2, 1); g.fillRect(X + S / 2 - 1, Y, 1, S / 2);
      }
    }
    tex.needsUpdate = true;
  }
  for (let r = 0; r < ROWS; r++) row(r);
  return { tex, row, dispose: () => tex.dispose() };
}
