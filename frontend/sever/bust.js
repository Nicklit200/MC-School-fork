// The head and the shoulders of somebody who speaks, large and from close by. He has the colours, the cap and the beard that
// he has in the game (FACES), only made finer: he looks at the hero, blinks, moves his lips and his brows.
// Everything is measured in heads: his is one high, its middle is the zero point, and he looks along +z.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FACES } from "./models.js";
import { FOLK } from "./data.js";

const P = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// A soft hill: 1 in its middle, almost nothing two widths away.
const hill = (x, y, cx, cy, wx, wy = wx) => Math.exp(-(((x - cx) / wx) ** 2 + ((y - cy) / wy) ** 2));
const tint = new T.Color(), other = new T.Color(), mix = (a, b, k) => tint.setHex(a).lerp(other.setHex(b), clamp(k)).getHex();
// Always the same luck: he looks the same every time.
let seed = 1;
const luck = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, wide = (a, b) => a + luck() * (b - a);
const STUFF = { skin: 0.58, hair: 0.72, cloth: 0.95, eye: 0.12 }, made = {};
const stuff = (k) => (made[k] ??= new T.MeshStandardMaterial({ vertexColors: true, roughness: STUFF[k] }));

// A skin over a net of u and v, both from 0 to 1. at: where a point lies and what colour it has. down: v runs downwards, so
// the other side is the outer one.
function net(nu, nv, at, down) {
  const g = new T.BufferGeometry(), pos = [], col = [], idx = [], out = new T.Color();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y, z, hex] = at(i / nu, j / nv); pos.push(x, y, z); out.setHex(hex).toArray(col, col.length); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; if (down) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e4 = new T.Euler(), v3 = (x, y, z) => new T.Vector3(x, y, z), UP = v3(0, 1, 0);
