// The hero as a real model: sculpted and painted by our own tools (tools/people), here he puts it on and moves in it. Everything he
// wears is one mesh with bones. The joints are the same as those of human() in models.js, so every movement, every tool in his
// hand, bicycle and motorcycle work with both of them. If his pictures cannot be loaded, human() goes on standing there.
import * as T from "three";
import { ITEMS, LOOKS, RAGS } from "./data.js";

const { abs, acos, atan2, cos, exp, floor, hypot, max, min, PI: P, round, sin, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (u) => { const v = clamp(u); return v * v * (3 - 2 * v); };

// ---------- his bones ----------
// Where every joint is while he stands with his arms down, and on which one it hangs. 0 is the side with x < 0, 1 the other one, as
// in arms and legs of his rig.
const JOINTS = [
  ["hips", -1, 0, 0.92, 0], ["torso", 0, 0, 0.92, 0], ["head", 1, 0, 1.52, 0.015],
  ["up0", 1, -0.212, 1.355, 0], ["low0", 3, -0.212, 1.085, 0], ["hand0", 4, -0.212, 0.815, 0.01],
  ["up1", 1, 0.212, 1.355, 0], ["low1", 6, 0.212, 1.085, 0], ["hand1", 7, 0.212, 0.815, 0.01],
  ["thigh0", 0, -0.095, 0.89, 0], ["shin0", 9, -0.095, 0.46, 0], ["thigh1", 0, 0.095, 0.89, 0], ["shin1", 11, 0.095, 0.46, 0],
  // What he carries on his back hangs on his shoulders and moves a little for itself.
  ["load", 1, 0, 1.38, -0.12],
];
const N = JOINTS.length, HOLD = [0, -0.03, 0.03], SOLE = 0.46;
export const BONES = Object.fromEntries(JOINTS.map(([name], i) => [name, i]));
// A joint that is bent in one corner folds like a hose. So between every two bones stands a third one, turned by half of the angle,
// and what belongs to both of them follows it: elbows and knees keep their volume. half(i): the one between bone i and its parent.
const half = (i) => N - 1 + i, LOOK = 2 * N - 1;
// How much a bent joint swells, for each of them: the point of an elbow, the cap of a knee.
const SWELL = JOINTS.map(([name]) => (/low|shin/.test(name) ? 0.1 : /up|thigh/.test(name) ? 0.05 : 0));
const INVERSE = [...JOINTS.map(([, , x, y, z]) => new T.Matrix4().makeTranslation(-x, -y, -z)), ...JOINTS.slice(1).map(([, , x, y, z]) => new T.Matrix4().makeTranslation(-x, -y, -z)), new T.Matrix4()];

// Whom a corner follows: pairs of bone and share become up to four, with the bones in between. Shares are bytes, together 255.
export function follow(list) {
  const l = list.filter(([, w]) => w > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 3), sum = l.reduce((v, [, w]) => v + w, 0) || 1, out = new Map(), put = (i, w) => w > 0 && out.set(i, (out.get(i) || 0) + w / sum);
  const [a, b] = l, child = b && (JOINTS[a[0]][1] === b[0] ? a : JOINTS[b[0]][1] === a[0] ? b : null);
  if (child) {
    const parent = child === a ? b : a, both = a[1] + b[1], u = child[1] / both;
    put(parent[0], both * max(0, 1 - 2 * u)); put(child[0], both * max(0, 2 * u - 1)); put(half(child[0]), both * (1 - abs(1 - 2 * u)));
    if (l[2]) put(...l[2]);
  } else for (const v of l) put(...v);
  const q = [...out].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([i, w]) => [i, round(w * 255)]);
  if (!q.length) q.push([0, 255]);
  q[0][1] += 255 - q.reduce((v, [, w]) => v + w, 0);
  while (q.length < 4) q.push([0, 0]);
  return q;
}

const turn = new T.Quaternion(), wide = new T.Vector3();
class Frame extends T.Skeleton {
  // look: sixteen numbers that travel with his bones, see SHADER: so one material is enough for him in the yard, for him in the
  // window and, later, for everybody else.
  constructor(bones, look) { super(bones, INVERSE); this.look = look; }
  update() {
    const b = this.bones;
    for (let i = 1; i < N; i++) {
      const own = b[i], q = turn.identity().slerp(own.quaternion, 0.5), s = 1 + SWELL[i] * 2 * hypot(q.x, q.z);
      b[half(i)].matrixWorld.compose(own.position, q, wide.set(s, 1, s)).premultiply(b[JOINTS[i][1]].matrixWorld);
    }
    super.update();
    this.boneMatrices.set(this.look, LOOK * 16);
  }
}

// ---------- his pieces ----------
// kit: everything that can be worn. bodies: the corners of all pieces for him and for her, sent to the graphics chip once; whoever changes
// his clothes only gets another list of corners. pieces: { id, on: when it is worn, corners }.
let kit = null;
// The words that are true of somebody, and whether a piece is worn then: one of its lines has to be true, and all the words of it.
export function words({ body, legs, feet, head, back, weapon }, look) {
  const w = new Set(["always", "sex:" + (look.sex ? "lady" : "man"), look.sex ? "lady" : "man", "hair:" + (look.hair ?? 0), "beard:" + (look.sex ? 0 : look.beard ?? 0), "hold:" + (weapon ? "yes" : "no"), "grip:no"]);
  for (const [slot, o] of Object.entries({ body, legs, feet, head, back })) w.add(slot + ":" + (o?.k || "none"));
  // Some of what he wears brings its own gloves, as soon as there is a pair of them for it.
  const gloves = "hands:gloves", pair = kit.pieces.some((p) => p.on.some((v) => v.includes(gloves) && v.every((q) => q === gloves || w.has(q))));
  return w.add(pair ? gloves : "hands:bare");
}
const fits = (on, w) => on.some((v) => v.every((q) => w.has(q)));
// A bag is made so that the thickest armour has room below it. How far it comes nearer when he wears less: until it touches his back.
function near(w, lady) {
  const p = kit.bodies[lady].position.array, end = (list, best) => { let z; for (const o of list) for (const i of o.corners) if (abs(p[i * 3]) < 0.11 && p[i * 3 + 1] > 1.06 && p[i * 3 + 1] < 1.36) z = z === undefined ? p[i * 3 + 2] : best(z, p[i * 3 + 2]); return z; };
  const on = kit.pieces.filter((o) => fits(o.on, w)), back = end(on.filter((o) => !o.bag && !o.strap), min), bag = end(on.filter((o) => o.bag), max);
  return back === undefined || bag === undefined ? 0 : clamp(back - bag + 0.028, -0.03, 0.09);
}

