// Rope, cloth, bandage, first aid: what he twists, weaves and rolls. See kits.js.
const HAY = [0xcdb465, 0xb79a4e, 0x9d8a3f], LINEN = 0xf4efd8, JUICE = 0xb8283a, TAPE = 0x2f6fb0;
const P = Math.PI, { sin, cos } = Math;
const ring = (r, x, n = 40, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + ((to - from) * i) / n) * 2 * P; return [cos(a) * r, sin(a) * r, x]; });

export const KIT = {
  rope: {
    where: "hand", scale: 460, at: [30, -6], show: "sway", left: "fiber",
    parts: [
      { id: "sheaf", name: "Пучок", at: [-206, 112, -8], from: [-0.1, 0.05], sound: "rope", act: "press",
        draw(o) { const s = o.own("_sheaf"); HAY.forEach((h, i) => s.tuft(h, -0.2, (i - 1) * 0.03, 16, 0.42, { wide: 0.2, r: 0.006, seed: i })); const w = o.own("+wreath"); for (let i = 0; i < 9; i++) w.wire("plain", HAY[i % 3], ring(0.155 + ((i % 3) - 1) * 0.03, -0.01 * (i % 4), 24).map(([a, b, x]) => [x, a, b]), 0.012, 5); } },
      { id: "strand", name: "Прядь", at: [250, 110, 8], from: [0.1, -0.05], sound: "rope", act: "slip",
        draw(o) { o.own("_strand", [0, 0, 0]).tuft(0xe3c878, -0.13, 0, 14, 0.28, { wide: 0.12, r: 0.006 }); o.own("+spiral").rope(0xe3c878, ring(0.2, -0.04, 30, 0, 0.8), 0.008); for (let i = 0; i < 3; i++) o.own("+loop" + i).rope(0xcaa768, ring([0.125, 0.185, 0.155][i], [0, 0, -0.04][i], 60), 0.024); o.own("+end").rope(0xcaa768, [[0.12, 0.15, -0.02], [0.2, 0.2, 0], [0.34, 0.2, 0]], 0.024); } },
    ],
    last: { do: "turn", text: "Скрутите верёвку", on: "strand", at: [0, 0], r: 0.155, turns: 3, show(u, c) { for (let i = 0; i < 3; i++) c.grow(c.own("+loop" + i), u * 3 > i + 0.5 ? 1 : 0); c.grow(c.own("+end"), u); c.part("sheaf").own("+wreath").visible = u < 0.8 && c.part("sheaf").own("+wreath").visible; } },
  },
  cloth: {
    where: "hand", scale: 500, at: [20, -14], show: "sway", left: "fiber",
    parts: [
      { id: "warp", name: "Нити", at: [-206, 130, -3], from: [-0.08, 0], sound: "string",
        draw(o) { o.own("_hank").tuft(0xcdb465, -0.17, 0, 14, 0.35, { wide: 0.1 }); for (let i = 0; i < 11; i++) { const b = -0.16 + i * 0.032; o.own("+warp").wire("plain", 0xcdb465, [[0, -0.31, b], [0, 0.275, b]], 0.005, 5); o.own("_ends", [0.3, 0, 0]).wire("plain", 0xcdb465, [[0, 0.275, b], [0, 0.34, b]], 0.005, 5); } } },
      { id: "ball", name: "Клубок", at: [268, 118, 0], from: [-0.05, 0.1], sound: "cloth",
        draw(o) { o.own("_ball", [0, 0, 0]).ball("plain", 0xf0e8cf, 0, 0, 0.07); o.own("+edge").slab("cloth", LINEN, [[-0.27, -0.17], [-0.25, -0.17], [-0.25, 0.17], [-0.27, 0.17]], 0.013); o.own("+cloth").slab("cloth", LINEN, [[-0.26, -0.17], [0.26, -0.17], [0.26, 0.17], [-0.26, 0.17]], 0.012); },
        then: { do: "rub", text: "Сотките ткань", tool: "hand", path: [[0, -0.15], [0, 0.15]], times: 5, falls: "_ball", show(u, c) { c.come(c.own("+cloth"), u, [[-0.26, 0], [0.26, 0]]); } } },
    ],
    last: { do: "cut", text: "Обрежьте нитки", tool: "scissors", on: "warp", path: [[0.275, -0.19], [0.275, 0.19]], falls: "_ends" },
  },
  bandage: {
    where: "hand", scale: 470, at: [20, -14], show: "sway", left: "berry",
    parts: [
      { id: "strip", name: "Ткань", at: [-236, 122, -6], from: [0, -0.05], sound: "cloth",
        draw(o) { o.own("_packet").slab("cloth", LINEN, [[-0.11, -0.1], [0.11, -0.1], [0.11, 0.1], [-0.11, 0.1]], 0.05); o.own("+tail").slab("cloth", LINEN, [[0, -0.1], [0.32, -0.1], [0.32, 0.1], [0, 0.1]], 0.01); o.own("+left", [0, 0, 0]).slab("cloth", LINEN, [[-0.38, -0.1], [0, -0.1], [0, 0.1], [-0.38, 0.1]], 0.01); o.own("+roll", [0, 0, 0]).wire("cloth", LINEN, [[-0.09, 0, -0.105], [-0.09, 0, 0.105]], 0.1, 16); } },
      { id: "berries", name: "Ягоды", at: [236, 122, 0], from: [0, -0.12], sound: "cloth", act: "settle",
        draw(o) { const b = o.own("_berries", [-0.06, 0, 0]); for (const [a, d] of [[-0.09, -0.03], [-0.03, -0.03], [-0.06, 0.03]]) b.egg("shiny", 0xc8202a, a, d, [0.06, 0.06, 0.06], { x: -0.03 }); o.own("+stain", [-0.06, 0, 0]).mark(JUICE, [[-0.17, -0.02, 0.03], [-0.1, -0.08, 0.03], [0.02, -0.07, 0.03], [0.06, 0.01, 0.03], [0, 0.07, 0.03], [-0.12, 0.07, 0.03]], 0.012, { both: false, kind: "plain" }); },
        then: { do: "hold", text: "Раздавите ягоды", at: [-0.06, 0], sec: 1.1, falls: "_berries", show(u, c) { c.grow(c.own("+stain"), u); } } },
    ],
    last: { do: "turn", text: "Скатайте бинт", on: "strip", at: [-0.15, 0], turns: 3, show(u, c) { c.grow(c.own("+roll"), u); c.own("+left").scale.y = Math.max(0.01, 1 - u); c.part("berries").own("+stain").visible = u < 0.5; } },
  },
  med: {
    where: "hand", scale: 420, at: [54, 14], show: "sway", left: "berry",
    parts: [
      { id: "bag", name: "Сумка", at: [-212, 78, 0], from: [-0.1, 0.05], sound: "cloth", act: "press",
        draw(o) { o.soft("cloth", LINEN, [[-0.24, -0.14, 0.03], [0.24, -0.14, 0.03], [0.255, 0.195, 0.05], [-0.255, 0.195, 0.05]], 0.12); o.own("flap", [0, -0.14, -0.05]).soft("cloth", LINEN, [[-0.24, -0.15, 0.03], [0.24, -0.15, 0.03], [0.24, 0.125, 0.05], [-0.24, 0.125, 0.05]], 0.04, { x: -0.07 }); } },
      { id: "roll", name: "Бинт", at: [262, -72, -10], from: [0, -0.22], sound: "cloth", act: "settle", draw(o) { o.lathe("cloth", LINEN, [[0, -0.12], [0.05, -0.12], [0.055, -0.1], [0.055, 0.1], [0.05, 0.12], [0, 0.12]], -0.1); },
        then: { do: "pull", text: "Закройте сумку", from: [0, -0.33], to: [0, 0.1], show(u, c) { c.spin(c.part("bag").own("flap"), P * (1 - u), "down"); c.part("bag").own("flap").rotation.set(0, 0, 0); c.part("bag").own("flap").scale.z = u < 0.5 ? -1 + u : u; } } },
      { id: "tape", name: "Изолента", at: [258, 24, 0], from: [0, -0.1], sound: "tape", draw(o) { o.own("_roll").pin("shiny", TAPE, 0, 0, 0.075, 0.05, { seg: 20 }); o.own("+cross").mark(TAPE, [[-0.105, -0.044], [0.105, -0.044], [0.105, 0.02], [-0.105, 0.02]], 0.001, { x: -0.1, both: false }).mark(TAPE, [[-0.032, -0.117], [0.032, -0.117], [0.032, 0.093], [-0.032, 0.093]], 0.001, { x: -0.1, both: false }); o.own("+tongue", [0, 0.12, -0.1]).slab("shiny", TAPE, [[-0.03, 0.08], [0.03, 0.08], [0.03, 0.17], [-0.03, 0.17]], 0.01, { x: -0.1 }); } },
      { id: "berries", name: "Ягоды", at: [252, 118, 0], from: [0, -0.15], sound: "splash", draw(o) { const b = o.own("_berries", [-0.16, 0.05, -0.1]); for (const [a, d] of [[-0.19, 0.03], [-0.13, 0.03], [-0.16, 0.08]]) b.egg("shiny", 0xb8283a, a, d, [0.06, 0.06, 0.06], { x: -0.12 }); o.own("+splash").mark(JUICE, [[-0.23, 0], [-0.16, -0.02], [-0.1, 0.02], [-0.11, 0.1], [-0.18, 0.11]], 0.001, { x: -0.096, both: false, kind: "plain" }); },
        then: { do: "rub", text: "Натрите ягодами", tool: "brush", path: [[-0.23, 0.02], [0.23, 0.02]], times: 3, falls: "_berries" } },
    ],
    last: { do: "pull", text: "Снимите изоленту", on: "tape", from: [0.1, 0.02], to: [-0.14, -0.13], show(u, c) { c.grow(c.own("+cross"), 1 - u); c.grow(c.own("+tongue"), u); } },
  },
};
