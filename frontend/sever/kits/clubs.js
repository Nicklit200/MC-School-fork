// The knife he wears at his belt and the bats he swings, made by hand: see kits.js. The first number goes along the handle, the second
// down to him, x is depth and minus is towards his eyes. Everything is drawn as it is when it is done, show(0) takes it back. All three
// are ordinary things: two parts, one movement, and in it one moment for which he comes back.
const { PI, sin, cos, max, min, abs } = Math, TURN = 2 * PI;
const span = (u, a, b) => max(0, min(1, (u - a) / (b - a))), out = (u) => 1 - (1 - u) ** 3;
const PALE = 0xffd9a4, USED = 0xe0b27c, BURNT = 0x40251a, CUT = 0xf0cf98, BARK = 0x9a7a60, NAIL = 0xd3dade;

// ---------- the bat: drawn once, for the one he turns and for the one he drives nails into ----------
// How thick it is, from the hand to its round end.
const BAT = [[0.031, -0.066], [0.0305, 0], [0.031, 0.08], [0.0335, 0.16], [0.039, 0.24], [0.047, 0.32], [0.0565, 0.4], [0.0655, 0.48], [0.0725, 0.56], [0.077, 0.64], [0.0785, 0.7], [0.076, 0.745], [0.067, 0.775], [0.05, 0.79], [0.025, 0.796], [0, 0.797]];
const club = (o, hex) => o.lathe("wood", hex, BAT, 0, { seg: 22 });
const knob = (o, hex) => o.lathe("wood", hex, [[0, -0.128], [0.03, -0.127], [0.044, -0.12], [0.051, -0.107], [0.051, -0.093], [0.044, -0.08], [0.034, -0.068], [0.031, -0.06]], 0, { seg: 22 });
const grip = (o) => o.lathe("wood", BURNT, [[0.031, -0.062], [0.0335, -0.058], [0.0325, 0.03], [0.033, 0.12], [0.0325, 0.13]], 0, { seg: 22 });
const thick = (a) => { let i = 1; while (i < BAT.length - 1 && BAT[i][1] < a) i++; const [r, p] = BAT[i - 1], [s, q] = BAT[i]; return r + ((s - r) * (a - p)) / (q - p); };

// ---------- three pairs of nails across the bat ----------
// Where a pair stands, how far apart its heads and its points are, and how high it stands before he strikes.
const PAIRS = [0.38, 0.54, 0.7], HEAD = 0.024, POINT = 0.05, TALL = 0.13, NAILS = PAIRS.flatMap((a) => [[a, -1], [a, 1]]);
const nail = (o, a, b, c, d, w, hex) => { const l = Math.hypot(c - a, d - b), p = (c - a) / l, q = (d - b) / l, at = (u, v) => [a + p * u - q * v, b + q * u + p * v]; return o.slab("shiny", hex, [at(0, -w), at(l - 0.045, -w), at(l, 0), at(l - 0.045, w), at(0, w)], w * 2, { bevel: w * 0.8 }).slab("shiny", hex, [at(-0.008, -0.026), at(0.006, -0.026), at(0.006, 0.026), at(-0.008, 0.026)], 0.05, { bevel: 0.005 }); };