// A plain body in one colour.
function lump(geo, hex, at = [0, 0, 0], size = [1, 1, 1], turn = [0, 0, 0]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), n = g.attributes.position.count, col = new Float32Array(n * 3);
  g.applyMatrix4(m4.compose(v3(...at), q4.setFromEuler(e4.set(...turn, "YXZ")), v3(...size)));
  tint.setHex(hex);
  for (let i = 0; i < n; i++) tint.toArray(col, i * 3);
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return g;
}
const ball = new T.SphereGeometry(0.5, 22, 16), cube = new T.BoxGeometry(), tube = new T.CylinderGeometry(0.5, 0.5, 1, 20);
// A lock of hair: thick in its lower half, and it ends in a point.
const lock = new T.LatheGeometry([[0.001, 0], [0.7, 0.08], [1, 0.3], [0.86, 0.6], [0.45, 0.86], [0.001, 1]].map(([r, y]) => new T.Vector2(r, y)), 6);
function strand(hex, at, way, long, thick, flat = 0.62) {
  const g = lock.toNonIndexed(), n = g.attributes.position.count, col = new Float32Array(n * 3), root = new T.Color(hex).multiplyScalar(0.62), tip = new T.Color(hex);
  for (let i = 0; i < n; i++) other.copy(root).lerp(tip, g.attributes.position.getY(i)).toArray(col, i * 3);
  g.applyMatrix4(m4.compose(v3(...at), q4.setFromUnitVectors(UP, v3(...way).normalize()), v3(thick, long, thick * flat)));
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return g;
}
const mesh = (list, kind, parent, at) => { const m = new T.Mesh(mergeGeometries(list), stuff(kind)); list.forEach((g) => g.dispose()); if (at) m.position.set(...at); parent.add(m); return m; };
const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// ---------- the head ----------
const EYE = [0.158, 0.062, 0.318], MOUTH = -0.3;
// A point of the head: a around it, 0 in front, b up and down.
function flesh(a, b, o) {
  const up = Math.sin(b), ring = Math.cos(b) ** (up < 0 ? 0.74 : 0.9);
  let x = 0.4 * ring * Math.sin(a), y = 0.53 * up, z = 0.46 * ring * Math.cos(a);
  const low = soft(-0.02, -0.5, y), front = soft(0.02, 0.24, z), side = Math.abs(x);
  x *= 1 - 0.17 * low;
  if (z < 0) z *= 1 - 0.18 * low;
  const nose = y < 0.13 && y > -0.26 ? (0.02 + 0.155 * clamp((0.12 - y) / 0.27) ** 0.85) * soft(-0.245, -0.185, y) : 0, old = o.old || 0;
  z += front * (nose * Math.exp(-((x / (0.036 + 0.03 * clamp((0.12 - y) / 0.27))) ** 2)) + 0.05 * hill(side, y, 0.068, -0.172, 0.034) + 0.042 * hill(side, y, 0.17, 0.178, 0.12, 0.045) + 0.02 * hill(x, y, 0, 0.17, 0.06, 0.05) - 0.085 * hill(side, y, EYE[0], EYE[1], 0.088, 0.055)
    + 0.034 * hill(side, y, 0.235, -0.075, 0.085, 0.07) - 0.022 * hill(side, y, 0.27, -0.26, 0.07, 0.1) + 0.04 * hill(x, y, 0, -0.29, 0.15, 0.09) + 0.05 * hill(x, y, 0, -0.455, 0.11, 0.07) - 0.018 * hill(x, y, 0, -0.375, 0.1, 0.025) + 0.015 * hill(x, y, 0, 0.36, 0.2, 0.12)
    // The folds from the nose to the mouth, and lines on the forehead of somebody who is no longer young.
    - (0.012 + 0.012 * old) * Math.exp(-(((side - 0.1 - (-0.17 - y) * 0.42) / 0.016) ** 2)) * soft(-0.36, -0.3, y) * soft(-0.15, -0.2, y) - old * 0.007 * (Math.exp(-(((y - 0.3) / 0.009) ** 2)) + Math.exp(-(((y - 0.36) / 0.009) ** 2))) * soft(0.26, 0.12, side));
  return [x, y, z];
}
function skin(o, hex, [x, y, z]) {
  const side = Math.abs(x), front = soft(0.05, 0.3, z), grain = 0.75 + 0.25 * Math.sin(x * 61 + y * 37) * Math.sin(y * 53 - x * 29);
  let c = mix(hex, 0xb3402c, front * (0.34 * hill(side, y, 0, -0.17, 0.1, 0.06) + 0.2 * hill(side, y, 0.23, -0.1, 0.1, 0.08) + 0.12 * hill(side, y, 0, 0.17, 0.2, 0.03)));
  // What lies deeper is darker: the eyes, under the brows, beside the nose, under the chin.
  c = mix(c, 0x3d1a12, front * (0.62 * hill(side, y, EYE[0], EYE[1] + 0.012, 0.1, 0.06) + 0.3 * hill(side, y, 0.1, -0.2, 0.03, 0.05) + 0.4 * hill(x, y, 0, -0.232, 0.06, 0.016)) + 0.5 * soft(-0.4, -0.54, y) + 0.24 * soft(0.1, -0.3, z));
  // Hair that has not been shaved for days, and the dirt of the place he comes from.
  if (o.hairColor !== undefined) c = mix(c, o.hairColor, front * 0.3 * soft(-0.15, -0.28, y) * soft(0.36, 0.2, side) + (o.cap || o.hair !== 5 ? 0 : 0.16 * soft(0.27, 0.36, y + 0.12 * (1 - front))));
  return mix(c, 0x2a1d16, front * grain * (0.4 * hill(x, y, 0.25, -0.12 + (x - 0.25) * 0.5, 0.075, 0.028) + 0.34 * hill(x, y, -0.13, 0.32 - (x + 0.13) * 0.3, 0.09, 0.026) + 0.3 * hill(x, y, -0.29, -0.02, 0.05, 0.06) + 0.22 * hill(x, y, 0.09, 0.27, 0.05, 0.03)));
}
// Where the roots of his hair are: a, y: around the head and how high.
function root(o, a, y, out = 1) { const b = Math.asin(clamp(y / 0.53, -0.99, 0.99)), [x, , z] = flesh(a, b, o); return [x * out, y, z * out]; }
const shade = (hex, k = 0.12) => { const v = wide(-1.6 * k, k * 0.55); return mix(hex, v < 0 ? 0x000000 : 0xffe2b8, Math.abs(v)); };

