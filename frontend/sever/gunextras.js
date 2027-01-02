// How the things look that he puts on his guns, and where on each gun they sit. Drawn with the brush of gunparts.js, in the same way as the
// guns themselves: [along the barrel, down to the grip], so that they belong together in his hand, at his belt, on the wall and at the bench. Which
// gun has which of them and what they are good for: gunmods.js.
const P = Math.PI, { sin, cos } = Math;
const PALE = 0x7e8d95, CLAMP = 0x5c6a72, BRIGHT = 0xb9c5ca, DARK = 0x161b1e, BRASS = 0xcf9a45, RED = 0xd8361f, BEECH = 0xa27850, COPPER = 0xb0683c, LIGHT = 0xff2a1c;
const box = (a, b, c, d, r = 0) => [[a, b, r], [c, b, r], [c, d, r], [a, d, r]], ring = (y, z, r, w = 0.3) => Array.from({ length: 12 }, (_, i) => [y + cos((i / 6) * P) * r, z + sin((i / 6) * P) * r, r * w]);

// muzzle: the end of its barrel, [along, down, how thick, across], two of them for two barrels. rail: where something hangs under it, beside
// for the crossbow: nobody would see it below the bow. big: so much larger on the big ones.
export const SEATS = {
  pistol: { muzzle: [[0.428, -0.024, 0.0265, 0]], rail: [0.238, 0.062, 0] },
  shotgun: { muzzle: [[0.892, -0.014, 0.027, -0.026], [0.892, -0.014, 0.027, 0.026]], rail: [0.42, 0.062, 0] },
  rifle: { muzzle: [[1, -0.014, 0.0245, 0]], rail: [0.41, 0.072, 0] },
  crossbow: { rail: [0.2, 0.052, 0] },
  smg: { muzzle: [[0.812, -0.022, 0.0315, 0]], rail: [0.44, 0.058, 0] },
  carbine: { rail: [0.46, 0.06, 0] },
  minigun: { rail: [0.15, 0.108, 0], big: 1.5 },
};

