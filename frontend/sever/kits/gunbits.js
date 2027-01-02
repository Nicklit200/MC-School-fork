// What he puts on his guns later, made at the gun bench: a silencer, a longer barrel, a second grip, a laser, a larger magazine. See kits.js: the
// first number goes along the thing, the second down to him, minus x is towards his eyes. Everything is drawn as it is when it is done, show(0)
// takes it back. Nothing here tells how a real one is made. It is of the same stuff as the guns, see gunmetal.js: steel, bare, poly, oiled. How they look on a gun: gunextras.js.
import { beat, clay, die, ends, gone, hard, knead, mix, out, rings, span } from "./shapes.js";

const P = Math.PI, { sin, cos, min, max, abs } = Math, soft = (u) => u * u * (3 - 2 * u);
const DARK = 0x0e1113, NIGHT = 0x24292d, STEEL = 0x6a6f71, PALE = 0x74797b, CLAMP = 0x2e353a, BRASS = 0x8f6a30, COPPER = 0x8c4f2c, RED = 0x9a2f20, LIGHT = 0xff2a1c, RUBBER = 0x1a1b1d, BEECH = 0x4c3321;
const box = (a, b, c, d, r = 0) => [[a, b, r], [c, b, r], [c, d, r], [a, d, r]], ring = (a, b, r, n = 16) => Array.from({ length: n }, (_, i) => [a + cos((i / n) * 2 * P) * r, b + sin((i / n) * 2 * P) * r]);
// Turned on a lathe, and a few bands round it.
const bands = (o, hex, list, r, wide = 0.006, more = {}) => { for (const a of list) o.lathe("steel", hex, [[r + 0.0003, a], [r + 0.002, a + 0.002], [r + 0.002, a + wide], [r + 0.0003, a + wide + 0.002]], 0, more); return o; };
// A small spanner, a small driver turns it: it comes nearer with every turn. from: so far it still stands out before he begins.
const screwed = (c, g, u, from, turns = 2) => { c.slide(g, from * (1 - u), 0); c.spin(g, -u * turns * 2 * P, "along"); };
// Light runs once along something round that has been made clean.
const gleam = (c, name, a, b) => { const g = c.own(name); gone(c, name, false); c.move(0.34, (v) => { c.slide(g, mix(a, b, soft(v)), 0); c.grow(g, max(0.01, sin(v * P))); }, () => gone(c, name, true)); };

// ---------- the laser ----------
const POLE = [-0.062, -0.018], LAMP = [0.082, 0.004];
// The red wire hangs a little between the battery and where his finger is.
const wired = (v) => rings(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [mix(POLE[0], mix(POLE[0] + 0.02, LAMP[0] - 0.024, v), u), mix(POLE[1], mix(POLE[1] - 0.01, LAMP[1], v), u) - 0.022 * sin(u * P) * (1 - 0.45 * v), 0.0038]; }), 7).map((row, i) => row.map(([a, b, up]) => [a, b, up + 0.033 + 0.006 * sin((i / 12) * P)])), ruby = () => [0.72, 0.05, 0.025];