// What was put on once stays ready: the list of corners of every set of pieces, the last ones he wore. All of them share the same
// corners on the graphics chip, so nothing is sent there again but the list.
const kept = new Map(), MOST = 16;
export const sets = () => kept.size;
function wear(w, lady) {
  const list = kit.pieces.filter((p) => fits(p.on, w)), key = lady + ":" + list.map((p) => p.n).join();
  let g = kept.get(key);
  if (g) kept.delete(key);
  else {
    const all = new kit.Corners(list.reduce((n, p) => n + p.corners.length, 0));
    let n = 0;
    for (const p of list) { all.set(p.corners, n); n += p.corners.length; }
    g = new T.BufferGeometry();
    g.attributes = kit.bodies[lady];
    g.setIndex(new T.BufferAttribute(all, 1));
    g.userData.near = near(w, lady);
  }
  kept.set(key, g);
  if (kept.size > MOST) {
    // The one he wore longest ago leaves the graphics chip, but not the corners it shares with the others. Should somebody still
    // wear it, its list is sent there again by itself.
    const [old, o] = kept.entries().next().value;
    kept.delete(old);
    o.attributes = {}; o.dispose(); o.attributes = kit.bodies[+old[0]];
  }
  return g;
}

// ---------- torn clothes ----------
// Claws go through cloth and leave the shirt or his skin between dark edges, what is hard gets cracks. They are drawn once, as the
// distance to the nearest edge, on a paper with a strip for every part of him: around his trunk, his arms and his legs, and from above
// for his head and his shoes. The threads at the edges come from the shader, so they are fine from near as well.
const STRIPS = { trunk: [0.82, 1.5, 0.165], arm0: [0.84, 1.46, 0.062], arm1: [0.84, 1.46, 0.062], leg0: [0.06, 0.94, 0.078], leg1: [0.06, 0.94, 0.078], head: [-0.17, 0.17, 0], foot: [-0.12, 0.24, 0] };
const ROW = 128, LINE = 256, FAR = 0.032, TILES = Object.keys(STRIPS);
// Where the claws went: from which side (0 is in front, +1.57 on the side of +x), how high, how long and how steep in metres, how many
// of them side by side, how wide. For head and shoes: to the side, forward, length, turn.
const CLAWS = {
  trunk: [[0.62, 1.25, 0.25, -0.07, 3, 0.017], [P - 0.55, 1.3, 0.27, 0.1, 3, 0.018], [-0.95, 1.04, 0.16, 0.05, 2, 0.014], [P + 0.75, 1.06, 0.17, -0.06, 2, 0.014], [-0.6, 1.38, 0.12, -0.03, 2, 0.012]],
  arm0: [[-1.5, 1.3, 0.13, 0.05, 3, 0.012], [-0.9, 0.97, 0.1, -0.03, 2, 0.011]], arm1: [[1.35, 1.22, 0.13, -0.05, 3, 0.012], [2.3, 1.36, 0.1, 0.03, 2, 0.011]],
  leg0: [[-0.45, 0.7, 0.19, -0.05, 3, 0.014], [0.05, 0.46, 0.13, 0.02, 2, 0.015], [P - 0.3, 0.33, 0.15, 0.05, 2, 0.012], [-1.2, 0.24, 0.12, -0.04, 2, 0.011]], leg1: [[0.75, 0.64, 0.17, 0.07, 2, 0.014], [P + 0.4, 0.74, 0.19, -0.05, 3, 0.014], [0.2, 0.2, 0.14, -0.05, 2, 0.012]],
  head: [[-0.03, 0.02, 0.15, 0.6, 3, 0.0085]], foot: [[0.004, 0.142, 0.085, 0.12, 1, 0.012], [-0.012, 0.085, 0.07, 0.7, 2, 0.0055]],
};
const CRACKS = {
  trunk: [[0.45, 1.36, 0.2], [-0.7, 1.24, 0.17], [P - 0.4, 1.38, 0.22], [P + 0.7, 1.2, 0.18], [1.5, 1.12, 0.12]], arm0: [[-1.4, 1.36, 0.12]], arm1: [[1.6, 1.34, 0.12], [1.2, 0.98, 0.1]],
  leg0: [[0, 0.5, 0.09]], leg1: [[0.2, 0.46, 0.08]], head: [[0.02, 0.09, 0.15], [-0.05, -0.02, 0.13]], foot: [],
};
let paper = null;
// Pure arithmetic without a canvas: a few milliseconds, once. Red: from the claws, green: from the cracks, blue: grain.
export function tears() {
  if (paper) return paper;
  const rows = ROW * TILES.length, d = new Uint8Array(LINE * rows * 4).fill(255);
  let seed = 7;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  TILES.forEach((name, tile) => {
    const [low, high, r] = STRIPS[name], tall = (high - low) / ROW, broad = r ? (2 * P * r) / LINE : (high - low) / LINE;
    // One line from point to point, its half width at every place of it. Only what is near is touched.
    const line = (channel, pts, width) => {
      const X = (v) => (r ? (v / (2 * P * r) + 0.5) * LINE : (v - low) / broad), Y = (v) => (v - low) / tall, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), m = FAR + 0.012, parts = pts.length - 1;
      for (let j = max(0, floor(Y(min(...ys) - m))); j < min(ROW, Y(max(...ys) + m)); j++) for (let i = floor(X(min(...xs) - m)); i < X(max(...xs) + m); i++) {
        if (!r && (i < 0 || i >= LINE)) continue;
        const x = r ? ((i + 0.5) / LINE - 0.5) * 2 * P * r : low + (i + 0.5) * broad, y = low + (j + 0.5) * tall;
        let best = 9;
        for (let k = 0; k < parts; k++) { const [ax, ay] = pts[k], bx = pts[k + 1][0] - ax, by = pts[k + 1][1] - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by)), at = hypot(x - ax - bx * t, y - ay - by * t) - width((k + t) / parts); if (at < best) best = at; }
        const o = ((tile * ROW + j) * LINE + ((i % LINE) + LINE) % LINE) * 4 + channel, v = clamp(0.5 + best / FAR / 2) * 255;
        if (v < d[o]) d[o] = v;
      }
    };
    for (const [a, y, long, rise, n, wide] of CLAWS[name]) for (let k = 0; k < n; k++) {
      const gap = wide * 2.9, off = k - (n - 1) / 2, l = long * (n > 2 && k !== 1 ? 0.78 : 1), c = r ? cos(0) : cos(rise), s = r ? 0 : sin(rise), sway = (dice() - 0.5) * 0.012, x0 = (r ? a * r : a) + (r ? off * 0.012 : -s * off * gap), y0 = y - (r ? off * gap : 0) + (r ? 0 : c * off * gap), pts = [];
      for (let q = 0; q <= 6; q++) { const u = q / 6 - 0.5, bow = sway * (1 - 4 * u * u) + (dice() - 0.5) * 0.004; pts.push(r ? [x0 + u * l, y0 + u * rise * (l / long) + bow] : [x0 + u * l * c - bow * s, y0 + u * l * s + bow * c]); }
      line(0, pts, (t) => wide * sin(P * (0.04 + 0.92 * t)) ** 0.7);
    }
    for (const [a, y, long] of CRACKS[name]) {
      let x0 = r ? a * r : a, y0 = y, dir = -P / 2 + (dice() - 0.5) * 0.8; const pts = [[x0, y0]], thin = (w) => (t) => w * (1 - 0.8 * t);
      for (let q = 0; q < 6; q++) { dir += (q % 2 ? 1 : -1) * (0.5 + dice() * 0.5); x0 += (cos(dir) * long) / 5; y0 += (sin(dir) * long) / 5; pts.push([x0, y0]); if (q === 1 || q === 3) line(1, [[x0, y0], [x0 + cos(dir + 1) * long * 0.16, y0 + sin(dir + 1) * long * 0.16], [x0 + cos(dir + 0.4) * long * 0.32, y0 + sin(dir + 0.7) * long * 0.3]], thin(0.004)); }
      line(1, pts, thin(0.0064));
    }
  });
  for (let i = 0; i < LINE * rows; i++) d[i * 4 + 2] = dice() * 255;
  paper = new T.DataTexture(d, LINE, rows, T.RGBAFormat);
  Object.assign(paper, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, needsUpdate: true });
  return paper;
}
// What a worn down thing shows, by slot: 1 claws through cloth and leather, 2 cracks in what is hard.
const HARD = ["armor", "titanarmor", "helmet", "visor"];
// What is below: his shirt, the kevlar of a vest, the wadding of the suit.
const SHIRT = 0xcfc6ae, BELOW = { vest: 0xb59a4e, suit: 0xd8cda6 };
export const tornBy = (gear) => Object.fromEntries(["body", "legs", "feet", "head"].map((slot) => { const o = gear[slot], wear = ITEMS[o?.k]?.wear; return [slot, wear && o.w < wear * RAGS ? (HARD.includes(o.k) ? 2 : 1) : 0]; }));

