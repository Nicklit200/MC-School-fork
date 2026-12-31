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
export function words({ body, legs, feet, head, back }, look) {
  const w = new Set(["always", "sex:" + (look.sex ? "lady" : "man"), look.sex ? "lady" : "man", "hair:" + (look.hair ?? 0), "beard:" + (look.sex ? 0 : look.beard ?? 0)]);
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
const kept = new Map(), MOST = 12;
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
    vDye = mark.x < .5 || mark.x > 2.5 ? vec3(1.) : mark.x < 1.5 ? own[0].rgb : own[1].rgb;
    vTorn = vec2(mark.y, mark.y < .5 ? 0. : mark.y < 2.5 ? own[0].a : mark.y < 3.5 ? own[1].a : mark.y < 4.5 ? own[2].a : own[3].a);
    if (mark.x > 2.5) vTorn.y = min(vTorn.y * 2., 2.);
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
  // Red and green are the relief, blue is how much it shines: cloth not at all, metal most.
  vec4 fine = texture2D(normalMap, vNormalMapUv);
  diffuseColor.rgb *= vDye * 1.14;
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
["#include <roughnessmap_fragment>", "float roughnessFactor = 1. - .75 * fine.b;"], ["#include <metalnessmap_fragment>", "float metalnessFactor = 0.;"],
["#include <normal_fragment_maps>", `
  vec3 mapN = vec3(fine.xy * 2. - 1., 0.);
  mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy)));
  normal = normalize(tbn * mapN);
  if (vTorn.y > .5) {
    // The edges stand up a little, and between them lies something smooth.
    normal = normalize(mix(normal, nonPerturbedNormal, gashed * .8));
    float high = smoothstep(-.004, .002, gash) * .0016 + lip * .0012;
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx);
    float det = dot(sx, a);
    normal = normalize(abs(det) * normal - sign(det) * (dFdx(high) * a + dFdy(high) * b) * 1.6);
    roughnessFactor = mix(roughnessFactor, .95, gashed);
  }`],
["#include <lights_fragment_end>", `#include <lights_fragment_end>
  #if NUM_HEMI_LIGHTS > 0
  {
    // As on the pictures of the things: a thin line of the sky around whatever looks up, what shines mirrors a sky that is not there, and
    // the shadows are warm and never quite dark. All of it is as bright as the sky just is, so nothing glows at night.
    vec3 air = hemisphereLights[0].skyColor, up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), away = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
    float turned = 1. - saturate(dot(geometryNormal, geometryViewDir)), edge = turned * turned * turned, high = smoothstep(-.5, .7, dot(normalize(nonPerturbedNormal), up)), shine = fine.b * (1. - gashed);
    reflectedLight.indirectDiffuse *= mix(vec3(1.42, 1.24, 1.08), vec3(1.16), high);
    reflectedLight.indirectDiffuse += air * edge * (.15 + .85 * high) * (diffuseColor.rgb * .8 + .018) * .85;
    vec3 mirror = mix(hemisphereLights[0].groundColor * .3, air, smoothstep(-.15, .35, away.y)) * (.5 + .9 * smoothstep(.5, .95, away.y));
    reflectedLight.indirectSpecular += mirror * mix(vec3(.05), diffuseColor.rgb * .35 + .03, smoothstep(.7, .95, shine)) * shine * shine * (.3 + edge * .7);
  }
  #endif`]];