function build(k) {
  const o = { old: k === "carpenter" ? 0.2 : 1, ...(FACES[k] || FACES.gunsmith) }, hair = o.hairColor ?? 0x2a211b, dress = DRESS[k] || {}, g = new T.Group(), w = o.wide || 1;
  seed = 7 + k.length * 991;
  const chest = group(g, 0, -1.2, 0), neck = group(g, 0, -0.5, -0.06), head = group(neck, 0, 0.5, 0.06), jaw = group(head, 0, 0.02, -0.02), low = group(jaw, 0, -0.02, 0.02);
  // The skull. The net is close in front, where all of his face is.
  const face = [net(104, 78, (u, v) => { const t = u * 2 - 1, p = flesh(Math.sign(t) * P * Math.abs(t) ** 1.5, (v - 0.5) * P * 0.999, o); return [...p, skin(o, o.skin, p)]; })];
  for (const i of [-1, 1]) face.push(lump(ball, mix(o.skin, 0xb3402c, 0.2), [i * 0.405, 0.03, -0.03], [0.07, 0.21, 0.13], [0, i * 0.35, i * -0.12]), lump(ball, mix(o.skin, 0x3d1a12, 0.45), [i * 0.425, 0.035, -0.012], [0.045, 0.13, 0.07], [0, i * 0.35, i * -0.12]));
  mesh(face, "skin", head);
  mesh([net(40, 8, (u, v) => { const a = u * 2 * P, y = -0.3 - v * 0.62, r = 0.225 + 0.09 * soft(0.55, 1, v); return [Math.sin(a) * r, y, Math.cos(a) * r * 0.95 - 0.05, mix(o.skin, 0x3d1a12, 0.62 - 0.3 * v)]; }, true)], "skin", chest, [0, 1.2, 0]);
  // His eyes, and the lids that close over them.
  const eyes = [-1, 1].map((i) => {
    const at = group(head, i * EYE[0], EYE[1], EYE[2]), eye = group(at), lid = group(at), under = group(at), tone = mix(o.skin, 0x5a2418, 0.36);
    mesh([lump(ball, 0xd9cfc0, [0, 0, 0], [0.172, 0.172, 0.172]), lump(ball, dress.iris || 0x4a3420, [0, 0, 0.066], [0.082, 0.082, 0.046]), lump(ball, 0x0c0806, [0, 0, 0.078], [0.043, 0.043, 0.034])], "eye", eye);
    // A spark of light in it.
    const spark = new T.Mesh(ball, new T.MeshBasicMaterial({ color: 0xfff6e6, toneMapped: false }));
    spark.position.set(0.022, 0.026, 0.083);
    spark.scale.setScalar(0.017);
    at.add(spark);
    const half = new T.SphereGeometry(0.0955, 20, 9, 0, 2 * P, 0, P / 2);
    mesh([lump(half, tone), lump(new T.TorusGeometry(0.0955, 0.0055, 5, 24), 0x2a1712, [0, 0, 0], [1, 1, 1], [P / 2, 0, 0])], "skin", lid);
    mesh([lump(half, mix(o.skin, 0x5a2418, 0.28), [0, 0, 0], [1, 1, 1], [P, 0, 0])], "skin", under);
    return { eye, lid, under };
  });
  const brows = [-1, 1].map((i) => {
    const b = group(head, i * 0.158, 0.172, 0.4), list = [];
    for (let n = 0; n < 13; n++) { const u = n / 12, x = (u - 0.42) * 0.215; list.push(strand(shade(hair, 0.16), [i * x, 0.03 * Math.sin(u * P) - 0.016 * u + wide(-0.006, 0.006), 0.034 - 0.16 * Math.max(0, u - 0.35) ** 1.4 + wide(0, 0.008)], [i * (0.7 + u * 0.5), 0.55 - u * 0.95, 0.24], wide(0.06, 0.085), wide(0.016, 0.022))); }
    mesh(list, "hair", b);
    return b;
  });
  // The mouth: dark inside, with a lip above and one below that goes down with his jaw.
  const lip = mix(o.skin, 0x8a3226, 0.55), gap = mesh([lump(ball, 0x1c0a08, [0, 0, 0], [0.15, 1, 0.05])], "skin", head, [0, MOUTH + 0.004, 0.408]);
  const upper = mesh([lump(ball, lip, [-0.04, 0, 0], [0.12, 0.034, 0.05], [0, -0.25, 0.1]), lump(ball, lip, [0.04, 0, 0], [0.12, 0.034, 0.05], [0, 0.25, -0.1]), lump(cube, 0xd8ccb8, [0, -0.021, -0.004], [0.105, 0.018, 0.02])], "skin", head, [0, MOUTH + 0.02, 0.412]);
  mesh([lump(ball, mix(lip, 0xffc8a8, 0.12), [0, MOUTH - 0.018, 0.412], [0.15, 0.042, 0.055])], "skin", low);
  // ---------- hair ----------
  const cheek = (a) => { const s = Math.abs(a); return s < 0.34 ? -0.352 : s < 0.62 ? -0.352 + (s - 0.34) * 0.62 : s < 1.15 ? -0.178 + (s - 0.62) * 0.2 : -0.07 + (s - 1.15) * 0.34; };
  const whiskers = [[], []];
  if (o.beard > 1) {
    const full = o.beard === 2, long = dress.long || 1, near = full ? 1.62 : 0.6;
    for (let i = 0, n = full ? 330 : 105; i < n; i++) {
      const a = wide(-near, near), top = full ? cheek(a) : -0.35, y = top - Math.abs(top + 0.53) * luck() ** 0.8, s = Math.abs(a), at = root(o, a, y, 0.985), down = soft(top, -0.5, y);
      const l = (0.1 + 0.15 * down * (1 - 0.45 * soft(0.3, 1.4, s))) * long * wide(0.85, 1.2), out = Math.max(0.12, Math.cos(a));
      whiskers[s < 1.05 ? 1 : 0].push(strand(shade(hair), at, [Math.sin(a) * 0.62 + wide(-0.16, 0.16) - a * 0.1, -0.95 - 0.5 * down, out * (0.62 - 0.3 * down)], l, wide(0.024, 0.038)));
    }
    // And the ones over his lip, parted in the middle.
    for (const i of [-1, 1]) for (let n = 0; n < (full ? 15 : 11); n++) { const u = n / (full ? 14 : 10); whiskers[0].push(strand(shade(hair, 0.16), [i * (0.012 + 0.085 * u), -0.225 - 0.012 * u + wide(-0.006, 0.006), 0.447 - 0.055 * u * u], [i * (0.42 + 0.7 * u), -0.62 - 0.25 * u, 0.26 - 0.2 * u], wide(0.075, 0.1) * (full ? 1.2 : 0.95), wide(0.02, 0.028))); }
  }
  if (whiskers[0].length) mesh(whiskers[0], "hair", head);
  if (whiskers[1].length) mesh(whiskers[1], "hair", low);
  const crown = [], style = o.hair ?? 0;
  if (o.cap || (style < 5 && style !== 1)) for (let i = 0, n = o.cap ? 120 : 420; i < n; i++) {
    // Without a cap it grows from the forehead back over the whole head, under one it only looks out at the sides.
    const a = o.cap ? (luck() < 0.5 ? -1 : 1) * wide(1.12, P) : wide(-P, P), s = Math.abs(a), edge = s < 1.05 ? 0.305 + 0.03 * Math.cos(a * 3) : s < 1.5 ? 0.3 - (s - 1.05) * 0.55 : -0.05 - 0.16 * soft(1.5, 2.4, s), y = o.cap ? wide(-0.18, 0.17) - (s < 1.6 ? -0.06 : 0.04) : edge + (0.527 - edge) * luck() ** 0.75;
    if (!o.cap && y < edge) continue;
    const at = root(o, a, Math.min(0.525, y), 1), high = soft(0.3, 0.5, y), fore = soft(0, 0.25, at[2]), side = 1 - high;
    crown.push(strand(shade(hair, 0.15), at, o.cap ? [Math.sin(a) * 0.4, -0.9, Math.cos(a) * 0.3] : [Math.sin(a) * (0.32 + 0.1 * fore) + 0.42 * high + wide(-0.1, 0.1), 0.34 * high + 0.32 * fore * high - 0.8 * side * (1 - 0.75 * fore) + wide(-0.05, 0.05), -0.3 - 0.62 * high - 0.5 * side * fore + wide(-0.08, 0.08)], wide(0.13, 0.18) * (o.cap ? 0.8 : 1 + 0.4 * high * fore), wide(0.026, 0.038)));
  }
  // What shows between the locks, or a cut as short as a brush.
  if (style < 5 && !o.cap) crown.push(net(72, 20, (u, v) => { const a = (u * 2 - 1) * P, y = 0.315 - 0.38 * soft(0.95, 1.55, Math.abs(a)) - 0.12 * soft(1.6, 2.5, Math.abs(a)), p = root(o, a, y + (0.529 - y) * v, style === 1 ? 1.03 : 1.012); return [...p, mix(hair, 0x000000, style === 1 ? wide(0.05, 0.3) : 0.45)]; }));
  if (crown.length) mesh(crown, "hair", head);
  if (o.cap) {
    // Knitted: every rib is a small wave.
    const rib = (a, n) => 0.5 + 0.5 * Math.cos(a * n), wool = [];
    wool.push(net(240, 26, (u, v) => { const a = (u * 2 - 1) * P, b = 0.42 + v * (P / 2 - 0.42), r = rib(a, 44), out = 1.12 + 0.014 * r * (1 - v * v); return [0.4 * out * Math.cos(b) ** 0.86 * Math.sin(a), 0.53 * Math.sin(b) * 1.11 + 0.012, 0.465 * out * Math.cos(b) ** 0.86 * Math.cos(a) - 0.012 - 0.03 * v, mix(o.cap, 0x0a0f0c, 0.55 * (1 - r) * (1 - v * v) + 0.12 * Math.sin(b * 60) ** 2)]; }));
    wool.push(net(260, 16, (u, v) => { const a = (u * 2 - 1) * P, c = v * 2 * P, r = rib(a, 52), out = 1.155 + 0.05 * Math.cos(c) + 0.012 * r; return [0.4 * out * Math.sin(a) * 0.99, 0.262 + 0.075 * Math.sin(c) * (1 + 0.15 * Math.cos(a)) + 0.022 * Math.cos(a), 0.46 * out * Math.cos(a) - 0.012, mix(o.capTrim ?? o.cap, 0x0a0f0c, 0.6 * (1 - r) + 0.25 * soft(0, -1, Math.sin(c)))]; }));
    mesh(wool, "cloth", head).rotation.x = -0.09;
  }
  // ---------- what he wears ----------
  // The chest and the shoulders are one bell, the sleeves hang beside it.
  const PROFILE = [[0.25, -0.62], [0.33, -0.7], [0.5, -0.79], [0.74, -0.9], [0.86, -1.02], [0.89, -1.2], [0.87, -1.45], [0.83, -1.75], [0.8, -2.2]], bell = (v) => { const f = v * (PROFILE.length - 1), i = Math.min(PROFILE.length - 2, Math.floor(f)), t = f - i; return [PROFILE[i][0] + (PROFILE[i + 1][0] - PROFILE[i][0]) * t, PROFILE[i][1] + (PROFILE[i + 1][1] - PROFILE[i][1]) * t]; };
  const plaid = (across, y) => { if (!dress.plaid) return o.top; const line = (t, n) => { const u = Math.abs((((t * n) % 1) + 1) % 1 - 0.5); return u > 0.36 ? 1 : u < 0.035 ? 0.55 : 0; }, a = line(across, 2.9), b = line(y, 3.1); return mix(o.top, dress.plaid, 0.42 * a + 0.42 * b + 0.12 * a * b); };
  const strap = (x, y) => soft(0.02, 0.05, 0.13 - Math.abs(Math.abs(x) - 0.42)) * soft(-0.72, -0.76, y), cover = (x, y) => (!o.vest ? 0 : Math.max(strap(x, y), soft(-1.06, -1.1, y + 0.1 * (1 - soft(0.2, 0.55, Math.abs(x)))) * soft(0.78, 0.74, Math.abs(x) / w)));
  const fold = (x, y) => 0.012 * Math.sin(x * 9 + y * 13) + 0.009 * Math.sin(x * 21 - y * 7);
  mesh([net(200, 92, (u, v) => {
    const a = (u * 2 - 1) * P, [r, y] = bell(v), x = Math.sin(a) * r * w, z = Math.cos(a) * r * (0.6 - 0.06 * soft(-0.7, -1, y)) * (o.wide ? 1.08 : 1) - 0.05, vest = Math.cos(a) > -0.2 ? cover(x, y) : 0, k2 = 1 + 0.055 * vest;
    let c = plaid(x / w, y);
    if (o.jacket && !vest) c = mix(c, 0x1a0e08, 0.7 * hill(x, 0, 0, 0, 0.022, 9) * soft(0, 0.1, z));
    if (vest) c = mix(c, mix(0x68663f, 0x33331f, 0.35 * (Math.sin(x * 70) * Math.sin(y * 70) > 0 ? 1 : 0) + 0.3 * soft(0.5, 0.1, vest)), vest > 0.3 ? 1 : 0);
    c = mix(c, 0x120c0a, 0.55 * soft(-0.86, -0.66, y) * soft(0.6, 0.2, Math.abs(x)) + 0.35 * soft(0.55, 0.9, Math.abs(x) / w / 0.95) * soft(-0.95, -1.2, y) + 0.4 * soft(-1.5, -2.1, y) + 0.1 * Math.sin(x * 9 + y * 13));
    return [x * k2, y, z * k2 + fold(x, y) * soft(-0.8, -1, y), c];
  }, true)], "cloth", chest, [0, 1.2, 0]);
  for (const i of [-1, 1]) mesh([net(56, 34, (u, v) => {
    const a = u * 2 * P, b = Math.min(1, v * 2.2), r = (0.255 + (o.jacket ? 0.03 : 0)) * Math.sin(b * P / 2) ** 0.8 * (1 - 0.12 * soft(0.5, 1, v)), y = 0.215 * Math.cos(b * P / 2) - Math.max(0, v - 0.4) * 1.75, c = plaid((a / 2 / P) * 1.7, y);
    return [Math.sin(a) * r + i * Math.max(0, v - 0.3) * 0.16, y, Math.cos(a) * r * 0.98 + fold(a, y) * 1.4, mix(c, 0x120c0a, 0.36 * soft(0, 0.8, -i * Math.sin(a)) + 0.45 * soft(-0.5, -1.05, y))];
  }, true)], "cloth", chest, [i * 0.9 * w, 0.13, -0.04]);
  const extra = [];
  if (o.jacket) {
    // A thick collar that stands open in front.
    extra.push(net(120, 18, (u, v) => { const a = (u * 2 - 1) * (P - 0.34) + P, c = v * 2 * P, open = soft(0.5, 1, Math.abs(u * 2 - 1)), r = 0.4 + 0.03 * open, t = 0.115 * (1 - 0.35 * soft(0.9, 1, Math.abs(u * 2 - 1))), curl = 0.012 * Math.sin(a * 26) * Math.sin(c * 5); return [Math.sin(a) * (r + (t + curl) * Math.cos(c)), 0.5 + (t * 1.25 + curl) * Math.sin(c) - 0.22 * open + 0.05 * -Math.cos(a), Math.cos(a) * (r * 0.86 + (t + curl) * Math.cos(c)) - 0.05, mix(o.trim, 0x120a06, 0.5 * soft(0.2, -1, Math.sin(c)) + 0.25 * (0.5 + 0.5 * Math.sin(a * 26) * Math.sin(c * 5)))]; }));
  } else {
    // The collar of a shirt: two leaves.
    const tone = mix(o.top, dress.plaid || 0x000000, 0.22);
    for (const i of [-1, 1]) extra.push(net(26, 8, (u, v) => { const a = i * (0.16 + u * 2.7), r = 0.285 + 0.09 * v, drop = v * (0.16 + 0.1 * soft(0.3, 0, u)); return [Math.sin(a) * r * 1.02, 0.545 - drop - 0.09 * soft(0.35, 0, u), Math.cos(a) * r * 0.98 - 0.04 + 0.05 * v * soft(0.4, 0, u), mix(tone, 0x120a08, 0.35 * (1 - v))]; }, i > 0), net(26, 8, (u, v) => { const a = i * (0.16 + u * 2.7), r = 0.28 + 0.088 * v, drop = v * (0.16 + 0.1 * soft(0.3, 0, u)); return [Math.sin(a) * r * 1.02, 0.543 - drop - 0.09 * soft(0.35, 0, u), Math.cos(a) * r * 0.98 - 0.045 + 0.05 * v * soft(0.4, 0, u), 0x1a100c]; }, i < 0));
  }
  // Leather over his shoulders, as wide as a thumb, with a buckle on each.
  if (dress.braces) for (const i of [-1, 1]) {
    extra.push(net(6, 44, (u, v) => { const y = -0.74 - v * 1.46, x = i * (0.4 + 0.06 * v) + (u - 0.5) * 0.13, f = clamp((-0.62 - y) / 1.58), [r] = (() => { let j = 0; while (j < PROFILE.length - 2 && PROFILE[j + 1][1] > y) j++; const t = clamp((PROFILE[j][1] - y) / (PROFILE[j][1] - PROFILE[j + 1][1])); return [PROFILE[j][0] + (PROFILE[j + 1][0] - PROFILE[j][0]) * t]; })(), z = Math.sqrt(Math.max(0, r * r - (x / w) ** 2)) * (0.6 - 0.06 * soft(-0.7, -1, y)) * 1.08 - 0.05; return [x, y + 1.2, z + 0.03 - Math.abs(u - 0.5) * 0.02, mix(dress.braces, 0x4a2a10, 0.55 * (Math.abs(u - 0.5) > 0.4 ? 1 : 0) + 0.2 * f)]; }, true));
    extra.push(lump(cube, 0xc8b070, [i * 0.42, 0.02, 0.5 * w + 0.005], [0.17, 0.1, 0.03], [-0.12, i * 0.34, 0]), lump(cube, 0x5c3a22, [i * 0.42, 0.02, 0.5 * w + 0.018], [0.1, 0.05, 0.02], [-0.12, i * 0.34, 0]));
  }
  if (o.vest) {
    for (const i of [-1, 0, 1]) extra.push(lump(ball, 0x6c6a46, [i * 0.34 * w, -0.52, 0.55], [0.3, 0.42, 0.16], [0.05, i * 0.4, 0]), lump(cube, 0x4c4c30, [i * 0.34 * w, -0.4, 0.625 - Math.abs(i) * 0.05], [0.27, 0.11, 0.05], [0.05, i * 0.4, 0]));
    extra.push(lump(cube, 0x59605c, [-0.3 * w, -0.02, 0.485], [0.19, 0.27, 0.09], [-0.12, -0.36, 0]), lump(tube, 0x23282a, [-0.36 * w, 0.24, 0.46], [0.03, 0.32, 0.03], [-0.1, 0, 0.06]), lump(cube, 0x2c3230, [-0.3 * w, 0.03, 0.535], [0.12, 0.09, 0.02], [-0.12, -0.36, 0]));
  }
  if (extra.length) mesh(extra, "cloth", chest);
  return { g, k, chest, neck, head, jaw, low, eyes, brows, gap, upper };
}
// What cannot be told from the small figure: the pattern of his shirt, the colour of his eyes, how long his beard is.
const DRESS = { carpenter: { plaid: 0x4a1712, braces: 0xb87c34, iris: 0x3f6b58, long: 1.35 }, gunsmith: { iris: 0x5b7488, long: 0.95 }, smelter: { iris: 0x4a2f1a, long: 0.8 } };
// What he looks like when he feels like that. brow: up or down, sorry: the inner ends of the brows up or down, one: only one of
// them goes up, smile, lid: how far his eyes are closed, nod and lean: how his head is held, puff: how hard he breathes, away:
// he keeps looking around.
const MOODS = {
  calm: {}, puff: { brow: 0.35, sorry: 0.25, nod: 0.1, puff: 1, gape: 0.35, lid: 0.12 }, warm: { brow: 0.3, smile: 0.75, lean: 0.06, lid: 0.08 }, grin: { brow: 0.15, one: 0.9, smile: 1, lean: -0.085, lid: 0.2 },
  sad: { sorry: 0.8, brow: 0.1, nod: 0.12, lid: 0.26, down: 0.5 }, firm: { brow: -0.7, sorry: -0.55, nod: 0.045, lid: 0.14, away: 1 },
};
const FEEL = ["brow", "sorry", "one", "smile", "lid", "nod", "lean", "puff", "gape", "away", "down"];

