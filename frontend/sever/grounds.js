// The ground of the woods, drawn from dice. Every wood is laid out on a sheet of its own: he comes in at the bottom, z is E there,
// and goes up. Then the sheet is turned by quarters and perhaps mirrored, so the same idea never looks the same.
// First comes the shape of the ground: a road, a brook, old trenches. Then what has happened there, see eventprops.js. Then what
// grows, who walks about and where the boxes lie: only where somebody can walk to. What a wood is made of is told by wild.js.
import { rand } from "./dice.js";
import { kit } from "./props.js";
import { BARK, WOOD, bare, snag, stack, windfall } from "./woodprops.js";
import { LANDS, moodOf } from "./wild.js";
import { MINES } from "./pits.js";
import { STAGES, rucksack } from "./eventprops.js";
import { lay } from "./layout.js";
import { case2 } from "./outpost.js";
import { farm } from "./farm.js";
import { town } from "./town.js";
import { hospital } from "./hospital.js";
import { bunker } from "./bunker.js";
import { bags, hedgehog } from "./roadside/hospital.js";
import { stand } from "./roadside/bor.js";
import { warning } from "./roadside/bunker.js";

const P = Math.PI, { pick, wob } = kit, { sin, cos, hypot, abs, max, min, round } = Math;
const times = (n, draw) => { for (let i = 0; i < n; i++) draw(i, i / max(1, n - 1)); }, both = (draw) => { draw(-1); draw(1); };

// ---------- what it is painted with ----------
// Three surfaces lie on the soil: roads, a layer of its own, paths. See brush() in places.js.
const LEAVES = ["leafage", 0x9c7a52], NEEDLES = ["leafage", 0x7c6248], PATH = ["dirt", 0x9ca094];
const WET = [["grass", 0xd8e8c0, 0.6, 0.42], ["reed", 0xd8dcb0, 0.5, 0.75], ["fern", 0xc8dcb0, 0.8, 0.5], ["meadow", 0xe8f0d0, 0.6, 0.46]];
const HERBS = [["grass", 0xe0ecc0, 0.6, 0.42], ["fern", 0xd4e4bc, 0.85, 0.52], ["meadow", 0xf0f0d8, 0.62, 0.48], ["hay", 0xe8dcb4, 0.55, 0.44]];
const DARK = [["fern", 0xa8bc98, 0.9, 0.55], ["grass", 0xa8b890, 0.6, 0.42], ["twigs", 0xb8a898, 0.8, 0.6], ["hay", 0xb0a688, 0.55, 0.44]];

