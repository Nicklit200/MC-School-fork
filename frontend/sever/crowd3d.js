// Everybody but him: the dead, the neighbours, whoever sits behind a locked door. The same way as in people3d.js: pieces out of a file, bones,
// one mesh. But here a piece has no colour of its own, everybody brings his colours along (crowdkinds.js), and his measures: one shirt
// for a boy, a butcher and somebody with arms down to his knees. A body is put together once and shared by all who look alike.
import * as T from "three";
import list from "./crowd.json";
import { finely, spare, sparely } from "./spare.js";
import { FRAGMENT, Frame, HOLD, JOINTS, LOOK, MORE, SHADE, VERTEX, assemble, fits, half, shaded, tears, twofold } from "./people3d.js";

const { max, min, round, sqrt } = Math, N = JOINTS.length;
// The name of every joint in the measures: both arms have the same.
const NAME = JOINTS.map(([name]) => name.replace(/[01]$/, ""));

// ---------- the files ----------
let kit = null, come;
const files = { list };
export const arrived = new Promise((done) => (come = done));
export function load(manager, tex) {
  new T.FileLoader(manager).setResponseType("arraybuffer").load(new URL("./crowd.bin", import.meta.url).href, (v) => { files.bin = v; come(); }, undefined, come);
  files.sheet = tex(new URL("./crowd.webp", import.meta.url).href);
}
export function take(json, buffer, sheet) { kit = { ...assemble(json, buffer), sheet }; bodies.clear(); cloth?.dispose(); cloth = null; }
function open() {
  const { list, bin, sheet } = files;
  if (!list || !bin || !sheet?.image) return false;
  delete files.list;
  try { take(list, bin, sheet); } catch (e) { kit = null; if (import.meta.env?.DEV) console.error("crowd", e); }
  return !!kit;
}
export const there = () => !!kit || open();
export const drop = () => { kit = null; };

// ---------- the material ----------
// One for all of them. dye: the colour of a corner and how much it shines by itself. The colour of what is behind a cut comes with the bones.
const own = (l) => l.map(([what, by]) => [what, by.replace("attribute vec2 mark;", "attribute vec2 mark;\n  attribute vec4 dye;\n  varying float vGlow;").replace(/vDye = [^;]*;/, "vDye = dye.rgb * dye.rgb; vGlow = dye.a;")]);
let cloth = null;
function fabric() {
  if (cloth) return cloth;
  cloth = new T.MeshStandardMaterial({ map: kit.sheet, roughness: 0.86 });
  cloth.onBeforeCompile = (sh) => {
    sh.uniforms.tears = { value: tears() };
    for (const [what, by] of own(VERTEX)) sh.vertexShader = sh.vertexShader.replace(what, by);
    for (const [what, by] of FRAGMENT) sh.fragmentShader = sh.fragmentShader.replace(what, by);
    sh.fragmentShader = sh.fragmentShader.replace("varying vec2 vTorn;", "varying vec2 vTorn;\n  varying float vGlow;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vDye * vGlow * 1.5;");
  };
  cloth.customProgramCacheKey = () => "crowd";
  return cloth;
}

