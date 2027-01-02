// The six kinds that ask for another answer: how they look and how they hold themselves. Each of them has an outline and one
// colour of its own, so that he knows from above whom he has before him, in the dark as well. What they do is in kinds.js.
import { Kit, ball, box, cone, cyl, human, joint, torus } from "./models.js";
import { rand } from "./dice.js";
import { HUE, dress, hold } from "./commandant.js";
import { HUE8, dress8, hold8 } from "./storekeeper.js";
import { HUE12, dressTug, holdTug } from "./tug.js";
import { FLAME, dressBurner, holdBurner } from "./burner.js";
import { FOLK12 } from "./travellers.js";
import { holdSentry } from "./sentrybody.js";

const P = Math.PI, { sin, cos, max, min, abs } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { const v = clamp(t); return v * v * (3 - 2 * v); };
// The colour that stands for each of them: on his body, on the ground before he does something, and on the small map.
export const HUES = { spitter: 0x86ff3c, bloater: 0xffc02e, screamer: 0xff3a78, leaper: 0xff7a22, riot: 0x5fb0ff, listener: 0xf6e9e2, commandant: HUE, storekeeper: HUE8, tug: HUE12, burner: FLAME, sentry: 0xff4a34 };

// Longer limbs: the joints move apart and what hangs between them is drawn out.
const drawOut = (j, k) => { for (const c of j.children) if (!c.userData.joint) c.traverse((m) => m.isMesh && m.geometry.scale(1, k, 1)); };
function lengthen(arms, k) { for (const a of arms) { drawOut(a.up, k); drawOut(a.low, k); a.low.position.y *= k; a.hand.position.y *= k; } }
const claws = (h, n, long, hex = 0x2a211c) => { for (let i = 0; i < n; i++) h.add("plain", cone, hex, [(i - (n - 1) / 2) * 0.034, -0.085 - long / 2, 0.03], [0.026, long, 0.026], [P + 0.12, 0, (i - (n - 1) / 2) * 0.12]); };