let cloth = null;
function fabric() {
  if (cloth) return cloth;
  cloth = new T.MeshStandardMaterial({ map: kit.sheet, normalMap: kit.relief });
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
  const hold = new T.Group(), of = (name) => bones[BONES[name]];
  hold.userData.joint = true;
  hold.position.set(...HOLD);
  of("hand1").add(hold);
  of("load").position.z += mesh.geometry.userData.near;
  return { g, hips: of("hips"), torso: of("torso"), head: of("head"), arms: [0, 1].map((i) => ({ up: of("up" + i), low: of("low" + i), hand: of("hand" + i) })), legs: [0, 1].map((i) => ({ up: of("thigh" + i), low: of("shin" + i) })), hold, load: of("load"), fine: mesh };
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
    if (taken) { arm.up.rotation.y = 0; arm.hand.rotation.set(0, 0, 0); return; }
    const s = i ? 1 : -1, [x, y, z, low, wrist, side] = !tool || !i ? [i ? 0.07 : 0.02, -0.3, 0.085, -0.27, -0.06, 0] : LONG.includes(tool) ? [-0.12, -0.1, 0.16, -1.02, -0.18, 0] : [-0.2, 0.1, 0.12, -2.05, 0.12, 0.2];
    mixed(arm.up.rotation, "x", x, k);
    arm.up.rotation.y = s * y * k;
    mixed(arm.up.rotation, "z", s * (z + breath * 0.008) + tilt * 0.9, k);
    mixed(arm.low.rotation, "x", low - breath * 0.012, k);
    arm.hand.rotation.set(wrist * k, side * k, 0);
  });
  // He looks around, and at whoever stands before him.
  const u = (t * 0.115) % 1, at = gaze === null ? 0 : ease(u / 0.09) * (1 - ease((u - 0.42) / 0.12)), look = (sin(t * 0.37) * 0.34 + sin(t * 0.83 + 2) * 0.12) * (1 - at) + clamp((gaze ?? 0) - r.torso.rotation.y, -0.95, 0.95) * at;
  r.head.rotation.y = look * k;
  mixed(r.head.rotation, "x", (0.05 + sin(t * 0.52) * 0.05) * (1 - at) - 0.02 * at, k);
  r.head.rotation.z = (tilt * 0.7 - look * 0.07) * k;
}

// ---------- where it all comes from ----------
// Written by tools/people. people.json tells about every piece when it is worn and where it lies in people.bin, people.webp are the
// colours, people_n.webp the relief and the shine.
const files = {};
// Sends for everything at once. manager, tex: those of models.js, so the game waits for it together with its other pictures.
export function load(manager, tex) {
  const get = (name, type, url) => new T.FileLoader(manager).setResponseType(type).load(url, (v) => { files[name] = v; }, undefined, () => {});
  get("list", "json", new URL("./people.json", import.meta.url).href);
  get("bin", "arraybuffer", new URL("./people.bin", import.meta.url).href);
  files.sheet = tex(new URL("./people.webp", import.meta.url).href);
  files.relief = tex(new URL("./people_n.webp", import.meta.url).href);
  files.relief.colorSpace = T.NoColorSpace;
}
// As soon as all of it has come. What is broken is not asked for a second time.
function open() {
  const { list, bin, sheet, relief } = files;
  if (!list || !bin || !sheet?.image || !relief?.image) return false;
  delete files.list;
  try { take(list, bin, sheet, relief); } catch { kit = null; }
  return !!kit;
}
export const there = () => !!kit || open();
// As if they had never come, for tests.
export const drop = () => { kit = null; };

// How one joint of the file is called here: there the side with x > 0 comes first and the other one has a minus.
const ours = (name) => BONES[/^(hips|torso|head)$/.test(name) ? name : name.replace("-", "") + (name.endsWith("-") ? 0 : 1)];
const SLOT = { body: 1, legs: 3, feet: 4, head: 5 };
// All pieces become one long list of corners, for him and for her. What has two sides is in the file once: the other one is its mirror.
export function take({ unit, bones, pieces }, buffer, sheet, relief) {
  const total = pieces.reduce((n, p) => n + p.n * (p.sides ? 2 : 1), 0), name = bones.map(ours), pos = [0, 1].map(() => new Float32Array(total * 3)), nor = [0, 1].map(() => new Int8Array(total * 4)), uv = new Uint16Array(total * 2), own = new Uint8Array(total * 4), share = new Uint8Array(total * 4), mark = new Uint8Array(total * 2), known = new Set(), list = [];
  let at = 0;
  for (const p of pieces) {
    let o = p.at;
    const { n } = p, part = (Kind, size) => { const v = new Kind(buffer, o, n * size); o += v.byteLength; return v; }, place = part(Int16Array, 3), place2 = p.lady ? part(Int16Array, 3) : place, uvs = part(Uint16Array, 2), tris = new Uint16Array(buffer, o, p.m);
    o += tris.byteLength;
    const normal = part(Int8Array, 3), normal2 = p.lady ? part(Int8Array, 3) : normal, joints = part(Uint8Array, 3), weights = part(Uint8Array, 3);
    const on = [p.for].flat().map((v) => v.split(/[&+]/)), corners = [], dye = p.tint === "skin" ? 1 : p.tint === "hair" ? 2 : 0;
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
  kit = { sheet, relief, pieces: list, known, Corners: total > 65535 ? Uint32Array : Uint16Array, bodies: pos.map((l, i) => ({ position: put(l, 3), normal: put(nor[i], 4, true), ...same })) };
}
