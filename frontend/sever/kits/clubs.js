// The knife he wears at his belt and the bats he swings, made by hand: see kits.js. The first number goes along the handle, the second
// down to him, x is depth and minus is towards his eyes. Everything is drawn as it is when it is done, show(0) takes it back.
const { PI, sin, cos, max, min, sqrt } = Math, TURN = 2 * PI;
const span = (u, a, b) => max(0, min(1, (u - a) / (b - a))), soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3;
const PALE = 0xffd9a4, USED = 0xe0b27c, BURNT = 0x40251a, CUT = 0xf0cf98, BARK = 0x9a7a60, NAIL = 0xd3dade, IRON = 0x8f9aa0;

// ---------- the bat: drawn once, for the one he turns and for the one he drives nails into ----------
// How thick it is, from the hand to its round end.
const BAT = [[0.031, -0.066], [0.0305, 0], [0.031, 0.08], [0.0335, 0.16], [0.039, 0.24], [0.047, 0.32], [0.0565, 0.4], [0.0655, 0.48], [0.0725, 0.56], [0.077, 0.64], [0.0785, 0.7], [0.076, 0.745], [0.067, 0.775], [0.05, 0.79], [0.025, 0.796], [0, 0.797]];
const club = (o, hex) => o.lathe("wood", hex, BAT, 0, { seg: 22 });
const knob = (o, hex) => o.lathe("wood", hex, [[0, -0.128], [0.03, -0.127], [0.044, -0.12], [0.051, -0.107], [0.051, -0.093], [0.044, -0.08], [0.034, -0.068], [0.031, -0.06]], 0, { seg: 22 });
const grip = (o) => o.lathe("wood", BURNT, [[0.031, -0.062], [0.0335, -0.058], [0.0325, 0.03], [0.033, 0.12], [0.0325, 0.13]], 0, { seg: 22 });
const thick = (a) => { let i = 1; while (i < BAT.length - 1 && BAT[i][1] < a) i++; const [r, p] = BAT[i - 1], [s, q] = BAT[i]; return r + ((s - r) * (a - p)) / (q - p); };

// ---------- three nails and three spikes across the bat: [where, how long the point looks out] ----------
const NAILS = [0.4, 0.55, 0.7], SPIKES = [0.325, 0.475, 0.625], HEAD = 0.21, FOOT = 0.23;
// A nail from its head to its point, both somewhere below or above the line of the bat.
const nail = (o, a, head, tip, w, hex) => { const s = Math.sign(tip - head); return o.slab("shiny", hex, [[a - w, head], [a + w, head], [a + w * 0.8, tip - s * 0.04], [a, tip], [a - w * 0.8, tip - s * 0.04]], w * 2, { bevel: w * 0.8, steps: 2 }); };
const small = (o, a, head, tip) => nail(o, a, head, tip, 0.0075, NAIL).egg("shiny", NAIL, a, head, [0.05, 0.016, 0.05], { seg: 12 });
const big = (o, a, head, tip) => nail(o, a, head, tip, 0.016, IRON).slab("shiny", IRON, [[a - 0.032, head - 0.012, 0.004], [a + 0.032, head - 0.012, 0.004], [a + 0.032, head + 0.012, 0.004], [a - 0.032, head + 0.012, 0.004]], 0.06, { bevel: 0.007 });