const MAKE = {
  // Thin, a neck like that of a bird, and under it a sack that shines.
  spitter(base) {
    const skin = 0xc3cf8e, r = human({ ...base, skin, female: true, hair: 5, top: 0x66704a, pants: 0x3a4034, bare: true, eyes: 0xe4ff7a, more(k, part) {
      // Boils on the back: from behind he is known by them.
      if (part === "torso") for (const [x, y, z, s] of [[-0.1, 0.42, -0.12, 0.15], [0.11, 0.36, -0.13, 0.18], [-0.03, 0.25, -0.15, 0.2], [0.17, 0.46, -0.02, 0.12]]) k.add("glow", ball, 0x46b012, [x, y, z], [s, s, s * 0.8]);
      if (part === "torso") for (const x of [-0.05, 0.03, 0.08]) k.add("plain", box, 0x69b83a, [x, 0.3 - abs(x), 0.125], [0.03, 0.3, 0.02]);
    } });
    const neck = joint(r.torso, 0, 0.5, 0.03), sac = joint(neck, 0, 0.2, 0.05), k = new Kit();
    for (let i = 0; i < 5; i++) k.add("plain", ball, i % 2 ? 0x9aa56c : skin, [0, 0.03 + i * 0.105, 0.008 * i], [0.15 - i * 0.008, 0.16, 0.15 - i * 0.008]);
    k.mesh(neck);
    neck.add(r.head);
    r.head.position.set(0, 0.5, 0.05);
    new Kit().add("glow", ball, 0x3fb80e, [0, 0, 0.03], [0.5, 0.38, 0.44]).add("glow", ball, 0x8fe83a, [0.1, 0.09, 0.1], [0.2, 0.16, 0.18]).add("glow", ball, 0x2f8a12, [-0.12, 0.04, -0.06], [0.24, 0.2, 0.22]).add("plain", ball, 0x7d8a4e, [0, 0.13, -0.06], [0.22, 0.2, 0.2]).mesh(sac);
    r.more = { neck, sac };
    return r;
  },
  // A belly that is as wide as he is tall to the shoulder, with sores that glow.
  bloater(base, v) {
    const skin = 0xcdb06a, r = human({ ...base, skin, wide: 1.3, hair: 5, top: [0x6b5236, 0x5a4a52, 0x4d5a44, 0x6a4038, 0x57503c][v], pants: 0x3c3a48, bare: true, eyes: 0xffd75a });
    const belly = joint(r.torso, 0, 0.1, 0.1), k = new Kit();
    k.add("plain", ball, 0xd9b562, [0, 0, 0.02], [1.02, 0.86, 0.96]).add("plain", ball, 0xb98f4a, [0, -0.13, 0.03], [0.96, 0.68, 0.9]);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + v, u = 0.95 - i * 0.12, q = Math.sqrt(max(0, 1 - u * u)), s = 0.1 + rand() * 0.1;
      k.add("glow", ball, i % 3 ? 0xe8791c : 0xff9a2a, [sin(a) * q * 0.49, u * 0.41, cos(a) * q * 0.46 + 0.02], [s, s * 0.75, s]).add("plain", ball, 0x8a3a24, [sin(a) * q * 0.47, u * 0.39, cos(a) * q * 0.44 + 0.02], [s * 1.5, s * 1.1, s * 1.5]);
    }
    // What is left of his shirt hangs on his shoulders.
    for (const i of [-1, 1]) k.add("plain", ball, [0x6b5236, 0x5a4a52, 0x4d5a44, 0x6a4038, 0x57503c][v], [i * 0.27, 0.24, -0.13], [0.36, 0.44, 0.6], [0, 0, i * 0.5]);
    k.mesh(belly);
    r.more = { belly };
    return r;
  },
  // Tall, in a long dress. The head is thrown back so far that one looks into the mouth from above.
  screamer(base) {
    const skin = 0xcfc3cf, dress = 0x6a3f8c, r = human({ ...base, skin, female: true, hair: 5, top: dress, coat: dress, pants: 0x3c2650, boots: 0x2a1c34, eyes: 0xffd0e0, torn: true, more(k, part) {
      if (part === "head") {
        // Hair that hangs down behind her, or him: nobody can tell any more.
        k.add("plain", ball, 0x17121c, [0, 0.19, -0.05], [0.245, 0.23, 0.25]);
        for (let i = 0; i < 7; i++) k.add("plain", box, i % 2 ? 0x17121c : 0x261c30, [(i - 3) * 0.035, 0.05 - (i % 2) * 0.05, -0.12 - (i % 3) * 0.015], [0.036, 0.42, 0.03], [0.12, 0, (i - 3) * 0.05]);
      }
    } });
    const maw = joint(r.head, 0, 0.055, 0.1), k = new Kit().add("plain", ball, 0x2a0612, [0, 0, 0], [0.2, 0.25, 0.09]).add("glow", ball, HUES.screamer, [0, -0.005, 0.022], [0.155, 0.2, 0.075]).add("glow", ball, 0xffa0c0, [0, -0.02, 0.04], [0.075, 0.1, 0.05]);
    for (const i of [-1, 0, 1]) for (const y of [-1, 1]) k.add("plain", cone, 0xf0e8d8, [i * 0.045, y * 0.085, 0.05], [0.024, 0.045, 0.024], [y > 0 ? P : 0, 0, 0]);
    k.mesh(maw);
    lengthen(r.arms, 1.22);
    for (const a of r.arms) { const c = new Kit(); claws(c, 4, 0.11, 0x3a2030); c.mesh(a.hand); }
    r.more = { maw };
    return r;
  },
  // On all fours, with arms that are far too long and a row of bones along his back.
  leaper(base) {
    const skin = 0xc98a62, rag = 0xd9591c, r = human({ ...base, skin, hair: 5, top: rag, pants: 0x7a3216, boots: skin, bare: true, eyes: 0xffe04a, dark: 0x5a2410, more(k, part) {
      if (part === "torso") {
        for (let i = 0; i < 6; i++) k.add("plain", cone, 0xf0dfc0, [0, 0.02 + i * 0.1, -0.15 - sin(i * 0.6) * 0.03], [0.055, 0.2 - abs(i - 3) * 0.02, 0.055], [-P / 2 - 0.35, 0, 0]);
        for (const i of [-1, 1]) for (let j = 0; j < 4; j++) k.add("glow", box, HUES.leaper, [i * 0.085, 0.1 + j * 0.1, -0.128 + j * 0.002], [0.07, 0.028, 0.02], [0, 0, i * 0.4]);
      }
      // The jaw of a dog.
      if (part === "head") { k.add("plain", box, 0x8a4a30, [0, 0.055, 0.13], [0.11, 0.06, 0.12], [0.2, 0, 0]); for (const i of [-1, 1]) k.add("plain", cone, 0xf4ead6, [i * 0.035, 0.07, 0.185], [0.02, 0.05, 0.02], [P, 0, 0]); }
    } });
    lengthen(r.arms, 1.42);
    for (const a of r.arms) { const c = new Kit(); claws(c, 4, 0.16, 0xe8dcc4); c.mesh(a.hand); }
    return r;
  },
  // The police of better days. The shield is a joint of its own: it can be taken from him.
  riot(base, v) {
    const blue = 0x2f66b4, dark = 0x1b2c48, r = human({ ...base, torn: false, hair: 5, top: 0x24426e, armor: dark, pouch: 0x3a5a8a, pants: 0x1c2940, pads: true, boots: 0x12151a, gloves: 0x15181d, helmet: blue, eyes: 0xffb04a, more(k, part) {
      if (part === "head") k.add("glow", box, 0x3f86c8, [0, 0.15, 0.135], [0.2, 0.1, 0.02], [-0.1, 0, 0]).add("plain", box, 0xe8f0f6, [0, 0.312, -0.01], [0.055, 0.03, 0.26]);
      if (part === "torso") k.add("plain", box, 0xe8f0f6, [0, 0.36, -0.176], [0.3, 0.085, 0.02]).add("plain", box, 0xe8f0f6, [0, 0.42, 0.18], [0.16, 0.05, 0.02]);
      if (part === "sleeve") k.add("plain", ball, blue, [0, 0.0, 0], [0.2, 0.17, 0.2]);
    } });
    const shield = joint(r.torso, -0.04, 0.08, 0.5), k = new Kit(), glass = v % 2 ? 0xa8cdea : 0x9cc4e6;
    for (const [x, turn, w] of [[0, 0, 0.4], [-0.27, -0.42, 0.22], [0.27, 0.42, 0.22]]) {
      const z = -abs(x) * 0.2;
      k.add("shiny", box, glass, [x, 0, z], [w, 1.28, 0.035], [0, turn, 0]).add("plain", box, dark, [x, 0.65, z], [w + 0.02, 0.05, 0.06], [0, turn, 0]).add("plain", box, dark, [x, -0.65, z], [w + 0.02, 0.05, 0.06], [0, turn, 0]);
      k.add("glow", box, 0x3f8fe0, [x, 0.3, z + 0.01], [w * 0.99, 0.17, 0.045], [0, turn, 0]).add("plain", box, 0xf4f8fb, [x, 0.13, z + 0.01], [w * 0.99, 0.06, 0.045], [0, turn, 0]);
    }
    for (const i of [-1, 1]) k.add("plain", box, dark, [i * 0.375, 0, -0.13], [0.045, 1.3, 0.06], [0, i * 0.42, 0]);
    k.mesh(shield);
    new Kit().add("plain", cyl, 0x15181c, [0, 0.2, 0], [0.05, 0.62, 0.05]).add("plain", cyl, 0xd8dce0, [0, 0.02, 0], [0.056, 0.04, 0.056]).mesh(r.hold);
    r.more = { shield };
    return r;
  },
  // Skin like something from under a stone, no eyes, and ears for two.
  listener(base) {
    const skin = 0xeadfd8, r = human({ ...base, skin, hair: 5, top: 0xe2d3ca, pants: 0xb9a8a2, boots: skin, bare: true, shorts: true, torn: false, eyes: 0, hairColor: skin, dark: 0x9a7f78, more(k, part) {
      if (part === "torso") for (let i = 0; i < 5; i++) k.add("plain", box, 0xa88c86, [0, 0.08 + i * 0.085, -0.125 - sin(i * 0.7) * 0.02], [0.05, 0.035, 0.04]).add("plain", box, 0xc4aaa2, [0, 0.1 + i * 0.07, 0.125], [0.24 - i * 0.015, 0.014, 0.02]);
      if (part !== "head") return;
      // Where the eyes were the skin has closed.
      k.add("plain", ball, 0xd8c6be, [0, 0.165, 0.045], [0.225, 0.13, 0.19]);
      for (const i of [-1, 1]) k.add("plain", box, 0x8a5f5a, [i * 0.048, 0.158, 0.137], [0.055, 0.012, 0.012], [0, 0, i * 0.3]);
      // The mouth goes from ear to ear and stands open.
      k.add("plain", ball, 0x35090c, [0, 0.035, 0.085], [0.17, 0.105, 0.1]);
      for (let i = -2; i < 3; i++) k.add("plain", cone, 0xe8dcc0, [i * 0.029, 0.066 - Math.abs(i) * 0.004, 0.128 - Math.abs(i) * 0.01], [0.018, 0.034, 0.016], [Math.PI, 0, 0]);
    } });
    // Like those of a bat: wide and thin, away to the sides, with a rim in rags.
    const ears = [-1, 1].map((i) => {
      const e = joint(r.head, i * 0.1, 0.15, -0.01), k = new Kit();
      k.add("plain", ball, skin, [i * 0.2, 0.05, 0], [0.42, 0.27, 0.06], [0, 0, i * 0.3]).add("plain", ball, 0x8a4446, [i * 0.19, 0.045, 0.02], [0.32, 0.18, 0.045], [0, 0, i * 0.3]).add("plain", ball, 0x2e1416, [i * 0.08, 0.02, 0.034], [0.11, 0.1, 0.04]);
      for (const [x, y, a] of [[0.39, 0.13, 1.1], [0.33, 0.19, 0.75], [0.25, 0.2, 0.4], [0.17, 0.17, 0.15]]) k.add("plain", cone, skin, [i * x, y, 0], [0.075, 0.13, 0.05], [0, 0, -i * a]);
      k.mesh(e);
      return e;
    });
    lengthen(r.arms, 1.16);
    for (const a of r.arms) { const c = new Kit(); claws(c, 4, 0.15); c.mesh(a.hand); }
    r.more = { left: ears[0], right: ears[1] };
    return r;
  },
};
// The one from the bunker and the one from the trading city have files of their own.
MAKE.commandant = dress;
MAKE.storekeeper = dress8;
// Those of the old airfield.
Object.assign(MAKE, FOLK12, { tug: dressTug, burner: dressBurner });
export const known = (kind) => !!MAKE[kind];
export const brood = (kind, v, base) => MAKE[kind](base, v);

