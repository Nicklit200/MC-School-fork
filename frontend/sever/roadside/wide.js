// The sides of the roads were drawn along a narrow way. Now there is a whole field between them: everything is moved apart
// and along the longer way, piece by piece, so that nothing gets out of shape. Then something grows, lies or stands along
// both edges that lets nobody through, and in the field lies what he can stumble over.
import * as T from "three";
import { Batch, U } from "../batch.js";
import { rand, reseed } from "../models.js";
import { hedge } from "../props.js";
import { widthAt } from "../crowd.js";
import { RUN } from "../roads.js";
import decor from "../decor.json";

const P = Math.PI, { abs, sign, sin, cos, max, min } = Math, pick = (l) => l[Math.floor(rand() * l.length)], wob = (n) => (rand() - 0.5) * n;
// How long each road was when its sides were drawn, and where its four landmarks stood.
const WAS = { bor: [150, 35, 65, 95, 125], farm: [150, 35, 65, 95, 125], quarry: [170, 38, 72, 107, 142], depot: [180, 40, 77, 115, 152], hospital: [190, 42, 82, 122, 162], town: [200, 45, 87, 130, 172], bunker: [200, 45, 87, 130, 172], city: [200, 45, 87, 130, 172], air: [200, 45, 87, 130, 172],
  // Drawn as long as they are.
  oak: [560, 118, 232, 348, 462], deep: [640, 135, 268, 402, 535], black: [900, 185, 375, 565, 755],
};
// Up to here the old lane stays as it is, a track in the middle of the field. From LANE on everything belongs to its sides.
const LANE = 3.6, REST = 0.8;
export const oldLength = (road) => WAS[road.id][0];
// side: for somebody who rides the way is narrower, see chase.js, and everything beside it flies past him.
export const edgeAt = (road, m) => widthAt(road, m, road.side || RUN.side);

export function widen(b, road) {
  const [old, ...was] = WAS[road.id], L = road.length, pts = [[-1e4, 0], [6, 0], ...was.flatMap((m, i) => [[m - 12, road.groups[i].at - m], [m + 12, road.groups[i].at - m]]), [old - 5, L - old], [1e4, L - old]];
  const shift = (m) => { let i = 1; while (pts[i][0] < m) i++; const [a, u] = pts[i - 1], [c, v] = pts[i]; return u + ((v - u) * (m - a)) / (c - a); };
  const out = (x, m) => { const a = abs(x); if (b.still || m < 0 || m > L || a <= LANE) return x; const w = edgeAt(road, m); return sign(x) * (a < LANE + REST ? LANE + ((a - LANE) / REST) * (w - LANE + REST) : a - LANE + w); };
  const { vert, at, buffer, card, mark } = Batch.prototype;
  let ox = 0, oz = 0, one = null;
  // raw: nothing is moved, loose: a long thing follows the way with every corner, still: only along the way, not apart.
  b.raw = b.loose = b.still = false;
  b.at = function (x, z, turn, y, k) { ox = x; oz = z; return at.call(this, x, z, turn, y, k); };
  b.vert = function (q, x, y, z, nx, ny, nz, u, v, c, code, k, size) {
    const n = vert.call(this, q, x, y, z, nx, ny, nz, u, v, c, code, k, size);
    if (b.raw) return n;
    const i = n * 3, X = q.pos[i], m0 = -q.pos[i + 2], whole = (ox || oz) && !b.loose, m = m0 + shift(one ? one[1] : whole ? -oz : m0);
    // A thing beside the way moves as a whole. What lies across it is drawn out.
    const mid = one ? one[0] : abs(ox) > LANE && X * ox > 0 && abs(X) > 2.4 ? ox : X;
    q.pos[i] = X + out(mid, m) - mid;
    q.pos[i + 2] = -m;
    return n;
  };
  b.buffer = function (type, low) {
    if (b.raw) return buffer.call(this, type, low);
    const X = this.X, Z = this.Z, m = -Z + shift((ox || oz) && !b.loose ? -oz : -Z);
    this.X = out(X, m);
    this.Z = -m;
    const r = buffer.call(this, type, low);
    this.X = X;
    this.Z = Z;
    return r;
  };
  // Leaves, grass and stains are small: each of them moves as it is, also in the middle of the way.
  const single = (draw) => function (name, hex, x, a, b2, ...rest) {
    const z = draw === mark ? a : b2, R = this.R;
    one = [this.X + (R[0] * x + R[2] * z) * this.K, -(this.Z + (R[6] * x + R[8] * z) * this.K)];
    try { return draw.call(this, name, hex, x, a, b2, ...rest); } finally { one = null; }
  };
  b.card = single(card);
  b.mark = single(mark);
  // Where something has gone that was put at x and m.
  return (x, m) => { const n = m + shift(m); return [out(x, n), n]; };
}