// ---------- the shapes of the ground ----------
// Each of them says how it is painted and draws itself. L: the sheet, see layout.js. first: the way in from where he comes.
// trees, small: where big and small things grow: 0 to 1 for every point.
const W0 = (L, x0, z0, r) => (x, z) => min(1, max(0, (hypot(x - x0, z - z0) - r) / 3));
const WOODS = {
  // A meadow between the trees where hunters used to sit.
  glade: {
    paint: [["gravel", 0xc4b8a8], LEAVES, PATH], herbs: [["meadow", 0xffffff, 0.68, 0.52], ["grass", 0xe8f4c4, 0.62, 0.44], ["meadow", 0xf8f0c8, 0.6, 0.48], ["fern", 0xd4e4bc, 0.8, 0.5]], tufts: 1700,
    build(L) {
      const { E, r, sx } = L, cx = r(-3, 3), cz = r(-5, -1);
      L.path([[sx, E + 8], [sx, E - 4], [sx * 0.4, 9], [cx + 3, cz + 5], [cx + 5, cz - 3], [2, -13], [r(-6, 6), -E - 8]], 1.5);
      L.path([[cx + 2.4, cz + 5], [cx - 5, cz + 2], [-E - 6, r(-6, 2)]], 1.1);
      L.trees = W0(L, cx, cz, 9.5);
      // The stand on its high legs, a rack with hay and a block of salt for the deer.
      const [hx, hz] = [cx - 7.2, cz - 5.6];
      L.raw(stand, hx, hz, 0.9); for (const [x, z] of [[-1.25, -1.15], [1.25, -1.15], [-1.25, 1.15], [1.25, 1.15]]) L.round(hx + x * 0.98, hz + z * 0.98, 0.16);
      L.keep(hx, hz, 3.4);
      L.put("haypile", cx + 3.6, cz - 6.2, 0.3); L.put("trough", cx + 0.6, cz - 7.4, 0.15); L.put("stump", cx - 1.8, cz - 3.4, 0); L.at(cx - 1.8, cz - 3.4, 0.4, 0.46).box("plain", 0xf4f0ec, 0, 0, 0, 0.26, 0.2, 0.22);
      times(2 + Math.floor(rand() * 2), (i) => L.put("roundbale", cx + 6.6 + i * 2.1, cz - 1 - i * 3.6, 0.5 + i, { k: 1.1 }));
      L.put("bench", sx * 0.4 + 2.6, 8.4, -1.2, { hex: 0x9a7a58 });
      times(7, () => L.bush(cx + wob(17), cz + wob(15), { flowers: pick([0xf0e8f0, 0xe8a8b8, 0xf4e0a0]), k: 0.8 }));
      L.nook(hx + 2.6, hz + 1.8); L.nook(cx + 2, cz - 9);
      L.lamp(sx * 0.4 + 1.6, 9.2);
    },
  },
  // An old road that nobody mends any more.
  road: {
    paint: [["asphalt", 0xb4b0aa], LEAVES, PATH], herbs: HERBS, tufts: 1300,
    build(L, w) {
      const { E, r, sx, b } = L, bend = r(-3.5, 3.5), pts = [[sx, E + 14], [sx, E - 3], [sx + bend * 0.3, 11], [bend, 2], [bend * 0.6, -9], [-bend, -E - 14]];
      L.path(pts, 6.6, { ch: 2, soft: 1.4 }); L.path(pts, 4.5, { ch: 0, soft: 0.5, keep: 3.2 });
      const mid = L.line(pts, 0.5).filter(([, z]) => abs(z) < E + 2), at = (z) => mid.reduce((a, p) => (abs(p[1] - z) < abs(a[1] - z) ? p : a));
      mid.forEach(([x, z, a], i) => { if (i % 6 === 0) L.at(x, z, a).mark("stripe", 0xf0ece0, 0, 0, 0.17, 1.5, 0, 0.62, 0.016); if (i % 9 === 4) L.at(x + wob(3), z, wob(3)).mark(pick(["crackA", "crackB"]), 0x201c18, 0, 0, 2.3, 2.3, 0, 0.85, 0.017); });
      times(10, () => { const z = wob(E * 2), p = at(z); L.at(p[0] + pick([-2, 2]) + wob(1), p[1]).mark(pick(["leavesA", "leavesB"]), 0xffffff, 0, 0, 2.2, 2, rand() * 6, 0.95, 0.018); });
      // Posts with a red eye along the edge, a sign, a wreck, and the place where the bus once stopped.
      for (let z = E - 6; z > -E; z -= 6.5) for (const s of [-1, 1]) if (rand() < 0.8) { const p = at(z); L.at(p[0] + s * 2.75, p[1], p[2], 0).box("plain", 0xe8e4da, 0, 0, 0, 0.13, 0.85, 0.07, 0, 0, wob(0.2)).box("!plain", 0x9a2418, 0, 0.62, s * -0.02, 0.05, 0.12, 0.08); }
      const side = r() < 0.5 ? -1 : 1, q = at(E - 10), c = at(r(-2, 5));
      if (w.event !== "convoy" && w.event !== "post") {
        L.put("car", c[0] + side * 1.1, c[1], c[2] + side * 0.35, { hex: pick([0x7f9aa6, 0xb0483a, 0x55735c, 0xc89a48]), kind: pick(["sedan", "hatch", "van"]), old: true, leaves: 2 });
        const far = at(-14); L.put("car", far[0] - side * 1.7, far[1], far[2] + 1.2, { burnt: true });
        L.put("stop", q[0] - side * 5, q[1] - 1.5, -side * P / 2); L.put("busstop", q[0] - side * 3.2, q[1] - 3.9, 0); L.put("bin", q[0] - side * 3.6, q[1] + 1.2, 0);
        L.nook(q[0] - side * 5.2, q[1] - 4.6);
      } else L.site = { x: at(1)[0], z: 1, turn: at(1)[2], side, along: (u) => stretch(mid, mid.indexOf(at(POST)), u) };
      L.windfall(at(-19)[0] + side * 4.4, -19, side * 1.9, 6.4, 0.25);
      L.put("post", at(E - 5)[0] + side * 3.3, E - 6, 0.1, { art: pick(["stopsign", "noentry"]) });
      L.nook(c[0] - side * 4.6, c[1] - 1.5);
      L.lamp(q[0] - side * 4.4, q[1] - 1.4, 2.1);
    },
  },
  // A pond with a jetty. Somebody used to fish here.
  pond: {
    paint: [["gravel", 0xc4b8a8], NEEDLES, PATH], herbs: WET, tufts: 1500, wet: true,
    build(L) {
      const { E, r, sx } = L, R = r(5.4, 6.6), side = sx > 0 ? -1 : 1, cx = min(E - R - 5, abs(sx) + r(1, 2.4)) * -1, cz = E - R - r(6.4, 7.6);
      const pier = L.pond(cx, cz, R, { pier: 1 });
      L.path([[sx, E + 8], [sx, E - 3], [cx + R + 3.4, cz + 5], [cx + R + 2.4, cz - 2], [cx + 3, cz - R - 3], [-6, -14], [r(-8, 2), -E - 8]], 1.5);
      L.path([[cx + R + 2.6, cz - 1], [12, -6], [E + 6, r(-12, -4)]], 1.1);
      L.trees = (x, z) => min(1, max(0, (hypot(x - cx, z - cz) - R - 2.6) / 3));
      const [px, pz] = pier;
      L.put("seat", px + 1.9, pz + 1.5, -1.9); L.put("bucket", px + 1.5, pz + 1.76, 0); L.put("rod", px - 1.6, pz + 0.2, -P / 2 - 0.3, { solid: 0, lift: 0.1 });
      L.at(cx - R * 0.35, cz - R * 0.5, 2.1).shade(1.2, 3, 0.5); boat(L, cx - R * 0.35, cz + R * 0.2, 0.7);
      L.windfall(cx + 2.2, cz - R - 1.2, 2.5, 6.4, 0.24);
      L.nook(px + 2.8, pz - 1.6); L.nook(-12, -11);
      L.lamp(px + 0.6, pz + 1.2, 1.4);
    },
  },
  // A brook runs through it from side to side. One gets over it on a bridge, and on stones farther along.
  brook: {
    paint: [["gravel", 0xb4aca0], NEEDLES, PATH], herbs: WET, tufts: 1500, wet: true,
    build(L) {
      const { E, r, sx, b } = L, z0 = E - r(9.5, 11), far = r(8, 11) * (sx > 0 ? -1 : 1), k = r(-2, 2);
      const pts = [[-E - 12, z0 - 3 + k], [-15, z0 - 1.5], [-8, z0 + 1.2], [0, z0], [8, z0 - 1.4], [15, z0 + 0.8], [E + 12, z0 + 3 - k]];
      const run = L.stream(pts, r(1.05, 1.3), { gaps: [[sx, 1.05], [far, 0.75]] });
      L.path([[sx, E + 8], [sx, z0 + 3], [sx, z0 - 3], [sx * 0.5, 1], [r(-5, 5), -8], [r(-6, 6), -E - 8]], 1.5);
      L.path([[sx * 0.5, 2], [far, z0 - 4], [far, z0 + 4], [sx, E - 5]], 1);
      L.trees = (x, z) => min(1, max(0, (abs(z - run(x)) - 2.4) / 2.5));
      // The bridge: planks on two trunks, a rail that has lost a piece.
      const y = run(sx), hd = 2.3;
      L.floor(sx - 1, y - hd, sx + 1, y + hd, 0.2);
      L.at(sx, y).shade(2.2, hd * 2, 0.6); both((s) => b.rod("bark", BARK, s * 0.75, 0.02, -hd, s * 0.75, 0.02, hd, 0.15, 7));
      times(15, (i, t) => { if (i === 11) return; b.box("wood", pick([0xd0b898, 0xb89c80, 0xc4ac90]), wob(0.05), 0.14, -hd + 0.15 + t * (hd * 2 - 0.3), 2.06 + wob(0.1), 0.06, 0.27, 0, wob(0.04)); });
      both((s) => { for (const z of [-hd + 0.2, 0, hd - 0.2]) b.box("wood", WOOD, s * 1.02, 0, z, 0.11, 1.05, 0.11, 0, 0, wob(0.06)); b.bar("wood", WOOD, s * 1.02, 0.98, -hd + 0.2, s * 1.02, s > 0 ? 0.95 : 0.98, s > 0 ? 0.1 : hd - 0.2, 0.08, 0.09); L.box(sx + s * 1.1, y, 0.06, hd - 0.1); });
      // Flat stones in the water.
      const q = run(far);
      for (const t of [-0.95, -0.3, 0.35, 1]) { L.at(far + wob(0.2), q + t * 1.05, rand() * 3).cyl("rock", 0xc8c4bc, 0, -0.42, 0, 0.44, 0.5, 9, 0.38); }
      L.floor(far - 0.8, q - 1.5, far + 0.8, q + 1.5, 0.08);
      times(3, (i) => { const x = r(-14, 14), z = -4 - i * 5.5; L.boulder(x, z, r(1.5, 2.6)); });
      L.windfall(-sx * 0.5 - 6, -6, 1.1, 7, 0.27);
      L.nook(far + 2.4, q - 3.4); L.nook(-far, -11); L.lamp(sx + 1.5, y + hd + 0.4, 1.6);
    },
  },
  // Rock breaks through the ground here, and it is cloven in two.
  ravine: {
    paint: [["gravel", 0xb0aaa0], NEEDLES, PATH], herbs: HERBS, tufts: 1200,
    build(L) {
      const { E, r, sx, b } = L, z0 = r(3, 6), tilt = r(-0.28, 0.28), one = r(-3, 4), two = one > 0 ? r(-15, -11) : r(11, 15);
      const pts = [[-E - 12, z0 - tilt * 34], [-16, z0 - tilt * 16 + 1.4], [-8, z0 - tilt * 8 - 1.2], [0, z0], [8, z0 + tilt * 8 + 1.2], [16, z0 + tilt * 16 - 1.2], [E + 12, z0 + tilt * 34]];
      const run = L.gorge(pts, r(1.7, 2.3), [[one, 1], [two, 1.05]]);
      L.path([[sx, E + 8], [sx, E - 4], [one, z0 + 6], [one, z0 - 6], [r(-7, 7), -13], [r(-7, 7), -E - 8]], 1.4);
      L.path([[one, z0 - 5], [two, run(two) - 5], [two, run(two) + 5], [sx, E - 6]], 1);
      L.trees = (x, z) => min(1, max(0, (abs(z - run(x)) - 3.4) / 2.5));
      // Over the first cleft lie two trunks side by side with boards on them, over the other one a bridge of ropes.
      for (const [x, rope] of [[one, 0], [two, 1]]) {
        const z = run(x), hd = 3.6;
        L.floor(x - 1, z - hd, x + 1, z + hd, 0.16);
        L.at(x, z); both((s) => { b.rod("bark", BARK, s * 0.6, 0, -hd, s * 0.6, 0, hd, 0.17, 8); L.box(x + s * 1.06, z, 0.06, hd - 0.4); });
        times(18, (i, t) => { if (rope && i % 7 === 4) return; b.box("wood", pick([0xc4ac90, 0xa89078, 0xb8a084]), wob(0.08), 0.12, -hd + 0.2 + t * (hd * 2 - 0.4), 1.86 + wob(0.16), 0.055, 0.29, 0, wob(0.07)); });
        both((s) => { for (const e of [-1, 1]) b.rod("bark", BARK, s * 1, 0, e * (hd - 0.1), s * 1, 1.15, e * (hd - 0.1), 0.07, 6); times(8, (i) => { const u = (j) => -hd + 0.1 + (j / 8) * (hd * 2 - 0.2), v = (j) => 1.05 - sin((j / 8) * P) * 0.3; b.rod("plain", 0xc8b488, s, v(i), u(i), s, v(i + 1), u(i + 1), 0.02, 4); if (i % 2) b.rod("plain", 0xc8b488, s, v(i), u(i), s * 0.9, 0.15, u(i), 0.012, 3); }); });
      }
      times(9, (i) => { const x = r(-E + 4, E - 4), z = run(max(-16, min(16, x))) + pick([-1, 1]) * r(3.6, 6); if (abs(x - one) > 3 && abs(x - two) > 3) L.boulder(x, z, r(1.2, 3.1)); });
      times(5, () => L.boulder(r(-E + 4, E - 4), r(-E + 4, -7), r(1.3, 2.8)));
      L.boulder(sx - 4.6, E - 7.5, 2.8); L.boulder(sx + 4.8, E - 8.6, 2.3);
      L.nook(two + 2.4, run(two) - 5.4); L.nook(-one * 2, -14);
    },
  },
  // Where they have cut the wood down: stumps, and trunks in stacks that nobody has fetched.
  felled: {
    paint: [["gravel", 0xc4b8a8], ["straw", 0xc0a880], ["dirt", 0xb4a28c]], herbs: [["hay", 0xf0e4c0, 0.55, 0.44], ["grass", 0xe0ecc0, 0.55, 0.4], ["fern", 0xd4e4bc, 0.8, 0.5], ["twigs", 0xd8ccc0, 0.7, 0.5]], tufts: 1300,
    build(L) {
      const { E, r, sx, b } = L, cx = r(-3, 3), side = r() < 0.5 ? -1 : 1;
      L.path([[sx, E + 8], [sx, E - 4], [cx, 6], [cx + side * 2, -5], [side * 9, -10], [side * (E + 8), r(-14, -8)]], 3, { soft: 1.2 });
      L.path([[cx, 4], [cx - side * 3, -8], [r(-6, 6), -E - 8]], 1.2);
      L.paint.blob(1, ...L.to(cx, 1), 9, 0.6);
      L.trees = W0(L, cx, 0, 11.5);
      const way = L.line([[sx, E + 8], [sx, E - 4], [cx, 6], [cx + side * 2, -5], [side * 9, -10], [side * (E + 8), -11]], 0.8);
      way.forEach(([x, z, a], i) => { if (i % 2 === 0) L.at(x, z, a).mark("tyres", 0x4a3a2c, 0, 0, 1.9, 2.4, 0, 0.7, 0.014); });
      // Three stacks beside the track, the first one right where he comes in.
      for (const [x, z, t, l, n] of [[sx + side * 4.3, E - 9, 0.06, 5, 6], [cx - side * 4.6, 3.4, 0.2, 4.6, 7], [cx + side * 5.8, -1.6, P / 2 + 0.1, 5.2, 5]]) { L.at(x, z, t); stack(b, l, n); L.box(x, z, n * 0.2, l / 2, t, { h: 1.3 }); L.keep(x, z, l / 2 + 0.9); }
      L.put("tractor", cx + side * 0.2, -3.4, side * 0.5 + P); L.put("wagon", cx - side * 1, 1.6, side * 0.35, { load: "logs" });
      times(24, () => { for (let i = 0; i < 9; i++) { const x = cx + wob(23), z = wob(22) + 1; if (L.clear(x, z, 1) && L.free(x, z, 2.1)) { L.put("stump", x, z, rand() * 6); L.keep(x, z, 0.9); if (rand() < 0.5) L.at(x + wob(0.5), z + wob(0.5)).mark("sand", 0xf0d8a8, 0, 0, 1.8, 1.6, rand() * 6, 0.7, 0.013); break; } } });
      L.put("woodpile", cx - side * 8.4, -3.2, side * P / 2); L.put("barrel", cx - side * 7.6, -0.74, 0, { hex: 0x9a4a30 });
      L.nook(cx - side * 8, 1); L.nook(cx + side * 8.6, 3.6); L.lamp(cx - side * 7.4, -1.4, 2);
    },
  },
  // Fire has gone through it, not long ago. It still smokes in places.
  burnt: {
    paint: [["gravel", 0x8c8680], ["dirt", 0x554c46], ["dirt", 0x9c8c7c]], herbs: [["twigs", 0x5c544e, 0.8, 0.6], ["hay", 0x9a8c74, 0.5, 0.36], ["grass", 0xa8b088, 0.5, 0.34], ["fern", 0x9cac84, 0.7, 0.4]], tufts: 800, turf: 5200,
    drift: { n: 44, tones: [0x2a2826, 0x3c3834, 0x1c1a18, 0xff7a30] },
    build(L) {
      const { E, r, sx, b } = L, cx = r(-4, 4), cz = r(-2, 3), R = E * 0.68;
      times(9, (i) => { const a = i * 0.7 + r(0, 0.4), q = i ? R * r(0.35, 0.62) : 0; L.paint.blob(1, ...L.to(cx + sin(a) * q, cz + cos(a) * q * 0.9), R * (i ? 0.42 : 0.62), 1); });
      L.paint.blob(1, ...L.to(sx * 0.7, E - 8), 5, 1);
      L.path([[sx, E + 8], [sx, E - 4], [cx, 6], [r(-6, 6), -7], [r(-8, 8), -E - 8]], 1.4);
      const inside = (x, z) => hypot(x - cx, (z - cz) * 1.05) < R - 1.5;
      L.trees = (x, z) => (inside(x, z) ? 0.04 : 1); L.small = (x, z) => (inside(x, z) ? 0.35 : 1);
      times(34, (i) => { for (let k = 0; k < 8; k++) { const a = r(0, 6.28), q = sqrtOf(r()) * (R - 1), x = cx + sin(a) * q, z = cz + cos(a) * q; if (!L.clear(x, z, 0.8) || !L.free(x, z, 1.7)) continue;
        L.at(x, z, rand() * 6); if (i % 3 === 2) snag(b, 0.5 + rand() * 1.3, 0.2, 0x4a4442, 0x3a3230); else bare(b, 0.95 + rand() * 0.45, 0x47403d, i % 2 ? 0x3a3432 : 0);
        b.mark("soot", 0xffffff, 0, 0, 2, 2, 0, 0.8, 0.012); L.round(x, z, 0.24); L.keep(x, z, 0.7); break; } });
      times(5, (i) => { const a = i * 1.3 + 0.4, x = cx + sin(a) * R * 0.5, z = cz + cos(a) * R * 0.45; if (L.free(x, z, 1.4)) { L.at(x, z, a); b.rod("bark", 0x3c3634, -1.8, 0.16, 0, 1.8, 0.2, 0.3, 0.2, 7, 0.14); times(6, () => b.box("!plain", pick([0xff5a18, 0xff8a28, 0xd83a10]), wob(3), 0.2 + rand() * 0.14, 0.06 + wob(0.2), 0.2 + rand() * 0.2, 0.02, 0.05, 0, wob(1))); L.box(x, z, 1.8, 0.2, a); L.glow(x, z, 0.4, 0xff6a28, 7, 6, 0.4); } });
      both((s) => L.smoke(cx + s * r(4, 8), cz + s * r(2, 6), 0.7));
      L.nook(cx - 6, cz - 9); L.nook(cx + 9, cz + 2);
    },
  },
  // The high voltage once ran through here. Nothing tall was allowed to grow below it.
  masts: {
    paint: [["concrete", 0xb4b0a6], LEAVES, PATH], herbs: [["hay", 0xf0e4c0, 0.6, 0.5], ["meadow", 0xf0e8d8, 0.64, 0.48], ["grass", 0xe0ecc0, 0.6, 0.42], ["twigs", 0xd8ccc0, 0.7, 0.5]], tufts: 1500,
    build(L) {
      const { E, r, sx, b } = L, mx = sx + (sx > 0 ? -1 : 1) * r(4.6, 6), down = r() < 0.6, zs = [E - 9.5, -2.5, -E + 6];
      L.path([[sx, E + 8], [sx, E - 4], [mx + 3.4, 6], [mx + 3, -8], [r(-6, 6), -E - 8]], 1.4);
      L.trees = (x) => min(1, max(0, (abs(x - mx) - 5) / 2)); L.small = () => 1;
      const tips = zs.map((z, i) => (i === 1 && down ? null : mast(L, mx, z)));
      if (down) mastDown(L, mx, zs[1]);
      // Wires from mast to mast and out into the fog on both sides.
      L.on({ tall: true }, () => { const run = (p, q, sag) => { let a = p; times(9, (i) => { const t = (i + 1) / 9, c = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sin(t * P) * sag, p[2] + (q[2] - p[2]) * t]; L.at(0, 0); const [x1, z1] = L.to(a[0], a[2]), [x2, z2] = L.to(c[0], c[2]); b.at(0, 0).rod("plain", 0x4a4e52, x1, a[1], z1, x2, c[1], z2, 0.022, 3); a = c; }); };
        for (const [u, y] of ARMS) { run([mx + u, y - 0.45, E + 18], [mx + u, y - 0.45, zs[0]], 1); if (tips[1]) { run([mx + u, y - 0.45, zs[0]], [mx + u, y - 0.45, zs[1]], 1.1); run([mx + u, y - 0.45, zs[1]], [mx + u, y - 0.45, zs[2]], 1.1); } else { run([mx + u, y - 0.45, zs[0]], [mx + u * 1.6 + 1, 0.05, zs[1] + 3 + u * 1.5], 0.2); run([mx + u, y - 0.45, zs[2]], [mx + u * 1.8 - 1, 0.05, zs[1] - 4], 0.2); } run([mx + u, y - 0.45, zs[2]], [mx + u, y - 0.45, -E - 18], 1); } });
      // The little house with the transformer, behind a fence that has a hole.
      const hx = mx + (sx > 0 ? -1 : 1) * 7.6, hz = r(1, 5);
      if (abs(hx) < E - 4) {
        L.paint.area(0, ...L.rect(hx - 2.6, hz - 2.6, hx + 2.6, hz + 2.6), 0.9);
        L.at(hx, hz).shade(2.4, 2.4, 0.6).on({ tall: true }, () => b.box("brick", 0xd8c4b8, 0, 0, 0, 2.3, 2.5, 2.3).box("concrete", 0xc0bab0, 0, 2.5, 0, 2.8, 0.16, 2.8)); L.box(hx, hz, 1.15, 1.15, 0, { tall: true, h: 2.6 });
        L.at(hx, hz, 0).box("metal", 0x6a7a78, 0, 0.05, 1.17, 1, 1.9, 0.06); L.at(hx, hz).frame(0, 0.95, 1.21, 0, 0, 0, () => b.box("*plain", 0xf0c038, 0, 0, 0, 0.5, 0.5, 0.012).smear("bolt2", 0x201c18, 0, 0.03, 0.014, 0.44, 0.44));
        for (const [x1, z1, x2, z2] of [[-2.6, -2.6, 2.6, -2.6], [-2.6, -2.6, -2.6, 2.6], [2.6, -2.6, 2.6, 0.4], [-2.6, 2.6, 0.2, 2.6]]) L.fence(hx + x1, hz + z1, hx + x2, hz + z2, "mesh");
        L.keep(hx, hz, 4.2); L.nook(hx + 1.7, hz + 1.9, 1); L.glow(hx, 2.6, hz + 1.6, 0xffd070, 9, 7, 0.4);
      }
      L.raw(warning, sx + (sx > mx ? 1 : -1) * 2.6, E - 6.4, 0.2, "halt");
      L.nook(mx + 5, -13);
    },
  },
  // Black water under moss. Whoever leaves the planks does not come back.
  bog: {
    paint: [["gravel", 0x7c8074], ["leafage", 0x69794c], ["dirt", 0x6e6458]], herbs: [["reed", 0xb8c094, 0.55, 0.85], ["fern", 0xa0b488, 0.85, 0.5], ["reed", 0xc8c49c, 0.5, 0.7], ["grass", 0x9cb080, 0.6, 0.4]], tufts: 1900, turf: 6500, wet: true,
    drift: { n: 20, tones: [0xc8e8a0, 0x7c8a5c, 0x5c6a48] },
    build(L) {
      const { E, r, sx, b } = L, way = [], put = (x, z) => way.push([x, z]);
      times(8, () => L.paint.blob(1, ...L.to(r(-E, E), r(-E, E)), r(6, 10), 0.8));
      // The planks: straight pieces from corner to corner, right up to the other side.
      const a = r(4, 7) * (r() < 0.5 ? -1 : 1), z1 = r(8, 11), z2 = r(-3, 0), z3 = r(-13, -9);
      put(sx, E - 1); put(sx, z1); put(a, z1); put(a, z2); put(-a * 1.3, z2); put(-a * 1.3, z3); put(0, z3); put(0, -E + 1);
      const over = [];
      for (let i = 1; i < way.length; i++) { const [p, q] = [way[i - 1], way[i]], along = p[0] === q[0], x0 = min(p[0], q[0]) - 0.7, x1 = max(p[0], q[0]) + 0.7, zz0 = min(p[1], q[1]) - 0.7, zz1 = max(p[1], q[1]) + 0.7; over.push([x0, zz0, x1, zz1]); L.floor(x0, zz0, x1, zz1, 0.15); planks(L, p, q, along); }
      const dry = (x, z, m) => over.some(([p, q, u, v]) => x > p - m && x < u + m && z > q - m && z < v + m);
      L.trees = (x, z) => (dry(x, z, 1.4) ? 0 : 0.9); L.small = (x, z) => (dry(x, z, 0.5) ? 0 : 1);
      over.forEach((o) => L.strip(o, 0.5));
      // Pools on both sides of it. They keep apart, so that there is always dry ground between them as well.
      const pools = [];
      for (let i = 0, k = 0; i < 90 && k < 11; i++) { const x = r(-E + 5, E - 5), z = r(-E + 5, E - 6), R = r(1.5, 3.3); if (dry(x, z, R * 0.55) || pools.some((q) => hypot(q[0] - x, q[1] - z) < q[2] + R + 2.1) || hypot(x - sx, z - E) < R + 3) continue; pools.push([x, z, R]); k++; }
      for (const [x, z, R] of pools) { L.pond(x, z, R, { hex: 0x12201a, reeds: 0.5, stones: 0.12, keep: (X, Z, q) => dry(X, Z, -q * 0.5) }); }
      L.trees = ((f) => (x, z) => (pools.some((q) => hypot(q[0] - x, q[1] - z) < q[2] + 1) ? 0 : f(x, z)))(L.trees);
      times(17, () => { for (let k = 0; k < 8; k++) { const x = r(-E + 2, E - 2), z = r(-E + 2, E - 2); if (dry(x, z, 1) || !L.free(x, z, 1.5) || pools.some((q) => hypot(q[0] - x, q[1] - z) < q[2] + 0.4)) continue; L.at(x, z, rand() * 6); if (rand() < 0.35) snag(b, 0.6 + rand() * 1.4, 0.15, 0xb8b0a4); else bare(b, 0.8 + rand() * 0.4, 0xc4bcb0, 0xc8c0b4); L.round(x, z, 0.2); L.keep(x, z, 0.8); break; } });
      times(18, () => L.at(r(-E, E), r(-E, E), rand() * 6).mark("moss", pick([0xa8b468, 0x8ca050, 0x7c9048]), 0, 0, 2 + rand() * 2, 1.8 + rand() * 1.6, 0, 0.9, 0.013));
      L.nook(-a * 1.3 - 2, z2 - 3); L.nook(a + 2.4, z1 - 3.4);
      for (const [x, z] of [way[1], way[4]]) { L.at(x + 0.9, z + 0.9).rod("bark", BARK, 0, 0, 0, 0.04, 1.6, 0, 0.05, 6); L.lamp(x + 0.9, z + 0.9, 1.6); }
    },
  },
  // Where they fought once, long before all this. The holes are still there, and some of what was left in them.
  trenches: {
    paint: [["gravel", 0x9c948a], LEAVES, ["dirt", 0xa08c78]], herbs: HERBS, tufts: 1200,
    build(L) {
      const { E, r, sx, b } = L, z1 = E - r(11.4, 12.6), z2 = r(-8, -5), g1 = r(-4, 4), g2 = g1 > 0 ? r(-14, -10) : r(10, 14), g3 = r(-6, 6);
      const zig = (z, a) => [-E - 6, -17, -12.5, -7.5, -3, 2, 6.5, 11.5, 16, E + 6].map((x, i) => [x, z + (i % 2 ? a : -a)]);
      const one = L.trench(zig(z1, 1.5), [[g1, 0.95], [g2, 0.95]]), two = L.trench(zig(z2, 1.3).map(([x, z]) => [x * 0.98 + 1, z]), [[g3, 0.95], [-g2, 0.95]]);
      L.path([[sx, E + 8], [sx, E - 3], [g1, z1 + 4], [g1, z1 - 4], [g3, z2 + 4], [g3, z2 - 4], [r(-6, 6), -E - 8]], 1.3);
      L.trees = (x, z) => (abs(z - one(x)) < 2.4 || abs(z - two(x)) < 2.4 || (z < z1 && z > z2) ? 0.12 : 1);
      // Bags on the edge, wire in front of it, crosses of steel.
      for (const x of [-15, -5.5, 8.4]) if (abs(x - g1) > 3.6 && abs(x - g2) > 3.6) { const p = L.to(x - 1.7, one(x) + 1.5), q = L.to(x + 1.7, one(x) + 1.4); bags(b, p[0], -p[1], q[0], -q[1], 4); L.box(x, one(x) + 1.45, 1.8, 0.28); }
      for (const [x0, x1] of [[-E + 3, -9], [-6, -2.6], [3, 8], [11, E - 3]]) if (!(sx > x0 - 1.4 && sx < x1 + 1.4)) L.wire(x0, z1 + 5.6, x1, z1 + 5.2 + wob(1));
      times(5, (i) => { const x = -13 + i * 6.4 + wob(2), z = z1 + 6.6 + wob(0.8); if (abs(x - sx) > 2.2) { L.raw((q, X, m) => hedgehog(q, X, m), x, z, 0); L.round(x, z, 0.62); L.keep(x, z, 1.2); } });
      // Craters with water in them.
      times(5, (i) => { const x = -14 + i * 7 + wob(3), z = (z1 + z2) / 2 + wob(5); if (L.clear(x, z, 2) && L.free(x, z, 2.2)) { L.pond(x, z, r(0.9, 1.5), { hex: 0x2c3a34, reeds: 0.1, stones: 0.1, deep: 0.5 }); L.at(x, z).mark("soot", 0xffffff, 0, 0, 5, 5, rand() * 6, 0.35, 0.011); } });
      // The dugout: a low roof of trunks under earth. A field gun. Crosses with helmets on them.
      const dx = -g1 - 6 < -E + 6 ? 9 : -g1 - 6, dz = z2 - 5.4;
      dugout(L, dx, dz); L.nook(dx + 2.6, dz + 2.6);
      cannon(L, g1 + (g1 > 0 ? -7 : 7), z1 - 4.4, r(-0.4, 0.4));
      times(4, (i) => { const x = g3 + 5 + i * 1.7, z = z2 - 6.6 + wob(0.5); if (x < E - 3 && L.free(x, z, 0.5)) { L.at(x, z, wob(0.3)); b.mark("sand", 0x9a846c, 0, 0.6, 1.1, 2, 0, 0.9, 0.013).box("wood", 0xb09880, 0, 0, 0, 0.09, 1.1, 0.07, 0, 0, wob(0.16)).box("wood", 0xb09880, 0, 0.72, 0, 0.56, 0.08, 0.05, 0, 0, wob(0.1)); if (i % 2 === 0) b.lathe("*metal", 0x5c6a50, [[0.17, 0], [0.15, 0.08], [0.08, 0.15], [0, 0.17]], 0, 1.05, 0.02, 12, 0.2); L.round(x, z, 0.12); } });
      L.nook(g2 + 2.2, z1 - 3); L.lamp(dx + 1.8, dz + 2, 1.3);
    },
  },
  // A hamlet that burnt down long ago: stoves without houses, a wall, a graveyard behind an iron fence.
  ruins: {
    paint: [["paving", 0xb4ac9c], LEAVES, PATH], herbs: HERBS, tufts: 1300,
    build(L) {
      const { E, r, sx, b } = L, hx = sx + (sx > 0 ? -1 : 1) * r(6.6, 8), hz = E - r(10, 11.4), gx = -hx * 0.8 + 1, gz = r(-7, -3);
      L.path([[sx, E + 8], [sx, E - 4], [sx * 0.8, 9], [r(-2, 2), -3], [r(-6, 6), -E - 8]], 1.6); L.path([[sx, E - 5], [hx, hz + 5], [hx, hz + 2]], 1.1); L.path([[sx * 0.5, 2], [gx, gz + 5]], 1.1);
      L.trees = (x, z) => (hypot(x - hx, z - hz) < 6 || hypot(x - gx, z - gz) < 5.4 ? 0.05 : 1);
      ruin(L, hx, hz, 7.4, 6); ruin(L, hx * 0.8 + (hx > 0 ? -1 : 1), hz - 13, 5, 4.4, true);
      L.put("well", hx + (hx > 0 ? -7 : 7), hz - 3.4, 0.3);
      // The graves, and two lanterns that somebody still lights.
      for (const [x1, z1, x2, z2] of [[-4, -3.4, 4, -3.4], [-4, -3.4, -4, 3.4], [4, -3.4, 4, 3.4], [-4, 3.4, -1.2, 3.4], [1.2, 3.4, 4, 3.4]]) L.fence(gx + x1, gz + z1, gx + x2, gz + z2, "iron");
      for (let i = 0; i < 8; i++) { const x = gx - 2.8 + (i % 4) * 1.86, z = gz - 1.9 + (i > 3 ? 2.9 : 0); if (i === 6) continue; grave(L, x + wob(0.2), z, i); }
      L.keep(gx, gz, 5); L.glow(gx - 0.9, 0.5, gz + 0.4, 0xffa850, 7, 5, 0.4); L.at(gx - 0.9, gz + 0.5).cyl("*plain", 0xa82c20, 0, 0, 0, 0.07, 0.18, 9).cyl("!plain", 0xffa850, 0, 0.18, 0, 0.045, 0.05, 8);
      L.nook(hx + 2, hz - 1.4, 1); L.nook(gx + 5.6, gz + 1); L.lamp(hx + 3.4, hz + 3.2, 1.6);
    },
  },
  // The rails run through the wood on a low bank of stones. This is also the ground of the train that has left them.
  railway: {
    paint: [["gravel", 0xb0a89c], LEAVES, PATH], herbs: HERBS, tufts: 1300,
    build(L, w) {
      const { E, r, sx, b } = L, z0 = E - r(9.6, 11), cross = sx + r(-1.5, 1.5);
      L.track(z0, -E - 10, E + 10);
      L.path([[sx, E + 8], [sx, E - 4], [cross, z0 + 3], [cross, z0 - 3], [r(-6, 6), -9], [r(-7, 7), -E - 8]], 1.6);
      L.trees = (x, z) => (abs(z - z0) < 3.4 ? 0 : 1); L.small = (x, z) => (abs(z - z0) < 1.8 ? 0 : 1);
      L.site = { x: 0, z: z0, cross };
      // A signal that shows red for ever, a cabinet, a stack of sleepers.
      const s = cross > 0 ? -1 : 1, sig = cross + s * 4.6;
      L.at(sig, z0 + 2.7).on({ tall: true }, () => { b.cyl("*metal", 0xc8ccc8, 0, 0, 0, 0.08, 4.2, 8).box("concrete", 0xc0bab0, 0, 0, 0, 0.6, 0.2, 0.6).soft("plain", 0x1c2022, 0, 3.1, 0.12, 0.42, 1.15, 0.18, 0.05); for (const [y, c, on] of [[3.9, 0xff3a20, 1], [3.55, 0x5a4a20, 0], [3.2, 0x1c4a30, 0]]) b.cyl(on ? "!plain" : "*plain", c, 0, y, 0.22, 0.11, 0.04, 12, 0.11, P / 2); }); L.round(sig, z0 + 2.7, 0.2);
      L.glow(sig, 3.9, z0 + 3.2, 0xff3a20, 8, 8, 0);
      L.put("post", cross + s * 1.7, z0 + 3.2, 0, { art: "noentry", w: 0.6 });
      if (w.event !== "train") { const x = -cross * 0.6 + s * 7; L.at(x, z0, P / 2); trolley(b); L.box(x, z0, 1.1, 0.7); L.nook(x, z0 - 3); }
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) L.at(-cross + (j % 2 ? wob(0.1) : (i - 1.5) * 0.5), z0 - 4.6 + (j % 2 ? (i - 1.5) * 0.5 : wob(0.1)), 0, j * 0.17).box("wood", pick([0xb8a088, 0xa08a74]), 0, 0, 0, j % 2 ? 2.2 : 0.26, 0.17, j % 2 ? 0.26 : 2.2);
      L.box(-cross, z0 - 4.6, 1.15, 1.15); L.nook(-cross + 2.4, z0 - 4.4); L.nook(cross - s * 6, z0 + 3.8);
    },
  },
  // The aisle something big has torn when it came down: see plane in eventprops.js.
  swath: {
    paint: [["gravel", 0x8c847a], NEEDLES, ["dirt", 0xa8a090]], herbs: HERBS, tufts: 1200, drift: { n: 34, tones: [0xd8942e, 0x3a3632, 0xb8502a, 0x8a9a5c] },
    build(L) {
      const { E, r, sx, b } = L, lean = r(-0.12, 0.12), at = (z) => sx * 0.5 * ((z + E) / (2 * E)) + lean * (E - z) * 0.3;
      L.path([[sx, E + 8], [sx * 0.8, E - 5], [at(6), 6], [at(-6), -6]], 5.4, { soft: 2.4, keep: 4 });
      L.path([[at(-2) + 5.6, 4], [at(-10) + 6.4, -10], [r(-4, 8), -E - 8]], 1.3); L.path([[at(-2) - 5.6, 3], [-E - 8, r(-10, 4)]], 1.2);
      L.trees = (x, z) => min(1, max(0, (abs(x - at(z)) - 6.4) / 2.4));
      // Trees that were in its way: snapped, and their tops lie where they were thrown.
      times(17, (i, t) => { const z = E - 4 - t * 27, s = i % 2 ? 1 : -1, x = at(z) + s * (3.7 + rand() * 2.4); if (abs(x) > E - 1.5 || hypot(x - sx, z - E + 2.6) < 2.4 || !L.free(x, z, 0.7)) return; L.at(x, z, rand() * 6); snag(b, 0.5 + rand() * 1.9, 0.19 + rand() * 0.08); L.round(x, z, 0.28); L.keep(x, z, 0.8);
        if (i % 3 === 0 && abs(x + s * 2.6) < E - 1) { const X = x + s * 2.6, Z = z - 2, a = s * (0.7 + rand() * 0.5) + P; L.windfall(X, Z, a, 5, 0.2); L.keep(X, Z, 1.7); } });
      times(9, () => { const z = r(-8, E - 6); L.at(at(z) + wob(4), z, rand() * 6).mark(pick(["soot", "smear", "sand"]), pick([0x5a4a3c, 0x6a5846]), 0, 0, 2.4, 3, 0, 0.6, 0.013); });
      L.site = { at, z: -4, lean };
      L.nook(-12, -12); L.nook(13, 4);
    },
  },
};
const sqrtOf = (v) => Math.sqrt(v);
// So far up the sheet lies a post across the road: twenty metres before whoever comes, see outpost.js.
const POST = 3.4;