export const KIT = {
  // ---------------------------------------------------------------- a stone that hides a blade, a handle, a strip of cloth
  knife: {
    where: "hand", scale: 540, at: [14, -24], show: "roll", held: true, left: "stone",
    parts: [
      {
        id: "flint", name: "Кремень", at: [-184, 116, 3], from: [0.1, 0], sound: "stone", act: "settle",
        draw(o) {
          const q = o.own("blade", [0.1, 0, 0]);
          q.slab("shiny", 0x9aa6aa, [[0.05, -0.022, 0.01], [0.1, -0.05, 0.02], [0.4, -0.064, 0.05], [0.5, -0.05, 0.05], [0.565, -0.012, 0.012], [0.52, 0.045, 0.06], [0.4, 0.095, 0.1], [0.22, 0.092, 0.06], [0.1, 0.05, 0.03], [0.05, 0.022, 0.01]], 0.034, { bevel: 0.013, steps: 2 });
          q.line(0xd4dcde, [0.2, 0.086], [0.4, 0.09], 0.012, 0.03);
          o.own("_back", [0.2, -0.04, 0]).lump("rock", 0xfff2d8, 0.21, -0.03, [0.28, 0.14, 0.18], { seed: 1 });
          o.own("_belly", [0.28, 0.06, 0]).lump("rock", 0xfff2d8, 0.28, 0.055, [0.32, 0.15, 0.18], { seed: 2 });
          o.own("_point", [0.47, 0, 0]).lump("rock", 0xfff2d8, 0.46, 0.01, [0.25, 0.2, 0.18], { seed: 3 });
        },
        then: { do: "hit", text: "Расколите кремень", tool: "rock", at: [[0.26, -0.07], [0.32, 0.1], [0.5, 0.01]], falls: ["_back", "_belly", "_point"], show(u, c) { if (u) c.chip([0.26, 0.32, 0.5][max(0, Math.ceil(u * 3) - 1)], 0, 6, 0xe8e0cc); } },
      },
      {
        id: "haft", name: "Черенок", at: [38, 134, -5], from: [-0.25, 0], sound: "wood", act: "slip",
        draw(o) {
          o.slab("wood", 0xd8b48a, [[-0.115, -0.035, 0.02], [-0.05, -0.046, 0.04], [0.06, -0.04, 0.05], [0.132, -0.043, 0.012], [0.137, 0.043, 0.012], [0.06, 0.04, 0.05], [-0.03, 0.046, 0.05], [-0.075, 0.052, 0.03], [-0.105, 0.08, 0.015], [-0.135, 0.06, 0.02], [-0.13, 0, 0.03]], 0.075, { bevel: 0.022, steps: 3 });
        },
      },
      {
        id: "strip", name: "Лоскут", at: [214, 122, 0], from: [0, 0.12], lie: "round", sound: "cloth", act: "slip",
        draw(o) {
          for (let i = 0; i < 4; i++) o.own("+turn" + i, [-0.01 + i * 0.035, 0, 0]).lathe("cloth", 0xe6d8b0, [[0.045, -0.012 + i * 0.035], [0.054, -0.01 + i * 0.035], [0.052, 0.026 + i * 0.035], [0.045, 0.028 + i * 0.035]], 0, { seg: 18 });
          o.own("_roll", [0.06, 0.02, 0]).lathe("cloth", 0xe6d8b0, [[0, 0.02], [0.05, 0.02], [0.052, 0.024], [0.052, 0.096], [0.05, 0.1], [0, 0.1]], 0.02, { seg: 20 });
        },
        then: { do: "turn", text: "Обмотайте черенок", at: [0.06, 0], r: 0.05, turns: 4, falls: "_roll", show(u, c) { for (let i = 0; i < 4; i++) c.come(c.own("+turn" + i), span(u, i / 4, (i + 1) / 4), [[0, -1], [0, 1]]); c.part("flint").own("blade").rotation.x = 0.052 * (1 - u); } },
      },
    ],
    last: { do: "rub", text: "Протрите лезвие", tool: "rag", on: "flint", path: [[0.18, 0.015], [0.5, 0]], times: 3, show(u, c) { c.tint(c.own("blade"), 0xd8d2c0, 1 - u, [[0, 0.1], [0, -0.1]]); } },
  },

  // ---------------------------------------------------------------- the fattest log of all, a slice of a branch, two nails
  bat: {
    where: "hand", scale: 420, at: [20, -24], show: "roll", held: true, left: "log",
    parts: [
      {
        id: "log", name: "Бревно", at: [-20, 130, 0], from: [0, -0.12], sound: "wood",
        act: { sec: 0.5, show(u, c) { const w = -PI * (1 - out(u)); for (const n of ["bat", "grip", "_bark"]) c.spin(c.own(n), w, "along"); if (u >= 1) c.quake(1); } },
        draw(o) {
          club(o.own("bat", [0.36, 0, 0]), PALE);
          grip(o.own("grip", [0.03, 0, 0]));
          o.own("_bark", [0.36, 0, 0]).lathe("wood", CUT, [[0, -0.074], [0.05, -0.07], [0.09, -0.044]], 0, { seg: 20 }).lathe("bark", BARK, Array.from({ length: 34 }, (_, i) => [0.098 + 0.004 * sin(i * 2.1), -0.045 + (i * 0.82) / 33]), 0, { seg: 20 }).lathe("wood", CUT, [[0.09, 0.774], [0.05, 0.8], [0, 0.805]], 0, { seg: 20 });
          o.own("_chisel", [0.8, 0.06, 0]).slab("shiny", NAIL, [[0.78, 0.07], [0.82, 0.07], [0.815, 0.18], [0.785, 0.18]], 0.012, { bevel: 0.003 }).slab("wood", 0x8a5a36, [[0.785, 0.17, 0.006], [0.815, 0.17, 0.006], [0.82, 0.3, 0.015], [0.78, 0.3, 0.015]], 0.034, { bevel: 0.012, steps: 3 });
        },
      },
      {
        id: "disc", name: "Кругляш", at: [-272, 74, 0], from: [-0.12, 0], lie: "round", sound: "wood", act: "slip",
        draw(o) { knob(o, PALE); },
      },
      {
        id: "nails", name: "Гвозди", at: [258, 92, 0], from: [-0.1, 0], sound: "steel", act: "tap",
        draw(o) {
          for (const s of [-1, 1]) o.own("+nail" + s, [-0.13, s * 0.024, 0]).lathe("shiny", 0xc4cccf, [[0, -0.136], [0.02, -0.136], [0.021, -0.13], [0.007, -0.126], [0.007, 0.0], [0, 0.014]], s * 0.024, { seg: 10 });
          const q = o.own("_cross", [-0.06, 0, 0]);
          for (const s of [-1, 1]) q.slab("shiny", 0xc4cccf, [[-0.12, s * -0.05 - 0.007], [0.0, s * 0.05 - 0.004], [0.012, s * 0.06], [0.0, s * 0.05 + 0.004], [-0.12, s * -0.05 + 0.007]], 0.014, { bevel: 0.005 }).egg("shiny", 0xc4cccf, -0.122, s * -0.052, [0.016, 0.044, 0.044], { seg: 10 });
        },
        then: { do: "hit", text: "Прибейте кругляш", at: [[-0.24, -0.024], [-0.24, 0.024]], show(u, c) { for (const s of [-1, 1]) c.slide(c.own("+nail" + s), -0.105 * (1 - span(u, s < 0 ? 0 : 0.5, s < 0 ? 0.5 : 1)), 0); const b = c.part("disc").body; b.rotation.x = 0.07 * (1 - u); b.position.y = -0.012 * (1 - u); } },
      },
    ],
    last: {
      do: "turn", text: "Выточите биту", at: [0.36, 0], turns: 3, on: "log", falls: "_bark",
      show(u, c) {
        const w = u * 9 * TURN, v = span(u, 0, 0.7), a = 0.805 - 0.875 * v;
        for (const n of ["bat", "grip", "_bark"]) c.spin(c.own(n), w, "along");
        for (const n of ["disc", "nails"]) c.part(n).body.rotation.y = w;
        c.go(c.own("_bark"), v, [[0.8, 0], [-0.1, 0]]);
        c.grow(c.own("_chisel"), u > 0 && u < 1 ? 1 : 0);
        c.slide(c.own("_chisel"), a - 0.8, 0);
        c.tint(c.own("grip"), PALE, 1 - span(u, 0.7, 1), [[-0.1, 0], [0.2, 0]]);
        if (u > 0 && u < 1) c.chip(a, 0.06, 1, 0xf0c88c);
      },
    },
  },

  // ---------------------------------------------------------------- his own bat, three nails, three spikes
  nailbat: {
    where: "hand", scale: 420, at: [0, -26], show: "roll", held: true, left: "nails",
    parts: [
      {
        id: "bat", name: "Бита", at: [-108, 146, -2], from: [-0.06, 0], sound: "wood",
        act: { sec: 0.6, show(u, c) { c.spin(c.own("spin"), PI + 1.4 * (1 - out(u)) * cos(u * 5), "along"); } },
        draw(o) { const q = o.own("spin", [0.33, 0, 0]); club(q, USED); knob(q, USED); grip(q); },
      },
      {
        id: "nails", name: "Гвозди", at: [170, 128, 0], from: [0, -0.12], sound: "steel", act: "tap",
        draw(o) {
          NAILS.forEach((a, i) => small(o.own("+n" + i, [a, 0, 0]), a, thick(a) + 0.004, -thick(a) - 0.07));
          const q = o.own("_fan", [0.55, 0, 0]);
          for (let i = 0; i < 3; i++) small(q, 0.5 + i * 0.05, -0.12, 0.07);
        },
        then: { do: "hit", text: "Забейте гвозди", at: NAILS.map((a) => [a, -HEAD]), show(u, c) { NAILS.forEach((a, i) => { c.slide(c.own("+n" + i), 0, -(HEAD - thick(a)) * (1 - span(u * 3, i, i + 1))); }); } },
      },
      {
        id: "spikes", name: "Шипы", at: [270, 122, 0], from: [0, 0.14], sound: "steel", act: "tap",
        draw(o) {
          SPIKES.forEach((a, i) => big(o.own("+s" + i, [a, 0, 0]), a, -thick(a) - 0.008, thick(a) + 0.09));
          const q = o.own("_fan", [0.475, 0, 0]);
          for (let i = 0; i < 3; i++) big(q, 0.415 + i * 0.06, -0.12, 0.12);
        },
        then: {
          do: "pull", text: "Переверните биту", from: [0.5, 0.14], to: [0.5, -0.12],
          show(u, c) {
            const w = PI * (1 - u);
            c.spin(c.part("bat").own("spin"), w, "along");
            NAILS.forEach((a, i) => c.spin(c.part("nails").own("+n" + i), w, "along"));
            SPIKES.forEach((a, i) => { const g = c.own("+s" + i), d = FOOT - thick(a); c.spin(g, w, "along"); c.slide(g, 0, -d * cos(w), -d * sin(w)); });
            if (u >= 1) { c.quake(1); c.play("desk-wood"); }
          },
        },
      },
    ],
    last: { do: "hit", text: "Забейте шипы", on: "spikes", at: SPIKES.map((a) => [a, -FOOT]), show(u, c) { SPIKES.forEach((a, i) => c.slide(c.own("+s" + i), 0, -(FOOT - thick(a)) * (1 - span(u * 3, i, i + 1)))); } },
  },
};
void soft; void sqrt;