// ---------- the material ----------
// One for everybody. What makes somebody himself comes with his bones, in the place of one more matrix: the colours of his skin, his
// hair and what is below his jacket, and how torn everything is. mark: with every corner, 1 skin, 2 hair or 3 something hard on soft
// cloth, then the part of him it belongs to (1 trunk, 2 arm, 3 leg, 4 shoe, 5 head), nothing for what cannot be torn.
const VERTEX = [["#include <common>", `#include <common>
  attribute vec2 mark;
  varying vec3 vDye, vUnder, vRest;
  varying vec2 vTorn;`],
["#include <skinbase_vertex>", `#include <skinbase_vertex>
  {
    mat4 own = getBoneMatrix(${LOOK}.);
    vDye = mark.x > 3.5 ? mix(own[0].rgb, own[1].rgb, .38) : mark.x < .5 || mark.x > 2.5 ? vec3(1.) : mark.x < 1.5 ? own[0].rgb : own[1].rgb;
    vTorn = vec2(mark.y, mark.y < .5 ? 0. : mark.y < 2.5 ? own[0].a : mark.y < 3.5 ? own[1].a : mark.y < 4.5 ? own[2].a : own[3].a);
    if (mark.x > 2.5 && mark.x < 3.5) vTorn.y = min(vTorn.y * 2., 2.);
    vUnder = mark.y > 4.5 ? own[1].rgb * .5 : mark.y > 3.5 ? vec3(.012, .009, .007) : mark.y > 2.5 || (mark.y > 1.5 && position.y < 1.06 && own[3].r < .5) ? own[0].rgb * .8 : own[2].rgb;
    vRest = position;
  }`]];
