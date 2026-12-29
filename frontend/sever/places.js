// The big places: a farm, a town and a hospital. All houses can be entered.
import * as T from "three";
import { soil, rand, reseed } from "./models.js";
import { Batch, MAT, U, setCut, loadArt, tileOf } from "./batch.js";
import { house, reveal, swing, FLOOR } from "./houses.js";
import { PROPS, kit, stone, tree, bush, hedge } from "./props.js";
import { YARD, crops, fence, pumpkin } from "./outdoor.js";
import { farm } from "./farm.js";
import { town } from "./town.js";
import { hospital } from "./hospital.js";

const P = Math.PI;
export const prepare = (sharp) => loadArt(sharp);
const PLACES = { 4: farm, 5: town, 6: hospital };

const waterMat = new T.MeshStandardMaterial({ roughness: 0.1, transparent: true });
waterMat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, { wind: U.wind, air: U.air });
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float shore; attribute vec3 deep; varying float vShore; varying vec3 vDeep; varying vec2 vPool;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvShore = shore; vDeep = deep; vPool = (modelMatrix * vec4(position, 1.)).xz;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
    uniform float wind; uniform vec3 air; varying float vShore; varying vec3 vDeep; varying vec2 vPool;
    vec2 wave(vec2 p) { vec2 a = vec2(sin(p.x * 2.1 + wind * .9 + sin(p.y * 1.7 + wind * .6)), sin(p.y * 2.4 - wind * .8 + sin(p.x * 1.9 - wind * .5))); vec2 b = vec2(sin(p.y * 6.3 + p.x * 3.1 + wind * 1.9), sin(p.x * 5.7 - p.y * 2.9 - wind * 1.7)); return a * .6 + b * .4; }`)
    .replace("#include <map_fragment>", `
    vec2 w = wave(vPool); float edge = vShore + (w.x + w.y) * .018;
    vec3 tone = mix(vDeep, vDeep * 2.4 + vec3(.035, .04, .02), smoothstep(.45, 1., edge));
    float foam = smoothstep(.93, .985, edge) * (.55 + .45 * sin(wind * .8 + vPool.x * 2.));
    diffuseColor = vec4(mix(tone, vec3(.5, .55, .5), foam * .5), mix(.95, .66, smoothstep(.7, 1., edge)));`)
    .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(normal + (viewMatrix * vec4(w.x, 0., w.y, 0.)).xyz * .16);")
    .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += air * (.05 + .75 * pow(1. - max(0., dot(normal, normalize(vViewPosition))), 3.));");
};

export function createPlace(zone, { root, walls, openings, lights, mood }) {
  const plan = PLACES[zone], ALL = { ...PROPS, ...YARD, ...plan.things }, E = plan.edge, half = E + 16, batch = new Batch(), movers = [], junk = [];
  reseed(4000 + zone * 77);
  U.cuts.value.forEach((v) => v.set(99, 99, 99, 99));
  U.air.value.setHex(mood.sky).multiplyScalar(mood.air ?? 0.8);
  const floorAt = (x, z) => { let y = 0; for (const f of W.floors) if (f.y > y && x > f.box[0] && x < f.box[2] && z > f.box[1] && z < f.box[3]) y = f.y; return y; };
  const W = {
    zone, edge: E, half, batch, root, walls, openings, lights, movers, solids: [], houses: [], doors: [], floors: [], chart: [], parts: 1, inside: null,
    // Places a thing: turn 0 looks south, a quarter turn looks east.
    put(name, x, z, turn = 0, o = {}) {
      const p = ALL[name];
      if (!p) throw new Error("No thing " + name);
      const [w, d, h, draw, mode] = p;
      if (mode === "wall") {
        // Hangs on the nearest wall of that direction and sinks together with it.
        const c = Math.round(Math.cos(turn)), s = Math.round(Math.sin(turn)), v = c ? z : x, u = c ? x : z;
        const line = W.houses.flatMap((q) => q.lines).filter((l) => (l.dir === "h") === !!c && u > l.from - 0.1 && u < l.to + 0.1).sort((a, q) => Math.abs(a.at - v) - Math.abs(q.at - v))[0];
        if (!line || Math.abs(line.at - v) > 0.8) throw new Error("No wall for " + name + " at " + [x, z]);
        const span = line.spans.find((q) => u > q.from + line.from - line.spans[0].from - 0.01 && u < q.to + line.from - line.spans[0].from + 0.01) || line.spans[0], at = line.at + (c || s) * span.th;
        batch.at(c ? x : at, c ? at : z, turn, o.y0 ?? FLOOR).on({ part: line.id, hung: 1 }, (b) => draw(b, o, W));
        return;
      }
      batch.at(x, z, turn, o.lift ?? floorAt(x, z));
      const hw = (o.w || w) / 2, hd = (o.d || d) / 2;
      if (w && o.shade !== 0) batch.shade(hw * 2, hd * 2, o.shade ?? 0.5);
      draw(batch, o, W);
      if (w && o.solid !== 0) W.solids.push({ x, z, hw, hd, turn, tall: h > 1.3 });
    },
    draw: (name, b, o = {}) => ALL[name][3](b, o, W),
    rock(x, z, s, hex = kit.pick([0xc0b8b0, 0xa8a29a, 0xd0c8bc])) { batch.at(x, z, rand() * 6).shade(s * 1.3, s * 1.1, 0.5).geo("rock", hex, stone(), 0, s * 0.18, 0, [s, s * 0.62, s * 0.85], 0, 0, 0, 1.4); if (s > 0.5) W.solids.push({ x, z, hw: s * 0.75, hd: s * 0.65, turn: 0 }); },
    // A thin post inside the current frame.
    post(x, z, r = 0.07) { const [X, Z] = W.world(x, z); W.solids.push({ x: X, z: Z, hw: r, hd: r, turn: 0 }); },
    world: (x, z) => [batch.X + batch.R[0] * x + batch.R[2] * z, batch.Z + batch.R[6] * x + batch.R[8] * z],
    floor(x0, z0, x1, z1, y) { W.floors.push({ box: [x0, z0, x1, z1], y }); },
    lamp(x, y, z, hex, power = 18, far = 9, flicker = 0) {
      const l = new T.PointLight(hex, power, far, 1.7);
      l.position.set(x, y, z);
      root.add(l);
      lights.push(l);
      if (flicker) movers.push((t) => (l.intensity = power * (1 - flicker / 2 + flicker * (0.5 * Math.sin(t * 11) + 0.3 * Math.sin(t * 17.3) + 0.2 * Math.sin(t * 5.1)))));
      return l;
    },
    // A roof on posts: it vanishes when somebody stands below or behind it.
    // `near` is a room in front of which it would stand in the way.
    cover(id, [x0, z0, x1, z1], high, draw, near) {
      const q = { name: "cover:" + id, box: [x0, z0, x1, z1], shown: 1, high, near };
      W.houses.push({ id, box: q.box, rooms: [], lines: [], tops: [q], high });
      batch.at((x0 + x1) / 2, (z0 + z1) / 2).on({ name: q.name }, () => draw(batch));
    },
    // A round wooden pavilion, open to the south-east.
    pavilion(gx, gz, hex) {
      const b = batch, white = 0xf0ece2; b.at(gx, gz).cyl("wood", 0xc8b49c, 0, 0, 0, 2.1, 0.14, 8); W.floor(gx - 1.5, gz - 1.5, gx + 1.5, gz + 1.5, 0.14);
      for (let i = 0; i < 8; i++) {
        const a = (i + 0.5) * 0.785, q = (i + 1.5) * 0.785, x = Math.sin(a) * 1.9, z = Math.cos(a) * 1.9, X = Math.sin(q) * 1.9, Z = Math.cos(q) * 1.9;
        b.box("grain", white, x, 0.1, z, 0.12, 2.3, 0.12); W.solids.push({ x: gx + x, z: gz + z, hw: 0.08, hd: 0.08, turn: 0 });
        if (i < 2 || i > 5) continue;
        b.bar("grain", white, x, 0.95, z, X, 0.95, Z, 0.08, 0.07); for (let k = 1; k < 7; k++) b.box("grain", white, x + ((X - x) * k) / 7, 0.14, z + ((Z - z) * k) / 7, 0.04, 0.8, 0.04);
        W.solids.push({ x: gx + (x + X) / 2, z: gz + (z + Z) / 2, hw: Math.hypot(X - x, Z - z) / 2, hd: 0.06, turn: Math.atan2(z - Z, X - x) });
      }
      W.cover("pavilion", [gx - 2, gz - 2, gx + 2, gz + 2], 3.6, (g) => g.lathe("sheet", hex, [[2.35, 2.35], [1.3, 2.95], [0.12, 3.6], [0, 3.6]], 0, 0, 0, 8, 0, 0.39).lathe("grain", white, [[2.2, 2.2], [2.36, 2.36]], 0, 0, 0, 8, 0, 0.39).ball("*metal", 0xc89a3c, 0, 3.72, 0, 0.13));
    },
    fire(b, x, y, z) {
      const [X, Z] = W.world(x, z), g = new T.Group(), Y = b.Y + y;
      for (let i = 0; i < 3; i++) { const f = new Batch(); for (let k = 0; k < 2; k++) f.lathe("!plain", [0xd8380a, 0xee7412, 0xf8b848][i], [[0.001, 0], [0.12 - i * 0.034, 0.08], [0.1 - i * 0.03, 0.18], [0.04 - i * 0.01, 0.36 - i * 0.08], [0, 0.52 - i * 0.13]], (k - 0.5) * 0.24, 0, k * 0.05 + i * 0.03, 7); g.add(f.mesh()); }
      g.position.set(X, Y - 0.12, Z);
      root.add(g);
      movers.push((t) => g.children.forEach((m, i) => { m.scale.set(1 + Math.sin(t * 9 + i) * 0.12, 1 + Math.sin(t * 13 + i * 2) * 0.22, 1); m.rotation.y = Math.sin(t * 3 + i) * 0.3; }));
      W.lamp(X, Y + 0.7, Z + 0.7, 0xff9040, 13, 7, 0.35);
    },
    pool(x, z, r, y, hex) { const [X, Z] = W.world(x, z); water(W, X, Z, () => r, batch.Y + y, hex); },
    // A thing that moves by itself.
    own(draw, x, y, z, turn = 0) { const b = new Batch(); b.at(0, 0); draw(b); const g = b.mesh(); g.position.set(x, y, z); g.rotation.y = turn; root.add(g); return g; },
    tree: (x, z, o) => { tree(batch, x, z, o); W.solids.push({ x, z, hw: 0.2, hd: 0.2, turn: 0 }); },
    bush: (x, z, o = {}) => { bush(batch, x, z, o); if (o.solid) W.solids.push({ x, z, hw: 0.3, hd: 0.3, turn: 0 }); },
    hedge: (x1, z1, x2, z2, o = {}) => { hedge(batch, x1, z1, x2, z2, o); W.solids.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, hw: Math.hypot(x2 - x1, z2 - z1) / 2, hd: (o.w || 0.6) / 2, turn: Math.atan2(z1 - z2, x2 - x1), tall: (o.h || 0.9) > 1.3 }); },
    fence: (...a) => fence(W, ...a),
    house: (o) => house(W, o),
    water: (x, z, shape, y, hex) => water(W, x, z, shape, y, hex),
  };

  const paint = brush(half);
  plan.build(W, paint);
  const free = grid(W);
  W.hits = free;
  // Trees close around the place.
  for (let row = 0; row < 3; row++) {
    const far = E + 2 + row * 2.6, n = Math.round((far * 8) / (2.5 + row * 0.25));
    for (let i = 0; i < n; i++) {
      const t = (i + rand() * 0.7 + row * 0.4) / n * 4, side = Math.floor(t) % 4, u = ((t % 1) * 2 - 1) * far, q = far + (rand() - 0.5) * 1.3, [x, z] = [[u, -q], [q, u], [-u, q], [-q, -u]][side];
      if (plan.open?.(x, z)) continue;
      tree(batch, x, z, { ...plan.wood(x, z, row), far: row > 0 });
      if (rand() < 0.4 && !row) bush(batch, x + rand() * 1.6 - 0.8, z + rand() * 1.6 - 0.8, plan.shrub);
    }
  }
  const { ground, turf } = land(W, plan, paint, mood, free);
  const built = batch.build(root);
  W.groups = built.groups;
  junk.push(ground, turf);
  leaves(W, plan);

  const rim = new T.MeshBasicMaterial({ color: 0x3fd44a, transparent: true, opacity: 0.2, depthWrite: false });
  for (const [x, z, w, d] of [[0, -E - 8, E * 2 + 32, 16], [0, E + 8, E * 2 + 32, 16], [-E - 8, 0, 16, E * 2], [E + 8, 0, 16, E * 2]]) {
    const p = new T.Mesh(new T.PlaneGeometry(w, d), rim);
    p.rotation.x = -P / 2;
    p.position.set(x, 0.03, z);
    root.add(p);
  }
  junk.push({ material: rim });

  return {
    W, edge: E, start: plan.start, faces: built.faces, solids: W.solids, near: free.near, chart: chart(W, paint), floor: floorAt,
    hits: free.hits,
    inHouse: (x, z) => W.houses.some((h) => x > h.box[0] && x < h.box[2] && z > h.box[1] && z < h.box[3] && h.rooms.some(({ r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3])),
    hard: (x, z) => floorAt(x, z) > 0 || paint.at(x, z, 0) > 110 || paint.at(x, z, 1) > 110,
    // Returns true when a door starts to open.
    update(t, dt, who) {
      U.wind.value = t;
      U.focus.value.forEach((v, i) => { const p = who[i]; if (p) v.set(p.x, 0.95, p.z, i ? 1.2 : 1.75); else v.w = 0; });
      reveal(W, who, dt);
      for (const m of movers) m(t, dt, who[0]);
      return swing(W, who, dt);
    },
    clear() { junk.forEach((m) => { m.material.map2?.dispose(); m.material.dispose(); m.dispose?.(); }); W.houses.forEach((h) => h.tops.forEach((q) => q.mat?.dispose())); paint.tex?.dispose(); },
  };
}

// Collisions: everything goes into two-unit squares, so a step only looks at its neighbours.
function grid(W) {
  const cells = new Map(), key = (x, z) => Math.floor(x / 2) * 512 + Math.floor(z / 2), list = [...W.walls.map((w) => ({ ...w, turn: 0, wall: w })), ...W.solids];
  for (const o of list) {
    o.c = Math.cos(o.turn || 0);
    o.s = Math.sin(o.turn || 0);
    const X = Math.abs(o.hw * o.c) + Math.abs(o.hd * o.s) + 0.6, Z = Math.abs(o.hw * o.s) + Math.abs(o.hd * o.c) + 0.6;
    for (let x = Math.floor((o.x - X) / 2); x <= Math.floor((o.x + X) / 2); x++) for (let z = Math.floor((o.z - Z) / 2); z <= Math.floor((o.z + Z) / 2); z++) { const k = x * 512 + z; (cells.get(k) || cells.set(k, []).get(k)).push(o); }
  }
  const inside = (o, x, z, r) => { if (o.test) return o.test(x, z, r); const dx = x - o.x, dz = z - o.z; return Math.abs(dx * o.c - dz * o.s) < o.hw + r && Math.abs(dx * o.s + dz * o.c) < o.hd + r; };
  const hits = (x, z, r) => { for (const o of cells.get(key(x, z)) || []) if (inside(o, x, z, r)) return o; return null; };
  // What stands between two points and blocks the view.
  hits.near = (x, z, shot) => { for (const o of cells.get(key(x, z)) || []) if ((o.wall ? !(shot && o.see) : o.tall) && inside(o, x, z, 0)) return o; return null; };
  return Object.assign(hits, { hits, near: hits.near });
}

// Paint for the ground: red, green and blue are three surfaces on top of the soil.
function brush(half) {
  const N = 1024, k = N / (half * 2), c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
  c.width = c.height = N;
  x.fillStyle = "#000";
  x.fillRect(0, 0, N, N);
  const px = (v) => (v + half) * k, tone = (ch, a) => "rgba(" + [0, 1, 2].map((i) => (i === ch ? 255 : 0)).join() + "," + a + ")";
  x.lineCap = x.lineJoin = "round";
  let data = null;
  const draw = (f) => { data = null; x.globalCompositeOperation = "lighter"; f(); };
  const api = {
    canvas: c, N, k, px,
    // A line through points with soft shoulders.
    road(ch, pts, w, soft = 1) { draw(() => { for (let i = 0; i < 5; i++) { x.strokeStyle = tone(ch, 0.26); x.lineWidth = (w + (soft * (4 - i)) / 2) * k; x.beginPath(); pts.forEach((p, j) => (j && j < pts.length - 1 ? x.quadraticCurveTo(px(p[0]), px(p[1]), px((p[0] + pts[j + 1][0]) / 2), px((p[1] + pts[j + 1][1]) / 2)) : x[j ? "lineTo" : "moveTo"](px(p[0]), px(p[1])))); x.stroke(); } }); },
    area(ch, x0, z0, x1, z1, a = 1) { draw(() => { x.fillStyle = tone(ch, a); x.fillRect(px(x0), px(z0), (x1 - x0) * k, (z1 - z0) * k); }); },
    blob(ch, X, Z, r, a = 1) { draw(() => { for (let i = 0; i < 13; i++) { const t = i * 0.55 + rand(), d = i ? r * (0.45 + rand() * 0.36) : 0, q = r * (i ? 0.3 + rand() * 0.3 : 0.72) * k, cx = px(X + Math.cos(t) * d), cz = px(Z + Math.sin(t) * d), g = x.createRadialGradient(cx, cz, 0, cx, cz, q); g.addColorStop(0, tone(ch, 0.75 * a)); g.addColorStop(0.55, tone(ch, 0.45 * a)); g.addColorStop(1, tone(ch, 0)); x.fillStyle = g; x.fillRect(cx - q, cz - q, q * 2, q * 2); } }); },
    disc(ch, X, Z, r, a = 1) { draw(() => { x.fillStyle = tone(ch, a); x.beginPath(); x.arc(px(X), px(Z), r * k, 0, 7); x.fill(); }); },
    // Takes all paint away again.
    wipe(x0, z0, x1, z1) { data = null; x.globalCompositeOperation = "source-over"; x.fillStyle = "#000"; x.fillRect(px(x0), px(z0), (x1 - x0) * k, (z1 - z0) * k); },
    at(X, Z, ch) { data ??= x.getImageData(0, 0, N, N).data; const u = Math.floor(px(X)), v = Math.floor(px(Z)); return u < 0 || v < 0 || u >= N || v >= N ? 0 : data[(v * N + u) * 4 + ch]; },
  };
  return api;
}

function land(W, plan, paint, mood, hits) {
  const H = W.half, tex = (paint.tex = new T.CanvasTexture(paint.canvas)), mat = new T.MeshStandardMaterial({ map: soil, roughness: 1 }), P3 = plan.paint.map(([n, hex, k]) => ({ ...tileOf(n), hex: new T.Color(hex), k }));
  tex.flipY = false;
  tex.anisotropy = 4;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tilesMap: U.tilesMap, air: U.air, maskMap: { value: tex }, grass: { value: new T.Color(mood.grass) }, wet: { value: plan.wet || 0 }, tones: { value: P3.map((p) => p.hex) }, sizes: { value: P3.map((p) => new T.Vector3(p.layer, p.size * (p.k || 1), 0)) } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vGround;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvGround = position.xy * vec2(1., -1.);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tilesMap; uniform sampler2D maskMap; uniform vec3 grass, air, tones[3], sizes[3]; uniform float wet; varying vec2 vGround; float pud;
      float dots(vec2 p) { p = fract(p * vec2(.1031, .1127)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + 1.), f.x), f.y); }
      vec3 layer(int i) { return texture(tilesMap, vec3(vGround / sizes[i].y, sizes[i].x)).rgb * tones[i]; }`)
      .replace("#include <map_fragment>", `
      vec3 a = texture2D(map, vGround / 7.).rgb, b = texture2D(map, vGround.yx / 17. + .37).rgb, g = mix(a, b, .42);
      g = mix(vec3(dot(g, vec3(.33))), g, 1.25);
      vec3 m = texture2D(maskMap, (vGround + ${H.toFixed(1)}) / ${(H * 2).toFixed(1)}).rgb;
      float n = (g.g - .13) * 1.6, big = soft(vGround * .16) * .6 + soft(vGround * .47) * .4;
      vec3 col = g * grass * (1.18 + big * .62);
      col = mix(col, layer(2) * (.74 + big * .5), smoothstep(.3, .62, m.b + n + (big - .5) * .22));
      col = mix(col, layer(1) * (.8 + big * .38), smoothstep(.4, .6, m.g + n * .5));
      col = mix(col, layer(0) * (.8 + big * .4), smoothstep(.42, .58, m.r + n * .35));
      pud = wet * smoothstep(.56, .64, soft(vGround * .32 + 7.) * .75 + soft(vGround * 1.1) * .25) * smoothstep(.5, .9, max(m.r, m.g * .9));
      diffuseColor.rgb *= mix(col, col * .34, pud);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, .08, pud);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += air * pud * .11;");
  };
  mat.customProgramCacheKey = () => "land" + H;
  const ground = new T.Mesh(new T.PlaneGeometry(H * 2, H * 2), mat);
  ground.rotation.x = -P / 2;
  ground.receiveShadow = true;
  W.root.add(ground);

  // Blades of grass in one draw call, tufts and flowers between them.
  const open = (x, z, r = 0.1) => paint.at(x, z, 0) < 70 && paint.at(x, z, 1) < 70 && paint.at(x, z, 2) < 95 && !hits(x, z, r) && !W.floors.some((f) => x > f.box[0] - 0.1 && x < f.box[2] + 0.1 && z > f.box[1] - 0.1 && z < f.box[3] + 0.1) && !plan.bare?.(x, z);
  const blade = new T.PlaneGeometry(0.05, 1, 1, 2).translate(0, 0.5, 0), bp = blade.attributes.position;
  for (let i = 0; i < bp.count; i++) { bp.setX(i, bp.getX(i) * (1 - bp.getY(i) * 0.9)); bp.setZ(i, bp.getY(i) ** 2 * 0.3); }
  const grassMat = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1 });
  grassMat.onBeforeCompile = (sh) => {
    sh.uniforms.wind = U.wind;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float wind;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.x += position.y * position.y * .22 * sin(wind * 1.6 + instanceMatrix[3].x * .5 + instanceMatrix[3].z * .3);");
  };
  const total = plan.turf, turf = new T.InstancedMesh(blade, grassMat, total), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color(), R = W.edge + 5;
  let used = 0;
  for (let i = 0, cx = 0, cz = 0; i < total * 1.6 && used < total; i++) {
    if (i % 7 === 0) { cx = rand() * R * 2 - R; cz = rand() * R * 2 - R; }
    const x = cx + rand() * 0.5 - 0.25, z = cz + rand() * 0.5 - 0.25;
    if (!open(x, z, 0)) continue;
    m4.compose(new T.Vector3(x, 0, z), q.setFromEuler(e.set(-rand() * 0.3, rand() * 6.3, 0, "YXZ")), new T.Vector3(1, 0.16 + rand() * 0.3, 1));
    turf.setMatrixAt(used, m4);
    turf.setColorAt(used++, col.setHex(mood.grass).multiply(new T.Color((plan.blades || [0x8a9452, 0x6f7f42, 0xa89a58, 0x5d7340])[i % 4])).multiplyScalar(1.15));
  }
  turf.count = used;
  turf.receiveShadow = true;
  turf.frustumCulled = false;
  W.root.add(turf);
  const b = W.batch;
  for (let i = 0; i < plan.tufts; i++) {
    const x = rand() * R * 2 - R, z = rand() * R * 2 - R, [name, hex, w, h] = plan.herbs[Math.floor(rand() ** 1.5 * plan.herbs.length)];
    if (!open(x, z, 0.12)) continue;
    b.at(x, z).on({ vary: 0.2 }, () => b.plant(name, hex, 0, 0, w * (0.8 + rand() * 0.5), h * (0.8 + rand() * 0.5), rand() * 3, 2, 0.4));
  }
  for (let i = 0; i < (plan.litter || 0); i++) { const x = rand() * W.edge * 2 - W.edge, z = rand() * W.edge * 2 - W.edge, w = 1.3 + rand() * 1.2; if (!hits(x, z, 0.4)) b.at(x, z, 0, W.floors.find((f) => !f.inside && x > f.box[0] + 0.5 && x < f.box[2] - 0.5 && z > f.box[1] + 0.5 && z < f.box[3] - 0.5)?.y || 0).mark(rand() < 0.5 ? "leavesA" : "leavesB", 0xffffff, 0, 0, w, w, rand() * 6, 0.95); }
  return { ground, turf };
}

function water(W, x, z, shape, y, hex) {
  const n = 40, rings = [0, 0.4, 0.7, 0.86, 0.94, 1], pos = [], shore = [], deep = [], idx = [], c = new T.Color(hex);
  rings.forEach((k, i) => { for (let j = 0; j <= n; j++) { const a = (j / n) * 6.28319, r = shape(a) * k; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); shore.push(k); deep.push(c.r, c.g, c.b); if (i && j < n) { const p = i * (n + 1) + j, o = p - n - 1; idx.push(o, p + 1, p, o, o + 1, p + 1); } } });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("shore", new T.Float32BufferAttribute(shore, 1));
  g.setAttribute("deep", new T.Float32BufferAttribute(deep, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  const m = new T.Mesh(g, waterMat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.renderOrder = 2;
  W.root.add(m);
  return m;
}

// Leaves and dust drift around the hero.
function leaves(W, plan) {
  const n = plan.drift?.n ?? 26, tones = plan.drift?.tones || [0xd8942e, 0xc8702a, 0xb8502a, 0xe0b048], g = new T.PlaneGeometry(0.13, 0.09), m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 1 }), n), list = [], M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), c = new T.Color();
  for (let i = 0; i < n; i++) { list.push({ x: rand() * 24, y: rand() * 6, z: rand() * 20, a: rand() * 6, v: 0.5 + rand() * 0.5 }); m.setColorAt(i, c.setHex(tones[i % tones.length])); }
  m.frustumCulled = false;
  W.root.add(m);
  W.movers.push((t, dt, hero) => {
    list.forEach((l, i) => {
      l.y -= dt * l.v * 0.75;
      l.x += dt * (0.7 + Math.sin(t * 0.9 + l.a) * 0.6);
      l.z += dt * Math.sin(t * 0.7 + l.a * 2) * 0.5;
      if (l.y < 0.03) l.y = 6;
      // Indoors nothing falls from the sky.
      const x = hero.x - 12 + ((((l.x - hero.x) % 24) + 24) % 24), z = hero.z - 9 + ((((l.z - hero.z) % 20) + 20) % 20), hide = W.houses.some((h) => x > h.box[0] - 0.4 && x < h.box[2] + 0.4 && z > h.box[1] - 0.4 && z < h.box[3] + 0.4);
      m.setMatrixAt(i, M.compose(v.set(x, hide ? -3 : l.y, z), q.setFromEuler(e.set(t * 1.7 * l.v + l.a, t * l.v + l.a, Math.sin(t + l.a))), one));
    });
    m.instanceMatrix.needsUpdate = true;
  });
}

// A drawing of the place for the round map.
function chart(W, paint) {
  const k = 5, half = W.edge + 2, c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = c.height = half * 2 * k;
  const p = (v) => (v + half) * k, img = x.createImageData(c.width, c.height);
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
    const X = i / k - half, Z = j / k - half, o = (j * c.width + i) * 4, r = paint.at(X, Z, 0), g = paint.at(X, Z, 1), b = paint.at(X, Z, 2), [R, G, B, A] = r > 120 ? [150, 158, 164, 120] : g > 120 ? [186, 180, 166, 120] : b > 130 ? [176, 146, 108, 110] : [0, 0, 0, 0];
    img.data.set([R, G, B, A], o);
  }
  x.putImageData(img, 0, 0);
  for (const f of W.floors) if (!f.inside) { x.fillStyle = "#c8c0b070"; x.fillRect(p(f.box[0]), p(f.box[1]), (f.box[2] - f.box[0]) * k, (f.box[3] - f.box[1]) * k); }
  for (const o of W.chart) {
    if (o.t === "house") {
      x.fillStyle = o.hex;
      for (const { r } of o.house.rooms) x.fillRect(p(r[0]), p(r[1]), (r[2] - r[0]) * k, (r[3] - r[1]) * k);
      x.strokeStyle = "#f0e2c8";
      x.lineWidth = 2;
      for (const w of W.walls) if (w.house === o.house && !w.see) { x.fillStyle = "#f0e2c8"; x.fillRect(p(w.x - w.hw), p(w.z - w.hd), Math.max(2, w.hw * 2 * k), Math.max(2, w.hd * 2 * k)); }
    } else { x.fillStyle = o.hex; x.beginPath(); o.pts.forEach(([a, b], i) => x[i ? "lineTo" : "moveTo"](p(a), p(b))); x.fill(); }
  }
  return { canvas: c, half };
}
export { crops, pumpkin, kit, MAT, setCut };