// ---------- the edges ----------
// from, to: metres of the longer way. What stands there, and how densely.
const EDGES = {
  bor: [[-6, 134, "hedge", { tone: "olive" }], [128, 304, "wood"]],
  farm: [[-6, 400, "hedge", { tone: "gold" }], [396, 626, "hedge", { tone: "olive" }]],
  quarry: [[-6, 176, "stones", { dry: 1 }], [172, 366, "stones", {}]],
  depot: [[-6, 230, "wood"], [226, 606, "slabs"]],
  hospital: [[-6, 260, "hedge", { tone: "dark" }], [256, 686, "blocks"]],
  town: [[-6, 746, "blocks"]],
  bunker: [[-6, 470, "wood"], [466, 700, "slabs"], [696, 906, "wood"]],
  city: [[-6, 1106, "rails"]],
  air: [[-6, 1206, "hedge", { tone: "gold" }]],
  oak: [[-6, 300, "wood"], [296, 566, "hedge", { tone: "olive" }]],
  deep: [[-6, 330, "stones", { dry: 1 }], [326, 646, "stones", {}]],
  black: [[-6, 906, "wood"]],
};
// Where a landmark stands the edge draws back a little and leaves room for it.
const line = (road, m) => { let far = 99; for (const g of road.groups) far = min(far, abs(g.at - m)); const t = max(0, min(1, (11 - far) / 4)); return edgeAt(road, m) + 1.5 + 4.6 * t * t * (3 - 2 * t); };
const DRAW = {
  hedge(k, x, m, s, o) {
    const { b } = k, z = 2.4;
    const x2 = s * (line(k.road, m + z) + wob(0.4));
    hedge(b, x, -m, x2, -(m + z), { h: 1.35 + rand() * 0.75, w: 1.2 + rand() * 0.4, tone: rand() < 0.25 ? pick(["red", "gold", "green"]) : o.tone });
    if (rand() < 0.16) k.tree(s * (abs(x) + 2.2 + rand() * 2), m + wob(1), { tone: pick(["gold", "red", "olive"]), h: 2.8 + rand(), r: 1.6, k: 1 + rand() * 0.3 });
    return z;
  },
  wood(k, x, m, s) {
    k.pine(x + s * (0.9 + rand() * 0.6), m, 0.95 + rand() * 0.45, rand() < 0.5);
    k.pine(x + s * (2.8 + rand() * 1.6), m + 0.8 + wob(0.8), 1.2 + rand() * 0.5, true);
    if (rand() < 0.55) k.bush(x - s * 0.35 + wob(0.4), m + 0.9, { tone: pick(["olive", "dark", "green"]), k: 0.9 + rand() * 0.5 });
    return 1.75 + rand() * 0.5;
  },
  stones(k, x, m, s, o) {
    const w = 1.7 + rand() * 1.6;
    k.b.at(x + s * w * 0.32, -m);
    k.rock(0, w, 0.9 + rand() * 1.5, w * 0.9);
    if (rand() < 0.6) { k.b.at(x + s * (w * 0.5 + 1.4), -(m + wob(1.2))); k.rock(0, w * 1.3, 1.8 + rand() * 1.8, w * 1.1); }
    if (o.dry && rand() < 0.8) k.b.at(x - s * 0.5, -(m + w * 0.5)).plant("twigs", pick([0xf0e4d8, 0xd8ccc4]), 0, 0, 1.5, 1.3, rand() * 3, 2, 0.3);
    return w * 0.72;
  },
  slabs(k, x, m, s, o, turn) {
    const h = 1.9 + rand() * 0.5, l = 2.6;
    k.b.at(x - sin(turn) * l * 0.5, -(m + (l / 2) * cos(turn)), turn + wob(0.05)).shade(0.4, l, 0.5).box("concrete", pick([0xb8b8b0, 0xa8aaa4, 0xc4c0b4]), 0, 0, 0, 0.16, h, l - 0.05, 0, 0, wob(0.05));
    if (rand() < 0.3) k.put(pick(["tires", "barrel", "crates"]), x - s * 0.6, m + 1.2, rand() * 6);
    if (rand() < 0.4) k.bush(x - s * 0.3, m + 0.8, { tone: "olive", k: 0.7 + rand() * 0.4 });
    return l;
  },
  // The steel rail of a motorway. Now and then a car has not made it.
  rails(k, x, m, s, o, turn) {
    if (rand() < 0.09) { k.put("car", x + s * 0.4 - sin(turn) * 2.2, m + 2.2, turn + wob(0.9), { burnt: rand() < 0.3, flat: true, hood: rand() < 0.4, open: rand() < 0.4 }); return 4.7; }
    const l = 3.2, low = rand() < 0.1 ? 0.24 : 0;
    k.b.at(x - sin(turn) * l * 0.5, -(m + (l / 2) * cos(turn)), turn).shade(0.4, l, 0.4);
    for (const z of [-1.1, 1.1]) k.b.rod("*metal", 0x9aa6aa, s * 0.1, 0, z, s * (0.1 + low), 0.8, z, 0.055, 5);
    for (const [y, h] of [[0.44, 0.12], [0.66, 0.12]]) k.b.box("*metal", 0xb8c0c2, s * low * 0.6, y - low * 0.4, 0, 0.07, h, l + 0.04, 0, 0, wob(0.05));
    k.b.box("*metal", 0x8a9498, s * (0.03 + low * 0.6), 0.52 - low * 0.4, 0, 0.05, 0.16, l + 0.04);
    if (rand() < 0.22) k.bush(x + s * 0.9, m + 1.4, { tone: pick(["olive", "gold"]), k: 0.6 + rand() * 0.4 });
    if (rand() < 0.12) k.put(pick(["tires", "cone", "barrel"]), x - s * 0.8, m + 1.2, rand() * 6);
    return l;
  },
  blocks(k, x, m, s, o, turn) {
    if (rand() < 0.2) { k.put("car", x + s * 0.7 - sin(turn) * 2.2, m + 2.2, turn + wob(0.5), { burnt: rand() < 0.4, bare: rand() < 0.4, flat: true }); return 4.7; }
    k.b.at(x - sin(turn), -(m + cos(turn)), turn + wob(0.08));
    k.b.shade(0.5, 2, 0.5).loft("concrete", pick([0xc0c0b8, 0xb0b2ac, 0xccc8bc]), [[-0.3, 0], [0.3, 0], [0.12, 0.42], [0.09, 0.95], [-0.09, 0.95], [-0.12, 0.42]].reduce((r, [u, y]) => (r[0].push([u, y, -0.98]), r[1].push([u, y, 0.98]), r), [[], []]), { crease: 0.9 });
    if (rand() < 0.25) k.bush(x + s * 0.8, m + 1, { tone: "dark", k: 0.8 + rand() * 0.4 });
    return 2.02;
  },
};
export function edges(k) {
  const { b, road } = k;
  b.raw = true;
  reseed(907);
  for (const [from, to, kind, o = {}] of EDGES[road.id]) for (const s of [-1, 1]) for (let m = from; m < to; ) {
    // Both ends of the field are narrower: the edge runs at an angle there, and around a landmark as well.
    const turn = -Math.atan2(s * (line(road, m + 2) - line(road, m)), 2);
    m += DRAW[kind](k, s * (line(road, m) + wob(0.3)), m, s, o, turn) * cos(turn);
  }
  b.raw = false;
}