export const KIT = {
  // ---------------------------------------------------------------- a handle, and a stone that hides a blade
  knife: {
    where: "hand", scale: 540, at: [14, -24], show: "roll", held: true, left: "stone",
    parts: [
      {
        id: "haft", name: "Черенок", at: [150, 134, -5], from: [-0.06, 0], sound: "wood",
        draw(o) {
          o.slab("wood", 0xd8b48a, [[-0.115, -0.035, 0.02], [-0.05, -0.046, 0.04], [0.06, -0.04, 0.05], [0.132, -0.043, 0.012], [0.137, 0.043, 0.012], [0.06, 0.04, 0.05], [-0.03, 0.046, 0.05], [-0.075, 0.052, 0.03], [-0.105, 0.08, 0.015], [-0.135, 0.06, 0.02], [-0.13, 0, 0.03]], 0.075, { bevel: 0.022, steps: 3 });
          for (let i = 0; i < 3; i++) o.own("+turn" + i, [0.07 + i * 0.03, 0, 0]).lathe("cloth", 0xe6d8b0, [[0.045, 0.058 + i * 0.03], [0.054, 0.06 + i * 0.03], [0.052, 0.086 + i * 0.03], [0.045, 0.088 + i * 0.03]], 0, { seg: 18 });
        },
      },
      {
        id: "flint", name: "Кремень", at: [-150, 112, 3], from: [0.1, 0], sound: "stone", act: "settle",
        draw(o) {
          const q = o.own("blade", [0.1, 0, 0]);
          q.slab("shiny", 0x9aa6aa, [[0.05, -0.022, 0.01], [0.1, -0.05, 0.02], [0.4, -0.064, 0.05], [0.5, -0.05, 0.05], [0.565, -0.012, 0.012], [0.52, 0.045, 0.06], [0.4, 0.095, 0.1], [0.22, 0.092, 0.06], [0.1, 0.05, 0.03], [0.05, 0.022, 0.01]], 0.034, { bevel: 0.013, steps: 2 });
          o.own("_egg", [0.34, 0.015, 0]).soft("metal", 0xf4e8d0, [[0.1, -0.05, 0.05], [0.2, -0.1, 0.09], [0.42, -0.095, 0.09], [0.58, -0.03, 0.07], [0.57, 0.06, 0.07], [0.4, 0.125, 0.09], [0.18, 0.11, 0.09], [0.09, 0.03, 0.05]], 0.17, { puff: 0.085 });
        },
      },
    ],
    last: {
      do: "hit", text: "Расколите кремень", tool: "rock", on: "flint", at: [[0.34, 0.01]], falls: "_egg",
      show(u, c) {
        for (let i = 0; i < 3; i++) c.come(c.part("haft").own("+turn" + i), u < 1 ? 0 : 1, [[0, -1], [0, 1]]);
        if (!c.live || u < 1 || c.body.userData.open) return;
        c.body.userData.open = true;
        c.quake(1); c.chip(0.34, 0, 26, 0xf4ead6, { far: 0.8, size: 7 }); c.dust(0.3, 0, 3, 0xf4ead6); c.play("desk-stone");
        c.move(0.45, (v) => { for (let i = 0; i < 3; i++) c.come(c.part("haft").own("+turn" + i), span(v, i / 3, (i + 1) / 3), [[0, -1], [0, 1]]); });
      },
    },
  },

  // ---------------------------------------------------------------- the fattest log of all, and a slice of a branch
  bat: {
    where: "hand", scale: 420, at: [20, -24], show: "roll", held: true, left: "log",
    parts: [
      {
        id: "log", name: "Бревно", at: [-20, 130, 0], from: [0, -0.12], sound: "wood",
        act: { sec: 0.35, show(u, c) { const w = -PI * (1 - out(u)); for (const n of ["bat", "grip", "_bark"]) c.spin(c.own(n), w, "along"); if (u >= 1) c.quake(1); } },
        draw(o) {
          club(o.own("bat", [0.36, 0, 0]), PALE);
          grip(o.own("grip", [0.03, 0, 0]));
          o.own("_bark", [0.36, 0, 0]).lathe("wood", CUT, [[0, -0.074], [0.05, -0.07], [0.09, -0.044]], 0, { seg: 20 }).lathe("bark", BARK, Array.from({ length: 34 }, (_, i) => [0.098 + 0.004 * sin(i * 2.1), -0.045 + (i * 0.82) / 33]), 0, { seg: 20 }).lathe("wood", CUT, [[0.09, 0.774], [0.05, 0.8], [0, 0.805]], 0, { seg: 20 });
          o.own("_chisel", [0.8, 0.06, 0]).slab("shiny", NAIL, [[0.78, 0.07], [0.82, 0.07], [0.815, 0.18], [0.785, 0.18]], 0.012, { bevel: 0.003 }).slab("wood", 0x8a5a36, [[0.785, 0.17, 0.006], [0.815, 0.17, 0.006], [0.82, 0.3, 0.015], [0.78, 0.3, 0.015]], 0.034, { bevel: 0.012, steps: 3 });
        },
      },
      {
        id: "disc", name: "Кругляш", at: [-272, 74, 0], from: [-0.12, 0], lie: "round", sound: "wood",
        act: { sec: 0.4, show(u, c) { for (const s of [-1, 1]) c.slide(c.own("+nail" + s), -0.1 * (1 - span(u, s < 0 ? 0 : 0.5, s < 0 ? 0.4 : 0.9)), 0); } },
        draw(o) {
          knob(o, PALE);
          for (const s of [-1, 1]) o.own("+nail" + s, [-0.13, s * 0.024, 0]).lathe("shiny", 0xc4cccf, [[0, -0.136], [0.02, -0.136], [0.021, -0.13], [0.007, -0.126], [0.007, -0.04], [0, -0.03]], s * 0.024, { seg: 10 });
        },
      },
    ],
    last: {
      do: "turn", text: "Выточите биту", tool: "chisel", at: [0.36, 0], turns: 2, on: "log", falls: "_bark",
      show(u, c) {
        const w = u * 6 * TURN, a = 0.805 - 0.875 * u;
        for (const n of ["bat", "grip", "_bark"]) c.spin(c.own(n), w, "along");
        c.part("disc").body.rotation.y = w;
        c.go(c.own("_bark"), u, [[0.8, 0], [-0.1, 0]]);
        c.grow(c.own("_chisel"), u > 0 && u < 1 ? 1 : 0);
        c.slide(c.own("_chisel"), a - 0.8, 0);
        if (u > 0 && u < 1) c.chip(a, 0.06, 2, 0xf0c88c);
      },
    },
  },

  // ---------------------------------------------------------------- his own bat, six long nails
  nailbat: {
    where: "hand", scale: 420, at: [0, -26], show: "roll", held: true, left: "nails",
    parts: [
      {
        id: "bat", name: "Бита", at: [-108, 146, -2], from: [-0.06, 0], sound: "wood",
        act: { sec: 0.4, show(u, c) { c.spin(c.own("spin"), 1.4 * (1 - out(u)) * cos(u * 5), "along"); } },
        draw(o) { const q = o.own("spin", [0.33, 0, 0]); club(q, USED); knob(q, USED); grip(q); },
      },
      {
        id: "nails", name: "Гвозди", at: [220, 124, 0], from: [0, -0.12], sound: "steel", act: "tap",
        draw(o) {
          NAILS.forEach(([a, s], i) => nail(o.own("+n" + i, [a, 0, 0]), a + s * HEAD, -thick(a) - 0.006, a + s * POINT, thick(a) + 0.1, 0.008, NAIL));
          const q = o.own("_fan", [0.54, 0, 0]);
          for (let i = 0; i < 6; i++) nail(q, 0.44 + i * 0.04, -0.12, 0.44 + i * 0.04, 0.1, 0.008, NAIL);
        },
      },
    ],
    last: {
      do: "hit", text: "Забейте гвозди", on: "nails", at: PAIRS.map((a) => [a, -TALL - 0.07]),
      show(u, c) { NAILS.forEach(([, s], i) => { const w = 1 - span(u * 3, i >> 1, (i >> 1) + 1); c.slide(c.own("+n" + i), (s * (HEAD - POINT) * TALL * w) / 0.2, -TALL * w); }); },
    },
  },
};
void abs;