// shoot: takes a picture of a thing, cam: the camera it takes it with, key and rim: the lamps of that room.
export function createBust({ shoot, cam, key, rim, item }) {
  let man = null, t = 0, blink = 1, look = [0, 0], glance = 2, open = 0, breath = 0, since = 0;
  const now = Object.fromEntries(FEEL.map((k) => [k, 0]));
  const kept = {};
  return {
    // Who is to be seen. He stays ready for the next time.
    show(k) { man = kept[k] ??= build(k); since = 0; for (const f of FEEL) now[f] = MOODS.calm[f] || 0; },
    draw(canvas, dt, { mood = "calm", open: wants = 0, talks = false } = {}) {
      if (!man || !canvas) return;
      const { clientWidth: w, clientHeight: h } = canvas, d = Math.min(1.75, devicePixelRatio || 1), feel = MOODS[mood] || MOODS.calm, ease = (r) => 1 - Math.exp(-dt * r);
      if (w < 20 || h < 20) return;
      t += dt;
      since += dt;
      for (const f of FEEL) now[f] += ((feel[f] || 0) - now[f]) * ease(6);
      const { chest, neck, head, jaw, eyes, brows, gap, upper } = man, wave = (a, b) => Math.sin(t * a + b);
      breath += dt * (1.7 + 4.4 * now.puff);
      const air = Math.sin(breath) * (0.35 + 0.9 * now.puff);
      chest.scale.set(1 + air * 0.006, 1 + air * 0.012, 1 + air * 0.02);
      chest.position.y = -1.2 + air * 0.012;
      neck.position.y = -0.5 + air * 0.015;
      // He never holds quite still, and nods a little while he speaks.
      const beat = talks ? wave(5.3, 0) * 0.5 + wave(8.1, 1) * 0.5 : 0;
      neck.rotation.set(now.nod * 0.5 + wave(0.7, 2) * 0.012, wave(0.43, 0) * 0.03 + look[0] * 0.3, now.lean * 0.6 + wave(0.51, 1) * 0.012);
      head.rotation.set(now.nod * 0.5 + beat * 0.022 + 0.02 * open + wave(0.9, 4) * 0.01, wave(0.61, 3) * 0.035 + look[0] * 0.45, now.lean * 0.6);
      // Now and then he looks aside, more often when he listens for them.
      if ((glance -= dt) < 0) { const away = !talks && Math.random() < 0.3 + 0.5 * now.away; look.to = away ? [(Math.random() < 0.5 ? -1 : 1) * (0.35 + 0.4 * now.away), -0.05] : [0, 0]; glance = away ? 0.5 + Math.random() * 0.7 : 1.4 + Math.random() * 2.6; }
      const to = look.to || [0, 0];
      look[0] += (to[0] - look[0]) * ease(9);
      look[1] += (to[1] - look[1]) * ease(9);
      if ((blink -= dt) < -0.16) blink = 1.6 + Math.random() * 3.4;
      const shut = Math.max(now.lid * 0.5, blink < 0 ? Math.sin(clamp(-blink / 0.16) * P) * 1.1 : 0);
      eyes.forEach(({ eye, lid, under }) => { eye.rotation.set(look[1] + now.down * 0.22, look[0] * 0.6 - 0.02, 0); lid.rotation.x = -0.4 + 0.12 * now.down + clamp(shut) * 1.25; under.rotation.x = 0.4 - 0.16 * now.smile - 0.12 * now.lid - 0.18 * clamp(shut); });
      brows.forEach((b, i) => { const s = i ? 1 : -1; b.position.y = 0.172 + 0.026 * now.brow + 0.012 * Math.max(0, beat) + (i ? 0.036 * now.one : 0); b.rotation.z = s * (-0.3 * now.sorry) + (i ? 0.1 * now.one : 0); });
      open += (Math.max(wants, now.gape * (0.5 + 0.5 * air)) - open) * ease(24);
      jaw.rotation.x = 0.012 + open * 0.1;
      gap.scale.y = 0.012 + open * 0.082;
      gap.position.y = MOUTH + 0.006 - open * 0.03;
      gap.scale.x = upper.scale.x = 1 + 0.22 * now.smile - 0.12 * open;
      upper.position.y = MOUTH + 0.02 + 0.006 * open;
      // The light of a fire comes from where the hero stands, the evening from behind.
      const was = [key, rim].map((l) => [l, l.position.clone(), l.color.getHex(), l.intensity]), fire = 1 + 0.05 * wave(9.1, 0) + 0.04 * wave(14.3, 2);
      key.position.set(4.2, 2.6, 4.6);
      key.color.setHex(0xffd9ae);
      key.intensity = 3.1 * fire;
      rim.position.set(-4.4, 2.8, -3.6);
      rim.color.setHex(0x8fd0dc);
      rim.intensity = 3.4;
      man.g.rotation.y = 0.36;
      // However wide the picture is, he stands as far from its right edge.
      const x = 1.6 - (Math.tan((cam.fov * P) / 360) * 6.1 * w) / h;
      shoot(man.g, canvas, w * d, h * d, () => { cam.position.set(x, -0.1, 6.1); cam.lookAt(x, -0.45, 0); });
      for (const [l, at, hex, much] of was) { l.position.copy(at); l.color.setHex(hex); l.intensity = much; }
    },
    get man() { return man; },
    build,
  };
}