// ---------- grass ----------
// The field around him: so many tufts, and each of them appears again in front of him when he has passed it. All of the work
// is done by the graphics card.
const LOOKS = {
  field: { art: ["hay", "wheat", "grass", "meadow"], tones: [0xd8b878, 0xc89a58, 0xe0c890, 0xb0a058, 0xc8a868, 0xa8a05c], tall: 1 },
  wood: { art: ["fern", "grass", "meadow", "hay"], tones: [0xa8b070, 0x8a9a58, 0xb8a868, 0x7f9458, 0xc09a58, 0x98a068], tall: 0.85 },
  // What grows out of the cracks of a road.
  cracks: { art: ["hay", "grass", "hay", "meadow"], tones: [0xa89878, 0x948868, 0xb8a884, 0x868060, 0x9a9070], tall: 0.44 },
  dry: { art: ["hay", "wheat", "hay", "grass"], tones: [0xe8dcb8, 0xd8c8a0, 0xf0e4bc, 0xc8b890, 0xe0d0a8, 0xd0c0a0], tall: 0.75 },
};
export const TURF = { bor: [LOOKS.field, LOOKS.wood, 150, 215], farm: [LOOKS.field, LOOKS.field, 1e4, 1e4], quarry: [LOOKS.dry, LOOKS.dry, 1e4, 1e4], depot: [LOOKS.wood, LOOKS.field, 180, 260], hospital: [LOOKS.field, LOOKS.wood, 200, 300], town: [LOOKS.wood, LOOKS.field, 1e4, 1e4], bunker: [LOOKS.dry, LOOKS.wood, 1e4, 1e4], city: [LOOKS.cracks, LOOKS.cracks, 1e4, 1e4], air: [LOOKS.field, LOOKS.field, 1e4, 1e4], oak: [LOOKS.wood, LOOKS.wood, 1e4, 1e4], deep: [LOOKS.dry, LOOKS.dry, 1e4, 1e4], black: [LOOKS.wood, LOOKS.wood, 1e4, 1e4] };
// deep: how far ahead it reaches.
// tar: half as wide as the tarmac is: only in its cracks something grows, and little.
export function turf(road, { mild = false, back = false, deep = 38, tar = 0 } = {}) {
  const CELL = [40, Math.round(deep)], N = Math.round((mild ? 16 : 30) * deep), g = new T.InstancedBufferGeometry(), pos = [], uv = [], idx = [];
  for (const a of [0, P / 2]) { const i = pos.length / 3; for (const [u, v] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { pos.push(u * cos(a), v, u * sin(a)); uv.push(u + 0.5, v); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.instanceCount = N;
  const spot = new Float32Array(N * 4), size = new Float32Array(N * 4), art = new Float32Array(N * 4), c = new T.Color(), [A, B, from, to] = TURF[road.id], hue = new Float32Array(N * 3), hue2 = new Float32Array(N * 3), art2 = new Float32Array(N * 4);
  const rect = (name) => { const r = decor.rects[name]; return [r[0] / decor.w, 1 - (r[1] + r[3]) / decor.h, (r[0] + r[2]) / decor.w, 1 - r[1] / decor.h]; };
  for (let i = 0; i < N; i++) {
    spot.set([rand() * CELL[0], rand() * CELL[1], rand() * 3.14, rand()], i * 4);
    const h = 0.42 + rand() * 0.46;
    size.set([h * (1.15 + rand() * 0.5), h, 0.4 + rand() * 0.6, rand()], i * 4);
    art.set(rect(pick(A.art)), i * 4); art2.set(rect(pick(B.art)), i * 4);
    c.setHex(pick(A.tones)).multiplyScalar(0.82 + rand() * 0.3).toArray(hue, i * 3); c.setHex(pick(B.tones)).multiplyScalar(0.82 + rand() * 0.3).toArray(hue2, i * 3);
  }
  for (const [n, a, k] of [["spot", spot, 4], ["size", size, 4], ["art", art, 4], ["art2", art2, 4], ["hue", hue, 3], ["hue2", hue2, 3]]) g.setAttribute(n, new T.InstancedBufferAttribute(a, k));
  const m = new T.ShaderMaterial({
    side: T.DoubleSide, fog: true,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), decorMap: U.decorMap, wind: U.wind, eye: { value: new T.Vector3() }, turn: { value: new T.Vector4(from, to, A.tall, B.tall) }, wheel: { value: new T.Vector2(1e4, 1e4) } },
    vertexShader: `attribute vec4 spot, size, art, art2; attribute vec3 hue, hue2; uniform vec3 eye; uniform float wind; uniform vec4 turn; uniform vec2 wheel; varying vec2 vU; varying vec3 vC;
      #include <fog_pars_vertex>
      void main() {
        const vec2 cell = vec2(${CELL[0]}., ${CELL[1]}.);
        vec2 low = vec2(eye.x - cell.x * .5, eye.y - cell.y + 1.5), p = low + mod(spot.xy - low, cell);
        // A little more of the wood with every step, one tuft after the other. eye.z: metres from the near end.
        float m = eye.z - (p.y - eye.y), other = step(spot.w, smoothstep(turn.x, turn.y, m)), h = size.y * mix(turn.z, turn.w, other);
        // Hardly anything grows where the wheels go, and nothing right before his eyes.
        float lane = smoothstep(.5, 1.9, abs(p.x)), close = smoothstep(.1, 1.5, eye.y - p.y);
        ${tar ? `lane = 1.; h *= mix(step(.94, fract(spot.w * 17.)) * .4, 1., smoothstep(${tar.toFixed(1)}, ${(tar + 1.6).toFixed(1)}, abs(p.x)));` : ""}
        h *= (.3 + .7 * lane) * close * (.25 + .75 * smoothstep(.2, .75, distance(p, wheel)));
        float s = sin(spot.z), o = cos(spot.z), sway = size.z * position.y * .13 * (sin(wind * 1.6 + p.x * .6 + p.y * .35) + .5 * sin(wind * 3.7 + p.y * 1.3));
        vec3 at = vec3(p.x + (position.x * o + position.z * s) * size.x * (.35 + .65 * lane) + sway, position.y * h, p.y - position.x * s + position.z * o);
        vec4 r = mix(art, art2, other);
        vU = mix(r.xy, r.zw, vec2(size.w < .5 ? uv.x : 1. - uv.x, uv.y));
        vC = mix(hue, hue2, other) * mix(.42, 1., position.y);
        vec4 mvPosition = viewMatrix * vec4(at, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D decorMap; varying vec2 vU; varying vec3 vC;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec4 t = texture2D(decorMap, vU);
        if (t.a < .38) discard;
        gl_FragColor = vec4(t.rgb * vC * .92, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  // near: so far behind him the picture begins when he sees himself. Then his wheels press down what they go over.
  return { mesh, move(x, z, metres, near = 0) { m.uniforms.eye.value.set(x, z + near, (back ? road.length - metres : metres) - near); m.uniforms.wheel.value.set(near ? x : 1e4, z); } };
}