const FRAGMENT = [["#include <common>", `#include <common>
  uniform sampler2D tears;
  varying vec3 vDye, vUnder, vRest;
  varying vec2 vTorn;
  float gash = 0., gashed = 0., lip = 0.;
  // How far from the edge of a claw or a crack this place is, in metres, less than nothing inside of it.
  float edgeOf(vec2 torn) {
    float k = torn.x, s = vRest.x < 0. ? 0. : 1., row = k < 1.5 ? 0. : k < 2.5 ? 1. + s : k < 3.5 ? 3. + s : k < 4.5 ? 6. : 5.;
    vec2 q = vRest.xz - (k < 1.5 ? vec2(0.) : k < 2.5 ? vec2(s * .424 - .212, 0.) : k < 4.5 ? vec2(s * .19 - .095, 0.) : vec2(0., .01)), at, dx, dy;
    if (k > 3.5) { vec2 far = k < 4.5 ? vec2(-.12, .36) : vec2(-.17, .34); if (k < 4.5) q.x *= s * 2. - 1.; at = (q - far.x) / far.y; dx = dFdx(at); dy = dFdy(at); }
    else {
      vec2 far = k < 1.5 ? vec2(.82, .68) : k < 2.5 ? vec2(.84, .62) : vec2(.06, .88);
      if (k < 1.5) q.y *= 1.4;
      // The seam of the angle is behind him: its slope comes from the place itself, or a line would run down his back.
      float l = max(dot(q, q), 1e-5) * 6.28318; vec2 qx = dFdx(q), qy = dFdy(q);
      at = vec2(atan(q.x, q.y) / 6.28318 + .5, (vRest.y - far.x) / far.y);
      dx = vec2((qx.x * q.y - q.x * qx.y) / l, dFdx(at.y)); dy = vec2((qy.x * q.y - q.x * qy.y) / l, dFdy(at.y));
    }
    vec2 k7 = vec2(1., 1. / ${TILES.length}.);
    at.y = (row + clamp(at.y, .02, .98)) * k7.y;
    vec4 t = textureGrad(tears, at, dx * k7, dy * k7);
    float grain = texture2D(tears, vRest.xy * 1.9 + vRest.z * 1.3).b - .5;
    return torn.y > 1.5 ? (t.g - .5) * .064 - .0016 + grain * .0022 : (t.r - .5) * .064 + grain * .0052;
  }`],
["#include <map_fragment>", `#include <map_fragment>
  diffuseColor.rgb *= vDye * 1.06;
  if (vTorn.y > .5) {
    gash = edgeOf(vTorn);
    float soft = fwidth(gash) * .7 + .0004, hard = step(1.5, vTorn.y);
    gashed = smoothstep(soft, -soft, gash);
    lip = exp(-pow(max(gash, 0.) / mix(.0045, .0032, hard), 2.)) * (1. - gashed);
    // Dark where it goes down, what is below it in the middle, pale threads on the edge.
    vec3 below = hard > .5 ? vec3(.006, .007, .008) : vUnder * mix(.12, 1., smoothstep(-.0015, -.0095, gash));
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(.42, 1., smoothstep(.0, .009, gash)), diffuseColor.rgb * 1.5 + .035, lip * .55);
    diffuseColor.rgb = mix(diffuseColor.rgb, below, gashed);
  }`],
["#include <normal_fragment_maps>", `
  if (vTorn.y > .5) {
    // The edges stand up a little.
    float high = smoothstep(-.004, .002, gash) * .0016 + lip * .0012;
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx);
    float det = dot(sx, a);
    normal = normalize(abs(det) * normal - sign(det) * (dFdx(high) * a + dFdy(high) * b) * 1.6);
    roughnessFactor = mix(roughnessFactor, .95, gashed);
  }`],
["#include <lights_fragment_end>", `#include <lights_fragment_end>
  #if NUM_HEMI_LIGHTS > 0
  // The side away from the lamp is warm and never quite dark.
  reflectedLight.indirectDiffuse *= vec3(1.16, 1.06, .98);
  #endif`]];
let cloth = null;
function fabric() {
  if (cloth) return cloth;
  cloth = new T.MeshStandardMaterial({ map: kit.sheet, roughness: 0.84 });
  cloth.onBeforeCompile = (sh) => {
    sh.uniforms.tears = { value: tears() };
    for (const [what, by] of VERTEX) sh.vertexShader = sh.vertexShader.replace(what, by);
    for (const [what, by] of FRAGMENT) sh.fragmentShader = sh.fragmentShader.replace(what, by);
  };
  cloth.customProgramCacheKey = () => "people";
  return cloth;
}
// A shadow of his own, see BONES in models.js.
const SHADE = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });

