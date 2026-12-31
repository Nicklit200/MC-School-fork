// What he can hang on his motorcycle, as it looks on it: a ram, plates, a searchlight, studs, a second pair of bags, bottle and pipes for
// the fire, a canister. Drawn with a Batch in the measures of moto.js: the nose looks along +z, +x is the side of his left hand. What each
// of them takes and does: outfit.js, how he sees it from the saddle: cockpit.js.
import { BAG, FORE, HUB, REAR, canister, luggage, pipe, pouch, wheel } from "./moto.js";

const P = Math.PI, E = P / 2;
const IRON = 0x565d61, STEELY = 0x8d979b, PLATE = 0x737c80, BRIGHT = 0xc4cccd, BRASS = 0xe2b24a, STRAP = 0x4e3826, DARK = 0x24272a, GLASS = 0xfff0bc;
const sides = (fn) => { fn(1); fn(-1); };

// The bent tube on both sides of the front, bolted to the frame: whatever is heavy hangs on it.
export const crashbar = (b) => sides((s) => pipe(b, "*metal", IRON, 0.018, [s * 0.1, 0.25, 0.32], [s * 0.31, 0.28, 0.41], [s * 0.35, 0.52, 0.43], [s * 0.3, 0.77, 0.37], [s * 0.07, 0.8, 0.41]));

// ---------- the ram ----------
// A prow of thick tubes before the wheel, spikes on it, a sheet of steel below. It sits on the frame and does not turn with the fork.
const NOSE = 1.27, WIDE = 0.47, on = (x) => NOSE - Math.abs(x) * 0.5;
function ram(b) {
  for (const y of [0.29, 0.5, 0.71]) sides((s) => b.rod("*metal", STEELY, 0, y, NOSE, s * WIDE, y, on(WIDE), 0.026, 6));
  for (const x of [-WIDE, -0.235, 0, 0.235, WIDE]) b.rod("*metal", x ? STEELY : BRIGHT, x, 0.25, on(x), x, 0.76, on(x), x ? 0.022 : 0.03, 6);
  sides((s) => {
    b.bar("metal", PLATE, 0.01 * s, 0.395, NOSE - 0.012, s * WIDE, 0.395, on(WIDE) - 0.008, 0.014, 0.2);
    for (const [x, y] of [[0.12, 0.395], [0.35, 0.395], [0.12, 0.605], [0.35, 0.605]]) b.rod("*metal", BRIGHT, s * x, y, on(x), s * (x + 0.055), y, on(x) + 0.17, 0.026, 5, 0.001);
    // Its arms go back beside the wheel.
    b.rod("*metal", IRON, s * 0.33, 0.4, 0.42, s * 0.36, 0.42, on(0.36), 0.02, 5).rod("*metal", IRON, s * 0.34, 0.66, 0.4, s * 0.4, 0.68, on(0.4), 0.02, 5);
  });
}

// ---------- the plates ----------
const SKIRT = [[0.2, 0.47], [0.44, 0.36], [0.485, 0.08], [0.485, -0.32]];
function skirts(b) {
  sides((s) => {
    for (let i = 1; i < SKIRT.length; i++) {
      const [x1, z1] = SKIRT[i - 1], [x2, z2] = SKIRT[i];
      b.bar("metal", i % 2 ? PLATE : 0x828b8f, s * x1, 0.345, z1, s * x2, 0.345, z2, 0.016, 0.37).bar("*metal", STEELY, s * (x1 - 0.02), 0.535, z1, s * (x2 - 0.02), 0.535, z2, 0.066, 0.014);
      for (const [u, y] of [[0.14, 0.2], [0.86, 0.2], [0.14, 0.49], [0.86, 0.49]]) b.box("*metal", BRIGHT, s * (x1 + (x2 - x1) * u + 0.012), y - 0.012, z1 + (z2 - z1) * u + (i === 1 ? 0.012 : 0), 0.016, 0.024, 0.024);
    }
    // Slots, so that the engine gets air, and a pale stripe.
    for (let i = 0; i < 3; i++) b.box("plain", DARK, s * 0.494, 0.28 + i * 0.06, -0.12, 0.006, 0.026, 0.24);
  });
}
// And an oval one before each of his hands.
const guards = (b) => sides((s) => b.lathe("metal", PLATE, [[0, -0.008], [0.128, -0.008], [0.128, 0.008], [0, 0.008]], s * 0.355, 1.07, 0.375, 12, E - 0.15, s * 0.5, 0, 1, 0.66).lathe("*metal", BRIGHT, [[0.126, -0.013], [0.14, -0.013], [0.14, 0.013], [0.126, 0.013]], s * 0.355, 1.07, 0.375, 12, E - 0.15, s * 0.5, 0, 1, 0.66).rod("*metal", IRON, s * 0.27, 1.07, 0.31, s * 0.34, 1.07, 0.37, 0.012, 4));