// ---------- a body ----------
const v = new T.Vector3(), n = new T.Vector3(), o = new T.Vector3(), c = new T.Color();
// who: { lady, wear: { skin, body, legs, feet, head, hair, hands ...: name }, dye: { skin, body, ...: colour, or [colour, how much it shines] }, torn:
// { body, legs, feet, head: 1 or 2 }, shirt: what is below, bend: how far he is bent forward, size: { torso: [across, up, deep], ... }: low for both arms,
// low0 only for the one on the side of -x, more: { name: [joint, x, y, z] }: a joint of his own, on one of the usual ones or on one named before
// it, hang: { head: [joint, x, y, z] }: his head sits somewhere else, on a long neck }.
// Out in the world with few corners, before the eyes in a window or on a ride with all of them, see spare.js.
function make(who, take) {
  const words = new Set([who.lady ? "sex:lady" : "sex:man", ...Object.entries(who.wear).flatMap(([slot, k]) => [k].flat().map((k) => slot + ":" + k))]);
  for (const slot of ["body", "legs", "feet", "head", "hair", "hands"]) if (!who.wear[slot]) words.add(slot + ":none");
  const worn = kit.list.filter((p) => fits(p.on, words)), pos = kit.pos[who.lady ? 1 : 0], nor = kit.nor[who.lady ? 1 : 0];
  // Where his joints are with his measures: everything hangs on the one before it.
  const size = JOINTS.map(([name], i) => who.size?.[name] || who.size?.[NAME[i]] || [1, 1, 1]), at = JOINTS.map(([, , ...p]) => p), to = [];
  JOINTS.forEach(([, on], i) => (to[i] = on < 0 ? [at[i][0], at[i][1], at[i][2]] : at[i].map((q, k) => to[on][k] + (q - at[on][k]) * size[on][k])));
  // With longer legs he stands higher.
  const sole = to[10][1] - at[10][1] * size[10][1];
  for (const p of to) p[1] -= sole;
  // on: what it hangs on, i: the usual joint at the end of that line, whose measures count.
  const more = Object.entries(who.more || {}), extra = [], find = (on) => { const i = JOINTS.findIndex(([name]) => name === on); return i < 0 ? MORE + more.findIndex(([k]) => k === on) : i; }, place3 = ([on, ...p]) => { const o = find(on), i = o < N ? o : extra[o - MORE].i; return { on: o, i, p: p.map((q, k) => to[i][k] + (q - at[i][k]) * size[i][k]) }; };
  for (const [, l] of more) extra.push(place3(l));
  const hung = {};
  for (const [name, l] of Object.entries(who.hang || {})) { const i = find(name), { on, p } = place3(l); to[i] = p; hung[i] = on; }
  // A corner goes where its bones take it.
  const move = (out, i, w, p) => { const [a, b] = i < N ? [i, i] : i < LOOK ? [i - N + 1, JOINTS[i - N + 1][1]] : [-1, -1]; if (a < 0) { const e = extra[i - MORE], j = e?.i ?? 1; out.x += w * (p.x - at[j][0] + to[j][0]); out.y += w * (p.y - at[j][1] + to[j][1]); out.z += w * (p.z - at[j][2] + to[j][2]); return; } for (const j of [a, b]) { out.x += w * 0.5 * (to[j][0] + (p.x - at[j][0]) * size[j][0]); out.y += w * 0.5 * (to[j][1] + (p.y - at[j][1]) * size[j][1]); out.z += w * 0.5 * (to[j][2] + (p.z - at[j][2]) * size[j][2]); } };
  const map = new Map(), P = [], D = [], U = [], I = [], W = [], C = [], M = [], tri = [];
  let own = 0;
  for (const [take2, p] of [...worn.map((p) => [take, p]), ...(take === "few" ? [["", null], ...worn.map((p) => ["dim", p])] : [])]) {
    if (!p) { own = tri.length; continue; }
    const [hex, glow] = [who.dye[p.tint] ?? 0xffffff].flat();
    c.setHex(hex);
    const dye = [sqrt(c.r) * 255, sqrt(c.g) * 255, sqrt(c.b) * 255, (glow || 0) * 255];
    for (const i of p[take2]) {
      let k = map.get(i);
      if (k === undefined) {
        map.set(i, (k = map.size));
        v.fromArray(pos, i * 3); n.set(nor[i * 4], nor[i * 4 + 1], nor[i * 4 + 2]); o.set(0, 0, 0);
        let best = 0;
        for (let j = 0; j < 4; j++) { const w = kit.share[i * 4 + j], b = kit.own[i * 4 + j]; if (w) move(o, b, w / 255, v); if (w > kit.share[i * 4 + best]) best = j; I.push(b); W.push(w); }
        const s = size[min(N - 1, kit.own[i * 4 + best] < N ? kit.own[i * 4 + best] : 1)];
        n.set(n.x / s[0], n.y / s[1], n.z / s[2]).normalize();
        P.push(o.x, o.y, o.z); D.push(n.x * 127, n.y * 127, n.z * 127, 0); U.push(kit.uv[i * 2], kit.uv[i * 2 + 1]); C.push(...dye); M.push(kit.mark[i * 2], kit.mark[i * 2 + 1]);
      }
      tri.push(k);
    }
  }
  const g = new T.BufferGeometry(), put = (name, l, s, norm) => g.setAttribute(name, new T.BufferAttribute(l, s, norm));
  put("position", new Float32Array(P), 3); put("normal", new Int8Array(D), 4, true); put("uv", new Uint16Array(U), 2, true); put("skinIndex", new Uint8Array(I), 4); put("skinWeight", new Uint8Array(W), 4, true); put("dye", new Uint8Array(C.map(round)), 4, true); put("mark", new Uint8Array(M), 2);
  g.setIndex(new T.BufferAttribute(new (map.size > 65535 ? Uint32Array : Uint16Array)(tri), 1));
  if (own) twofold(g, own, tri.length);
  const place = (p) => new T.Matrix4().makeTranslation(-p[0], -p[1], -p[2]), look = new Float32Array(16), under = (hex, i) => c.setHex([hex ?? 0].flat()[0]).toArray(look, i);
  under(who.dye.skin, 0); under(who.dye.hair, 4); under(who.shirt ?? who.dye.skin, 8);
  look[3] = who.torn?.body || 0; look[7] = who.torn?.legs || 0; look[11] = who.torn?.feet || 0; look[15] = who.torn?.head || 0;
  return { g, to, extra, hung, names: more.map(([k]) => k), look, bend: who.bend || 0, inverse: [...to.map(place), ...to.slice(1).map(place), new T.Matrix4(), ...extra.map((e) => place(e.p))] };
}