// ---------- himself ----------
const tone = new T.Color();
// The rig of a hero with these things on: the same one as human() gives, { g, hips, torso, head, arms, legs, hold }. Nothing when his
// pictures are not there, or one of his things has not been sculpted yet.
export function person(gear, look) {
  if (!there()) return null;
  const w = words(gear, look);
  for (const slot of ["body", "legs", "feet", "head", "back"]) if (gear[slot] && !kit.known.has(slot + ":" + gear[slot].k)) return null;
  const g = new T.Group(), bones = JOINTS.map(([name], i) => { const [, on, x, y, z] = JOINTS[i], [, , a, b, c] = JOINTS[on] || [0, 0, 0, 0, 0], o = new T.Bone(); o.name = name; o.position.set(x - a, y - b, z - c); return o; });
  JOINTS.forEach(([, on], i) => (on < 0 ? g : bones[on]).add(bones[i]));
  const torn = tornBy(gear), own = new Float32Array(16);
  tone.setHex(LOOKS.skin[look.skin] ?? LOOKS.skin[0]).toArray(own, 0); own[3] = torn.body;
  tone.setHex(LOOKS.tone[look.tone] ?? LOOKS.tone[0]).toArray(own, 4); own[7] = torn.legs;
  tone.setHex(BELOW[gear.body?.k] ?? SHIRT).toArray(own, 8); own[12] = gear.body?.k === "suit" ? 1 : 0; own[11] = torn.feet;
  own[15] = torn.head;
  const mesh = new T.SkinnedMesh(wear(w, look.sex ? 1 : 0), fabric());
  // The bones in between hang on nothing: they are worked out just before he is drawn, see Frame.
  mesh.bind(new Frame([...bones, ...Array.from({ length: N }, () => { const o = new T.Bone(); o.matrixAutoUpdate = false; return o; })], own), new T.Matrix4());
  Object.assign(mesh, { castShadow: true, receiveShadow: true, frustumCulled: false, customDepthMaterial: SHADE });
  mesh.userData.shared = true;
  g.add(mesh);
  // His hands close around whatever they hold and open again: only another list of corners. The left one is the one with his tool.
  let closed = "";
  const fists = (left, right) => {
    const now = (left ? "yes" : "no") + (right ? "yes" : "no");
    if (now === closed) return;
    closed = now;
    for (const v of ["hold:yes", "hold:no", "grip:yes", "grip:no"]) w.delete(v);
    mesh.geometry = wear(w.add("hold:" + (left ? "yes" : "no")).add("grip:" + (right ? "yes" : "no")), look.sex ? 1 : 0);
  };
  const hold = new T.Group(), of = (name) => bones[BONES[name]];
  hold.userData.joint = true;
  hold.position.set(...HOLD);
  of("hand1").add(hold);
  // First around the arm, then the wrist, see clasp().
  for (const i of [0, 1]) of("hand" + i).rotation.order = "YXZ";
  of("load").position.z += mesh.geometry.userData.near;
  return { g, hips: of("hips"), torso: of("torso"), head: of("head"), arms: [0, 1].map((i) => ({ up: of("up" + i), low: of("low" + i), hand: of("hand" + i) })), legs: [0, 1].map((i) => ({ up: of("thigh" + i), low: of("shin" + i) })), hold, load: of("load"), fine: mesh, fists };
}

// ---------- how he stands ----------
const THIGH = 0.43, mixed = (o, axis, v, k) => { o[axis] += (v - o[axis]) * k; };
// What he carries on his back is a little late: it goes up when he goes down, and the faster he runs the more. phase, move: as in pose().
export function jolt(r, phase, move) {
  r.load.position.y = 0.46 - abs(cos(phase)) * 0.016 * move;
  r.load.rotation.set(0.05 * move * (0.4 + abs(cos(phase))), 0, sin(phase) * 0.03 * move);
}
// At ease: his weight on one leg, the other knee loose, his shoulders hanging the other way, breathing. After a while he shifts to the
// other leg, and his feet stay where they are. Call it after pose(), in every frame and also with k at 0: what pose() does not touch
// goes back to where it belongs. k: how much of it, t: the clock, tool: what he holds: it lies on his shoulder, a long one stands upright.
// taken: somebody else moves his arms. gaze: where whoever looks at him stands, as an angle to the side; then he looks there now and then.
const LONG = ["spear", "fork"];
export function stand(r, t, k = 1, { tool = "", taken = false, gaze = null } = {}) {
  // From one leg to the other: long on each of them, quickly over. lazy: 1 on the side of +x.
  const lazy = ease(0.5 + sin(t * 0.21 + 1.1) * 3.2) * 2 - 1, breath = sin(t * 1.7), tilt = 0.052 * lazy, hx = 0.034 * lazy, feet = [[-0.128, 0.05], [0.112, -0.012]];
  const onto = (i) => { const s = i ? 1 : -1, c = cos(tilt), n = sin(tilt), x = feet[i][0] - hx, z = feet[i][1]; return { s, x: (h) => x * c - h * n - s * 0.095, y: (h) => -x * n - h * c + 0.03, z }; };
  // The leg he stands on is nearly straight, that decides how high his hips are.
  const on = onto(lazy > 0 ? 1 : 0), high = sqrt(max(0.1, 0.8865 ** 2 - on.x(0.9) ** 2 - on.z ** 2)) + 0.03 - 0.095 * abs(sin(tilt)) + breath * 0.0012;
  r.hips.position.x = hx * k;
  r.hips.rotation.z = tilt * k;
  mixed(r.hips.position, "y", high, k);
  r.legs.forEach((leg, i) => {
    const f = onto(i), x = f.x(high), y = f.y(high), v = acos(clamp((x * x + y * y + f.z * f.z - THIGH * THIGH - SOLE * SOLE) / (2 * THIGH * SOLE), -1, 1)), out = f.s * (i ? 0.2 : 0.3), l = THIGH + SOLE * cos(v), back = SOLE * sin(v), side = Math.asin(clamp((x + back * sin(out)) / (l * cos(out)), -1, 1));
    mixed(leg.up.rotation, "x", atan2(f.z, y) - atan2(-l * sin(side) * sin(out) - back * cos(out), -l * cos(side)), k);
    leg.up.rotation.y = out * k;
    mixed(leg.up.rotation, "z", side, k);
    mixed(leg.low.rotation, "x", v, k);
  });
  mixed(r.torso.rotation, "x", 0.015 - breath * 0.012, k);
  mixed(r.torso.rotation, "y", -0.06 * lazy, k);
  r.torso.rotation.z = -tilt * 1.75 * k;
  r.arms.forEach((arm, i) => {
    if (taken) { arm.up.rotation.y = 0; arm.low.rotation.z = 0; arm.hand.rotation.set(0, 0, 0); return; }
    const s = i ? 1 : -1, [x, y, z, low, wrist, side] = !tool || !i ? [i ? 0.06 : 0.01, -0.28, 0.17, -0.34, -0.05, 0] : LONG.includes(tool) ? [-0.12, -0.1, 0.16, -1.02, -0.18, 0] : [-0.2, 0.1, 0.12, -2.05, 0.12, 0.2];
    mixed(arm.up.rotation, "x", x, k);
    arm.up.rotation.y = s * y * k;
    mixed(arm.up.rotation, "z", s * (z + breath * 0.008) + tilt * 0.9, k);
    mixed(arm.low.rotation, "x", low - breath * 0.012, k);
    // The elbow is a little outside of shoulder and hand.
    arm.low.rotation.z = !tool || !i ? -s * 0.16 * k : 0;
    arm.hand.rotation.set(wrist * k, side * k, 0);
  });
  // He looks around, and at whoever stands before him.
  const u = (t * 0.115) % 1, at = gaze === null ? 0 : ease(u / 0.09) * (1 - ease((u - 0.42) / 0.12)), look = (sin(t * 0.37) * 0.34 + sin(t * 0.83 + 2) * 0.12) * (1 - at) + clamp((gaze ?? 0) - r.torso.rotation.y, -0.95, 0.95) * at;
  r.head.rotation.y = look * k;
  mixed(r.head.rotation, "x", (0.05 + sin(t * 0.52) * 0.05) * (1 - at) - 0.02 * at, k);
  r.head.rotation.z = (tilt * 0.7 - look * 0.07) * k;
}