// ---------- the searchlight ----------
function search(b, x = 0, y = 0.9, z = 0.53, n = 16) {
  b.lathe("*metal", 0x4a5256, [[0, 0], [0.085, 0.006], [0.15, 0.055], [0.178, 0.14], [0.186, 0.185]], x, y, z, n, E).ring("*metal", 0xdfe6e6, x, y, z + 0.186, 0.18, 0.016, E, 0, 0, n, n > 16 ? 6 : 3).lathe("*plain", GLASS, [[0.17, 0], [0.12, 0.028], [0.06, 0.042], [0, 0.046]], x, y, z + 0.178, n, E);
  for (const a of [-1, 1]) b.box("*metal", IRON, x + a * 0.06, y - 0.17, z + 0.214, 0.011, 0.34, 0.011);
  b.box("*metal", IRON, x, y - 0.006, z + 0.216, 0.36, 0.011, 0.011).box("*metal", IRON, x, y + 0.17, z + 0.09, 0.05, 0.05, 0.09);
}
const small = (b) => sides((s) => b.lathe("*metal", 0x4a5256, [[0, 0], [0.05, 0.006], [0.074, 0.05], [0.078, 0.085]], s * 0.29, 0.69, 0.42, 10, E).lathe("*plain", 0xffd27a, [[0.075, 0], [0.04, 0.02], [0, 0.026]], s * 0.29, 0.69, 0.503, 10, E));

// ---------- fire ----------
// Two fat pipes to each side that end in the open beside the bags, blue where the fire comes out, and a bottle beside the fork.
const HEAT = [0xd2d8d8, 0xd0ac68, 0x6a7cb4];
export function stacks(b, { flame = 0 } = {}) {
  sides((s) => {
    for (const [d, up] of [[0, 0], [0.115, 0.03]]) {
      const pts = [[0.3, 0.25, 0.14 - d], [0.4, 0.2 + up, 0.0 - d], [0.46, 0.27 + up, -0.22 - d * 0.7], [0.6, 0.47 + up, -0.36 - d * 0.7]];
      for (let i = 1; i < pts.length; i++) b.rod("*metal", HEAT[i - 1], s * pts[i - 1][0], pts[i - 1][1], pts[i - 1][2], s * pts[i][0], pts[i][1], pts[i][2], i > 2 ? 0.034 : 0.033, 7, i > 2 ? 0.05 : 0.033);
      const [x, y, z] = pts[3], [a, c, e] = pts[2], l = Math.hypot(x - a, y - c, z - e), n = [(x - a) / l, (y - c) / l, (z - e) / l];
      b.rod("!plain", 0xff7a24, s * (x + n[0] * 0.001), y + n[1] * 0.001, z + n[2] * 0.001, s * (x + n[0] * 0.004), y + n[1] * 0.004, z + n[2] * 0.004, 0.04, 7);
      if (flame) for (const [r, f, hex] of [[0.05, 0.34, 0xff6a1c], [0.03, 0.22, 0xffd65a]]) b.rod("!plain", hex, s * x, y, z, s * (x + n[0] * f), y + n[1] * f, z + n[2] * f, r, 7, 0.002);
    }
  });
}
export function bottle(b, x = -0.3, y = 0.47, z = 0.52) {
  b.lathe("*plain", 0x2f72b8, [[0, 0], [0.05, 0], [0.068, 0.025], [0.068, 0.27], [0.05, 0.32], [0.02, 0.34]], x, y, z, 12).lathe("*metal", BRASS, [[0.02, 0], [0.024, 0.03], [0.024, 0.05], [0, 0.05]], x, y + 0.335, z, 8);
  for (const u of [0.075, 0.215]) b.lathe("*metal", BRIGHT, [[0.0705, u], [0.0705, u + 0.022]], x, y, z, 12);
  b.lathe("*plain", 0xf2ecd8, [[0.0695, 0.12], [0.0695, 0.19]], x, y, z, 12).ring("*plain", 0xc83a28, x, y + 0.4, z, 0.03, 0.008, 0, 0, 0, 9, 4);
  pipe(b, "plain", 0x1a1b1d, 0.011, [x + 0.02, y + 0.36, z], [x + 0.09, y + 0.33, z - 0.1], [x + 0.06, y + 0.06, z - 0.26], [x + 0.04, y + 0.02, z - 0.36]);
}

// ---------- a second pair of bags ----------
// Over the front of the tank, one to each side, and a fat roll of canvas behind the blanket.
export const FOREBAG = { x: 0.275, y: 0.79, w: 0.19, h: 0.3, z: 0.25, l: 0.33 };
function saddled(b) {
  sides((s) => pouch(b, s, FOREBAG, { hex: 0x8a8a5c, straps: [-0.24, 0.24] }));
  const over = [[0.21, 0.93], [0.165, 0.985], [0.09, 1.022], [-0.09, 1.022], [-0.165, 0.985], [-0.21, 0.93]];
  for (const z of [0.17, 0.33]) b.loft("plain", STRAP, over.map(([x, y]) => [[x, y, z - 0.02], [x, y, z + 0.02]]), { closed: false, caps: false, crease: 0.2 });
  duffel(b);
}
const duffel = (b) => b.frame(0, 0.86, -1.03, 0, 0, E, () => {
  b.lathe("fabric", 0x8a8a5c, [[0.05, -0.3], [0.1, -0.28], [0.122, -0.2], [0.112, -0.1], [0.124, 0], [0.112, 0.1], [0.122, 0.2], [0.1, 0.28], [0.05, 0.3], [0, 0.3]], 0, 0, 0, 12);
  b.lathe("fabric", 0x74764c, [[0, -0.3], [0.05, -0.3]], 0, 0, 0, 10);
  for (const u of [-0.1, 0.1]) b.lathe("plain", STRAP, [[0.1165, u - 0.018], [0.1165, u + 0.018]], 0, 0, 0, 12);
});