// The point of a line so many metres behind one of its own points, or before it: [x, z, where it goes].
function stretch(list, i, u) {
  const s = u < 0 ? -1 : 1;
  let left = abs(u);
  for (; list[i + s]; i += s) { const [p, q] = [list[i], list[i + s]], l = hypot(q[0] - p[0], q[1] - p[1]); if (left <= l) return [p[0] + ((q[0] - p[0]) * left) / l, p[1] + ((q[1] - p[1]) * left) / l, p[2] + Math.atan2(sin(q[2] - p[2]), cos(q[2] - p[2])) * (left / l)]; left -= l; }
  return list[i];
}

// ---------- pieces of them ----------
function boat(L, x, z, turn) {
  const { b } = L, c = 0x9a5a40, ring = (u, w, y) => [[-w, y, u], [-w * 0.7, 0.02, u], [w * 0.7, 0.02, u], [w, y, u]];
  L.at(x, z, turn, -0.2).loft("grain", c, [ring(-1.5, 0.42, 0.42), ring(-0.6, 0.6, 0.36), ring(0.5, 0.58, 0.36), ring(1.5, 0.12, 0.5)], { closed: false, caps: false, crease: 0.2 }).loft("grain", 0xb8764e, [ring(-1.48, 0.38, 0.42), ring(-0.6, 0.55, 0.36), ring(0.5, 0.53, 0.36), ring(1.46, 0.09, 0.5)].map((q) => q.reverse()), { closed: false, caps: false, crease: 0.2 });
  for (const q of [-0.7, 0.3]) b.box("wood", 0xd0b08c, 0, 0.24, q, 1, 0.05, 0.24);
  b.rod("wood", 0xd0b08c, -0.7, 0.42, 0.6, 0.9, 0.36, -0.9, 0.025, 5).box("wood", 0xd0b08c, 0.98, 0.33, -1, 0.14, 0.03, 0.4, 0, -0.8);
}
// Boards from one corner to the next, some gone, some new.
function planks(L, [x0, z0], [x1, z1], along) {
  const { b } = L, l = abs(x1 - x0) + abs(z1 - z0), n = round(l / 0.31), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  L.at(mx, mz, along ? 0 : P / 2).shade(1.3, l, 0.5);
  both((s) => b.box("wood", 0x8c7a68, s * 0.45, 0, 0, 0.12, 0.09, l));
  times(n, (i, t) => { if (rand() < 0.05) return; b.box("wood", rand() < 0.1 ? 0xdcc4a0 : pick([0xa89880, 0x94846e, 0xb8a68c]), wob(0.09), 0.08, -l / 2 + t * l, 1.3 + wob(0.12), 0.06, 0.27, 0, wob(0.05)); });
}
// Where the arms of a mast carry their wires: x from its middle, height.
const ARMS = [[-2.1, 6.4], [2.1, 6.4], [-1.5, 8], [1.5, 8]], STEEL = 0xa8b0b0;
function lattice(b, H = 9, w = 1.15) {
  const at = (s, q, y) => { const k = w - (w - 0.16) * (y / H); return [s * k, y, q * k]; }, side = [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]];
  both((s) => both((q) => b.bar("*metal", STEEL, ...at(s, q, 0), ...at(s, q, H), 0.09)));
  times(8, (i) => { const y = 0.1 + i * (H / 8), y2 = min(H, y + H / 8); for (const [a, c, d, e] of side) { b.bar("*metal", 0x969e9e, ...at(a, c, y), ...at(d, e, y2), 0.045); if (i % 2) b.bar("*metal", 0x969e9e, ...at(a, c, y), ...at(d, e, y), 0.05); } });
  for (const [u, y] of ARMS) { b.bar("*metal", STEEL, 0, y, 0, u, y, 0, 0.09).bar("*metal", STEEL, 0, y + 0.55, 0, u, y, 0, 0.06); times(3, (i) => b.cyl("*plain", 0x7a4a34, u, y - 0.2 - i * 0.12, 0, 0.07, 0.05, 8)); }
}
function mast(L, x, z) {
  const { b } = L;
  L.at(x, z).shade(2.4, 2.4, 0.35);
  both((s) => both((q) => { L.at(x, z).box("concrete", 0xc0bab0, s * 1.15, 0, q * 1.15, 0.5, 0.26, 0.5); L.box(x + s * 1.12, z + q * 1.12, 0.26, 0.26); }));
  L.at(x, z).on({ tall: true }, () => lattice(b));
  L.keep(x, z, 2.2);
  return true;
}
// One that has not stood it. It lies across the aisle, and he has to go around its head.
function mastDown(L, x, z) {
  const { b } = L, t = L.sx > x ? 1 : -1;
  both((s) => both((q) => L.at(x + s * 1.1, z + q * 1.1).box("concrete", 0xc0bab0, 0, 0, 0, 0.5, 0.26, 0.5)));
  L.at(x, z, 0).frame(0, 0.65, 0, -P / 2 + 0.06, 0, 0, () => b.frame(0, 0.6, 0, 0, 0.5, 0, () => lattice(b)));
  L.box(x, z - 4.8, 0.95, 4.6); L.box(x, z - 7.4, 1.9, 0.7); L.keep(x, z - 5, 5.4);
  L.glow(x + t * 1.6, 0.4, z - 2, 0x9ad0ff, 6, 5, 0.9);
}
function trolley(b) {
  b.shade(1.4, 2.2, 0.5).box("wood", WOOD, 0, 0.42, 0, 1.4, 0.1, 2.1).box("*metal", 0x6a5a4c, 0, 0.3, 0, 1.1, 0.12, 1.9); both((s) => both((q) => b.cyl("*metal", 0x8a7868, s * 0.72, 0.17, q * 0.62, 0.22, 0.09, 12, 0.22, 0, 0, P / 2)));
  b.box("*metal", 0xb8483a, 0, 0.52, 0, 0.2, 0.75, 0.2).bar("*metal", 0x8a9294, 0, 1.3, -0.85, 0, 1.16, 0.85, 0.06); both((s) => b.rod("wood", WOOD, -0.42, s > 0 ? 1.16 : 1.3, s * 0.85, 0.42, s > 0 ? 1.16 : 1.3, s * 0.85, 0.03, 6));
  b.frame(0.35, 0.52, 0.65, 0, 0.3, 0, () => b.box("*metal", 0x4d6a7a, 0, 0, 0, 0.5, 0.28, 0.34));
}
// A roof of trunks over a hole, earth and grass on it, and a dark door.
function dugout(L, x, z) {
  const { b } = L;
  L.at(x, z).shade(4.6, 3.6, 0.6).on({ tall: true }, () => {
    b.loft("dirt", 0x9c8c70, [[-2.5, 0.05, 0.3], [-1.9, 1.1, 1.3], [-0.6, 1.5, 1.7], [0.7, 1.5, 1.7], [1.9, 1.1, 1.3], [2.5, 0.05, 0.3]].map(([u, y, w]) => [[u, 0, w + 0.5], [u, y * 0.8, w], [u, y, 0.2], [u, y * 0.8, -w], [u, 0, -w - 0.5]]), { closed: false, caps: false, crease: 0.4 });
    times(7, (i) => b.rod("bark", BARK, -1.1 + i * 0.37, 1.12, -0.4, -1.1 + i * 0.37, 1.18, 2.05, 0.15, 7)); both((s) => b.rod("bark", 0xc0a088, s * 1.05, 0, 1.9, s * 1.05, 1.1, 1.9, 0.13, 7));
    b.box("plain", 0x0a0908, 0, 0, 1.6, 1.8, 1.08, 0.06); times(3, (i) => b.box("wood", 0x9a8670, 0, 0.1 + i * 0.05, 2.3 + i * 0.3, 1.6, 0.07, 0.24));
  });
  times(9, () => L.at(x, z).plant(pick(["hay", "grass", "fern"]), 0xd8dcb0, wob(3.2), wob(1.8), 0.7, 0.5, rand() * 3, 2, 0.3, 1.25));
  L.box(x, z, 2.4, 1.85, 0, { tall: true, h: 1.7 }); L.keep(x, z, 3.6);
}
function cannon(L, x, z, turn) {
  const { b } = L, c = 0x66745a, k = 0x3c4238;
  L.at(x, z, turn).shade(2, 3.4, 0.5);
  both((s) => { b.ring("*metal", k, s * 0.86, 0.56, 0, 0.5, 0.06, 0, 0, P / 2, 18, 6).cyl("*metal", c, s * 0.86, 0.5, 0, 0.13, 0.14, 10, 0.13, 0, 0, P / 2); times(8, (i) => { const a = i * 0.785; b.rod("*metal", c, s * 0.86, 0.56, 0, s * 0.86, 0.56 + sin(a) * 0.47, cos(a) * 0.47, 0.022, 4); }); b.bar("*metal", c, s * 0.24, 0.52, 0.1, s * 0.66, 0.08, -2.5, 0.13); });
  b.box("*metal", k, 0, 0.5, 0, 1.6, 0.13, 0.15).box("*metal", c, -0.5, 0.5, 0.36, 0.78, 0.92, 0.04, -0.16).box("*metal", c, 0.5, 0.5, 0.36, 0.78, 0.92, 0.04, -0.16).box("*metal", k, 0, 0.72, -0.1, 0.24, 0.22, 0.9);
  b.frame(0, 0.86, 0, -0.12, 0, 0, () => b.rod("*metal", c, 0, 0, -0.5, 0, 0, 2.3, 0.075, 10, 0.06).cyl("*metal", k, 0, -0.1, 2.34, 0.095, 0.2, 10, 0.095, P / 2).box("*metal", k, 0, -0.13, -0.55, 0.2, 0.24, 0.26));
  times(5, (i) => b.rod("*metal", 0xc8a050, 1.2 + i * 0.12, 0.05, -0.8 + wob(0.4), 1.26 + i * 0.12, 0.05, -0.4 + wob(0.4), 0.045, 7));
  L.box(x, z, 0.98, 1.3, turn); L.keep(x, z, 2);
}
// What is left of a house: walls that end somewhere, a floor with grass in it, and the stove, which always stays.
function ruin(L, x, z, w, d, low = false) {
  const { b } = L, wall = (x1, z1, x2, z2) => {
    const l = hypot(x2 - x1, z2 - z1), n = max(1, round(l / 0.62)), t = Math.atan2(z1 - z2, x2 - x1), h0 = low ? 0.4 : 0.5 + rand() * 0.5, hs = Array.from({ length: n }, (_, i) => max(0.15, (low ? 0.6 : 1.5) * (0.4 + rand() * 0.75) * (i < 2 || i > n - 3 ? 1.35 : 0.8) + (i === 0 || i === n - 1 ? h0 : 0)));
    L.at((x1 + x2) / 2, (z1 + z2) / 2, t).shade(l, 0.6, 0.5);
    hs.forEach((h, i) => { const u = -l / 2 + (l * (i + 0.5)) / n; b.box("brick", pick([0xd8c0b4, 0xccb4a8, 0xe0c8bc]), u, 0, 0, l / n + 0.01, h, 0.34).box("brick", 0xb8a094, u + wob(0.1), h, wob(0.06), l / n * 0.7, 0.09 + rand() * 0.12, 0.3); if (rand() < 0.16) b.card("ivy", 0xd8e8c8, u, 0, 0.2, 1.1, min(1.7, h + 0.4), 0, { up: 0.3 }); });
    L.box((x1 + x2) / 2, (z1 + z2) / 2, l / 2, 0.18, t, { tall: !low });
  }, a = w / 2, c = d / 2;
  L.paint.area(0, ...L.rect(x - a, z - c, x + a, z + c), 0.75);
  wall(x - a, z - c, x + a * 0.2, z - c); wall(x + a * 0.6, z - c, x + a, z - c); wall(x - a, z - c, x - a, z + c * 0.6); wall(x + a, z - c, x + a, z - c * 0.1); wall(x + a, z + c * 0.55, x + a, z + c); wall(x - a, z + c, x - a * 0.3, z + c); wall(x + a * 0.25, z + c, x + a, z + c);
  // The stove with its chimney, in the corner of both walls.
  const sx = x - a + 0.88, sz = z - c + 0.76;
  L.at(sx, sz).shade(1.4, 1.2, 0.6).box("brick", 0xf0e8dc, 0, 0, 0, 1.3, 1.3, 1.05).box("plain", 0x14100e, 0.1, 0.45, 0.53, 0.5, 0.42, 0.02).box("brick", 0xdcd0c0, 0, 1.3, -0.2, 0.7, 0.3, 0.6).on({ tall: true }, () => b.box("brick", 0xe0d4c6, 0, 1.6, -0.2, 0.55, low ? 0.7 : 1.9, 0.5));
  L.box(sx, sz, 0.66, 0.54, 0, { tall: true });
  times(5, () => L.put("rubble", x + wob(w * 0.7), z + wob(d * 0.7), rand() * 3, { k: 0.45, solid: 0 }));
  times(4, () => L.at(x + wob(w), z + wob(d), rand() * 3).box("wood", 0x6a5a4e, 0, 0.04, 0, 0.16, 0.12, 2.2 + wob(1), wob(0.1)));
  L.keep(x, z, max(w, d) * 0.62);
}
function grave(L, x, z, i) {
  const { b } = L;
  L.at(x, z, wob(0.12)).mark("sand", 0x9c8c74, 0, 0.75, 1, 1.9, 0, 0.8, 0.013);
  if (i % 3 === 0) b.soft("concrete", 0xc0bcb4, 0, 0, 0, 0.62, 0.86, 0.16, 0.07, wob(0.1), 0, wob(0.1)).box("concrete", 0xa8a49c, 0, 0, 0, 0.8, 0.14, 0.34);
  else { b.box("wood", 0xb09a84, 0, 0, 0, 0.1, 1.25, 0.08, 0, 0, wob(0.16)).box("wood", 0xb09a84, 0, 0.86, 0, 0.6, 0.09, 0.06).box("wood", 0xb09a84, 0, 0.55, 0.01, 0.34, 0.07, 0.05, 0, 0, 0.35); }
  if (i % 4 === 1) b.plant("bloom", pick([0xf0e0e8, 0xe8a8a8]), 0, 0.5, 0.4, 0.34, 0, 2, 0.1);
  L.box(x, z, 0.36, 0.14);
}