// A dark tube with rings in it, screwed onto the barrel with a pale collar.
function silencer(o, k) {
  for (const [y, z, , x] of SEATS[k].muzzle) {
    const r = k === "pistol" ? 0.039 : 0.044, l = k === "pistol" ? 0.23 : 0.29, a = y - 0.012;
    o.lathe("shiny", PALE, [[0, a], [r * 0.78, a], [r * 0.86, a + 0.004], [r * 0.86, a + 0.026], [r * 0.7, a + 0.03]], z, { x }).lathe("shiny", 0x262d32, [[r * 0.7, a + 0.028], [r - 0.004, a + 0.03], [r, a + 0.036], [r, a + l - 0.01], [r - 0.006, a + l], [0, a + l]], z, { x, seg: 20 }).bore(a + l, z, 0.0165, x);
    for (const u of [0.3, 0.42, 0.54, 0.66]) o.lathe("shiny", DARK, [[r + 0.0002, a + l * u], [r + 0.0022, a + l * u + 0.003], [r + 0.0022, a + l * u + 0.009], [r + 0.0002, a + l * u + 0.012]], z, { x, seg: 20 });
    o.lathe("shiny", CLAMP, [[r + 0.0003, a + l - 0.032], [r + 0.0018, a + l - 0.03], [r + 0.0018, a + l - 0.018], [r + 0.0003, a + l - 0.016]], z, { x, seg: 20 });
  }
}
// So much more of a barrel, pale and thin, with a brake at its mouth.
function longbarrel(o, k) {
  for (const [y, z, r, x] of SEATS[k].muzzle) {
    const a = y - 0.014, l = k === "shotgun" ? 0.23 : 0.27;
    o.lathe("shiny", 0x5d6a72, [[0, a], [r + 0.003, a], [r + 0.0055, a + 0.003], [r + 0.0055, a + 0.032], [r - 0.002, a + 0.038]], z, { x }).lathe("shiny", 0xa3b0b6, [[r - 0.003, a + 0.036], [r - 0.005, a + l - 0.064], [r + 0.003, a + l - 0.06], [r + 0.0045, a + l - 0.056], [r + 0.0045, a + l - 0.003], [r + 0.001, a + l], [0, a + l]], z, { x }).bore(a + l, z, r * 0.5, x);
    for (const u of [0.047, 0.032, 0.017]) o.lathe("shiny", DARK, [[r + 0.0047, a + l - u], [r + 0.0054, a + l - u + 0.001], [r + 0.0054, a + l - u + 0.007], [r + 0.0047, a + l - u + 0.008]], z, { x });
    for (const u of [0.07, 0.11, 0.15]) o.lathe("shiny", BRIGHT, [[r - 0.0034, a + u], [r - 0.0012, a + u + 0.002], [r - 0.0012, a + u + 0.006], [r - 0.0036, a + u + 0.008]], z, { x });
  }
  // Two barrels are held together by a band.
  if (SEATS[k].muzzle.length > 1) { const [y, z] = SEATS[k].muzzle[0]; o.slab("shiny", BRASS, box(y + 0.09, z - 0.026, y + 0.108, z + 0.026, 0.008), 0.1, { bevel: 0.006 }); }
}
// A small block on a clamp, a screw with a head of brass at its side, and in front a red eye that shines.
function laser(o, k) {
  const [y, z, x] = SEATS[k].rail, n = SEATS[k].big || 1, Y = (v) => y + v * n, Z = (v) => z + v * n;
  o.slab("shiny", CLAMP, box(Y(0.022), Z(-0.014), Y(0.1), Z(0.008), 0.004), 0.072 * n, { x, bevel: 0.005 });
  o.slab("shiny", 0x2a3238, [[Y(0), Z(0.002), 0.004], [Y(0.126), Z(0.002), 0.004], [Y(0.126), Z(0.046), 0.01], [Y(0.014), Z(0.052), 0.014], [Y(0), Z(0.04), 0.01]], 0.058 * n, { x, bevel: 0.007 });
  for (let i = 0; i < 4; i++) o.line(DARK, [Y(0.018 + i * 0.011), Z(0.014)], [Y(0.018 + i * 0.011), Z(0.04)], 0.0045 * n, 0.058 * n, { x });
  o.mark(RED, box(Y(0.092), Z(0.016), Y(0.114), Z(0.036), 0.004), 0.058 * n, { x });
  o.lathe("shiny", PALE, [[0, Y(0.12)], [0.0175 * n, Y(0.12)], [0.0195 * n, Y(0.124)], [0.0195 * n, Y(0.147)], [0.0165 * n, Y(0.151)], [0, Y(0.151)]], Z(0.026), { x }).rod("glow", LIGHT, Y(0.149), Y(0.154), Z(0.026), 0.0125 * n, { x, edge: 0.001 });
  o.own("screw", [Y(0.072), Z(0.026), x]).pin("shiny", BRASS, Y(0.072), Z(0.026), 0.0125 * n, 0.078 * n, { x }).mark(DARK, box(Y(0.072) - 0.0095 * n, Z(0.026) - 0.002 * n, Y(0.072) + 0.0095 * n, Z(0.026) + 0.002 * n), 0.078 * n, { x });
}
// Turned out of light wood, on the same clamp, with a foot of rubber.
function foregrip(o, k) {
  const [y, z, x] = SEATS[k].rail;
  o.slab("shiny", CLAMP, box(y + 0.016, z - 0.014, y + 0.106, z + 0.012, 0.005), 0.074, { x, bevel: 0.006 });
  o.slab("wood", BEECH, [[y + 0.03, z + 0.006, 0.006], [y + 0.092, z + 0.006, 0.006], [y + 0.1, z + 0.044, 0.03], [y + 0.084, z + 0.094, 0.05], [y + 0.094, z + 0.158, 0.012], [y + 0.028, z + 0.158, 0.012], [y + 0.038, z + 0.094, 0.05], [y + 0.022, z + 0.044, 0.03]], 0.066, { x, bevel: 0.019, steps: 3 });
  for (let i = 0; i < 4; i++) o.line(0x4a3019, [y + 0.042, z + 0.07 + i * 0.019], [y + 0.08, z + 0.07 + i * 0.019], 0.0032, 0.0665, { x });
  o.slab("plain", 0x2b2320, box(y + 0.022, z + 0.154, y + 0.1, z + 0.174, 0.008), 0.072, { x, bevel: 0.009, steps: 3 });
  o.own("screw", [y + 0.061, z - 0.001, x]).pin("shiny", BRASS, y + 0.061, z - 0.001, 0.0125, 0.086, { x }).mark(DARK, box(y + 0.0515, z - 0.003, y + 0.0705, z + 0.001), 0.086, { x });
}
// Two rounds look out at its top, and through its windows one sees that it is full.
const rounds = (o, list, r) => list.forEach(([y, b]) => o.rod("shiny", BRASS, y - 0.022, y + 0.03, b, r, { seg: 10 }).lathe("shiny", COPPER, [[r * 0.94, y + 0.029], [r * 0.76, y + 0.043], [r * 0.3, y + 0.056], [0, y + 0.057]], b, { seg: 10 }));
const BIG = {
  pistol(o) {
    const q = (a, b) => [0.044 - (b - 0.06) * 0.262 + a, b], pts = (l) => l.map(([a, b, r]) => [...q(a, b), r]);
    for (const [a, b] of [[0.004, 0.062], [0.004, 0.079]]) { const [y, z] = q(a, b); o.rod("shiny", BRASS, y - 0.022, y + 0.014, z, 0.0095, { seg: 10 }).lathe("shiny", COPPER, [[0.0088, y + 0.013], [0.0075, y + 0.022], [0.004, y + 0.03], [0, y + 0.032]], z, { seg: 10 }); }
    o.slab("shiny", 0x5d6a72, pts([[-0.027, 0.076, 0.004], [0.027, 0.072, 0.004], [0.027, 0.26], [-0.027, 0.26]]), 0.036).slab("shiny", 0x4e5b63, pts([[-0.037, 0.243, 0.008], [0.037, 0.243, 0.008], [0.037, 0.376], [-0.037, 0.376]]), 0.062, { bevel: 0.008 });
    for (let i = 0; i < 4; i++) { const [y, z] = q(0.002, 0.266 + i * 0.027); o.mark(DARK, ring(y, z, 0.0088), 0.062).mark(BRASS, ring(y, z, 0.006), 0.0632); }
    o.slab("shiny", 0x2a2f33, pts([[-0.044, 0.37, 0.006], [0.044, 0.37, 0.006], [0.048, 0.398, 0.009], [-0.044, 0.398, 0.009]]), 0.076, { bevel: 0.008 }).mark(RED, pts([[-0.03, 0.378], [0.032, 0.378], [0.033, 0.389], [-0.03, 0.389]]), 0.076);
  },
  smg(o) {
    rounds(o, [[0.266, 0.068], [0.266, 0.085]], 0.0095);
    o.slab("shiny", 0x4e5b63, [[0.226, 0.09, 0.004], [0.328, 0.086, 0.004], [0.337, 0.17, 0.08], [0.38, 0.29, 0.14], [0.463, 0.41], [0.366, 0.476], [0.277, 0.34, 0.16], [0.238, 0.2, 0.1]], 0.056, { bevel: 0.007 });
    for (const u of [0.28, 0.5, 0.72]) o.line(0x343e44, [0.226 + 0.102 * u, 0.122], [0.234 + 0.104 * u, 0.19], 0.009, 0.056).line(0x343e44, [0.234 + 0.104 * u, 0.19], [0.277 + 0.103 * u, 0.335 - u * 0.045], 0.009, 0.056);
    for (let i = 0; i < 3; i++) { const u = i / 2, y = 0.345 + u * 0.055, z = 0.34 + u * 0.082; o.mark(DARK, ring(y, z, 0.0105), 0.056).mark(BRASS, ring(y, z, 0.0072), 0.0572); }
    o.slab("shiny", 0x2a2f33, [[0.354, 0.47, 0.004], [0.466, 0.395, 0.004], [0.48, 0.415, 0.007], [0.368, 0.491, 0.007]], 0.07, { bevel: 0.007 });
  },
  rifle(o) {
    rounds(o, [[0.206, 0.052], [0.206, 0.067]], 0.009);
    o.slab("shiny", 0x55626a, [[0.17, 0.072, 0.004], [0.284, 0.066, 0.004], [0.296, 0.136, 0.06], [0.324, 0.24, 0.1], [0.376, 0.342], [0.268, 0.386], [0.212, 0.27, 0.12], [0.182, 0.146, 0.06]], 0.052, { bevel: 0.007 });
    for (const [a, b, c] of [[0.2, 0.216, 0.25], [0.244, 0.262, 0.298]]) o.line(0x39434a, [a, 0.094], [b, 0.19], 0.01, 0.052).line(0x39434a, [b, 0.19], [c, 0.262], 0.01, 0.052);
    for (let i = 0; i < 2; i++) { const y = 0.3 + i * 0.026, z = 0.29 + i * 0.046; o.mark(DARK, ring(y, z, 0.0115), 0.052).mark(BRASS, ring(y, z, 0.008), 0.0532); }
    o.slab("shiny", 0x2a2f33, [[0.256, 0.382, 0.004], [0.38, 0.332, 0.004], [0.39, 0.353, 0.006], [0.266, 0.404, 0.006]], 0.064, { bevel: 0.006 });
  },
};
const DRAW = { silencer, longbarrel, laser, foregrip, bigmag: (o, k) => BIG[k](o) };
export const extra = (o, k, id) => DRAW[id](o, k);
// What a thing takes the place of: the larger magazine goes where the small one was.
export const INSTEAD = { bigmag: "mag" };
// From where it is led to its place, [along, down, across], and around what it turns when it is screwed home: "barrel" or its own small screw.
export const WAY = { silencer: [0.16, 0, 0], longbarrel: [0.18, 0, 0], laser: [0, 0.12, 0], foregrip: [0, 0.14, 0], bigmag: [-0.045, 0.17, 0] };
// Where the red light leaves the gun, [along, down, across].
export const eyeOf = (k) => { const { rail: [y, z, x], big = 1 } = SEATS[k]; return [y + 0.154 * big, z + 0.026 * big, x]; };
// How far down its barrel runs: along it goes the rag.
export const axisOf = (k) => SEATS[k]?.muzzle?.[0][1] ?? 0;
// The middle of each place, for the light that shows where something belongs.
export function spotOf(k, at) {
  const q = SEATS[k];
  if (at === "muzzle") return [q.muzzle[0][0] + 0.06, q.muzzle[0][1], 0];
  if (at === "mag") return k === "pistol" ? [0.0, 0.2, 0] : k === "smg" ? [0.31, 0.24, 0] : [0.25, 0.17, 0];
  return [q.rail[0] + 0.065, q.rail[1] + 0.03, q.rail[2]];
}
