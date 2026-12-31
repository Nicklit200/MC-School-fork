// Rope, cloth, bandage, first aid: what he twists, weaves and rolls. See kits.js.
const HAY = [0xcdb465, 0xb79a4e, 0x9d8a3f], LINEN = 0xf4efd8, JUICE = 0xb8283a, TAPE = 0x2f6fb0, RED = 0xb8342a;
const P = Math.PI, { sin, cos, max } = Math;
const ring = (r, x, n = 40, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + ((to - from) * i) / n) * 2 * P; return [cos(a) * r, sin(a) * r, x]; });

export const KIT = {
  // ---------------------------------------------------------------- a bundle of grass, and his finger runs round and round
  rope: {
    where: "hand", scale: 460, at: [30, -6], show: "sway", left: "fiber",
    parts: [
      { id: "sheaf", name: "Пучок", at: [-200, 104, -8], from: [-0.1, 0.05], sound: "rope", act: "press",
        draw(o) {
          const s = o.own("_sheaf"), w = o.own("+wreath");
          HAY.forEach((h, i) => s.tuft(h, -0.2, (i - 1) * 0.03, 16, 0.4, { wide: 0.2, r: 0.006, seed: i }));
          for (let i = 0; i < 9; i++) w.wire("plain", HAY[i % 3], ring(0.155 + ((i % 3) - 1) * 0.015, 0.01 * (i % 4), 24).map(([a, b, x]) => [x, a, b]), 0.008, 5);
          for (let i = 0; i < 3; i++) o.own("+loop" + i).rope(0xcaa768, ring([0.125, 0.185, 0.155][i], [0, 0, -0.04][i], 60), 0.024);
          o.own("+end").rope(0xcaa768, [[0.12, 0.15, -0.02], [0.2, 0.2, 0], [0.34, 0.2, 0]], 0.024);
        } },
    ],
    last: { do: "turn", text: "Скрутите верёвку", at: [0, 0], r: 0.155, turns: 2, sound: "desk-wind", show(u, c) { for (let i = 0; i < 3; i++) c.grow(c.own("+loop" + i), u * 3 > i + 0.5 ? 1 : 0); c.grow(c.own("+end"), u); } },
  },
  // ---------------------------------------------------------------- threads side by side, and with every stroke a hand's breadth of cloth
  cloth: {
    where: "hand", scale: 500, at: [20, -14], show: "sway", left: "fiber",
    parts: [
      { id: "warp", name: "Нити", at: [-210, 116, -3], from: [-0.08, 0], sound: "string",
        draw(o) {
          o.own("_hank").tuft(0xcdb465, -0.13, 0, 14, 0.27, { wide: 0.14 });
          const w = o.own("+warp");
          for (let i = 0; i < 20; i++) w.wire("plain", 0xcdb465, [[0, -0.21 + i * 0.022, -0.17], [0, -0.21 + i * 0.022, 0.17]], 0.003, 4);
          o.own("+cloth").slab("cloth", LINEN, [[-0.22, -0.15], [0.22, -0.15], [0.22, 0.15], [-0.22, 0.15]], 0.014);
        } },
    ],
    last: { do: "rub", text: "Сотките ткань", tool: "hand", path: [[-0.18, 0], [0.18, 0]], times: 3, show(u, c) { c.come(c.own("+cloth"), u, [[0, -0.15], [0, 0.15]]); } },
  },
  // ---------------------------------------------------------------- a strip, berries that burst on it, and it rolls itself up
  bandage: {
    where: "hand", scale: 470, at: [20, -14], show: "sway", left: "berry",
    parts: [
      { id: "strip", name: "Ткань", at: [-218, 116, -6], from: [0, -0.05], sound: "cloth",
        draw(o) {
          o.own("_packet").slab("cloth", LINEN, [[-0.11, -0.1], [0.11, -0.1], [0.11, 0.1], [-0.11, 0.1]], 0.05);
          o.own("+tail").slab("cloth", LINEN, [[0, -0.1], [0.32, -0.1], [0.32, 0.1], [0, 0.1]], 0.01);
          o.own("+left", [0, 0, 0]).slab("cloth", LINEN, [[-0.34, -0.1], [0, -0.1], [0, 0.1], [-0.34, 0.1]], 0.01);
          o.own("+roll", [0, 0, 0]).wire("cloth", LINEN, [[-0.09, 0, -0.105], [-0.09, 0, 0.105]], 0.1, 16);
        } },
      { id: "berries", name: "Ягоды", at: [236, 116, 0], from: [0, -0.12], sound: "splash", act: { sec: 0.3, falls: "_berries", show(u, c) { c.grow(c.own("+stain"), u); } },
        draw(o) {
          const b = o.own("_berries", [0.155, 0, 0]);
          for (const [a, d] of [[0.125, -0.03], [0.185, -0.03], [0.155, 0.03]]) b.egg("shiny", 0xc8202a, a, d, [0.06, 0.06, 0.06], { x: -0.03 });
          o.own("+stain", [0.16, 0, 0]).mark(JUICE, [[0.05, -0.02, 0.03], [0.12, -0.08, 0.03], [0.24, -0.07, 0.03], [0.26, 0.01, 0.03], [0.22, 0.07, 0.03], [0.1, 0.07, 0.03]], 0.012, { both: false, kind: "plain" });
        } },
    ],
    last: { do: "turn", text: "Скатайте бинт", on: "strip", at: [-0.1, 0], turns: 1.5, show(u, c) { c.grow(c.own("+roll"), u); c.own("+left").scale.y = max(0.01, 1 - u); } },
  },
  // ---------------------------------------------------------------- white, a cross of tape, red all over, and off with the tape
  med: {
    where: "hand", scale: 420, at: [40, 4], show: "sway", left: "berry",
    parts: [
      { id: "bag", name: "Сумка", at: [-208, 78, 0], from: [-0.1, 0.05], sound: "cloth", act: "press",
        draw(o) { o.own("front").soft("cloth", LINEN, [[-0.24, -0.16, 0.04], [0.24, -0.16, 0.04], [0.25, 0.18, 0.06], [-0.25, 0.18, 0.06]], 0.12); o.rope(0x4a2c20, [[-0.09, -0.16, 0], [-0.07, -0.21, 0], [0.07, -0.21, 0], [0.09, -0.16, 0]], 0.012); } },
      { id: "roll", name: "Бинт", at: [262, -72, -10], from: [0, -0.22], sound: "cloth", act: "settle", draw(o) { o.lathe("cloth", LINEN, [[0, -0.12], [0.05, -0.12], [0.055, -0.1], [0.055, 0.1], [0.05, 0.12], [0, 0.12]], -0.1, { x: 0.05 }); } },
      { id: "tape", name: "Изолента", at: [262, 34, 0], from: [0, -0.1], sound: "tape",
        draw(o) { o.own("_ring").pin("shiny", TAPE, 0, 0, 0.075, 0.05, { seg: 20 }); for (const [n, h, x] of [["+white", 0xffffff, -0.062], ["+cross", TAPE, -0.066]]) o.own(n).mark(h, [[-0.105, -0.04], [0.105, -0.04], [0.105, 0.03], [-0.105, 0.03]], 0.001, { x, both: false }).mark(h, [[-0.035, -0.11], [0.035, -0.11], [0.035, 0.1], [-0.035, 0.1]], 0.001, { x, both: false }); } },
      { id: "berries", name: "Ягоды", at: [252, 130, 0], from: [0, -0.15], sound: "splash",
        draw(o) { const b = o.own("_berries", [-0.16, 0.13, -0.1]); for (const [a, d] of [[-0.19, 0.11], [-0.13, 0.11], [-0.16, 0.16]]) b.egg("shiny", 0xb8283a, a, d, [0.06, 0.06, 0.06], { x: -0.09 }); o.own("+juice").mark(RED, [[-0.2, 0.1, 0.03], [-0.12, 0.1, 0.03], [-0.12, 0.16, 0.03], [-0.2, 0.16, 0.03]], 0.001, { x: -0.062, both: false }); },
        then: { do: "rub", text: "Покрасьте сумку", tool: "hand", path: [[-0.2, 0.05], [0.2, 0.05]], times: 2, falls: "_berries", show(u, c) { c.tint(c.part("bag").own("front"), RED, u, [[0, -0.16], [0, 0.18]]); } } },
    ],
    last: { do: "pull", text: "Снимите изоленту", on: "tape", from: [-0.1, -0.1], to: [0.12, 0.12], show(u, c) { c.grow(c.own("+cross"), 1 - u); } },
  },
};
