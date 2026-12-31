// What he sews, twists and binds out of fibre, cloth and hide: see kits.js.
const WOOL = 0xa8452e, DARK = 0x7a4a2c, FLEECE = 0xead9b8, THREAD = 0xf3e4c4;

export const KIT = {
  // ---------------------------------------------------------------- crown, turned up band, ear flaps, bobble
  cap: {
    where: "hand", scale: 400, at: [0, -18], show: "sway", left: "cloth",
    parts: [
      {
        id: "crown", name: "Колпак", at: [-226, 62, -6], from: [0, -0.06], sound: "cloth",
        draw(o) {
          o.soft("knit", WOOL, [[-0.23, 0.12, 0.02], [-0.235, 0.0, 0.08], [-0.17, -0.15, 0.1], [-0.06, -0.215, 0.09], [0.06, -0.215, 0.09], [0.17, -0.15, 0.1], [0.235, 0.0, 0.08], [0.23, 0.12, 0.02]], 0.12, { puff: 0.07 });
          for (const s of [-1, 1]) o.wire("plain", DARK, [[-0.058, s * 0.02, -0.2], [-0.063, s * 0.062, -0.08], [-0.061, s * 0.085, 0.1]], 0.004, 5);
        },
        then: { do: "sew", text: "Прошейте колпак", path: [[-0.005, 0.1], [0, -0.03], [0, -0.17]], n: 7, hex: THREAD, x: -0.064 },
      },
      {
        id: "flaps", name: "Уши", at: [222, 78, 4], from: [0, 0.08], sound: "cloth",
        draw(o) { for (const s of [-1, 1]) o.soft("leather", DARK, [[s * 0.225, 0.07, 0.02], [s * 0.24, 0.16, 0.03], [s * 0.215, 0.27, 0.05], [s * 0.15, 0.275, 0.05], [s * 0.12, 0.16, 0.03], [s * 0.12, 0.07, 0.02]], 0.05, { x: 0.02, seam: THREAD, puff: 0.03 }); },
      },
      {
        id: "band", name: "Отворот", at: [-4, 152, 0], from: [0, 0.1], sound: "cloth",
        draw(o) { o.soft("knit", FLEECE, [[-0.25, 0.05, 0.03], [0, 0.035, 0.2], [0.25, 0.05, 0.03], [0.255, 0.14, 0.03], [0, 0.155, 0.2], [-0.255, 0.14, 0.03]], 0.15, { puff: 0.05 }); },
        then: { do: "sew", text: "Пришейте отворот", path: [[-0.215, 0.118], [0, 0.13], [0.215, 0.118]], n: 9, hex: 0xb0452f, x: -0.08 },
      },
      {
        id: "bobble", name: "Помпон", at: [196, -66, 0], from: [0, -0.1], sound: "cloth",
        draw(o) { const n = 46; for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.05 * Math.sqrt(i / n), h = 0.05 * (1 - i / n); o.egg("plain", i % 3 ? FLEECE : 0xf3e2c6, Math.cos(a) * r, -0.235 + Math.sin(a) * r, [0.036, 0.036, 0.03], { x: -0.03 - h, seg: 7 }); } },
      },
    ],
    last: { do: "pull", text: "Распушите помпон", on: "bobble", from: [0, -0.22], to: [0, -0.33], tool: "hand", show(u, c) { c.body.scale.setScalar(1 + 0.28 * u + (u >= 1 ? 0.04 : 0)); } },
  },
};