// ---------- what his hands do ----------
// Both of them lie on what he holds: on the shaft when he strikes, on the gun when he aims, on the handlebar when he rides. Everything here
// comes after his usual pose. UP, FIST: from the shoulder to the elbow, from there to the middle of his fist.
const UP = 0.27, FIST = 0.312, X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const V = () => new T.Vector3(), Q = () => new T.Quaternion(), aim = V(), pole = V(), third = V(), down = V(), across = V(), off = V(), goal = V(), spot = V(), line = V(), ahead = V(), basis = new T.Matrix4(), arm1 = Q(), arm0 = Q(), fore = Q(), total = Q(), trunk = Q(), lie = Q(), rolled = Q();
const twoBones = (a, b) => basis.makeBasis(a, b, third.crossVectors(a, b));
// One arm: the middle of its fist comes to a place, and what it holds goes through it along a line, both as his trunk sees them. The elbow
// hangs down and to its side. k: how much of it.
export function clasp(r, i, at, along, k = 1) {
  const s = i ? 1 : -1, { up, low, hand } = r.arms[i];
  let roll = 0, bend = 0, tilt = 0;
  goal.copy(at);
  for (let n = 0; n < 2; n++) {
    aim.copy(goal).sub(up.position);
    const d = clamp(aim.length(), 0.14, UP + FIST - 0.004);
    bend = P - acos(clamp((UP * UP + FIST * FIST - d * d) / (2 * UP * FIST), -1, 1));
    aim.normalize();
    pole.set(s * 0.75, -1, -0.3).addScaledVector(aim, -pole.dot(aim)).normalize();
    arm1.setFromRotationMatrix(twoBones(aim, pole));
    // The same directions as long as the upper arm hangs straight down.
    aim.set(0, -(UP + FIST * cos(bend)), FIST * sin(bend)).normalize();
    pole.set(0, -1, 0).addScaledVector(aim, aim.y).normalize();
    arm1.multiply(arm0.setFromRotationMatrix(twoBones(aim, pole)).invert());
    fore.setFromAxisAngle(X, -bend).premultiply(arm1);
    down.set(0, -1, 0).applyQuaternion(fore);
    const slope = along.dot(down);
    across.copy(along).addScaledVector(down, -slope).normalize();
    roll = atan2(across.dot(off.copy(X).applyQuaternion(fore)), across.dot(off.copy(Z).applyQuaternion(fore)));
    tilt = clamp(Math.asin(clamp(slope, -1, 1)) * 0.6, -0.6, 0.6);
    // His fist is a little in front of the bones of his arm.
    goal.copy(at).sub(off.set(sin(roll / 2) * 0.01 + sin(roll) * 0.026, 0, cos(roll / 2) * 0.01 + cos(roll) * 0.026).applyQuaternion(fore));
  }
  up.quaternion.slerp(arm1, k);
  mixed(low.rotation, "x", -bend, k); mixed(low.rotation, "y", roll / 2, k); mixed(low.rotation, "z", 0, k);
  mixed(hand.rotation, "x", tilt, k); mixed(hand.rotation, "y", roll / 2, k); mixed(hand.rotation, "z", 0, k);
}
// The arm stays where it is, only the fist turns until what it holds goes through it along a line.
function wring(r, i, along) {
  const { up, low, hand } = r.arms[i];
  low.rotation.y = 0;
  fore.copy(up.quaternion).multiply(low.quaternion);
  const slope = along.dot(down.set(0, -1, 0).applyQuaternion(fore)), roll = atan2(along.dot(off.copy(X).applyQuaternion(fore)), along.dot(off.copy(Z).applyQuaternion(fore)));
  low.rotation.y = roll / 2;
  hand.rotation.set(clamp(Math.asin(clamp(slope, -1, 1)) * 0.6, -0.6, 0.6), roll / 2, 0);
}
// His palms lie flat on what he pushes, the fingers upwards.
function flat(r) {
  inward(r);
  for (const i of [0, 1]) { const { up, low, hand } = r.arms[i], s = i ? -1 : 1; total.copy(up.quaternion).multiply(low.quaternion).invert().multiply(trunk); hand.quaternion.copy(total).multiply(lie.setFromRotationMatrix(basis.makeBasis(aim.set(0, 0, s), pole.set(0, -1, 0), third.set(s, 0, 0)))); }
}
// What he holds lies in the world as it should, however his hand is turned. to: how it lies as his trunk sees it.
function point(r, to, k) {
  const { up, low, hand } = r.arms[1], m = r.hold.children.at(-1);
  if (!m) return;
  total.copy(up.quaternion).multiply(low.quaternion).multiply(hand.quaternion).invert().multiply(to).multiply(rolled.copy(m.quaternion).invert());
  r.hold.quaternion.identity().slerp(total, k);
  r.turned = true;
}
// From where he looks to how his trunk sees it.
const inward = (r) => trunk.copy(r.hips.quaternion).multiply(r.torso.quaternion).invert();
const place = (r, v) => v.sub(r.hips.position).applyQuaternion(trunk);
// A handle that belongs to something else, as the world sees both when he stands in the middle of it and looks forward.
export function grip(r, i, at, along, k = 1) { inward(r); clasp(r, i, place(r, spot.fromArray(at)), line.fromArray(along).applyQuaternion(trunk), k); }
// What wants two hands: how far apart they are on the shaft. A long one is thrust.
const BOTH = { axe: 0.19, pick: 0.19, titanpick: 0.2, sledge: 0.21, bat: 0.1, nailbat: 0.1, crowbar: 0.2, spear: 0.4, fork: 0.42 }, SHORT = ["pistol", "zipgun"];
export const both = (tool) => tool in BOTH;
// tool: what is in his left hand. act: how far a blow is, as in pose(). gun: how much he aims, more than 1 when it has just gone off. rides,
// drives, pushes: what his hands lie on. power: a tool with a motor, its grips are found in saw.js.
export function hands(r, { tool = "", act = 0, gun = 0, rides = false, drives = false, pushes = false, power = false } = {}) {
  if (r.turned) { r.hold.quaternion.identity(); r.turned = false; }
  const holds = !!tool, two = act > 0 && both(tool);
  r.fists(!pushes && (holds || rides || drives || act > 0), !pushes && (rides || drives || (holds && (power || two || gun > 0))));
  if (rides) return;
  if (drives) { for (const i of [0, 1]) wring(r, i, across.set(i ? -0.5 : 0.5, 0.8, 0.2).normalize()); return; }
  if (pushes) return flat(r);
  if (power) return;
  if (act > 0) {
    // As in pose(): he winds up, strikes and comes back.
    const v = act < 0.38 ? act / 0.38 : act < 0.56 ? 1 - ((act - 0.38) / 0.18) * 1.75 : -0.75 * (1 - (act - 0.56) / 0.44), u = clamp((1 - v) / 1.75), k = ease(act / 0.14) * (1 - ease((act - 0.8) / 0.2));
    if (!two) { const o = r.arms[0]; mixed(o.up.rotation, "x", 0.12 + 0.4 * v, k); mixed(o.up.rotation, "z", -0.3, k); mixed(o.low.rotation, "x", -0.62, k); return; }
    inward(r);
    if (tool === "spear" || tool === "fork") {
      // Drawn back along his side, then forward through the hand in front.
      const far = act < 0.38 ? 0 : u, l = 1.2 + 0.06 * far;
      spot.set(0.2 - 0.05 * far, l, -0.16 + 0.55 * far); line.set(-0.2 + 0.12 * far, 0.05 - 0.1 * far, 1).normalize();
      lie.setFromUnitVectors(Y, line);
      ahead.copy(spot).addScaledVector(line, BOTH[tool] - 0.3 * far);
    } else {
      // Over his head and down before his feet. The heavy end comes a little later than his hands.
      const a = 0.3 + 1.85 * u, b = -1.35 + 3.2 * u ** 1.25, w = 0.49 - 0.03 * u;
      spot.set(0.07, 1.37 + cos(a) * w, 0.02 + sin(a) * w); lie.setFromAxisAngle(X, b); line.copy(Y).applyQuaternion(lie);
      ahead.copy(spot).addScaledVector(line, BOTH[tool]);
    }
    grab(r, k);
  } else if (gun > 0 && holds) {
    // A long one lies at his shoulder, that side goes back and the other hand carries it in front. A short one is held with both.
    const kick = max(0, gun - 1), short = SHORT.includes(tool), side = short ? 0.3 : 0.78;
    r.torso.rotation.y = side; r.head.rotation.y = -side;
    inward(r);
    spot.set(short ? 0.06 : 0.13, 1.37, (short ? 0.47 : 0.38) - 0.045 * kick); lie.setFromAxisAngle(X, P / 2 - 0.16 * kick);
    if (tool === "minigun") { spot.y = 1.2; }
    ahead.copy(spot).add(short ? off.set(-0.012, -0.062, 0.004) : off.set(-0.01, tool === "minigun" ? 0.17 : -0.02, 0.22));
    line.set(0, 1, 0);
    place(r, spot); place(r, ahead); line.applyQuaternion(trunk); lie.premultiply(trunk);
    clasp(r, 1, spot, line);
    // Below the barrel his palm looks up.
    clasp(r, 0, ahead, short ? line : line.set(0, 0, 1).applyQuaternion(trunk));
    point(r, lie, 1);
  }
}
function grab(r, k) {
  place(r, spot); place(r, ahead); line.applyQuaternion(trunk); lie.premultiply(trunk);
  clasp(r, 1, spot, line, k); clasp(r, 0, ahead, line, k); point(r, lie, k);
}

