// The hero as a real model: sculpted and painted by our own tools (tools/people), here he puts it on and moves in it. Everything he
// wears is one mesh with bones. The joints are the same as those of human() in models.js, so every movement, every tool in his
// hand, bicycle and motorcycle work with both of them. If his pictures cannot be loaded, human() goes on standing there.
import * as T from "three";
import { ITEMS, LOOKS, RAGS } from "./data.js";
import { fight } from "./melee.js";
import list from "./people.json";
import { sizeOf } from "./inhand.js";
import { wholeOf } from "./sets.js";
import { bears } from "./gunhold.js";
import { spare } from "./spare.js";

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
export { JOINTS, HOLD, half };
export const BONES = Object.fromEntries(JOINTS.map(([name], i) => [name, i]));
// A joint that is bent in one corner folds like a hose. So between every two bones stands a third one, turned by half of the angle,
// and what belongs to both of them follows it: elbows and knees keep their volume. half(i): the one between bone i and its parent.
const half = (i) => N - 1 + i;
// After them his colours, and then the joints that only some of the dead have, see crowd3d.js.
export const LOOK = 2 * N - 1, MORE = LOOK + 1;
// How much a bent joint swells, for each of them: the point of an elbow, the cap of a knee.
const SWELL = JOINTS.map(([name]) => (/low|shin/.test(name) ? 0.1 : /up|thigh/.test(name) ? 0.05 : 0));
const INVERSE = [...JOINTS.map(([, , x, y, z]) => new T.Matrix4().makeTranslation(-x, -y, -z)), ...JOINTS.slice(1).map(([, , x, y, z]) => new T.Matrix4().makeTranslation(-x, -y, -z)), new T.Matrix4()];

