// What the large pictures of bicycle, motorcycle and car are drawn with. Whatever is painted or bare metal shines here: a small
// picture of the room on a ball lies over it, so tubes and rims catch the lamp as they turn, and no light has to be worked out
// for them. Rubber, leather, wood and cloth are the materials of the yard. What is still missing is a pale blue shape.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit, M, unpack } from "./models.js";
import { Batch } from "./batch.js";

const P = Math.PI, up = new T.Vector3(0, 1, 0);

// ---------- what shines ----------
function orb(draw) {
  const c = document.createElement("canvas"), n = (c.width = c.height = 192);
  draw(c.getContext("2d"), n);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const glow = (c, n, x, y, r, stops) => { const g = c.createRadialGradient(x * n, y * n, 0, x * n, y * n, r * n); for (const [at, hue] of stops) g.addColorStop(at, hue); c.fillStyle = g; c.fillRect(0, 0, n, n); };
const fall = (c, n, stops) => { const g = c.createLinearGradient(n * 0.42, 0, n * 0.58, n); for (const [at, hue] of stops) g.addColorStop(at, hue); c.fillStyle = g; c.fillRect(0, 0, n, n); };
// Bare metal: the lamp above, the dark wall as a band, the floor in warm light below, the pale door to the side.
const chrome = (c, n) => {
  fall(c, n, [[0, "#b9a892"], [0.14, "#f6ead2"], [0.3, "#d9d2c8"], [0.43, "#9b9a9c"], [0.5, "#4a484d"], [0.57, "#26262b"], [0.66, "#4b3d32"], [0.8, "#8c7355"], [0.92, "#6a5440"], [1, "#2c241e"]]);
  glow(c, n, 0.33, 0.25, 0.17, [[0, "rgba(255,252,244,1)"], [0.45, "rgba(255,246,228,.85)"], [1, "rgba(255,240,215,0)"]]);
  glow(c, n, 0.9, 0.42, 0.2, [[0, "rgba(176,214,236,.95)"], [0.6, "rgba(150,190,220,.4)"], [1, "rgba(140,180,210,0)"]]);
};
// Paint: soft from the light into the shade, a cold edge, some of the floor from below, and one bright spot.
const lacquer = (c, n) => {
  glow(c, n, 0.37, 0.28, 0.82, [[0, "#d9d5cd"], [0.28, "#b9b5ae"], [0.55, "#827e7c"], [0.8, "#4b494d"], [1, "#2b2a30"]]);
  glow(c, n, 0.55, 1, 0.42, [[0, "rgba(176,132,88,.55)"], [1, "rgba(150,110,70,0)"]]);
  glow(c, n, 0.97, 0.45, 0.24, [[0, "rgba(150,192,222,.75)"], [1, "rgba(140,180,214,0)"]]);
  glow(c, n, 0.34, 0.24, 0.1, [[0, "rgba(255,255,255,1)"], [0.5, "rgba(255,252,244,.8)"], [1, "rgba(255,248,232,0)"]]);
};
// Cast and brushed metal, as engines are made of: it has no picture of the room in it, only light and shade.
const cast = (c, n) => {
  glow(c, n, 0.4, 0.3, 0.86, [[0, "#ffffff"], [0.24, "#dcd8d1"], [0.5, "#a19c98"], [0.76, "#5d5a5e"], [1, "#2c2b32"]]);
  glow(c, n, 0.55, 1, 0.45, [[0, "rgba(168,124,82,.6)"], [1, "rgba(150,110,70,0)"]]);
  glow(c, n, 0.97, 0.45, 0.24, [[0, "rgba(158,200,228,.85)"], [1, "rgba(140,180,214,0)"]]);
};
// How bright the lamp is just now: everything that shines follows it.
export const LAMP = { value: 1 };
const shiny = (map, gain, spark) => {
  const m = new T.MeshMatcapMaterial({ matcap: map, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { lamp: LAMP, gain: { value: gain }, spark: { value: spark } });
    sh.fragmentShader = sh.fragmentShader.replace("uniform vec3 diffuse;", "uniform vec3 diffuse; uniform float lamp, gain, spark;")
      .replace("vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;", "float hot = max(0., matcapColor.g - .58) / .42; vec3 outgoingLight = (diffuseColor.rgb * matcapColor.rgb * gain + hot * hot * spark * vec3(1., .94, .82)) * lamp;");
  };
  m.customProgramCacheKey = () => "rig";
  return m;
};
let skins = null;
// Made once, for all pictures: they stay when he closes one.
export const skin = () => (skins ??= { chrome: shiny(orb(chrome), 2.1, 0.7), paint: shiny(orb(lacquer), 3.1, 0.85), cast: shiny(orb(cast), 1.12, 0.3) });

// ---------- what is missing ----------
// k: how bright, h: how warm. The place for what he has in his hand just now glows like gold.
export const GHOST = new T.ShaderMaterial({
  transparent: true, depthWrite: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, uniforms: { t: { value: 0 }, k: { value: 1 }, h: { value: 0 } },
  vertexShader: `varying vec3 n, v, p; void main() { vec4 a = vec4(position, 1.); vec3 b = normal;
    #ifdef USE_INSTANCING
    a = instanceMatrix * a; b = mat3(instanceMatrix) * b;
    #endif
    vec4 w = modelMatrix * a, q = viewMatrix * w; p = w.xyz; n = normalMatrix * b; v = -q.xyz; gl_Position = projectionMatrix * q; }`,
  fragmentShader: "uniform float t, k, h; varying vec3 n, v, p; void main() { vec3 N = normalize(n); float f = pow(1. - abs(dot(N, normalize(v))), 1.7), up = max(0., N.y), line = smoothstep(.93, 1., fract(p.y * 1.4 - t * .16)); gl_FragColor = vec4(mix(mix(vec3(.24, .6, .82), vec3(1., .6, .14), h), mix(vec3(.78, .95, 1.), vec3(1., .92, .66), h), clamp(f + up * .3 + line * .7, 0., 1.)), (.2 + f * .5 + up * .1 + line * .16) * k); }",
});
// The same pale shape, brighter, warmer or fainter than the others. What is faint hides nothing that glows behind it.
export const pale = (k, h = 0) => Object.assign(GHOST.clone(), { depthWrite: k >= 1, uniforms: { t: GHOST.uniforms.t, k: { value: k }, h: { value: h } } });

// ---------- drawing ----------
// Things that are drawn in the same way as others.
const SAME = { leather: "paint", lens: "paint", tape: "paint" };
const geos = new Map(), once = (key, make) => { let g = geos.get(key); if (!g) geos.set(key, (g = make())); return g; };
export const V = (a) => new T.Vector3(...a);
export class Shop extends Kit {
  // A round bar from one point to another.
  rod(kind, hex, a, b, r, { r2 = r, n = 12 } = {}) {
    const p = V(a), q = V(b), d = q.clone().sub(p), l = d.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, d.normalize()), "YXZ");
    return this.add(kind, once("rod" + n + ":" + (r2 / r).toFixed(3), () => new T.CylinderGeometry(r2 / r, 1, 1, n)), hex, p.add(q).multiplyScalar(0.5).toArray(), [r, l, r], [e.x, e.y, e.z]);
  }
  // A tube along a soft curve through these points.
  tube(kind, hex, pts, r, { n = 9, seg = pts.length * 8, tight = 0.5 } = {}) {
    const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V), false, "catmullrom", tight), seg, r, n);
    this.add(kind, g, hex);
    for (const [i, end] of [[0, pts[0]], [1, pts.at(-1)]]) void i, this.add(kind, once("dot", () => new T.SphereGeometry(1, 8, 6)), hex, end, [r, r, r]);
    g.dispose();
    return this;
  }
  // Something turned on a lathe, around an axis from left to right: [radius, how far to the side].
  turned(kind, hex, pts, at = [0, 0, 0], n = 40) {
    const g = new T.LatheGeometry(pts.map(([r, x]) => new T.Vector2(Math.max(r, 1e-4), x)), n).rotateZ(-P / 2);
    this.add(kind, g, hex, at);
    g.dispose();
    return this;
  }
  // The same, standing upright: [radius, height].
  lathe(kind, hex, pts, at = [0, 0, 0], turn = [0, 0, 0], n = 24, size = [1, 1, 1]) {
    const g = new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(Math.max(r, 1e-4), y)), n);
    this.add(kind, g, hex, at, size, turn);
    g.dispose();
    return this;
  }
  // A hoop around the same axis. part: [from, to], 0 looks forward, a quarter up.
  hoop(kind, hex, at, R, r, { n = 48, k = 9, part = null } = {}) {
    const g = new T.TorusGeometry(R, r, k, n, part ? part[1] - part[0] : P * 2).rotateZ(part ? part[0] : 0).rotateY(-P / 2);
    this.add(kind, g, hex, at);
    g.dispose();
    return this;
  }
  // Rings of points, one after the other, with a skin over them: [[x, y, z], ...] each.
  skinned(kind, hex, rings, { closed = true, caps = true } = {}) {
    const g = new T.BufferGeometry(), n = rings[0].length, pos = [], uv = [], idx = [];
    rings.forEach((r, i) => r.forEach((p, j) => { pos.push(...p); uv.push(j / n, i / rings.length); }));
    const cols = closed ? n : n - 1;
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < cols; j++) { const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
    if (caps) for (const [i, back] of [[0, true], [rings.length - 1, false]]) { const m = pos.length / 3, mid = [0, 1, 2].map((c) => rings[i].reduce((s, p) => s + p[c], 0) / n); pos.push(...mid); uv.push(0.5, 0.5); for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + ((j + 1) % n); back ? idx.push(m, b, a) : idx.push(m, a, b); } }
    // Whichever way the rings run, the skin looks outwards.
    let full = 0;
    for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((q) => idx[i + q] * 3); full += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) + pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); }
    if (full < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.add(kind, g, hex);
    g.dispose();
    return this;
  }
  // A nut with its washer and the end of its bolt, the axle from left to right. side: which way it looks.
  nut(at, side, r = 0.019) {
    const [x, y, z] = at;
    return this.turned("chrome", 0x9aa3a6, [[r * 1.35, 0], [r * 1.35, side * r * 0.22], [0, side * r * 0.24]].sort((a, b) => a[1] - b[1]), [x, y, z], 20)
      .add("chrome", once("hex", () => new T.CylinderGeometry(1, 1, 1, 6).rotateZ(P / 2)), 0xe6ecee, [x + side * r * 0.62, y, z], [r * 0.85, r, r], [0.3, 0, 0])
      .add("chrome", once("pin", () => new T.CylinderGeometry(1, 1, 1, 10).rotateZ(P / 2)), 0xb9a06a, [x + side * r * 1.15, y, z], [r * 0.5, r * 0.5, r * 0.5]);
  }
  // Tape: a few turns that do not lie quite on each other, and an end that stands off. From a to b along what it is wound on.
  wound(a, b, r, hex = 0x2f7cc4) {
    const p = V(a), q = V(b), n = 5;
    for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1.25) / n; this.rod("tape", i % 2 ? hex : new T.Color(hex).multiplyScalar(0.86).getHex(), p.clone().lerp(q, u).toArray(), p.clone().lerp(q, Math.min(1, v)).toArray(), r * (1.13 + (i % 2) * 0.045), { r2: r * (1.16 + ((i + 1) % 2) * 0.05), n: 14 }); }
    return this;
  }
  // yard: with the materials out there, where nothing has a room to shine in.
  mesh(parent, { cast = true, yard = false } = {}) {
    const g = new T.Group(), own = yard ? {} : skin(), parts = {};
    for (const [kind, list] of Object.entries(this.parts)) (parts[SAME[kind] || kind] ??= []).push(...list);
    for (const [kind, list] of Object.entries(parts)) {
      const m = new T.Mesh(mergeGeometries(list), own[kind] || M[kind] || M.shiny);
      list.forEach((o) => o.dispose());
      m.castShadow = cast && kind !== "glow";
      m.receiveShadow = kind !== "glow" && !own[kind];
      g.add(m);
    }
    parent?.add(g);
    return g;
  }
}
// Something drawn with a Batch, as motorcycle and car are, for the large picture.
export const forged = (draw) => { const b = new Batch(); b.at(0, 0); draw(b); return polish(unpack(b, [Infinity])); };
// What was drawn with a Batch, see unpack() in models.js, in the same shine: painted things and bare metal.
export function polish(g) {
  const own = skin();
  g.traverse((m) => {
    if (!m.isMesh) return;
    // Rubber as black as in the yard would be a hole in the picture up here.
    if (m.material === M.plain) { const c = m.geometry.attributes.color.array; for (let i = 0; i < c.length; i++) c[i] = Math.max(c[i], 0.026); return; }
    if (m.material === M.metal) m.material = own.cast; else if (m.material === M.shiny) m.material = own.paint; else return;
    m.receiveShadow = false;
  });
  return g;
}