// Asleep on a sofa: leaning back, his chin on his chest, his hands on his thighs. t: the clock.
export function doze(r, t) {
  const breath = sin(t * 1.1);
  r.fists(false, false);
  r.hips.position.set(0, 0.655, 0); r.hips.rotation.set(0, 0, 0);
  r.torso.rotation.set(-0.3 - breath * 0.014, 0.05, 0.04); r.head.rotation.set(0.5 + breath * 0.02, 0.1, 0.2);
  r.legs.forEach((leg, i) => { leg.up.rotation.set(i ? -1.16 : -1.02, 0, (i ? 1 : -1) * 0.13); leg.low.rotation.set(i ? 1.16 : 0.84, 0, 0); });
  for (const i of [0, 1]) { grip(r, i, [i ? 0.1 : -0.13, 0.735, 0.22], [i ? -0.75 : 0.75, 0, 0.6]); r.arms[i].hand.rotation.x = 0.35; }
}

// ---------- where it all comes from ----------
// Written by tools/people/low.js. people.json tells about every piece when it is worn and where it lies in people.bin, people.webp are the
// colours.
const files = {};
let come;
// Everything has arrived, or something of it never will: only then the game may put him anywhere, or the old one would stand there first.
export const arrived = new Promise((done) => (come = done));
// Sends for everything at once. manager, tex: those of models.js, so it is part of what the game loads before it starts.
export function load(manager, tex) {
  let open = 3;
  const one = () => { if (!--open) come(); }, get = (name, type, file) => new T.FileLoader(manager).setResponseType(type).load(new URL(file, import.meta.url).href, (v) => { files[name] = v; one(); }, undefined, one);
  get("list", "json", "./people.json");
  get("bin", "arraybuffer", "./people.bin");
  files.sheet = tex(new URL("./people.webp", import.meta.url).href, one);
}
// As soon as all of it has come. What is broken is not asked for a second time.
function open() {
  const { list, bin, sheet } = files;
  if (!list || !bin || !sheet?.image) return false;
  delete files.list;
  try { take(list, bin, sheet); } catch { kit = null; }
  return !!kit;
}
export const there = () => !!kit || open();
// As if they had never come, for tests.
export const drop = () => { kit = null; };