// ---------- how they hold themselves ----------
// Comes after the usual pose. f: idle, phase, move, and what he is just doing: do, and how far it is, from 0 to 1, in u.
const limb = (o, x, y = 0, z = 0) => o.rotation.set(x, y, z);
const STANCE = {
  spitter(r, f) {
    const { neck, sac } = r.more, spits = f.do === "spit", out = f.do === "spew", back = spits ? ease(f.u / 0.55) : 0, throws = out ? 1 - ease(f.u) : 0;
    neck.rotation.set(mix(0.72 + sin(f.idle * 1.6) * 0.08, -0.75, back) + throws * 0.5, sin(f.idle * 0.9) * 0.18 * (1 - back), 0);
    r.head.rotation.x = mix(-0.4, 0.35, back) - throws * 0.45;
    r.torso.rotation.x += -0.42 * back + 0.3 * throws;
    // It fills up again between two of them.
    const full = spits ? mix(1, 1.62, back) + sin(f.idle * 40) * 0.03 * back : out ? 0.55 : mix(0.62, 1, clamp(1 - (f.rest || 0) / 2));
    sac.scale.setScalar(full);
    for (const [i, a] of r.arms.entries()) { a.up.rotation.x = mix(a.up.rotation.x, 0.5, back); a.up.rotation.z = mix(a.up.rotation.z, (i ? 1 : -1) * 0.75, back); }
  },
  bloater(r, f) {
    const { belly } = r.more, on = f.do === "swell", u = on ? f.u : 0, k = on ? 1 + 0.48 * ease(u) + sin(f.idle * (30 + 40 * u)) * 0.035 * u : f.do === "empty" ? 0.3 : 1 + sin(f.phase * 2) * 0.025 * f.move + sin(f.idle * 1.8) * 0.012;
    belly.scale.set(k, k * (on ? 1 : 1 - (k - 1) * 0.6), k);
    r.hips.rotation.z = sin(f.phase) * 0.1 * f.move;
    r.torso.rotation.x = -0.1 - 0.3 * u;
    r.head.rotation.x = 0.1 - 0.75 * u;
    for (const [i, a] of r.arms.entries()) { limb(a.up, -0.35 - 0.2 * sin(f.phase + i * P) * f.move - 0.5 * u, 0, (i ? 1 : -1) * (0.85 + 0.55 * u)); limb(a.low, -0.5); }
  },
  screamer(r, f) {
    const { maw } = r.more, breath = f.do === "breath" ? ease(f.u) : 0, cry = f.do === "scream" ? 1 - ease((f.u - 0.75) / 0.25) : 0, shake = cry * sin(f.idle * 70) * 0.05;
    r.torso.rotation.x = -0.16 - 0.3 * breath + 0.12 * cry + shake;
    r.head.rotation.set(-0.78 - 0.28 * breath - 0.1 * cry, shake * 2, sin(f.idle * 0.8) * 0.12 * (1 - breath));
    const open = 1 + 0.15 * sin(f.idle * 1.3) - 0.35 * breath + 0.75 * cry;
    maw.scale.set(open, open * (1 + 0.35 * cry), open);
    for (const [i, a] of r.arms.entries()) { const s = i ? 1 : -1; limb(a.up, 0.12 + sin(f.phase + i * P) * 0.18 * f.move + 0.3 * breath - 0.4 * cry, 0, s * (0.1 + 0.55 * breath + 0.95 * cry)); limb(a.low, -0.1 - 0.35 * breath); }
  },
  leaper(r, f) {
    const s = sin(f.phase), c = cos(f.phase), m = f.move, coil = f.do === "coil" ? ease(f.u / 0.3) : 0, fly = f.do === "leap" ? ease(f.u / 0.15) * (1 - ease((f.u - 0.86) / 0.14)) : 0, lie = f.do === "lie" ? ease(f.u / 0.08) * (1 - ease((f.u - 0.84) / 0.16)) : 0, shiver = coil * sin(f.idle * 60) * 0.015, flat = max(fly, lie);
    r.hips.position.y = mix(mix(0.56 + abs(s) * 0.05 * m, 0.33, coil), mix(0.5, 0.17, lie), flat) + shiver;
    r.hips.position.z = -0.24 - 0.16 * coil;
    r.torso.rotation.set(mix(mix(1.24, 1.42, coil), 1.5, flat), s * 0.12 * m, 0);
    r.head.rotation.set(mix(-1.05, lie > 0 ? -0.35 : -1.15, flat), sin(f.idle * 1.1) * 0.25 * (1 - coil), 0);
    for (const [i, l] of r.legs.entries()) {
      const q = i ? 1 : -1, run = (i ? -s : s) * 0.6 * m;
      limb(l.up, mix(-1.35 - run - 0.45 * coil, 1.25 - 0.1 * q, flat), 0, q * (0.42 + 0.25 * coil) * (1 - flat * 0.6));
      limb(l.low, mix(1.95 + max(0, (i ? -c : c)) * 0.5 * m + 0.35 * coil, 0.2, flat));
    }
    for (const [i, a] of r.arms.entries()) {
      const q = i ? 1 : -1, run = (i ? s : -s) * 0.62 * m;
      // Down to the ground, elbows out. In the air he reaches for him with both of them.
      limb(a.up, mix(-1.05 - run + 0.3 * coil, -2.75 + 0.1 * q, flat), 0, q * mix(0.5 + 0.35 * coil, 0.25, flat));
      limb(a.low, mix(-0.45 - max(0, (i ? c : -c)) * 0.4 * m - 0.55 * coil, -0.12, flat), 0, -q * mix(0.35, 0, flat));
    }
  },
  riot(r, f) {
    const { shield } = r.more, act = f.act || f.lift || 0, back = ease(act / 0.2) * (1 - ease((act - 0.42) / 0.09)), hit = ease((act - 0.42) / 0.09) * (1 - ease((act - 0.62) / 0.38));
    if (f.bare) {
      shield.scale.setScalar(0.001);
      return;
    }
    shield.position.z = 0.5 - 0.17 * back + 0.34 * hit;
    shield.rotation.x = -0.24 - r.torso.rotation.x - 0.16 * back + 0.2 * hit + (f.jar || 0) * sin(f.idle * 60) * 0.12;
    const [l, q] = r.arms;
    limb(l.up, -1.05 + 0.35 * back - 0.35 * hit, 0, 0.28); limb(l.low, -0.75 - 0.25 * back + 0.35 * hit, 0, 0.35);
    if (!act) { limb(q.up, -0.35 + sin(f.phase) * 0.25 * f.move, 0, 0.28); limb(q.low, -1.15); } else { limb(q.up, -1.05 + 0.2 * back - 0.35 * hit, 0, -0.28); limb(q.low, -0.7); }
  },
  listener(r, f) {
    const hunts = f.alert ? 1 : 0, { left, right } = r.more, tw = (n) => max(0, sin(f.idle * 1.9 + n)) ** 12 * 0.5;
    if (!f.act && !f.lift) {
      r.torso.rotation.x = 0.44 + 0.16 * hunts * f.move;
      for (const [i, a] of r.arms.entries()) { const s = i ? 1 : -1; limb(a.up, -0.75 + sin(f.phase + i * P) * 0.5 * f.move * (0.5 + hunts), 0, s * 0.24); limb(a.low, -0.4 - 0.4 * hunts); }
      // He turns one ear to it and then the other.
      r.head.rotation.set(-0.2, sin(f.idle * 0.7) * 0.5 * (1 - f.move), sin(f.idle * 0.9) * 0.42 * (1 - 0.6 * f.move));
    }
    left.rotation.set(0, 0.25 * hunts + tw(0), 0.12 * sin(f.idle * 2.3) + 0.2 * hunts); right.rotation.set(0, -0.25 * hunts - tw(2), -0.12 * sin(f.idle * 2.1) - 0.2 * hunts);
  },
};
STANCE.commandant = hold;
STANCE.storekeeper = hold8;
STANCE.tug = holdTug;
STANCE.burner = holdBurner;
STANCE.sentry = holdSentry;
// dt, g: for whoever has something in his hands that goes off by itself.
export const stance = (kind, r, f, dt, g) => STANCE[kind]?.(r, f, dt, g);