// ---------- the plan for places.js ----------
const SNOW = ["plain", 0xccd8e4];
const THINGS = { ...hospital.things, ...bunker.things, ...town.things, ...farm.things, bag: [0.5, 0.4, 0.6, (b, o) => rucksack(b, o.hex)], armybox: [1.3, 0.62, 0.56, (b) => case2(b, 1.26, 0.56, 0.58, true)] };
export function plan(zone, s, mood = moodOf(s)) {
  const w = s.wild, land = LANDS[zone], E = land.edge, sheet = lay(w, E), ground = { ...WOODS, ...MINES }[w.ground], mine = !!MINES[w.ground];
  const dark = zone === 11, paint = [...(ground.floor?.[zone] || ground.paint)];
  if (ground.slab) paint[0] = ground.slab;
  // The first snow lies in patches on whatever is there.
  if (mood.snow) paint[1] = SNOW;
  return {
    edge: E, seed: w.seed % 90000 + 7, things: THINGS, start: sheet.to(sheet.sx, E - 2.6), bike: sheet.way(1.9, 0.5), wild: true, square: 26,
    paint, turf: Math.round((ground.turf ?? (mine ? 2600 : 7000)) * (E / 26)), tufts: Math.round((ground.tufts || 1000) * (E / 26)), herbs: dark ? DARK : ground.herbs, litter: mine ? 6 : 26,
    blades: mood.snow ? [0xc8d4d4, 0xa8b4a8, 0xd8dcd4, 0x98a498] : dark ? [0x64744c, 0x4c5c3c, 0x7a7850, 0x465440] : null,
    drift: mood.rain ? { n: 8 } : mood.snow ? { n: 0 } : ground.drift || { n: mine ? 14 : 26, ...(mine ? { tones: [0xc8b090, 0xb89c78, 0xd8c4a4] } : {}) }, wet: mood.wet ? 0.95 : ground.wet ? 0.3 : 0, sky: mood,
    build(W, brush) {
      const L = sheet.open(W, brush, w, s, mood);
      if (mood.snow) times(104, (i) => brush.blob(1, wob(E * 2.1), wob(E * 2.1), i < 40 ? 2.2 + rand() * 4.4 : 0.5 + rand() * 1.1, i < 40 ? 0.7 : 0.55));
      ground.build(L, w);
      if (w.event) STAGES[w.event](L, w, s);
      L.settle(land, { mine, dark, snow: !!mood.snow });
    },
  };
}