// How one joint of the file is called here: there the side with x > 0 comes first and the other one has a minus.
const ours = (name) => BONES[/^(hips|torso|head)$/.test(name) ? name : name.replace("-", "") + (name.endsWith("-") ? 0 : 1)];
const SLOT = { body: 1, legs: 3, feet: 4, head: 5 };
// All pieces become one long list of corners, for him and for her. What has two sides is in the file once: the other one is its mirror.
export function take({ unit, bones, pieces }, buffer, sheet) {
  const total = pieces.reduce((n, p) => n + p.n * (p.sides ? 2 : 1), 0), name = bones.map(ours), pos = [0, 1].map(() => new Float32Array(total * 3)), nor = [0, 1].map(() => new Int8Array(total * 4)), uv = new Uint16Array(total * 2), own = new Uint8Array(total * 4), share = new Uint8Array(total * 4), mark = new Uint8Array(total * 2), known = new Set(), list = [];
  let at = 0;
  for (const p of pieces) {
    let o = p.at;
    const { n } = p, part = (Kind, size) => { const v = new Kind(buffer, o, n * size); o += v.byteLength; return v; }, place = part(Int16Array, 3), place2 = p.lady ? part(Int16Array, 3) : place, uvs = part(Uint16Array, 2), tris = new Uint16Array(buffer, o, p.m);
    o += tris.byteLength;
    const normal = part(Int8Array, 3), normal2 = p.lady ? part(Int8Array, 3) : normal, joints = part(Uint8Array, 3), weights = part(Uint8Array, 3);
    const on = [p.for].flat().map((v) => v.split(/[&+]/)), corners = [], dye = { skin: 1, hair: 2, stubble: 4 }[p.tint] || 0;
    for (const v of on.flat()) known.add(v);
    // Only what is a thing of its own can be torn, not what is seen without it as well.
    const bag = on.every((v) => v.some((q) => q.startsWith("back:"))), strap = bag && p.id.includes("strap");
    const slots = Object.keys(SLOT).filter((slot) => on.every((v) => v.some((q) => q.startsWith(slot + ":") && !q.endsWith(":none")))), slot = dye ? 0 : SLOT[slots[0]] || 0;
    for (const side of p.sides ? [1, -1] : [1]) {
      for (let i = 0; i < n; i++) {
        const c = at + i, who = [];
        [[place, normal], [place2, normal2]].forEach(([a, b], k) => { for (let x = 0; x < 3; x++) { const s = x ? 1 : side; pos[k][c * 3 + x] = (s * a[i * 3 + x]) / unit; nor[k][c * 4 + x] = s * b[i * 3 + x]; } });
        uv[c * 2] = uvs[i * 2]; uv[c * 2 + 1] = uvs[i * 2 + 1];
        for (let j = 0; j < 3; j++) if (weights[i * 3 + j]) { const b = joints[i * 3 + j]; who.push([bag && !strap && b === 1 ? BONES.load : name[side < 0 && b > 2 ? b + 5 : b], weights[i * 3 + j]]); }
        who.sort((a, b) => b[1] - a[1]);
        follow(who).forEach(([b, w], j) => { own[c * 4 + j] = b; share[c * 4 + j] = w; });
        mark[c * 2] = dye || (/knee|buckle|badge|plate/.test(p.id) ? 3 : 0);
        mark[c * 2 + 1] = slot === 1 && /up|low|hand/.test(JOINTS[who[0]?.[0] ?? 0][0]) ? 2 : slot;
      }
      for (let i = 0; i < p.m; i += 3) corners.push(at + tris[i], at + tris[i + (side < 0 ? 2 : 1)], at + tris[i + (side < 0 ? 1 : 2)]);
      at += n;
    }
    list.push({ n: list.length, id: p.id, on, corners, bag: bag && !strap, strap });
  }
  for (const g of kept.values()) g.dispose();
  kept.clear(); cloth?.dispose(); cloth = null;
  const put = (l, size, norm = false) => new T.BufferAttribute(l, size, norm), same = { uv: put(uv, 2, true), skinIndex: put(own, 4), skinWeight: put(share, 4, true), mark: put(mark, 2) };
  kit = { sheet, pieces: list, known, Corners: total > 65535 ? Uint32Array : Uint16Array, bodies: pos.map((l, i) => ({ position: put(l, 3), normal: put(nor[i], 4, true), ...same })) };
}