export const KIT = {
  // ---------------------------------------------------------------- a pipe, rings of rubber on it, a dark tube over them, a lid that is screwed on
  silencer: {
    where: "bench", scale: 800, at: [4, -8], show: "roll", left: "tape",
    parts: [
      {
        id: "core", name: "Стержень", at: [-170, 112, -3], from: [-0.1, 0], sound: "steel",
        draw(o) {
          o.rod("bare", 0x6a6f71, -0.13, 0.13, 0, 0.0135).lathe("bare", PALE, [[0, -0.158], [0.032, -0.158], [0.037, -0.154], [0.037, -0.122], [0.033, -0.118], [0.0135, -0.118]], 0, { seg: 22 });
          bands(o, CLAMP, [-0.149, -0.141, -0.133], 0.037, 0.004, { seg: 22 });
          bands(o, 0x4a5053, [0.112, 0.119, 0.126], 0.0135, 0.003);
        },
      },
      {
        id: "rings", name: "Шайбы", at: [176, 112, 0], from: [0.14, 0], sound: "click",
        draw(o) { for (let i = 0; i < 5; i++) { const a = -0.066 + i * 0.033; o.own("r" + i, [a, 0, 0]).lathe("plain", i % 2 ? RUBBER : 0x7d4a30, [[0.0145, a - 0.0115], [0.034, a - 0.0115], [0.0375, a - 0.0075], [0.0375, a + 0.0075], [0.034, a + 0.0115], [0.0145, a + 0.0115]], 0, { seg: 20 }); } },
        // They lie close together, and one after the other they slide along the pipe to their places.
        act: { sec: 0.62, show(u, c) { for (let i = 0; i < 5; i++) { const v = soft(span(u, i * 0.13, i * 0.13 + 0.42)); c.slide(c.own("r" + i), (2 - i) * 0.0095 * (1 - v), 0); beat(c, "r" + i, v >= 1, () => c.play("desk-click", 0.45)); } } },
      },
      {
        id: "tube", name: "Трубка", at: [16, -112, 1.5], from: [0.2, 0], sound: "steel", act: "slip",
        draw(o) {
          o.lathe("steel", NIGHT, [[0.0385, -0.119], [0.0415, -0.119], [0.044, -0.115], [0.044, 0.112], [0.0415, 0.116], [0.0385, 0.116]], 0, { seg: 26 });
          bands(o, DARK, [-0.06, -0.03, 0, 0.03], 0.044, 0.009, { seg: 26 });
          // Soot and fingers: gone when he has wiped it.
          o.own("_dirt", [0, 0, 0]).lathe("metal", 0x6a5f50, [[0.0455, -0.112], [0.0455, 0.108]], 0, { seg: 26 });
          o.own("_gleam", [0, 0, -0.046]).mark(0xe8f4fa, box(-0.012, -0.03, 0.004, 0.03, 0.01), 0, { x: -0.0455, both: false });
        },
        then: {
          do: "rub", text: "Протрите трубку", tool: "rag", path: [[-0.1, 0], [0.1, 0]], times: 2,
          show(u, c) { const far = min(1, u * 1.1); c.go(c.own("_dirt"), far, [[-0.12, 0], [0.12, 0]]); gone(c, "_dirt", far >= 1); if (!c.live) return void gone(c, "_gleam", true); if (u >= 1) gleam(c, "_gleam", -0.11, 0.11); },
        },
      },
      {
        id: "lid", name: "Крышка", at: [246, -64, 0], from: [0.1, 0], sound: "lid",
        draw(o) {
          const q = o.own("lid", [0.13, 0, 0]);
          q.lathe("steel", CLAMP, [[0, 0.108], [0.046, 0.108], [0.0485, 0.112], [0.0485, 0.138], [0.045, 0.146], [0.03, 0.152], [0, 0.152]], 0, { seg: 26 }).bore(0.1525, 0, 0.0165);
          for (let i = 0; i < 9; i++) q.slab("steel", 0x22282c, box(0.114, -0.0015, 0.136, 0.0015), 0.0985, { bevel: 0.001, steps: 1 });
          for (const s of [-1, 0, 1]) q.slab("steel", 0x22282c, box(0.115, s * 0.022 - 0.0035, 0.135, s * 0.022 + 0.0035), 0.0975 - abs(s) * 0.012, { bevel: 0.0015, steps: 1 });
        },
      },
    ],
    last: {
      do: "turn", text: "Закрутите крышку", tool: "hand", on: "lid", at: [0.13, 0], r: 0.05, turns: 2, sound: "gun-thread",
      show(u, c) {
        if (ends(c, u)) return;
        screwed(c, c.own("lid"), u, 0.022);
        if (!c.live || u < 1) return;
        c.play("gun-home"); c.quake(0.4); c.sparks(0.13, 0, 9, 0xe8f4fa); c.push(-60, 0, 0.1);
      },
    },
  },

  // ---------------------------------------------------------------- a thin pale barrel, a collar with a thread, a brake at its mouth
  longbarrel: {
    where: "bench", scale: 840, at: [2, -8], show: "roll", left: "copperbar",
    parts: [
      {
        id: "tube", name: "Ствол", at: [0, -112, 1], from: [0.1, -0.02], sound: "steel",
        draw(o) {
          o.lathe("bare", STEEL, [[0, -0.166], [0.0215, -0.166], [0.0215, -0.1], [0.0185, -0.094], [0.0165, 0.126], [0, 0.126]], 0, { seg: 20 });
          bands(o, 0x5a6063, [-0.158, -0.15, -0.142, -0.134], 0.0215, 0.004);
          const rust = o.own("_rust", [0, 0, 0]);
          for (let i = 0; i < 24; i++) rust.lathe("metal", die(i) > 0.5 ? 0xa4582c : 0x8a4a28, [[0.0192, -0.09 + i * 0.0087], [0.0203, -0.086 + i * 0.0087], [0.0192, -0.082 + i * 0.0087]], 0, { seg: 14 });
        },
        then: {
          do: "rub", text: "Зачистите ствол", tool: "file", path: [[-0.09, 0], [0.11, 0]], times: 2,
          show(u, c) { const far = min(1, u * 1.1); c.go(c.own("_rust"), far, [[-0.1, 0], [0.12, 0]]); gone(c, "_rust", far >= 1); if (!c.live) return; if (u >= 1) return c.sparks(0.02, 0, 8, 0xf2f8ff); if (c.tool) c.chip(...c.tool, 1, 0xa85a2a, { size: 3, far: 0.4 }); },
        },
      },
      {
        id: "collar", name: "Муфта", at: [-190, 104, 0], from: [-0.12, 0], sound: "click",
        draw(o) {
          const q = o.own("nut", [-0.15, 0, 0]);
          q.lathe("brass", BRASS, [[0.022, -0.176], [0.031, -0.176], [0.034, -0.172], [0.034, -0.13], [0.031, -0.126], [0.022, -0.126]], 0, { seg: 8 });
          for (const a of [-0.168, -0.156, -0.144]) q.lathe("brass", 0x7a5826, [[0.0342, a], [0.0352, a + 0.001], [0.0352, a + 0.004], [0.0342, a + 0.005]], 0, { seg: 8 });
        },
        // It runs up its thread by itself.
        act: { sec: 0.46, sound: ["desk-screw", 0.9], show(u, c) { const v = out(u); c.slide(c.own("nut"), -0.012 * (1 - v), 0); c.spin(c.own("nut"), -(1 - v) * 4 * P, "along"); } },
      },
      {
        id: "brake", name: "Насадка", at: [190, 104, 0], from: [0.1, 0], sound: "steel",
        draw(o) {
          const q = o.own("brake", [0.136, 0, 0]);
          q.lathe("steel", 0x2e353a, [[0, 0.1], [0.024, 0.1], [0.0275, 0.104], [0.0275, 0.168], [0.0245, 0.172], [0, 0.172]], 0, { seg: 20 }).bore(0.1725, 0, 0.0115);
          bands(q, DARK, [0.118, 0.133, 0.148], 0.0275, 0.008, { seg: 20 });
        },
      },
    ],
    last: {
      do: "turn", text: "Затяните насадку", tool: "spanner", on: "brake", at: [0.136, 0], r: 0.05, turns: 2, x: -0.03, sound: "gun-thread",
      show(u, c) {
        if (ends(c, u)) return;
        screwed(c, c.own("brake"), u, 0.02);
        if (!c.live || u < 1) return;
        c.play("gun-home"); c.quake(0.4); c.sparks(0.16, 0, 9, 0xe8f4fa); c.push(-60, 0, 0.1);
      },
    },
  },

  // ---------------------------------------------------------------- light wood that wants to be smooth, a foot of rubber, a clamp with a screw
  foregrip: {
    where: "bench", scale: 800, at: [0, -4], show: "sway", lean: [-0.5, 0.35], left: "bolts",
    parts: [
      {
        id: "grip", name: "Рукоять", at: [-196, 30, 6], from: [0, 0.06], sound: "wood", act: "settle",
        draw(o) {
          o.slab("oiled", BEECH, [[-0.036, -0.066, 0.006], [0.036, -0.066, 0.006], [0.046, -0.026, 0.03], [0.028, 0.03, 0.06], [0.04, 0.096, 0.012], [-0.04, 0.096, 0.012], [-0.028, 0.03, 0.06], [-0.046, -0.026, 0.03]], 0.068, { bevel: 0.02, steps: 3 });
          for (let i = 0; i < 5; i++) o.line(0x5a3a20, [-0.024, 0.004 + i * 0.017], [0.024, 0.004 + i * 0.017], 0.0034, 0.0684);
          // As it comes from the saw: grey and rough.
          o.own("_rough", [0, 0, 0]).slab("oiled", 0x8d7753, [[-0.04, -0.07, 0.006], [0.04, -0.07, 0.006], [0.05, -0.026, 0.03], [0.032, 0.03, 0.06], [0.044, 0.1, 0.012], [-0.044, 0.1, 0.012], [-0.032, 0.03, 0.06], [-0.05, -0.026, 0.03]], 0.0745, { bevel: 0.019, steps: 3, fine: 0.012, ink: (c, a, b) => c.multiplyScalar(0.8 + 0.34 * die(Math.floor(a * 160) * 7 + Math.floor(b * 60))) });
        },
        then: {
          do: "rub", text: "Отшлифуйте рукоять", tool: "stone", path: [[0, -0.05], [0, 0.082]], times: 2,
          show(u, c) { const far = min(1, u * 1.1); c.go(c.own("_rough"), far, [[0, -0.07], [0, 0.1]]); gone(c, "_rough", far >= 1); if (!c.live) return; if (c.tool && u < 1) { c.dust(...c.tool, 1, 0xe0c8a0); c.chip(...c.tool, 1, 0xd8b88a, { size: 3, far: 0.3 }); } },
        },
      },
      {
        id: "foot", name: "Подошва", at: [204, 96, 0], from: [0, 0.07], sound: "click", act: "press",
        draw(o) { o.slab("rubber", RUBBER, [[-0.044, 0.088, 0.006], [0.044, 0.088, 0.006], [0.048, 0.116, 0.012], [-0.048, 0.116, 0.012]], 0.078, { bevel: 0.01, steps: 3 }); for (let i = 0; i < 4; i++) o.line(0x4a4f55, [-0.032 + i * 0.0215, 0.097], [-0.032 + i * 0.0215, 0.109], 0.004, 0.0785); },
      },
      {
        id: "clamp", name: "Хомут", at: [192, -72, 0], from: [0, -0.07], sound: "steel",
        draw(o) {
          o.slab("steel", CLAMP, [[-0.052, -0.112, 0.008], [0.052, -0.112, 0.008], [0.052, -0.058, 0.01], [-0.052, -0.058, 0.01]], 0.082, { bevel: 0.007 }).slab("steel", 0x22282c, box(-0.03, -0.114, 0.03, -0.1, 0.004), 0.06, { bevel: 0.004 });
          for (const a of [-0.038, 0.038]) o.pin("bare", PALE, a, -0.085, 0.0065, 0.086);
          const q = o.own("screw", [0, -0.084, 0]);
          q.pin("brass", BRASS, 0, -0.084, 0.0165, 0.102).mark(DARK, box(-0.013, -0.087, 0.013, -0.081), 0.102);
        },
      },
    ],
    last: {
      do: "turn", text: "Затяните винт", tool: "driver", on: "clamp", at: [0, -0.084], r: 0.04, turns: 2, x: -0.055, sound: "gun-thread",
      show(u, c) {
        if (ends(c, u)) return;
        const g = c.own("screw");
        c.slide(g, 0, 0, -0.012 * (1 - u)); c.spin(g, u * 4 * P);
        if (!c.live || u < 1) return;
        c.play("gun-home"); c.quake(0.3); c.sparks(0, -0.084, 7, 0xffe0a0); c.push(0, 50, 0.1);
      },
    },
  },

  // ---------------------------------------------------------------- an open case, a battery, a lamp, a wire between them, a lid, and it shines
  laser: {
    where: "bench", scale: 880, at: [0, -6], show: "sway", lean: [-0.5, 0.35], left: "tape",
    parts: [
      {
        id: "case", name: "Корпус", at: [-172, 106, -2], from: [0, 0.05], sound: "steel", act: "settle",
        draw(o) {
          o.slab("poly", 0x0f1214, box(-0.1, -0.036, 0.094, 0.036, 0.008), 0.02, { x: 0.03 });
          o.slab("poly", 0x1c2022, [[-0.11, -0.044, 0.01], [0.1, -0.044, 0.01], [0.1, 0.046, 0.016], [-0.092, 0.05, 0.02], [-0.11, 0.034, 0.014]], 0.078, { bevel: 0.004, hole: [[[-0.096, -0.031, 0.006], [0.088, -0.031, 0.006], [0.088, 0.032, 0.01], [-0.086, 0.035, 0.012], [-0.096, 0.026, 0.008]]] });
          // The mouth out of which the light comes, and below it the jaw that holds it on the gun.
          o.lathe("bare", PALE, [[0, 0.096], [0.024, 0.096], [0.027, 0.1], [0.027, 0.122], [0.0235, 0.126], [0, 0.126]], 0.002, { seg: 20 }).slab("steel", CLAMP, box(-0.06, -0.06, 0.05, -0.042, 0.005), 0.06, { bevel: 0.005 });
          o.own("eye", [0.126, 0.002, 0]).rod("glow", LIGHT, 0.1255, 0.13, 0.002, 0.0175, { edge: 0.001 });
          o.own("_dark", [0.126, 0.002, 0]).rod("shiny", 0x4a1410, 0.1256, 0.1312, 0.002, 0.018, { edge: 0.001 });
        },
      },
      {
        id: "cell", name: "Батарея", at: [-66, -122, 2], from: [0, -0.03, -0.08], sound: "click", act: "press",
        draw(o) { o.slab("poly", 0x1a1d1f, box(-0.088, -0.024, -0.03, 0.026, 0.006), 0.05, { bevel: 0.006 }).slab("paint", 0x9a7320, box(-0.0885, -0.006, -0.0295, 0.0165, 0.002), 0.0505, { bevel: 0.006 }).pin("brass", BRASS, ...POLE, 0.007, 0.062, { x: -0.003 }); o.mark(0x24282c, [[-0.062, -0.003], [-0.052, -0.003], [-0.059, 0.005], [-0.053, 0.005], [-0.067, 0.014], [-0.062, 0.006], [-0.068, 0.006]], 0.0507); },
      },
      {
        id: "lamp", name: "Лампочка", at: [196, -84, 0], from: [0, -0.03, -0.08], sound: "glass", act: "settle",
        draw(o) { o.lathe("brass", BRASS, [[0, 0.038], [0.014, 0.038], [0.016, 0.042], [0.016, 0.056], [0.013, 0.06]], 0.004, { seg: 16 }); const q = o.own("bulb", [...LAMP, 0]); q.lathe("lens", 0x8f7d78, [[0.012, 0.059], [0.018, 0.068], [0.019, 0.078], [0.012, 0.087], [0, 0.09]], 0.004, { seg: 18 }); },
      },
      {
        id: "wire", name: "Провод", at: [68, -118, 0], from: [0, -0.02, -0.06], sound: "rope", lie: "flat",
        draw(o) {
          const q = o.own("_roll", [0, 0, 0]);
          for (let i = 0; i < 3; i++) q.wire("plain", i % 2 ? 0x2468c8 : RED, Array.from({ length: 25 }, (_, k) => { const w = (k / 24) * 2 * P; return [(i - 1) * 0.005, cos(w) * (0.026 + i * 0.005), sin(w) * (0.022 + i * 0.005)]; }), 0.0032, 6);
          clay(o.own("+line", [0, 0, 0]), "plain", [wired(1)], ruby);
        },
        then: {
          do: "pull", text: "Подключите провод", tool: "hand", from: [POLE[0], POLE[1] - 0.006], to: [LAMP[0] - 0.012, LAMP[1]], x: -0.045,
          show(u, c) { knead(c.own("+line"), [wired(max(0.03, u))], ruby); beat(c, "lit", u >= 1, () => { c.play("desk-beep"); c.sparks(...LAMP, 7, 0xff6a50); }); },
        },
      },
      {
        id: "lid", name: "Крышка", at: [172, 106, 2], from: [0, 0, -0.1], sound: "lid", act: "press",
        draw(o) {
          o.slab("poly", 0x191d1f, [[-0.108, -0.042, 0.01], [0.098, -0.042, 0.01], [0.098, 0.044, 0.016], [-0.09, 0.048, 0.02], [-0.108, 0.033, 0.014]], 0.02, { x: -0.046, bevel: 0.006, hole: [ring(0.034, 0.002, 0.0155)] });
          for (let i = 0; i < 5; i++) o.line(DARK, [-0.072 + i * 0.013, -0.024], [-0.072 + i * 0.013, 0.026], 0.005, 0.02, { x: -0.046 });
          o.own("knob", [0.034, 0.002, -0.05]).pin("plain", RED, 0.034, 0.002, 0.0135, 0.026, { x: -0.05 });
          for (const [i, [a, b]] of [[-0.094, -0.03], [0.084, -0.03], [0.082, 0.03]].entries()) { const q = o.own("s" + i, [a, b, -0.057]); q.pin("bare", PALE, a, b, 0.0075, 0.008, { x: -0.056 }).line(DARK, [a - 0.005, b - 0.003], [a + 0.005, b + 0.003], 0.0022, 0.008, { x: -0.056 }); }
        },
        then: {
          do: "turn", text: "Затяните винты", tool: "driver", at: [0.084, -0.03], r: 0.04, turns: 2, x: -0.062, sound: "gun-thread",
          show(u, c) { for (let i = 0; i < 3; i++) { const v = span(u, i * 0.28, i * 0.28 + 0.44), g = c.own("s" + i); c.slide(g, 0, 0, -0.01 * (1 - v)); c.spin(g, v * 3 * P); } },
        },
      },
    ],
    last: {
      do: "hold", text: "Нажмите кнопку", tool: "hand", on: "case", at: [0.034, 0.002], sec: 0.6, x: -0.066, sound: "desk-press",
      show(u, c) {
        if (ends(c, u)) return;
        const lid = c.part("lid"), on2 = u >= 1;
        c.slide(lid.own("knob"), 0, 0, 0.007 * min(1, u * 2)); gone(c, "_dark", on2);
        if (!c.live) return void c.fire("beam", 0.24, 0.002, 0.3, 0, LIGHT);
        if (!on2) return;
        c.play("gun-beam"); c.sparks(0.13, 0.002, 12, 0xff5a40); c.push(-40, 0, 0.1);
        c.move(0.5, (v) => { c.fire("beam", 0.17 + 0.05 * v, 0.002, 0.34 - 0.1 * hard(v), 1 - 0.55 * v, LIGHT); c.slide(lid.own("knob"), 0, 0, 0.007 * (1 - v)); });
      },
    },
  },

  // ---------------------------------------------------------------- a long bent box, a spring that wants out of it, three rounds that shine, a bottom
  bigmag: {
    where: "bench", scale: 700, at: [0, -6], show: "roll", left: "bolts",
    parts: [
      {
        id: "shell", name: "Короб", at: [-14, -112, -2], from: [0, -0.06], sound: "steel", act: "settle",
        draw(o) {
          o.slab("steel", 0x2e353a, [[-0.17, -0.056, 0.006], [-0.04, -0.05, 0.16], [0.15, -0.012, 0.004], [0.13, 0.078, 0.004], [-0.05, 0.042, 0.16], [-0.17, 0.036, 0.006]], 0.062, { bevel: 0.004, hole: [[[-0.13, -0.03, 0.008], [-0.045, -0.026, 0.1], [0.1, 0.001, 0.008], [0.09, 0.032, 0.008], [-0.05, 0.004, 0.1], [-0.13, 0, 0.008]]] });
          o.slab("steel", 0x14181a, [[-0.16, -0.046], [-0.04, -0.042, 0.16], [0.14, -0.004], [0.124, 0.066], [-0.05, 0.032, 0.16], [-0.16, 0.026]], 0.02, { x: 0.016, worn: 0.2 });
          for (const u of [0.2, 0.8]) o.line(0x39434a, [-0.15, -0.056 + 0.092 * u], [-0.05, -0.05 + 0.092 * u], 0.008, 0.062).line(0x39434a, [-0.05, -0.05 + 0.092 * u], [0.12, -0.016 + 0.09 * u], 0.008, 0.062);
        },
      },
      {
        id: "spring", name: "Пружина", at: [180, -56, -6], from: [0.16, 0.03], sound: "spring", act: "rest",
        draw(o) { const q = o.own("coil", [-0.07, -0.014, 0]); coil(q, 1); },
        then: {
          do: "pull", text: "Сожмите пружину", tool: "hand", from: [0.18, 0.02], to: [0.03, 0], x: -0.036, sound: "desk-pull",
          show(u, c) { const g = c.own("coil"), v = u >= 1 ? 1 : soft(u); g.scale.y = 1.55 - 0.55 * v; if (!c.live || u < 1) return; c.play("desk-spring", 0.7); c.sparks(0.03, 0, 5); },
        },
      },
      {
        id: "rounds", name: "Заряды", at: [-196, 96, 0], from: [-0.12, 0], sound: "shells",
        draw(o) { for (let i = 0; i < 3; i++) { const b = -0.03 + i * 0.019, q = o.own("b" + i, [-0.17, b, 0]); q.rod("brass", BRASS, -0.166, -0.12, b, 0.0088, { seg: 12 }).lathe("brass", COPPER, [[0.0083, -0.165], [0.0068, -0.18], [0.003, -0.192], [0, -0.193]], b, { seg: 12 }); } },
        act: { sec: 0.5, show(u, c) { for (let i = 0; i < 3; i++) { const v = hard(span(u, i * 0.28, i * 0.28 + 0.36)); c.slide(c.own("b" + i), -0.012 * (1 - v), 0); beat(c, "b" + i, v >= 1, () => c.play("desk-click", 0.6)); } } },
      },
      {
        id: "base", name: "Донышко", at: [196, 100, 10], from: [0.09, 0.02], sound: "lid",
        draw(o) { const q = o.own("base", [0.15, 0.033, 0]); q.slab("poly", 0x191d1f, [[0.142, -0.026, 0.004], [0.166, -0.021, 0.008], [0.143, 0.092, 0.008], [0.119, 0.087, 0.004]], 0.082, { bevel: 0.008 }).mark(RED, [[0.15, -0.01], [0.157, -0.0085], [0.139, 0.077], [0.132, 0.0755]], 0.082); },
      },
    ],
    last: {
      do: "hit", text: "Забейте донышко", tool: "mallet", on: "base", at: [[0.15, 0.03], [0.15, 0.03]],
      show(u, c) {
        if (ends(c, u)) return;
        c.slide(c.own("base"), 0.026 * (1 - u), 0.006 * (1 - u));
        if (!c.live || u < 1) return;
        c.play("gun-home"); c.quake(0.8); c.hop(0.6); c.sparks(0.14, 0.03, 9, 0xffe0a0); c.push(-90, 0, 0.15);
      },
    },
  },
};
// Steel wire from the follower to the bottom, k: how far it is drawn apart.
function coil(o, k) {
  const n = 150, pts = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, a = u * 9 * 2 * P, x = -0.07 + 0.19 * u * k; return [cos(a) * 0.017, x, -0.014 + 0.032 * u + sin(a) * 0.017]; });
  o.wire("shiny", 0xc4d0d5, pts, 0.0036, 6).slab("bare", 0x6a6f71, box(-0.084, -0.036, -0.066, 0.01, 0.004), 0.04, { bevel: 0.004 });
}