// Whom a corner follows: pairs of bone and share become up to four, with the bones in between. Shares are bytes, together 255.
export function follow(list) {
  const l = list.filter(([, w]) => w > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 3), sum = l.reduce((v, [, w]) => v + w, 0) || 1, out = new Map(), put = (i, w) => w > 0 && out.set(i, (out.get(i) || 0) + w / sum);
  const [a, b] = l, child = b && (JOINTS[a[0]]?.[1] === b[0] ? a : JOINTS[b[0]]?.[1] === a[0] ? b : null);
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
export class Frame extends T.Skeleton {
  // look: sixteen numbers that travel with his bones, see SHADER: so one material is enough for him in the yard, for him in the
  // window and, later, for everybody else.
  constructor(bones, look, inverse = INVERSE) { super(bones, inverse); this.look = look; }
  update() {
    const b = this.bones;
    for (let i = 1; i < N; i++) {
      const own = b[i], q = turn.identity().slerp(own.quaternion, 0.5), s = 1 + SWELL[i] * 2 * hypot(q.x, q.z);
      b[half(i)].matrixWorld.compose(own.position, q, wide.set(s, 1, s)).premultiply(own.parent.matrixWorld);
    }
    super.update();
    this.boneMatrices.set(this.look, LOOK * 16);
  }
}

// ---------- his pieces ----------
// kit: everything that can be worn. bodies: the corners of all pieces for him and for her, sent to the graphics chip once; whoever changes
// his clothes only gets another list of corners. pieces: { id, on: when it is worn, corners }.
let kit = null;
// What covers his mouth and his chin: nobody sees whether he has a beard.
const VEILED = ["hood", "goggles", "mask", "nvhelmet"];
// The words that are true of somebody, and whether a piece is worn then: one of its lines has to be true, and all the words of it.
export function words({ body, legs, feet, head, back, weapon }, look) {
  const w = new Set(["always", "sex:" + (look.sex ? "lady" : "man"), look.sex ? "lady" : "man", "hair:" + (look.hair ?? 0), "beard:" + (look.sex || VEILED.includes(head?.k) ? 0 : look.beard ?? 0), "hold:" + (weapon ? "yes" : "no"), "grip:no"]);
  for (const [slot, o] of Object.entries({ body, legs, feet, head, back })) w.add(slot + ":" + (o?.k || "none"));
  // From head to foot of one kind: then he has its badge on his sleeves.
  const whole = wholeOf({ body, legs, feet, head });
  if (whole) w.add("set:" + whole);
  // Some of what he wears brings its own gloves, as soon as there is a pair of them for it.
  const gloves = "hands:gloves", pair = kit.pieces.some((p) => p.on.some((v) => v.includes(gloves) && v.every((q) => q === gloves || w.has(q))));
  return w.add(pair ? gloves : "hands:bare");
}
export const fits = (on, w) => on.some((v) => v.every((q) => w.has(q)));
// A bag is made so that the thickest armour has room below it. How far it comes nearer when he wears less: until it touches his back.
function near(w, lady) {
  const p = kit.bodies[lady].position.array, end = (list, best) => { let z; for (const o of list) for (const i of o.corners) if (abs(p[i * 3]) < 0.11 && p[i * 3 + 1] > 1.06 && p[i * 3 + 1] < 1.36) z = z === undefined ? p[i * 3 + 2] : best(z, p[i * 3 + 2]); return z; };
  const on = kit.pieces.filter((o) => fits(o.on, w)), back = end(on.filter((o) => !o.bag && !o.strap), min), bag = end(on.filter((o) => o.bag), max);
  return back === undefined || bag === undefined ? 0 : clamp(back - bag + 0.028, -0.03, 0.09);
}

// Two lists of corners in one: what is seen of him, and behind that what his shadow is made of.
export function twofold(g, own, all) { g.setDrawRange(0, own); g.userData.dim = [own, all - own]; }
export const shaded = (mesh) => Object.assign(mesh, { onBeforeShadow: (r, o, c, s, g) => { const q = g.userData.dim; if (q) g.setDrawRange(q[0], q[1]); }, onAfterShadow: (r, o, c, s, g) => { const q = g.userData.dim; if (q) g.setDrawRange(0, q[0]); } });
// What was put on once stays ready: the list of corners of every set of pieces, the last ones he wore. All of them share the same
// corners on the graphics chip, so nothing is sent there again but the list.
// far: with few corners, for the world.
const kept = new Map(), MOST = 16;
export const sets = () => kept.size;
function wear(w, lady, far = false) {
  const list = kit.pieces.filter((p) => fits(p.on, w)), key = lady + (far ? "~:" : ":") + list.map((p) => p.n).join(), take = far ? "few" : "corners";
  let g = kept.get(key);
  if (g) kept.delete(key);
  else {
    const all = new kit.Corners(list.reduce((n, p) => n + p[take].length + (far ? p.dim.length : 0), 0));
    let n = 0, own = 0;
    for (const p of list) { all.set(p[take], n); n += p[take].length; }
    own = n;
    if (far) for (const p of list) { all.set(p.dim, n); n += p.dim.length; }
    g = new T.BufferGeometry();
    if (far) twofold(g, own, n);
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
// Cut out with a knife rather than torn: a few large wedges with straight edges, dark at the edge, his shirt or his skin behind. What is
// hard has cracks of two or three straight pieces. They are drawn once, as the distance to the nearest edge, on a paper with a strip for
// every part of him: around his trunk, his arms and his legs, and from above for his head and his shoes.
const STRIPS = { trunk: [0.82, 1.5, 0.165], arm0: [0.84, 1.46, 0.062], arm1: [0.84, 1.46, 0.062], leg0: [0.06, 0.94, 0.078], leg1: [0.06, 0.94, 0.078], head: [-0.17, 0.17, 0], foot: [-0.12, 0.24, 0] };
const ROW = 128, LINE = 256, FAR = 0.032, TILES = Object.keys(STRIPS);
// Where the cuts are: from which side (0 is in front, +1.57 on the side of +x), how high the middle is, how long, how steep (an angle), how
// wide. For head and shoes: to the side, forward, length, turn, width. The large ones are where one looks at him from above.
const CUTS = {
  trunk: [[0.55, 1.335, 0.3, -0.52, 0.084], [0.5, 1.2, 0.18, -0.52, 0.054], [-0.72, 1.125, 0.2, 0.42, 0.064], [P - 0.42, 1.345, 0.33, 0.48, 0.088], [P - 0.36, 1.2, 0.2, 0.48, 0.058], [P + 0.72, 1.1, 0.19, -0.42, 0.06]],
  arm0: [[-1.35, 1.325, 0.17, 0.66, 0.066], [-0.7, 0.985, 0.14, -0.55, 0.048]], arm1: [[1.8, 1.31, 0.17, 0.66, 0.066], [0.8, 1.0, 0.14, 0.55, 0.048]],
  leg0: [[-0.42, 0.67, 0.23, -0.55, 0.076], [0.1, 0.31, 0.16, 0.45, 0.054], [P - 0.3, 0.6, 0.2, 0.5, 0.064]], leg1: [[0.55, 0.58, 0.2, 0.55, 0.07], [P + 0.4, 0.68, 0.22, -0.5, 0.07], [-0.45, 0.24, 0.14, -0.45, 0.046]],
  head: [[-0.022, 0.012, 0.16, 0.75, 0.046], [0.05, -0.05, 0.09, 0.75, 0.028]], foot: [[0.002, 0.13, 0.09, 0.95, 0.03]],
};
const CRACKS = {
  trunk: [[0.32, 1.42, 0.2, 1], [-0.62, 1.3, 0.16, -1], [P - 0.35, 1.42, 0.22, -1], [P + 0.75, 1.26, 0.17, 1], [1.35, 1.45, 0.12, -1], [-1.35, 1.45, 0.12, 1]], arm0: [[-1.2, 1.4, 0.13, 1], [-1.5, 1.05, 0.1, -1]], arm1: [[1.3, 1.41, 0.13, -1], [1.5, 0.99, 0.1, 1]],
  leg0: [[-0.15, 0.53, 0.09, 1]], leg1: [[0.2, 0.52, 0.09, -1]], head: [[-0.012, 0.115, 0.17, 1], [0.055, -0.01, 0.11, -1]], foot: [],
};
// A wedge that opens towards one end, and a crack, both along a line of the length 1.
const WEDGE = [[-0.5, 0], [0.2, 0.5], [0.5, 0.12], [0.12, -0.5]], CRACK = [[0, 0], [0.24, -0.36], [0.02, -0.6], [0.3, -1]], BRANCH = [[0.24, -0.36], [0.52, -0.5]];
let paper = null;
// Pure arithmetic without a canvas, once. Red: the cuts, green: the cracks.
export function tears() {
  if (paper) return paper;
  const rows = ROW * TILES.length, d = new Uint8Array(LINE * rows * 4).fill(255);
  TILES.forEach((name, tile) => {
    const [low, high, r] = STRIPS[name], tall = (high - low) / ROW, broad = r ? (2 * P * r) / LINE : (high - low) / LINE;
    // Only what is near is touched. far(x, y): how far the edge is, less than nothing inside.
    const draw = (channel, pts, far) => {
      const X = (v) => (r ? (v / (2 * P * r) + 0.5) * LINE : (v - low) / broad), Y = (v) => (v - low) / tall, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), m = FAR + 0.008;
      for (let j = max(0, floor(Y(min(...ys) - m))); j < min(ROW, Y(max(...ys) + m)); j++) for (let i = floor(X(min(...xs) - m)); i < X(max(...xs) + m); i++) {
        if (!r && (i < 0 || i >= LINE)) continue;
        const o = ((tile * ROW + j) * LINE + ((i % LINE) + LINE) % LINE) * 4 + channel, v = clamp(0.5 + far(r ? ((i + 0.5) / LINE - 0.5) * 2 * P * r : low + (i + 0.5) * broad, low + (j + 0.5) * tall) / FAR / 2) * 255;
        if (v < d[o]) d[o] = v;
      }
    };
    let part = 0;
    const near = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], u = x - a[0], v = y - a[1]; part = max(0, min(1, (u * ex + v * ey) / (ex * ex + ey * ey))); return sqrt((u - ex * part) ** 2 + (v - ey * part) ** 2); };
    for (const [a, y0, long, turn, wide] of CUTS[name]) {
      const c = cos(turn), n = sin(turn), x0 = r ? a * r : a, pts = WEDGE.map(([u, v]) => [x0 + u * long * c - v * wide * n, y0 + u * long * n + v * wide * c]);
      draw(0, pts, (x, y) => {
        let best = 9, inside = false;
        pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; best = min(best, near(x, y, p, q)); if (p[1] > y !== q[1] > y && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) inside = !inside; });
        return inside ? -best : best;
      });
    }
    for (const [a, y0, long, side] of CRACKS[name]) for (const [line, w] of [[CRACK, 0.0062], [BRANCH, 0.0046]]) {
      const pts = line.map(([u, v]) => [(r ? a * r : a) + u * side * long, y0 + v * long]);
      // Narrow at its end.
      draw(1, pts, (x, y) => { let best = 9; for (let i = 0; i < pts.length - 1; i++) { const q = near(x, y, pts[i], pts[i + 1]); best = min(best, q - w * (1 - (0.75 * (i + part)) / (pts.length - 1))); } return best; });
    }
  });
  paper = new T.DataTexture(d, LINE, rows, T.RGBAFormat);
  Object.assign(paper, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, needsUpdate: true });
  return paper;
}
// What a worn down thing shows, by slot: 1 claws through cloth and leather, 2 cracks in what is hard.
const HARD = ["armor", "titanarmor", "helmet", "visor", "mask", "platevest", "nvhelmet", "platecarrier"];
// What is below: his shirt, the kevlar of a vest, the wadding of the suit.
const SHIRT = 0xcfc6ae, BELOW = { vest: 0xb59a4e, suit: 0xd8cda6, platecarrier: 0xb59a4e };
export const tornBy = (gear) => Object.fromEntries(["body", "legs", "feet", "head"].map((slot) => { const o = gear[slot], wear = ITEMS[o?.k]?.wear; return [slot, wear && o.w < wear * RAGS ? (HARD.includes(o.k) ? 2 : 1) : 0]; }));