// ---------- everybody ----------
const bodies = new Map();
export const count = () => bodies.size;
// key: who looks alike. who: a function, it is asked once.
export function figure(key, who) {
  if (!there()) return null;
  const far = spare();
  if (far) key += "~";
  let b = bodies.get(key);
  if (!b) bodies.set(key, (b = make(who(), far ? "few" : "corners")));
  const g = new T.Group(), named = (name) => { const j = new T.Bone(); j.name = name; return j; }, bones = JOINTS.map(([name]) => named(name)), more = b.names.map(named), spot = (i) => (i < 0 ? [0, 0, 0] : i < N ? b.to[i] : b.extra[i - MORE].p);
  const put = (j, i, on) => { const p = spot(i), q = spot(on); j.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); (on < 0 ? g : bones[on] || more[on - MORE]).add(j); };
  JOINTS.forEach(([, on], i) => put(bones[i], i, b.hung[i] ?? on));
  more.forEach((j, k) => put(j, MORE + k, b.extra[k].on));
  const between = Array.from({ length: N }, () => { const j = new T.Bone(); j.matrixAutoUpdate = false; return j; });
  const m = new T.SkinnedMesh(b.g, fabric());
  m.bind(new Frame([...bones, ...between, ...more], b.look, b.inverse), new T.Matrix4());
  Object.assign(shaded(m), { castShadow: true, receiveShadow: true, frustumCulled: false, customDepthMaterial: SHADE });
  m.userData.shared = true;
  g.add(m);
  const of = (name) => bones[JOINTS.findIndex((j) => j[0] === name)], hold = new T.Group();
  hold.userData.joint = true; hold.position.set(...HOLD); of("hand1").add(hold);
  return { g, bend: b.bend, hips: of("hips"), torso: of("torso"), head: of("head"), arms: [0, 1].map((i) => ({ up: of("up" + i), low: of("low" + i), hand: of("hand" + i) })), legs: [0, 1].map((i) => ({ up: of("thigh" + i), low: of("shin" + i) })), hold, crowd: m, like: far ? sparely : finely, more: Object.fromEntries(b.names.map((k, i) => [k, more[i]])) };
}