// ---------- the canister ----------
const HOLD = [0.3, 0.5, 0.53];
function held(b) {
  b.frame(...HOLD, 0, E, 0, () => {
    canister(b);
    b.box("*metal", IRON, 0, -0.022, 0, 0.36, 0.022, 0.2).box("*metal", IRON, 0, 0.11, 0, 0.352, 0.03, 0.184).box("*metal", BRASS, 0.05, 0.1, 0.093, 0.05, 0.05, 0.012);
  }, 0.84);
}

// bars: hangs on the bent tube. body: what belongs to the frame, bar: what turns with the fork. The studs are part of the wheels.
export const KITS = {
  ram: { bars: true, body: ram }, plates: { bars: true, body: skirts, bar: guards }, lamp: { bars: true, body: small, bar: (b) => search(b) }, spikes: {}, bags: { bars: true, body: saddled }, turbo: { bars: true, body(b) { stacks(b); bottle(b); } }, can: { bars: true, body: held },
};
// One of them alone, where it belongs on a motorcycle that stands on its side stand: for the moment it is put on.
export const piece = (b, k) => b.frame(0, 0, 0, 0, 0, 0.055, () => { const q = KITS[k]; if (q.bars) crashbar(b); q.body?.(b); q.bar?.(b); if (k === "spikes") for (const z of [FORE, REAR]) b.frame(0, HUB, z, 0, 0, 0, () => wheel(b, { studs: true })); });
// Each of them alone, for its small picture: [drawing, how it is turned].
export const ICONS = {
  "moto-ram": [(b) => b.frame(0, -0.5, -NOSE + 0.2, 0, 0, 0, () => ram(b)), 0.62],
  // Its broad side, and the shield from the handlebar before it.
  "moto-plates": [(b) => {
    b.soft("metal", 0x828b8f, -0.02, 0, -0.06, 0.05, 0.5, 0.86, 0.02).box("*metal", STEELY, -0.03, 0.49, -0.06, 0.13, 0.04, 0.88);
    for (const z of [-0.42, -0.06, 0.3]) for (const y of [0.05, 0.4]) b.box("*metal", BRIGHT, 0.015, y, z, 0.03, 0.05, 0.05);
    for (let i = 0; i < 3; i++) b.box("plain", DARK, 0.012, 0.14 + i * 0.085, -0.2, 0.02, 0.042, 0.36);
    b.lathe("*metal", 0x99a3a7, [[0, -0.02], [0.2, -0.02], [0.2, 0.02], [0, 0.02]], 0.14, 0.24, 0.32, 20, 0, 0, -E, 0.7).lathe("*metal", BRIGHT, [[0.19, -0.034], [0.22, -0.034], [0.22, 0.034], [0.19, 0.034]], 0.14, 0.24, 0.32, 20, 0, 0, -E, 0.7);
  }, -1.05],
  "moto-lamp": [(b) => search(b, 0, 0, 0, 24), 0.55],
  "moto-spikes": [(b) => wheel(b, { studs: true, knobs: true }), 0.75],
  "moto-bags": [(b) => b.frame(0, -BAG.y, -BAG.z, 0, 0, 0, () => luggage(b, { fine: true })), 2.5],
  // Two pipes that spit fire, and the bottle.
  "moto-turbo": [(b) => {
    for (const [x, y] of [[-0.04, 0], [0.13, 0.05]]) {
      pipe(b, "*metal", HEAT[0], 0.062, [x - 0.3, y, 0.1], [x - 0.08, y + 0.02, 0.05]); b.rod("*metal", HEAT[1], x - 0.1, y + 0.018, 0.055, x + 0.07, y + 0.14, 0, 0.063, 12).rod("*metal", HEAT[2], x + 0.06, y + 0.13, 0, x + 0.15, y + 0.3, -0.03, 0.063, 12, 0.084);
      for (const [r, f, hex] of [[0.08, 0.36, 0xff6a1c], [0.05, 0.24, 0xffd65a]]) b.rod("!plain", hex, x + 0.15, y + 0.3, -0.03, x + 0.15 + f * 0.46, y + 0.3 + f * 0.86, -0.03 - f * 0.14, r, 12, 0.002);
    }
    b.frame(-0.28, -0.1, 0.02, 0, 0, 0.12, () => bottle(b, 0, 0, 0), 1.5);
  }, 0.1],
  "moto-can": [(b) => canister(b), -0.25],
};