// ---------- the material ----------
// One for everybody. What makes somebody himself comes with his bones, in the place of one more matrix: the colours of his skin, his
// hair and what is below his jacket, and how torn everything is. mark: with every corner, 1 skin, 2 hair or 3 something hard on soft
// cloth, 4 stubble, 5 what glows by itself, then the part of him it belongs to (1 trunk, 2 arm, 3 leg, 4 shoe, 5 head), nothing for what cannot
// be torn.
export const VERTEX = [["#include <common>", `#include <common>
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
export const FRAGMENT = [["#include <common>", `#include <common>
  uniform sampler2D tears;
  varying vec3 vDye, vUnder, vRest;
  varying vec2 vTorn;
  // How far the edge of a cut or a crack is from here, in metres, less than nothing inside of it: and the same for a place a little higher up.
  vec2 edgeOf(vec2 torn) {
    float k = torn.x, s = vRest.x < 0. ? 0. : 1., hard = step(1.5, torn.y), row = k < 1.5 ? 0. : k < 2.5 ? 1. + s : k < 3.5 ? 3. + s : k < 4.5 ? 6. : 5., up = mix(.011, .0045, hard);
    vec2 q = vRest.xz - (k < 1.5 ? vec2(0.) : k < 2.5 ? vec2(s * .424 - .212, 0.) : k < 4.5 ? vec2(s * .19 - .095, 0.) : vec2(0., .01)), at, dx, dy;
    if (k > 3.5) { vec2 far = k < 4.5 ? vec2(-.12, .36) : vec2(-.17, .34); if (k < 4.5) q.x *= s * 2. - 1.; at = (q - far.x) / far.y; dx = dFdx(at); dy = dFdy(at); up *= -.8 / far.y; }
    else {
      vec2 far = k < 1.5 ? vec2(.82, .68) : k < 2.5 ? vec2(.84, .62) : vec2(.06, .88);
      if (k < 1.5) q.y *= 1.4;
      // The seam of the angle is behind him: its slope comes from the place itself, or a line would run down his back.
      float l = max(dot(q, q), 1e-5) * 6.28318; vec2 qx = dFdx(q), qy = dFdy(q);
      at = vec2(atan(q.x, q.y) / 6.28318 + .5, (vRest.y - far.x) / far.y);
      dx = vec2((qx.x * q.y - q.x * qx.y) / l, dFdx(at.y)); dy = vec2((qy.x * q.y - q.x * qy.y) / l, dFdy(at.y));
      up /= far.y;
    }
    vec2 k7 = vec2(1., 1. / ${TILES.length}.), high = vec2(at.x, (row + clamp(at.y + up, .02, .98)) * k7.y);
    at.y = (row + clamp(at.y, .02, .98)) * k7.y;
    vec2 a = textureGrad(tears, at, dx * k7, dy * k7).rg, b = textureGrad(tears, high, dx * k7, dy * k7).rg;
    return (mix(vec2(a.r, b.r), vec2(a.g, b.g), hard) - .5) * .064;
  }`],
["#include <map_fragment>", `#include <map_fragment>
  diffuseColor.rgb *= vDye * 1.06;
  if (vTorn.y > .5) {
    vec2 gash = edgeOf(vTorn), soft = fwidth(gash) * .6 + .0002, inside = smoothstep(soft, -soft, gash);
    // The upper edge throws a shadow on what is behind it, the lower one shows how thick the cloth is.
    vec3 below = vTorn.y > 1.5 ? vec3(.006, .007, .008) : mix(vec3(.011, .008, .006), vUnder, inside.y);
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, diffuseColor.rgb * 1.45 + .012, inside.y), below, inside.x);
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
    // The slits of his mask, the glasses for the night and the sign of a whole set glow in the colour they are painted with.
    sh.vertexShader = sh.vertexShader.replace("varying vec2 vTorn;", "varying vec2 vTorn;\n  varying float vLit;").replace("vRest = position;", "vRest = position;\n    vLit = step(4.5, mark.x);").replace("mark.x > 3.5 ?", "mark.x > 4.5 ? vec3(1.) : mark.x > 3.5 ?");
    sh.fragmentShader = sh.fragmentShader.replace("varying vec2 vTorn;", "varying vec2 vTorn;\n  varying float vLit;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vLit * 1.35;");
  };
  cloth.customProgramCacheKey = () => "people";
  return cloth;
}
// A shadow of his own, see BONES in models.js.
export const SHADE = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });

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
  const far = spare(), mesh = new T.SkinnedMesh(wear(w, look.sex ? 1 : 0, far), fabric());
  // The bones in between hang on nothing: they are worked out just before he is drawn, see Frame.
  mesh.bind(new Frame([...bones, ...Array.from({ length: N }, () => { const o = new T.Bone(); o.matrixAutoUpdate = false; return o; })], own), new T.Matrix4());
  Object.assign(shaded(mesh), { castShadow: true, receiveShadow: true, frustumCulled: false, customDepthMaterial: SHADE });
  mesh.userData.shared = true;
  g.add(mesh);
  // His hands close around whatever they hold and open again: only another list of corners. The left one is the one with his tool.
  let closed = "";
  const fists = (left, right) => {
    const now = (left ? "yes" : "no") + (right ? "yes" : "no");
    if (now === closed) return;
    closed = now;
    for (const v of ["hold:yes", "hold:no", "grip:yes", "grip:no"]) w.delete(v);
    mesh.geometry = wear(w.add("hold:" + (left ? "yes" : "no")).add("grip:" + (right ? "yes" : "no")), look.sex ? 1 : 0, far);
  };
  // He puts his backpack down and takes it up again: another list of corners as well.
  let bare = false;
  const unload = (off) => {
    if (off === bare || !gear.back) return;
    bare = off;
    w.delete("back:" + (off ? gear.back.k : "none"));
    mesh.geometry = wear(w.add("back:" + (off ? "none" : gear.back.k)), look.sex ? 1 : 0, far);
  };
  const hold = new T.Group(), of = (name) => bones[BONES[name]];
  hold.userData.joint = true;
  hold.position.set(...HOLD);
  of("hand1").add(hold);
  // First around the arm, then the wrist, see clasp().
  for (const i of [0, 1]) of("hand" + i).rotation.order = "YXZ";
  of("load").position.z += mesh.geometry.userData.near;
  return { g, hips: of("hips"), torso: of("torso"), head: of("head"), arms: [0, 1].map((i) => ({ up: of("up" + i), low: of("low" + i), hand: of("hand" + i) })), legs: [0, 1].map((i) => ({ up: of("thigh" + i), low: of("shin" + i) })), hold, load: of("load"), fine: mesh, fists, unload };
}

// ---------- a garment for itself ----------
// For the pictures in the bag: only what belongs to this one thing, as it hangs on him with his arms a little away from the body, and nobody
// in it. Where the camera has to look from, by the place where it is worn: tip and turn.
const SEEN = { body: [0.12, -0.46], legs: [0.08, -0.5], feet: [0.42, -0.78], head: [0.2, -0.62], back: [0.2, P - 0.55] };
let shown = null;
export const fabrics = () => (shown ??= new T.MeshStandardMaterial({ map: kit.sheet, roughness: 0.84 }));
// Its corners, three for every facet, as it hangs on him with his arms so far from his body: { pos, nor, at }, or nothing. keep: only those of its
// pieces, by their names, for the table where he sews it.
export function sewn(k, o) {
  const slot = ITEMS[k]?.slot, word = slot + ":" + k;
  if (!SEEN[slot] || !there() || !kit.known.has(word)) return null;
  return cut({ [slot]: { k, w: 1e9 } }, [word], o).cloth;
}
// Several of them on one figure, and that figure by itself, for the dummy in his sewing room: { cloth, body }, each of them as above.
export function figure(gear, o) {
  if (!there()) return null;
  const id = wholeOf(gear);
  return cut(gear, [...Object.values(gear).map((v) => ITEMS[v.k].slot + ":" + v.k), ...(id ? ["set:" + id] : [])], { ...o, body: true });
}
// mine: the words of what is taken.
function cut(alone, mine, { keep, arms = 0.2, body } = {}) {
  const look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 0 }, r = person(alone, look), w = words(alone, look), { position, normal, uv, mark } = kit.bodies[0];
  r.arms.forEach((arm, i) => { arm.up.rotation.z = (i ? 1 : -1) * arms; arm.low.rotation.x = -0.2; });
  r.g.updateMatrixWorld(true);
  r.fine.skeleton.update();
  // Without his gloves, and without what is his own: the neck in the collar, the hair below the hat.
  const here = kit.pieces.filter((p) => fits(p.on, w)), list = here.filter((p) => p.on.some((v) => mine.some((m) => v.includes(m))) && !p.on.some((v) => v.some((q) => q.startsWith("hands:"))) && [0, 3, 5].includes(mark.getX(p.corners[0])) && (!keep || keep(p.id)));
  const p = new T.Vector3(), q = new T.Vector3(), up = new T.Vector3(), take = (list) => {
    const pos = [], nor = [], at = [];
    for (const o of list) for (const i of o.corners) {
      q.fromBufferAttribute(position, i).addScaledVector(up.fromBufferAttribute(normal, i), 0.01);
      r.fine.getVertexPosition(i, p); r.fine.applyBoneTransform(i, q);
      pos.push(p.x, p.y, p.z); q.sub(p).normalize(); nor.push(q.x, q.y, q.z); at.push(uv.getX(i), uv.getY(i));
    }
    return { pos, nor, at };
  }, all = { cloth: take(list), body: body ? take(here.filter((p) => mark.getX(p.corners[0]) === 1)) : null };
  r.fine.skeleton.dispose();
  return all;
}
export function garment(k) {
  const l = sewn(k);
  if (!l) return null;
  const g = new T.BufferGeometry(), put = (name, l, n) => g.setAttribute(name, new T.Float32BufferAttribute(l, n));
  put("position", l.pos, 3); put("normal", l.nor, 3); put("uv", l.at, 2);
  const m = new T.Mesh(g, fabrics()), holder = new T.Group(), [tip, turn] = SEEN[ITEMS[k].slot];
  m.rotation.y = turn; holder.rotation.x = tip; holder.add(m);
  return holder;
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
// goes back to where it belongs. k: how much of it, t: the clock, tool: what he holds: it lies on his shoulder, a long one stands on the
// ground beside him.
// taken: somebody else moves his arms. gaze: where whoever looks at him stands, as an angle to the side; then he looks there now and then.
const LONG = ["spear", "fork"], EDGED = ["machete", "sabre", "knife", "armyknife"];
export function stand(r, t, k = 1, { tool = "", taken = false, gaze = null } = {}) {
  settle(r);
  // From one leg to the other: long on each of them, quickly over. lazy: 1 on the side of +x.
  const lazy = ease(0.5 + sin(t * 0.21 + 1.1) * 3.2) * 2 - 1, breath = sin(t * 1.7), tilt = 0.052 * lazy, hx = 0.034 * lazy, feet = [[-0.128, 0.05], [0.112, -0.012]];
  const onto = (i) => { const s = i ? 1 : -1, c = cos(tilt), n = sin(tilt), x = feet[i][0] - hx, z = feet[i][1]; return { s, x: (h) => x * c - h * n - s * 0.095, y: (h) => -x * n - h * c + 0.03, z }; };
  // The leg he stands on is nearly straight, that decides how high his hips are.
  const on = onto(lazy > 0 ? 1 : 0), high = sqrt(max(0.1, 0.8865 ** 2 - on.x(0.9) ** 2 - on.z ** 2)) + 0.03 - 0.095 * abs(sin(tilt)) + breath * 0.0012;
  r.hips.position.x = hx * k;
  // Whoever goes beside himself still does so, see sidle() in models.js: that ends as he comes to rest.
  r.hips.rotation.set(0, r.hips.rotation.y * (1 - k), tilt * k); r.hips.position.z = 0;
  mixed(r.hips.position, "y", high, k);
  r.legs.forEach((leg, i) => {
    const f = onto(i), x = f.x(high), y = f.y(high), v = acos(clamp((x * x + y * y + f.z * f.z - THIGH * THIGH - SOLE * SOLE) / (2 * THIGH * SOLE), -1, 1)), out = f.s * (i ? 0.2 : 0.3), l = THIGH + SOLE * cos(v), back = SOLE * sin(v), side = Math.asin(clamp((x + back * sin(out)) / (l * cos(out)), -1, 1));
    // Both angles lie near half a turn, one of them on its other side: without this his leg would go once around on the way from walking to standing.
    const swing = atan2(f.z, y) - atan2(-l * sin(side) * sin(out) - back * cos(out), -l * cos(side));
    mixed(leg.up.rotation, "x", atan2(sin(swing), cos(swing)), k);
    leg.up.rotation.y = out * k;
    mixed(leg.up.rotation, "z", side, k);
    mixed(leg.low.rotation, "x", v, k);
  });
  mixed(r.torso.rotation, "x", 0.015 - breath * 0.012, k);
  mixed(r.torso.rotation, "y", -0.06 * lazy, k);
  r.torso.rotation.z = -tilt * 1.75 * k;
  r.arms.forEach((arm, i) => {
    if (taken) { arm.up.rotation.y = 0; arm.low.rotation.z = 0; arm.hand.rotation.set(0, 0, 0); return; }
    const s = i ? 1 : -1, [x, y, z, low, wrist] = [i ? 0.06 : 0.01, -0.28, 0.17, -0.34, -0.05];
    mixed(arm.up.rotation, "x", x, k);
    arm.up.rotation.y = s * y * k;
    mixed(arm.up.rotation, "z", s * (z + breath * 0.008) + tilt * 0.9, k);
    mixed(arm.low.rotation, "x", low - breath * 0.012, k);
    // The elbow is a little outside of shoulder and hand.
    arm.low.rotation.z = -s * 0.16 * k;
    arm.hand.rotation.set(wrist * k, 0, 0);
  });
  if (tool && !taken && k > 0) carry(r, tool, k);
  // He looks around, and at whoever stands before him.
  const u = (t * 0.115) % 1, at = gaze === null ? 0 : ease(u / 0.09) * (1 - ease((u - 0.42) / 0.12)), look = (sin(t * 0.37) * 0.34 + sin(t * 0.83 + 2) * 0.12) * (1 - at) + clamp((gaze ?? 0) - r.torso.rotation.y, -0.95, 0.95) * at;
  r.head.rotation.y = look * k;
  mixed(r.head.rotation, "x", (0.05 + sin(t * 0.52) * 0.05) * (1 - at) - 0.02 * at, k);
  r.head.rotation.z = (tilt * 0.7 - look * 0.07) * k;
}

// ---------- what his hands do ----------
// Both of them lie on what he holds: on the shaft when he strikes, on the gun when he aims, on the handlebar when he rides. Everything here
// comes after his usual pose. UP: from the shoulder to the elbow and from there to the wrist. HELD, EMPTY: how far below the wrist and how far
// in front of it is what goes through his fist; with a tool in his hand it is the place where the tool hangs.
const UP = 0.27, HELD = [0.03, 0.03], EMPTY = [0.045, 0.026], X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
const V = () => new T.Vector3(), Q = () => new T.Quaternion(), aim = V(), pole = V(), third = V(), down = V(), across = V(), off = V(), goal = V(), spot = V(), line = V(), ahead = V(), basis = new T.Matrix4(), arm1 = Q(), arm0 = Q(), fore = Q(), total = Q(), trunk = Q(), lie = Q(), rolled = Q();
const twoBones = (a, b) => basis.makeBasis(a, b, third.crossVectors(a, b));
// One arm: the middle of its fist comes to a place, and what it holds goes through it along a line, both as his trunk sees them. The elbow
// hangs down and to its side, is as high as his shoulder (bow: 1), or looks where bow says, a direction. k: how much of it.
export function clasp(r, i, at, along, k = 1, bow = 0) {
  const s = i ? 1 : -1, { up, low, hand } = r.arms[i], [low1, deep] = i && r.hold.children.length ? HELD : EMPTY, long = UP + low1;
  let roll = 0, bend = 0, tilt = 0;
  goal.copy(at);
  for (let turn = 0; turn < 3; turn++) {
    aim.copy(goal).sub(up.position);
    const d = clamp(aim.length(), 0.14, UP + long - 0.004);
    bend = P - acos(clamp((UP * UP + long * long - d * d) / (2 * UP * long), -1, 1));
    aim.normalize();
    if (bow?.isVector3) pole.copy(bow); else pole.set(s * (0.75 + (bow || 0) * 0.35), (bow || 0) * 1.15 - 1, -0.3);
    pole.addScaledVector(aim, -pole.dot(aim)).normalize();
    arm1.setFromRotationMatrix(twoBones(aim, pole));
    // The same directions as long as the upper arm hangs straight down.
    aim.set(0, -(UP + long * cos(bend)), long * sin(bend)).normalize();
    pole.set(0, -1, 0).addScaledVector(aim, aim.y).normalize();
    arm1.multiply(arm0.setFromRotationMatrix(twoBones(aim, pole)).invert());
    fore.setFromAxisAngle(X, -bend).premultiply(arm1);
    down.set(0, -1, 0).applyQuaternion(fore);
    const slope = along.dot(down);
    across.copy(along).addScaledVector(down, -slope).normalize();
    roll = atan2(across.dot(off.copy(X).applyQuaternion(fore)), across.dot(off.copy(Z).applyQuaternion(fore)));
    tilt = clamp(Math.asin(clamp(slope, -1, 1)) * 0.6, -0.6, 0.6);
    // His fist is a little in front of the bones of his arm.
    const c = cos(tilt), n = sin(tilt), z = deep * c - low1 * n;
    goal.copy(at).sub(off.set(sin(roll / 2) * 0.01 + sin(roll) * z, low1 * (1 - c) - deep * n, cos(roll / 2) * 0.01 + cos(roll) * z).applyQuaternion(fore));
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
// Everything hangs in his hand again as it was put there.
function settle(r) {
  if (r.turned) { r.hold.quaternion.identity(); r.hold.position.set(...HOLD); r.turned = false; }
  // Nor does he stand as he did with a gun, see gunhold.js.
  if (r.held) { if (!r.veer) r.hips.rotation.y = 0; r.hips.position.z = 0; r.held = false; }
  if (r.slid) { r.slid.position.set(0, 0, 0); r.slid = null; }
}
// At ease: a tool lies on his shoulder and leans back, the end of a spear stands on the ground. How he rests with a gun: gunmoves.js.
function carry(r, tool, k) {
  const m = r.hold.children.at(-1);
  inward(r);
  if (LONG.includes(tool)) {
    place(r, spot.set(0.34, 1.16, 0.2)); line.set(0, 1, 0).applyQuaternion(trunk);
    clasp(r, 1, spot, line, k); point(r, lie.setFromAxisAngle(Y, P).premultiply(trunk), k);
    // So far his hand has gone up along the shaft.
    if (m) { m.position.set(0, -0.99 * k, 0).applyQuaternion(m.quaternion); r.slid = m; }
    return;
  }
  spot.set(0.21, 0.34, 0.19); line.set(0.04, tool === "sabre" ? 0.5 : 0.62, -0.78).normalize();
  clasp(r, 1, spot, line, k);
  // The edge looks away from his neck.
  aim.set(0.75, EDGED.includes(tool) ? 0.6 : -0.6, 0.2).addScaledVector(line, -aim.dot(line)).normalize();
  point(r, lie.setFromRotationMatrix(basis.makeBasis(third.crossVectors(line, aim), line, aim)), k);
}
// From where he looks to how his trunk sees it.
const inward = (r) => trunk.copy(r.hips.quaternion).multiply(r.torso.quaternion).invert();
const place = (r, v) => v.sub(r.hips.position).applyQuaternion(trunk);
// A handle that belongs to something else, as the world sees both when he stands in the middle of it and looks forward.
export function grip(r, i, at, along, k = 1) { inward(r); clasp(r, i, place(r, spot.fromArray(at)), line.fromArray(along).applyQuaternion(trunk), k); }
// What wants two hands: how far apart they are on the shaft. A long one is thrust.
const BOTH = { axe: 0.19, pick: 0.19, titanpick: 0.2, sledge: 0.21, bat: 0.1, nailbat: 0.1, crowbar: 0.2, spear: 0.4, fork: 0.42 };
export const both = (tool) => tool in BOTH;
const apart = (tool) => BOTH[tool] * sizeOf(tool);
// tool: what is in his left hand, other: what is in the other one. act, left: how far a blow is with the one or the other, as in pose(). gun: how much he aims, more than 1 when it has just gone off. rides,
// port: a long gun he only carries, with both hands before his chest. drives, pushes: what his hands lie on. pries: the clock while he breaks something open. power: a tool with a motor, its grips are found in
// saw.js.
export function hands(r, { tool = "", other = "", act = 0, left = 0, gun = 0, port = false, pries = 0, rides = false, drives = false, pushes = false, power = false } = {}) {
  const holds = !!tool, two = (act > 0 || pries) && both(tool) && !other;
  r.fists(!pushes && (holds || rides || drives || act > 0), !pushes && (rides || drives || !!other || left > 0 || (holds && (power || two || gun > 0 || port))));
  if (rides) return;
  if (drives) { for (const i of [0, 1]) wring(r, i, across.set(i ? -0.5 : 0.5, 0.8, 0.2).normalize()); return; }
  if (pushes) return flat(r);
  if (power) return;
  if (pries && two) {
    // The bar sticks in the gap before him, he throws his weight on it.
    const u = sin(pries * 7);
    inward(r);
    spot.set(0.1, 1.08 + 0.05 * u, 0.2 - 0.04 * u); lie.setFromAxisAngle(X, 1.5 - 0.16 * u); line.copy(Y).applyQuaternion(lie);
    return grab(r, 1, apart(tool));
  }
  // With everything he strikes with he has his own way: for a single moment of it, by itself. In the game it runs on from one picture to the next, see melee.js.
  if (act > 0 || left > 0) return void fight(r, 0.02, { tool, other, swing: 1 - (act || left), long: 1, left: left > 0, ready: true, now: true });
  if ((gun > 0 || port) && holds) bears(r, tool, r.hold.children.at(-1), gun);
}
// From the world to his trunk. His arm is only so long: then the whole thing comes nearer.
function nearer(r) {
  place(r, spot); place(r, ahead); line.applyQuaternion(trunk); lie.premultiply(trunk);
  off.copy(spot).sub(r.arms[1].up.position);
  const far = max(0, 1 - 0.562 / off.length());
  spot.addScaledVector(off, -far); ahead.addScaledVector(off, -far);
}
// Both hands on a shaft, the other one so far in front: it slides back to where his arm ends.
function grab(r, k, far) {
  ahead.copy(spot); nearer(r);
  off.copy(spot).sub(r.arms[0].up.position);
  const b = off.dot(line), c = off.lengthSq() - 0.578 ** 2;
  ahead.copy(spot).addScaledVector(line, min(far, max(0.08, sqrt(max(0, b * b - c)) - b)));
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
// Written by tools/people/low.js. people.json tells about every piece when it is worn and where its cage lies in people.bin; it comes with
// the code, for a small file the build would turn into an address that the site does not allow. people.webp are the colours.
const files = { list };
let come;
// His bones have arrived, or never will: only then the game may put him anywhere, or the old one would stand there first. For the colours it
// waits together with all other pictures.
export const arrived = new Promise((done) => (come = done));
// Sends for both at once. manager, tex: those of models.js, so it is part of what the game loads before it starts. The names are written
// out here: only what the build can read goes along to the site.
export function load(manager, tex) {
  new T.FileLoader(manager).setResponseType("arraybuffer").load(new URL("./people.bin", import.meta.url).href, (v) => { files.bin = v; come(); }, undefined, come);
  files.sheet = tex(new URL("./people.webp", import.meta.url).href);
}
// As soon as all of it has come. What is broken is not asked for a second time.
function open() {
  const { list, bin, sheet } = files;
  if (!list || !bin || !sheet?.image) return false;
  delete files.list;
  try { take(list, bin, sheet); } catch (e) { kit = null; if (import.meta.env?.DEV) console.error("people", e); }
  return !!kit;
}
export const there = () => !!kit || open();
// As if they had never come, for tests.
export const drop = () => { kit = null; };

// How one joint of the file is called here: there the side with x > 0 comes first and the other one has a minus.
const ours = (name) => (/^x\d$/.test(name) ? MORE + +name[1] - 1 : BONES[/^(hips|torso|head)$/.test(name) ? name : name.replace("-", "") + (name.endsWith("-") ? 0 : 1)]);
const SLOT = { body: 1, legs: 3, feet: 4, head: 5 };
// A cage becomes facets: every field between four of its points is one, with four corners of its own. This is the arithmetic of facets() in
// tools/people/cage.js, where the colours were painted for it. P: the points of a cage in metres, soft(i): how round it looks at a point,
// like: what came out for the other one of them, so that both have the same corners. Returns { fields, pos, nor, uv, tris, points }.
// gu, gv: where its columns and rows lie in the picture, for a cage that has lost some of them.
export function unfold({ w: W, h: H, open, turned = 0, place: [x0, y0, wide, tall], gu: ownU, gv: ownV }, size, P, soft, like) {
  const cols = open ? W - 1 : W, at = (i, j) => (j * W + (i % W)) * 3, fields = like?.fields || [], flat = [], round3 = new Float64Array(W * H * 3), sign = turned & (like ? 2 : 1) ? -1 : 1, n = [0, 0, 0];
  const cross = (a, b, c, d) => { const x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[d] - P[c], v = P[d + 1] - P[c + 1], w = P[d + 2] - P[c + 2]; n[0] = y * w - z * v; n[1] = z * u - x * w; n[2] = x * v - y * u; return sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]); };
  const four = (i, j) => [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], add = (i, j) => { const q = four(i, j), l = cross(q[0], q[2], q[1], q[3]); if (l < 1e-9 && !like) return false; for (const a of q) for (let c = 0; c < 3; c++) round3[a + c] += sign * n[c]; const k = sign / (l || 1); flat.push(n[0] * k, n[1] * k, n[2] * k); return true; };
  if (like) for (let f = 0; f < fields.length; f += 2) add(fields[f], fields[f + 1]);
  else for (let j = 0; j < H - 1; j++) for (let i = 0; i < cols; i++) if (add(i, j)) fields.push(i, j);
  // Rows that run together in one point share their direction.
  for (let j = 0; j < H; j++) {
    let same = true;
    const s = [0, 0, 0];
    for (let i = 0; i < W; i++) for (let c = 0; c < 3; c++) { s[c] += round3[at(i, j) + c]; if (P[at(i, j) + c] !== P[at(0, j) + c]) same = false; }
    for (let i = 0; i < W; i++) { const a = at(i, j); if (same) for (let c = 0; c < 3; c++) round3[a + c] = s[c]; const l = sqrt(round3[a] ** 2 + round3[a + 1] ** 2 + round3[a + 2] ** 2) || 1; for (let c = 0; c < 3; c++) round3[a + c] /= l; }
  }
  const pos = [], nor = [], uv = [], tris = [], points = [], far = (a, b) => sqrt((P[a] - P[b]) ** 2 + (P[a + 1] - P[b + 1]) ** 2 + (P[a + 2] - P[b + 2]) ** 2);
  // Columns and rows lie in the picture as far apart as they are on him.
  const steps = (count, len) => { const l = [0]; for (let i = 0; i < count; i++) l.push(l[i] + max(0.004, len(i))); return l.map((v) => v / l[count]); };
  const gu = like ? null : ownU || steps(cols, (i) => { let m = 0; for (let j = 0; j < H; j++) m = max(m, far(at(i + 1, j), at(i, j))); return m; }), gv = like ? null : ownV || steps(H - 1, (j) => { let m = 0; for (let i = 0; i < W; i++) m += far(at(i, j + 1), at(i, j)) / W; return m; });
  for (let f = 0; f < fields.length / 2; f++) {
    const i = fields[f * 2], j = fields[f * 2 + 1], q = four(i, j);
    q.forEach((a, e) => {
      const k = soft(a / 3), o = f * 3, x = flat[o] + (round3[a] - flat[o]) * k, y = flat[o + 1] + (round3[a + 1] - flat[o + 1]) * k, z = flat[o + 2] + (round3[a + 2] - flat[o + 2]) * k, l = 127 / (sqrt(x * x + y * y + z * z) || 1);
      pos.push(P[a], P[a + 1], P[a + 2]); nor.push(round(x * l), round(y * l), round(z * l)); points.push(a / 3);
      if (!like) uv.push(round(((x0 + gu[e === 1 || e === 2 ? i + 1 : i] * wide) / size) * 65535), round((1 - (y0 + (1 - gv[e > 1 ? j + 1 : j]) * tall) / size) * 65535));
    });
    // Two corners that lie on each other leave a triangle.
    if (!like) for (const [a, b] of [[1, 2], [2, 3]]) if (cross(q[0], q[a], q[0], q[b]) > 1e-9) tris.push(f * 4, f * 4 + (sign < 0 ? b : a), f * 4 + (sign < 0 ? a : b));
  }
  return { fields, pos, nor, uv, tris, points, gu, gv };
}
// ---------- from far away ----------
// The same cage with fewer rows and columns, for the camera of the game. One of them may go as long as nothing of him moves by more than SLACK, a dot of the finest picture, and as long as
// what lies there bends with the same bones as what is left of it: his knees and his elbows stay. Every facet that is left covers several of the old ones and keeps their part of the picture.
// In a face every line counts: when somebody speaks, or falls, the picture is nearer. So less than half of that may move there.
// DIM: for his shadow twice as much will do, and what is smaller than a hand throws none.
const SLACK = 0.012, FACE = 0.005, DIM = 0.028, HAND = 0.1, BEND = 0.3;
function fewer({ w: W, h: H, open }, cages, joints, weights, SLACK) {
  const many = 1 + joints.reduce((a, b) => max(a, b), 0), pull = new Float32Array(W * H * many);
  for (let i = 0; i < W * H; i++) for (let j = 0; j < 3; j++) pull[i * many + joints[i * 3 + j]] += weights[i * 3 + j] / 255;
  const pick = (rows) => {
    const n = rows ? H : open ? W : W + 1, m = rows ? W : H, at = (a, b) => (rows ? a * W + b : b * W + (a % W)), keep = new Set([0, n - 1]);
    // How far line r lies away from what there is when only a and b are left.
    const off = (a, b, r) => {
      let worst = 0;
      for (const P of cages) for (let c = 0; c < m; c++) {
        const i = at(a, c), j = at(b, c), k = at(r, c), dx = P[j * 3] - P[i * 3], dy = P[j * 3 + 1] - P[i * 3 + 1], dz = P[j * 3 + 2] - P[i * 3 + 2], ex = P[k * 3] - P[i * 3], ey = P[k * 3 + 1] - P[i * 3 + 1], ez = P[k * 3 + 2] - P[i * 3 + 2], l = dx * dx + dy * dy + dz * dz, u = l > 1e-12 ? clamp((ex * dx + ey * dy + ez * dz) / l, 0, 1) : 0;
        let q = 0;
        // Most of him hangs on one bone only.
        if (!(weights[i * 3] === 255 && weights[j * 3] === 255 && weights[k * 3] === 255 && joints[i * 3] === joints[k * 3] && joints[j * 3] === joints[k * 3])) for (let t = 0; t < many; t++) q += abs(pull[k * many + t] - pull[i * many + t] * (1 - u) - pull[j * many + t] * u);
        worst = max(worst, hypot(ex - u * dx, ey - u * dy, ez - u * dz), (q / 2 / BEND) * SLACK);
      }
      return worst;
    };
    const go = (a, b) => { let far = SLACK, k = -1; for (let r = a + 1; r < b; r++) { const d = off(a, b, r); if (d > far) { far = d; k = r; } } if (k > 0) { keep.add(k); go(a, k); go(k, b); } };
    if (rows || open) go(0, n - 1); else { const k = W >> 1; keep.add(k); go(0, k); go(k, n - 1); }
    return [...keep].sort((a, b) => a - b);
  };
  const rows = pick(true), all = pick(false), cols = open ? all : all.slice(0, -1);
  return rows.length === H && cols.length === W ? null : { rows, all, cols, list: rows.flatMap((j) => cols.map((i) => j * W + i)) };
}
// All pieces become one long list of corners, for him and for her. What has two sides is in the file once: the other one is its mirror.
export function assemble({ v, sheet: size, unit, bones, pieces }, buffer) {
  if (v !== 3) throw new Error("people.json is an old one: node sever/tools/people/low.js");
  const name = bones.map(ours), known = new Set(), list = [], both = pieces.map((p) => {
    let o = p.at;
    const n = p.w * p.h, part = (Kind, many) => { const v = new Kind(buffer, o, n * many); o += v.byteLength; return v; }, metres = () => Float64Array.from(part(Int16Array, 3), (v) => v / unit), his = metres(), hers = p.lady ? metres() : null, joints = part(Uint8Array, 3), weights = part(Uint8Array, 3), round1 = p.soft === undefined ? part(Uint8Array, 1) : null, soft = round1 ? (i) => round1[i] / 255 : () => p.soft;
    const a = unfold(p, size, his, soft), on = bones.indexOf("head"), cages = hers ? [his, hers] : [his], sets = [{ a, b: hers ? unfold(p, size, hers, soft, a) : a }];
    const some = (less) => {
      if (!less) return sets[0];
      const { rows, all, cols, list } = less, q = { ...p, w: cols.length, h: rows.length, gu: all.map((i) => a.gu[i]), gv: rows.map((j) => a.gv[j]) }, part = (P) => Float64Array.from({ length: list.length * 3 }, (_, i) => P[list[(i / 3) | 0] * 3 + (i % 3)]), softer = (i) => soft(list[i]), c = unfold(q, size, part(his), softer), d = hers ? unfold(q, size, part(hers), softer, c) : c;
      for (const o of new Set([c, d])) o.points = o.points.map((i) => list[i]);
      return { a: c, b: d };
    };
    const wide = [0, 1, 2].map((c) => { let lo = 1e9, hi = -1e9; for (let i = c; i < his.length; i += 3) { lo = min(lo, his[i]); hi = max(hi, his[i]); } return hi - lo; });
    sets.push(some(fewer(p, cages, joints, weights, weights.reduce((v, w, i) => v + (joints[i] === on ? w : -w), 0) > 0 ? FACE : SLACK)), max(...wide) < HAND ? null : some(fewer(p, cages, joints, weights, DIM)));
    return { p, sets, joints, weights };
  }), total = both.reduce((n, { p, sets }) => n + [...new Set(sets)].reduce((v, q) => v + (q ? q.a.points.length : 0), 0) * (p.sides ? 2 : 1), 0), pos = [0, 1].map(() => new Float32Array(total * 3)), nor = [0, 1].map(() => new Int8Array(total * 4)), uv = new Uint16Array(total * 2), own = new Uint8Array(total * 4), share = new Uint8Array(total * 4), mark = new Uint8Array(total * 2);
  let at = 0;
  for (const { p, sets, joints, weights } of both) {
    const on = [p.for].flat().map((v) => v.split(/[&+]/)), lists = sets.map(() => []), dye = { skin: 1, hair: 2, stubble: 4, glow: 5 }[p.tint] || 0;
    // His skin and his hair look out of something, that does not mean that it has been made.
    if (!dye) for (const v of on.flat()) known.add(v);
    // Only what is a thing of its own can be torn, not what is seen without it as well.
    const bag = on.every((v) => v.some((q) => q.startsWith("back:"))), strap = bag && p.id.includes("strap");
    const slots = Object.keys(SLOT).filter((slot) => on.every((v) => v.some((q) => q.startsWith(slot + ":") && !q.endsWith(":none")))), slot = dye ? 0 : SLOT[slots[0]] || 0, hard = /knee|buckle|badge|plate/.test(p.id) ? 3 : 0;
    // A sleeve is cut like a sleeve up to its end on the shoulder: the whole piece belongs to one part of him.
    let sleeve = 0;
    if (slot === 1) weights.forEach((w, i) => (sleeve += /up|low|hand/.test(bones[joints[i]]) ? w : -w));
    const where = sleeve > 0 ? 2 : slot;
    for (const side of p.sides ? [1, -1] : [1]) {
      // Whom every point of the cage follows.
      const who = Array.from({ length: p.w * p.h }, (_, i) => {
        const l = [];
        for (let j = 0; j < 3; j++) if (weights[i * 3 + j]) { const b = joints[i * 3 + j]; l.push([bag && !strap && b === 1 ? BONES.load : name[side < 0 && b > 2 && b < 8 ? b + 5 : b], weights[i * 3 + j]]); }
        l.sort((a, b) => b[1] - a[1]);
        return follow(l);
      });
      sets.forEach((q, far) => {
      // What is not there from far away, and what looks the same there as before.
      if (!q || sets.indexOf(q) < far) return;
      const { a, b } = q;
      [a, b].forEach(({ pos: v, nor: d }, k) => { const p1 = pos[k], n1 = nor[k]; for (let i = 0, c = at; i < v.length; i += 3, c++) { p1[c * 3] = side * v[i]; p1[c * 3 + 1] = v[i + 1]; p1[c * 3 + 2] = v[i + 2]; n1[c * 4] = side * d[i]; n1[c * 4 + 1] = d[i + 1]; n1[c * 4 + 2] = d[i + 2]; } });
      a.points.forEach((point, i) => {
        const c = at + i;
        uv[c * 2] = a.uv[i * 2]; uv[c * 2 + 1] = a.uv[i * 2 + 1];
        who[point].forEach(([b, w], j) => { own[c * 4 + j] = b; share[c * 4 + j] = w; });
        mark[c * 2] = dye || hard; mark[c * 2 + 1] = where;
      });
      for (let i = 0; i < a.tris.length; i += 3) lists[far].push(at + a.tris[i], at + a.tris[i + (side < 0 ? 2 : 1)], at + a.tris[i + (side < 0 ? 1 : 2)]);
      at += a.points.length;
      });
    }
    // corners: all of them, few: what is enough in the world, see spare.js, dim: for his shadow there.
    const [corners, few, dim] = sets.map((q) => (q ? lists[sets.indexOf(q)] : []));
    list.push({ n: list.length, id: p.id, on, corners, few, dim, bag: bag && !strap, strap, tint: p.tint });
  }
  return { list, known, total, pos, nor, uv, own, share, mark };
}
export function take(json, buffer, sheet) {
  const { list, known, total, pos, nor, uv, own, share, mark } = assemble(json, buffer);
  for (const g of kept.values()) g.dispose();
  kept.clear(); cloth?.dispose(); shown?.dispose(); cloth = shown = null;
  const put = (l, size, norm = false) => new T.BufferAttribute(l, size, norm), same = { uv: put(uv, 2, true), skinIndex: put(own, 4), skinWeight: put(share, 4, true), mark: put(mark, 2) };
  kit = { sheet, pieces: list, known, Corners: total > 65535 ? Uint32Array : Uint16Array, bodies: pos.map((l, i) => ({ position: put(l, 3), normal: put(nor[i], 4, true), ...same })) };
}
