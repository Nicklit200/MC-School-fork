// The table seen from above, as he makes something with his own hands: he pulls the parts into place with one finger, each of them
// does what it does, in between he sews, winds or strikes, the last touch is his, and then it rises and turns in the light. Weapons
// are told here, everything else in kits.js. Which part comes when, what he may keep and who has learned something from it is in
// table.js, how the parts look in gunparts.js, what lies around them in desk.js, what his hand does in gestures.js.
// The more often he has made a thing the faster all of it goes, and at no time has he to wait for it: both thumbs count, and whatever
// still moves by itself when he touches the glass is done at once.
// The world stands still meanwhile. The page is drawn by the renderer of the game, with a scene of its own that is gone again as
// soon as he gets up.
import * as T from "three";
import { FOLK, ITEMS } from "./data.js";
import { M } from "./models.js";
import { glyph } from "./icons.js";
import { hasOne, note, sumOf } from "./inventory.js";
import { lives } from "./people.js";
import { attempt, bounty, bring, produce, taught } from "./stock.js";
import { shotsOf } from "./guns.js";
import { knows, seek } from "./prints.js";
import { PARTS, did, doneOf, has, keep, known, knownLine, learned, leftOf, mastered, nameOf, next, paceOf, prizeOf, readyLine, shotsFor, showOf, stateOf, twice, wearFor, betterBy, word } from "./table.js";
import { more as third } from "./sets.js";
import { KITS } from "./kits.js";
import { FINGER, createGestures } from "./gestures.js";
import { rareOf } from "./rarity.js";
import { brisk } from "./skills.js";
import { BEND, CORD, cord, partOf, partsOf, pieces, wire } from "./gunparts.js";
import { band, covers, mask, rings } from "./chalk.js";
import { desk, glows } from "./desk.js";
import "./tablesound.js";
import "./kits/toolsound.js";
import "./kits/ironsound.js";
import "./kits/machinesound.js";

// The picture in points: so high it always is, and so wide at least, whatever the screen.
export const HIGH = 373, WIDE = 663;
const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, sign, round } = Math, FOV = 24, TILT = 0.3;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), basis = (a, b, c) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(...a), V(...b), V(...c)));
// How a thing can lie: on its side with the muzzle to the right, on its belly, on its round face.
const LIE = { side: basis([0, -1, 0], [1, 0, 0], [0, 0, 1]), belly: basis([0, 0, -1], [1, 0, 0], [0, -1, 0]), round: new T.Quaternion() };
const soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3, hard = (u) => u * u, span = (v, a, b) => max(0, min(1, (v - a) / (b - a)));
// The barrels of the shotgun hang on this point, so far down as long as they are open.
const HINGE = [0.316, 0.043], OPEN = 0.42;

// ---------- where everything lies ----------
// scale: so many points a metre has. at: the middle of the finished weapon. Every part: [across, down, turned by degrees].
export const SET = {
  zipgun: { scale: 450, at: [58, -12], parts: { wood: [-204, 108, -4], tube: [60, -134, 2], tape: [176, 116, 0], bolt: [268, 66, -16] } },
  pistol: { scale: 440, at: [16, -8], parts: { grip: [-212, 96, -5], barrel: [232, -84, 9], spring: [236, -28, -12], slide: [26, -130, 1.5], latch: [190, 34, 14], mag: [258, 84, 2] } },
  shotgun: { scale: 388, at: [8, -20], parts: { stock: [-214, 124, -3], body: [-32, 124, 4], spring: [84, 96, -14], barrels: [46, -134, 1.5], fore: [158, 148, -6], shells: [262, 120, 11] } },
  rifle: { scale: 340, at: [0, -16], parts: { stock: [-130, 130, -1], trigger: [102, 126, -5], barrel: [44, -134, 0.8], spring: [262, -106, -9], bolt: [266, 152, 4], scope: [244, 98, -3], mag: [180, 146, 4] } },
  crossbow: { scale: 362, at: [-22, 0], parts: { stock: [-120, 150, -1.5], spring: [-50, 76, -12], hook: [-150, 78, 8], bow: [286, -6, 2], string: [198, 148, -87], arrow: [34, -138, -2] } },
  smg: { scale: 374, at: [-4, -24], parts: { body: [-218, 120, -3], barrel: [-62, -134, 1.5], spring: [88, 102, -12], bolt: [90, 148, 7], cover: [144, -135, -1], fore: [266, 110, 6], stock: [-38, 126, 5], mag: [172, 116, -5] } },
  minigun: { scale: 316, at: [2, -14], parts: { body: [-218, 130, -2], motor: [138, -138, 4], spring: [141, 90, -14], bolt: [138, 147, 8], chip: [220, -132, -5], handle: [40, 119, 1], barrels: [-34, -141, 1], ring: [-70, 147, 0], box: [224, 119, -4] } },
};
// The last touch: which part he takes, what he does with it, and what stands above the table.
export const LAST = {
  zipgun: { id: "bolt", how: "pull", back: 0.075, text: "Оттяните болт" },
  pistol: { id: "slide", how: "pull", back: 0.085, text: "Передёрните затвор" },
  shotgun: { id: "barrels", how: "close", text: "Закройте стволы" },
  rifle: { id: "bolt", how: "pull", back: 0.1, text: "Передёрните затвор", arrow: [-64, -38] },
  crossbow: { id: "string", how: "draw", text: "Натяните тетиву" },
  smg: { id: "bolt", how: "pull", back: 0.105, text: "Передёрните затвор" },
  minigun: { id: "barrels", how: "spin", text: "Раскрутите стволы" },
};

// ---------- light that is drawn ----------
// Chalk, the glow of a free place and the spark that runs along an edge: all of it is one band around a shape.
const LINE = {
  uniforms: { hue: { value: null }, ink: { value: 0 }, head: { value: -1 }, dash: { value: 0 }, grain: { value: 0 } },
  vertexShader: "attribute vec3 at; varying vec3 vAt; varying vec2 vP; void main() { vAt = at; vP = (modelMatrix * vec4(position, 1.)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform vec3 hue; uniform float ink, head, dash, grain; varying vec3 vAt; varying vec2 vP;
    float dot2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float rough(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dot2(i), dot2(i + vec2(1., 0.)), f.x), mix(dot2(i + vec2(0., 1.)), dot2(i + vec2(1., 1.)), f.x), f.y); }
    void main() {
      float side = abs(vAt.z), a = ink * (1. - smoothstep(.25, 1., side));
      if (grain > 0.) a = ink * (1. - smoothstep(.62, 1., side)) * smoothstep(.2, .62, rough(vP * grain) * .62 + rough(vP * grain * 2.6) * .5 - side * .12);
      if (dash > 0.) a *= smoothstep(.2, .26, abs(fract(vAt.y / dash) - .5));
      if (head > -.5) { float d = head - vAt.x; a += step(0., d) * exp(-d * 17.) * (1. - smoothstep(.0, 1., side + d * 1.6)) * 1.4; }
      gl_FragColor = vec4(hue, a);
      #include <colorspace_fragment>
    }`,
};
const GOLD = 0xffc65a;
const layout = (k) => SET[k] || { scale: KITS[k].scale, at: KITS[k].at, parts: Object.fromEntries(KITS[k].parts.map((p) => [p.id, p.at])) };

// g: what the game lends: { R, scene, s, play, say, gainXp, save, changed, nowhere, resize, mild, panel, rest, resume, tell, waits }.
export function createTable(g) {
  const { s } = g;
  let on = null;

  // Is there room for it, and everything it takes? Tried out and taken back again, so that he does not work for nothing.
  function room(k, n = 1) {
    let got = null;
    const took = s.took && { ...s.took };
    attempt(s, () => { got = produce(s, k, n, 1); return false; });
    if (took) s.took = took;
    return got;
  }
  // times: so many of a small thing. The first one is made by his hands, the others lie there at the end.
  // at: at the loom, where every third one brings one more, see sets.js.
  function open(k, times = 1, at = "") {
    if (on || !has(k)) return false;
    if (!knows(s, k)) { g.play("full"); g.say(seek(k)); return false; }
    if (KITS[k] && hasOne(s, k)) { g.play("full"); g.say(ITEMS[k].name + ": уже есть"); return false; }
    const got = room(k);
    if (!got || got === "full") { g.play("full"); if (got) g.say(g.nowhere()); return false; }
    if (!g.panel().mode) g.rest();
    on = sit(k, KITS[k] && (ITEMS[k].max || 1) > 1 ? max(1, Math.floor(times)) : 1, at);
    return true;
  }

  // ---------- he sits down ----------
  function sit(k, times, station = "") {
    const { R } = g, kit = KITS[k] || null, set = layout(k), S = set.scale, start = performance.now(), scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 2, 0.02, 40), junk = [], keepJunk = (v) => (junk.push(v), v), moves = [];
    const light = glows(), where = !kit ? (k === "zipgun" ? "ground" : "bench") : kit.where === "hand" ? (s.zone ? "ground" : "home") : kit.where, outside = where === "ground", day = where === "kitchen", forge = where === "forge", first = !known(s, k), pace = paceOf(s, k), show = showOf(s, k), lie0 = k === "crossbow" ? LIE.belly : LIE.side;
    for (const o of Object.values(light)) keepJunk(o);
    let { n, bad, open: undone } = stateOf(s, k), rests = n - (undone ? 1 : 0), work = null, still2 = 0, seenFor = 0, slips = 0, phase = "build", grip = null, clock = 0, wall = 0, ready0 = 0, size = "", W = 0, H = 0, f = 1, cx = 0, cy = 0, wide = WIDE, table = null, reading = 0, read = false, shown = null, given = null, quake = 0, over = false;

    // How far down the list in the window was: there he finds it again.
    const down0 = document.querySelector("#overlay .list")?.scrollTop || 0;

    // ---------- the frame around the picture ----------
    const el = document.createElement("div");
    el.id = "table";
    el.style.setProperty("--pace", pace.toFixed(2));
    el.innerHTML = '<p class="line" role="status"></p><b class="tag" hidden></b><i class="ring" hidden><b></b><i></i></i><i class="mark" hidden></i><i class="finger" hidden>' + FINGER + '</i><button class="shut" data-t="shut" aria-label="Закрыть">' + glyph("close") + '</button><div class="prize" hidden></div>';
    const $ = (q) => el.querySelector(q), bar = $(".line"), tag = $(".tag");
    let told = 0;
    const line = (text, sec = 2.6, cls = "") => { bar.textContent = text; bar.className = "line on " + cls; told = sec; };

    // ---------- the picture ----------
    // The same kinds of light as in the yard: with others the renderer would have to build all its programs anew.
    const sun = new T.DirectionalLight(outside ? 0xfff2e0 : day ? 0xfff0d2 : 0xffe4c0, outside ? 2.7 : day ? 2.9 : 2.35), sky = new T.HemisphereLight(outside ? 0xd6e2e6 : day ? 0xdfe6ea : 0xb9cbe0, outside ? 0x6a5a40 : day ? 0x7a6448 : 0x57493c, outside || day ? 1.25 : 1.15), lamps = [];
    scene.fog = new T.Fog(0, 60, 90);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    scene.add(sun, sun.target, sky);
    let many = 0;
    g.scene?.traverseVisible((o) => { if (o.isPointLight) many++; });
    for (let i = 0; i < max(1, many); i++) { const l = new T.PointLight(forge ? 0xff7428 : 0xffb765, 0, 4, 1.4); lamps.push(l); scene.add(l); }

    // From a point of the picture to a point of the table, and back.
    const ray = new T.Raycaster(), flat = new T.Plane(V(0, 1, 0), 0), v = V(), px = (u) => cx + u * f, py = (w) => cy + w * f;
    const ground = (x, y, high = 0) => { ray.setFromCamera({ x: (x / W) * 2 - 1, y: 1 - (y / H) * 2 }, cam); flat.constant = -high; const to = V(); return ray.ray.intersectPlane(flat, to) || to; };
    const point = (p) => { v.copy(p).project(cam); return [(((v.x + 1) * W) / 2 - cx) / f, (((1 - v.y) * H) / 2 - cy) / f]; };

    // ---------- the parts ----------
    const gun = new T.Group(), hinge = new T.Group();
    gun.quaternion.copy(lie0);
    hinge.position.set(0, ...HINGE);
    gun.add(hinge);
    scene.add(gun);
    const whole = new T.Box3(), corners = (b) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
    const parts = partsOf(k).map((id, i) => {
      const spec = partOf(k, id), { main, more } = pieces(k, id), box = new T.Box3(), loose = new T.Box3(), firm = new T.Box3(), q = { id, i, spec, g: new T.Group(), body: new T.Group(), own: {}, job: null };
      const fit = (kit, b) => { for (const l of Object.values(kit.parts)) for (const o of l) { o.computeBoundingBox(); b.union(o.boundingBox); } };
      fit(main, box);
      fit(main, firm);
      // "_name" is only there while it lies loose, or until his hand takes it away, "+name" only once the part is in its place.
      for (const m of more) { fit(m.kit, m.name[0] === "_" ? loose : box); if (!"_+".includes(m.name[0])) fit(m.kit, firm); }
      // The string is measured as it hangs before anybody draws it.
      if (id === "string") box.set(V(-0.316, 0.372, -0.04), V(0.316, 0.404, -0.026));
      whole.union(box);
      q.c = box.getCenter(V());
      const put = (kit, to, at) => { if (Object.keys(kit.parts).length) for (const o of [...kit.mesh(to).children]) o.geometry.translate(-at.x, -at.y, -at.z); };
      put(main, q.body, q.c);
      for (const m of more) { const at = V(m.at[2], m.at[0], m.at[1]), h = (q.own[m.name] = new T.Group()); h.position.copy(at).sub(q.c); h.userData.drawn = m.drawn; h.userData.at = h.position.clone(); put(m.kit, h, at); q.body.add(h); }
      q.g.add(q.body);
      q.box = box;
      q.lie = LIE[spec.lie] || lie0;
      // How far its middle is above the cloth, and how thick it is as it lies there.
      if (kit) loose.union(firm);
      const b = loose.isEmpty() ? box.clone() : loose;
      q.shape = { size: b.getSize(V()), off: b.getCenter(V()).sub(q.c) };
      if (spec.floor !== undefined) b.max.z = spec.floor;
      const ys = corners(b).map((p) => p.sub(q.c).applyQuaternion(q.lie).y);
      q.low = -min(...ys);
      q.tall = max(...ys) - min(...ys);
      q.host = spec.swings ? hinge : gun;
      q.local = q.c.clone().sub(q.host === hinge ? hinge.position : V());
      return q;
    }), of = (id) => parts.find((q) => q.id === id);
    const middle = whole.getCenter(V());
    // The weapon lies on what is thickest of it. The crossbow stands on its belly, its grip is not seen from above.
    const floor = k === "crossbow" ? 0.05 : null, bottom = min(...corners(floor === null ? whole : new T.Box3(whole.min, V(whole.max.x, whole.max.y, floor))).map((p) => p.clone().sub(middle).applyQuaternion(lie0).y));
    const home = V();

    // ---------- the string of the crossbow ----------
    const string = of("string"), limbs = of("bow"), pull = { drawn: 0, bow: 0, wave: 1, shake: 0 };
    function strung() {
      if (!string) return;
      const pts = cord(pull.drawn, pull.bow).map(([x, y, z], i, l) => { const u = i / (l.length - 1), a = sin(u * P); return [x, y + pull.wave * (sin(u * 9) * 0.017 + sin(u * 4 + 1) * 0.012) + pull.shake * a, z]; }), w = wire(pts, CORD, 6).toNonIndexed(), to = string.own.cord.children[0].children[0].geometry.attributes;
      to.position.array.set(w.attributes.position.array);
      to.normal.array.set(w.attributes.normal.array);
      to.position.needsUpdate = to.normal.needsUpdate = true;
      w.dispose();
      for (const side of ["left", "right"]) { const h = limbs.own[side]; h.rotation.z = BEND * pull.bow * h.userData.drawn; }
    }

    // ---------- lines and glows ----------
    const lines = new T.Group(), ink = (hue, more) => { const m = keepJunk(new T.ShaderMaterial({ ...LINE, uniforms: T.UniformsUtils.clone(LINE.uniforms), transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide, ...more })); m.uniforms.hue.value = new T.Color(hue); return m; };
    scene.add(lines);
    // The corners of all its triangles, seen from above.
    function shadowOf(list) {
      const tris = [];
      for (const q of list) q.g.traverseVisible((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); tris.push(v.x, v.z); } });
      return tris;
    }
    // Puts a part where it belongs, for as long as fn needs it there.
    function seated(list, fn) {
      const old = list.map((q) => [q.g.parent, q.g.position.clone(), q.g.quaternion.clone()]);
      list.forEach((q) => { q.host.add(q.g); q.g.position.copy(q.local); q.g.quaternion.identity(); for (const [name, h] of Object.entries(q.own)) if (!kit || "_+".includes(name[0])) h.visible = name[0] !== "_"; });
      gun.updateMatrixWorld(true);
      const r = fn();
      list.forEach((q, i) => { const [p, a, b] = old[i]; if (p) p.add(q.g); else q.g.removeFromParent(); q.g.position.copy(a); q.g.quaternion.copy(b); dressed(q); });
      return r;
    }
    // Loose it is a roll of tape, in its place it is two turns of it.
    // In a recipe such a thing stays until a movement of his hand takes it away, see "falls" in gestures.js.
    const dressed = (q) => { for (const [name, h] of Object.entries(q.own)) if (kit) { if (name[0] === "_") h.visible = q.gone?.[name] === undefined ? !q.in : !q.gone[name]; else if (name[0] === "+") h.visible = !!q.in; } else h.visible = !q.spec.act || q.spec.act !== "wind" || (name[0] === "_") === !q.in; };
    const strip = (list, w, y, mat) => { const b = band(list, w / S, y), geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(b.pos, 3)); geo.setAttribute("at", new T.Float32BufferAttribute(b.at, 3)); geo.setIndex(b.idx); const m = new T.Mesh(geo, mat); m.frustumCulled = false; return m; };
    const chalk = ink(outside ? 0xf6f0d6 : 0xf4f6f2, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), dots = ink(outside ? 0xf6f0d6 : 0xf4f6f2, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    Object.assign(chalk.uniforms, { grain: { value: S * 0.85 }, ink: { value: 0.88 } });
    Object.assign(dots.uniforms, { grain: { value: S * 0.5 }, ink: { value: 0.42 }, dash: { value: 15 / S } });
    // Everything that changes a thing of kits.js, in the order in which it happens: what a part does by itself, what his hand does with
    // it, the last touch. made: what is done. all: as it will be at the very end, for the outline.
    const made = new Set(), paced = (step) => { if (ease === 1 || !["rub", "wind", "turn"].includes(step.do)) return step; if (!quick.has(step)) quick.set(step, { ...step, ...(step.do === "rub" ? { times: max(1, (step.times || 3) * ease) } : step.do === "turn" ? { turns: (step.turns || 2) * ease } : {}) }); return quick.get(step); };
    // Whoever has made it before, or has a trained hand, is done with it sooner.
    const ease = (1 - brisk(s)) / pace, quick = new Map(), chain = !kit ? [] : [...parts.flatMap((q) => [q.spec.act, q.spec.then].filter((o) => typeof o === "object" && o).map((o) => [paced(o), q])), [paced(kit.last), of(kit.last.on) || parts.at(-1)]];
    function restate(all) {
      for (const [o, q] of [...chain].reverse()) if (!all && !made.has(o)) hands.set(o, q, 0);
      for (const [o, q] of chain) if (all || made.has(o)) hands.set(o, q, 1);
      if (!all && work && !work.over && !made.has(work.step)) hands.set(work.step, work.of, work.u);
    }
    // The chalk line of the finished weapon, and thinner ones for its parts.
    function draw() {
      for (const m of [...lines.children]) { m.geometry.dispose(); m.removeFromParent(); }
      const swing = hinge.rotation.x;
      hinge.rotation.x = 0;
      const y = 2.6 / S, cell = 2 / S, wave = pull.wave;
      if (string) { pull.wave = 0; strung(); }
      restate(true);
      lines.add(strip(rings(mask(seated(parts, () => shadowOf(parts)), cell, 5.5 / S)), 3.4, y, chalk));
      for (const q of parts) if (!q.spec.inside || ["pistol", "rifle", "smg", "shotgun"].includes(k)) lines.add(strip(rings(mask(seated([q], () => shadowOf([q])), cell, q.spec.sound === "spring" ? 6 / S : 0)), 1.7, y, dots));
      restate();
      hinge.rotation.x = swing;
      if (string) { pull.wave = wave; strung(); }
      gun.updateMatrixWorld(true);
      for (const m of lines.children) { m.renderOrder = 1; m.visible = !shown; }
    }
    // The free place of a part: a soft gold surface with a bright edge, just above everything that lies there already.
    const lit = { color: GOLD, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }, fill = keepJunk(new T.MeshBasicMaterial({ ...lit, side: T.DoubleSide })), edge = ink(GOLD, { blending: T.AdditiveBlending }), run = ink(0xffe9b8, { blending: T.AdditiveBlending, depthTest: false }), hot = keepJunk(new T.MeshBasicMaterial(lit));
    const place = new T.Group(), spark = new T.Group();
    scene.add(place, spark);
    const empty = (o) => { for (const m of [...o.children]) { m.geometry.dispose(); m.removeFromParent(); } };
    let shines = 0, shineFor = 0, bright = 1;
    function shine(q, sec = 1.5, how = 1) {
      if (place.userData.of !== q) {
        empty(place);
        place.userData.of = q;
        // Shown is where it will lie in the end, also if it moves there by itself once it is in.
        restate(true);
        // It is drawn above everything that stands there, and yet he sees it where the part belongs, deep down in a case as well.
        const coil = q.spec.sound === "spring", y = height() + 3 / S, e0 = cam.position, k0 = min(1, (e0.y - y) / (e0.y - target(q).p.y)), list = rings(mask(seated([q], () => shadowOf([q])), 2 / S, (coil ? 7 : 1.5) / S), !coil).map((r) => r.map(([x, z]) => [e0.x + (x - e0.x) * k0, e0.z + (z - e0.z) * k0])), shape = [];
        restate();
        for (const r of list) { const s2 = new T.Shape(r.map(([x, z]) => new T.Vector2(x, z))); shape.push(s2); }
        if (shape.length) { const outer = shape.shift(); outer.holes = shape.filter((h) => inside(outer.getPoints(), h.getPoints()[0])); const m = new T.Mesh(new T.ShapeGeometry([outer, ...shape.filter((h) => !outer.holes.includes(h))]).rotateX(P / 2), fill); m.position.y = y; m.renderOrder = 3; place.add(m); }
        const e = strip(list, 7, y, edge);
        e.renderOrder = 4;
        place.add(e);
      }
      shines = clock;
      shineFor = sec;
      bright = how;
    }
    const inside = (l, p) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i].y > p.y !== l[j].y > p.y && p.x < ((l[j].x - l[i].x) * (p.y - l[i].y)) / (l[j].y - l[i].y) + l[i].x) c = !c; return c; };
    // How high the weapon is where most of it lies.
    let tall = 0;
    const stand = new T.Box3(), height = () => tall, measure = () => { stand.makeEmpty(); for (const q of parts) if (q.in && q.g.parent === q.host) stand.expandByObject(q.g); tall = stand.isEmpty() ? 0 : stand.max.y; if (shineFor) again(place.userData.of); };
    // A quick hand holds the next part already when this one sits down: its place is to be seen above that.
    const again = (q) => { if (!q || q.in) return; place.userData.of = null; shine(q, shineFor, bright); };
    // What he holds flies over what stands there and not through it: 0 far away, 1 as soon as the two touch as seen from above.
    const over2 = (q) => { if (!tall) return 0; const b = new T.Box3().setFromPoints(corners(new T.Box3().setFromCenterAndSize(q.shape.off, q.shape.size)).map((p) => p.applyQuaternion(q.g.quaternion).add(q.g.position))); return soft(span(hypot(max(0, stand.min.x - b.max.x, b.min.x - stand.max.x), max(0, stand.min.z - b.max.z, b.min.z - stand.max.z)) * S, 56, 10)); };
    // A spark runs once around the part that has just gone in.
    function glint(q) {
      empty(spark);
      const list = rings(mask(shadowOf([q]), 2 / S, (q.spec.sound === "spring" ? 7 : 1) / S)), m = strip(list, 7.5, new T.Box3().setFromObject(q.g).max.y + 1 / S, run);
      m.renderOrder = 5;
      spark.add(m);
      move(0.5, (u) => { run.uniforms.head.value = out(u) * 1.35; run.uniforms.ink.value = 0; }, () => empty(spark));
    }
    // Small lights that fly off.
    const motes = [], fly = (x, y, z, many2, far, hue = 0xffd890, big = 9) => { for (let i = 0; i < many2; i++) { const m = motes.find((o) => o.life <= 0); if (!m) return; const a = Math.random() * 2 * P, r = (0.35 + Math.random() * 0.65) * far; Object.assign(m, { life: 0.28 + Math.random() * 0.32, all: 0.6, vx: cos(a) * r, vz: sin(a) * r, vy: (0.4 + Math.random()) * far * 0.7, big: (big * (0.5 + Math.random() * 0.7)) / S, fall: 1 }); m.o.material.color.setHex(hue); m.o.position.set(x, y, z); } };

    // ---------- things that move ----------
    function move(sec, fn, then) { moves.push({ t: 0, sec, fn, then }); }
    const wait = (sec, then) => move(sec, () => {}, then);
    // Does he have to wait for something that moves by itself? Then it is done at once, as soon as he touches the glass.
    const late = () => phase === "rise" || ((phase === "hand" || (phase === "last" && !!kit)) && (!work || work.over)) || (phase === "build" && n >= parts.length);
    function hurry() { for (let i = 0; i < 99 && moves.length && late(); i++) for (const m of moves.splice(0)) { m.fn(1); if (over) return; m.then?.(); if (over) return; } }
    // The bench booms, and what lies around on it jumps, everything as it likes, and rattles when it lands.
    const hop = (n) => { for (const o of table.root.children) { if (!o.userData.hops) continue; const home2 = (o.userData.home ??= [o.position.y, o.rotation.x, o.rotation.z]), high = (13 + Math.random() * 12) * n, a = (Math.random() - 0.5) * 0.3 * n, b = (Math.random() - 0.5) * 0.3 * n; move(0.3 + Math.random() * 0.12, (u) => { const v = sin(min(1, u * 1.55) * P), w = u > 0.65 ? 0.22 * sin(((u - 0.65) / 0.35) * P) : 0; o.position.y = home2[0] + high * max(v, w); o.rotation.x = home2[1] + a * max(0, v); o.rotation.z = home2[2] + b * max(0, v); }, () => { o.position.y = home2[0]; o.rotation.x = home2[1]; o.rotation.z = home2[2]; g.play("desk-lay", 0.5); }); } };
    // The weapon gives way a little when something hits it, and swings back.
    const nudge = { x: 0, z: 0, a: 0, vx: 0, vz: 0, va: 0 };
    const push = (x, z, a = 0) => { nudge.vx += x / S; nudge.vz += z / S; nudge.va += a; };
    // Its place in the weapon as a pose of the world. at: how far it still is from there, in metres of the weapon.
    const target = (q, at = [0, 0, 0]) => { q.host.updateWorldMatrix(true, false); return { p: q.host.localToWorld(q.local.clone().add(V(at[2] || 0, at[0], at[1]))), a: q.host.getWorldQuaternion(new T.Quaternion()) }; };

    // ---------- the picture fits the screen ----------
    function fit() {
      const css = getComputedStyle(document.documentElement), pad = (name) => parseFloat(css.getPropertyValue(name)) || 0;
      W = innerWidth; H = innerHeight;
      const l = pad("--sl"), r = W - pad("--sr"), t = pad("--st"), b = H - pad("--sb") * 0.6;
      f = min((b - t) / HIGH, (r - l) / WIDE) || 1;
      cx = (l + r) / 2; cy = (t + b) / 2;
      wide = W / f;
      R.setPixelRatio(min(g.mild?.() ? 1.25 : 2.25, window.devicePixelRatio || 1));
      R.setSize(W, H);
      cam.aspect = W / H;
      cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
      const far = H / f / (2 * Math.tan((FOV * P) / 360)) / S;
      cam.position.set(0, far * cos(TILT), far * sin(TILT));
      cam.lookAt(0, 0, 0);
      cam.near = far * 0.2;
      cam.far = far * 2.4;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      el.style.setProperty("--f", f);
      // The table around it is drawn anew when it has become wider or narrower.
      const need = round(max(WIDE, min(1100, wide)) / 10) * 10;
      if (table?.wide !== need) {
        if (table) clear(table);
        read = false;
        reading = 0;
        table = Object.assign(desk(k, need, where), { wide: need });
        table.root.scale.setScalar(1 / S);
        scene.add(table.root);
      }
      const half = (max(WIDE, wide) / 2 / S) * 1.12, deep = (H / f / 2 / S) * 1.2, a = outside ? V(-0.5, 1, -0.62) : day ? V(-0.62, 0.92, -0.5) : V(-0.74, 1.12, -0.42);
      sun.position.copy(a.normalize().multiplyScalar(2.4));
      Object.assign(sun.shadow.camera, { left: -half, right: half, top: deep * 1.1, bottom: -deep * 1.1, near: 0.4, far: 4.6 });
      sun.shadow.normalBias = 0.6 / S;
      sun.shadow.camera.updateProjectionMatrix();
      if (!outside && !day) { lamps[0].position.set((-wide / 2 + 96) / S, 190 / S, -30 / S); lamps[0].distance = 1500 / S; }
      // The weapon, and everything that is not in it yet.
      const p = ground(px(set.at[0]), py(set.at[1]), -bottom);
      home.copy(p).sub(middle.clone().applyQuaternion(lie0));
      gun.position.copy(home);
      gun.updateMatrixWorld(true);
      for (const q of parts) {
        const [u, w, turn] = set.parts[q.id], to = ground(px(u), py(w), q.low);
        q.rest = { p: V(to.x, q.low, to.z), a: new T.Quaternion().setFromAxisAngle(V(0, 1, 0), (-turn * P) / 180).multiply(q.lie) };
        q.rim = null;
        if (!q.in) { q.job = null; q.waits = false; q.g.position.copy(q.rest.p); q.g.quaternion.copy(q.rest.a); }
      }
      draw();
      place.userData.of = null;
      empty(place);
      size = W + "x" + H;
    }
    const clear = (o) => { o.root.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); o.root.removeFromParent(); for (const j of o.junk) j.dispose(); };

    // ---------- which part is under the finger ----------
    // The four corners of what it covers, in points, a little larger where it is too thin for a finger.
    function outline(q) {
      const { size: size2, off } = q.shape, at = [[-1, -1], [1, -1], [1, 1], [-1, 1]], lies = q.spec.lie === "round" ? ["x", "z"] : (q.spec.lie === "belly" || k === "crossbow") ? ["y", "x"] : ["y", "z"], least = 22.5 / f;
      const ends = at.map(([i, j]) => { const c = V(); c[lies[0]] = (size2[lies[0]] / 2) * i; c[lies[1]] = (size2[lies[1]] / 2) * j; return point(c.add(off).applyQuaternion(q.rest.a).add(q.rest.p)); });
      const mid = [(ends[0][0] + ends[2][0]) / 2, (ends[0][1] + ends[2][1]) / 2], e1 = [ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]], e2 = [ends[3][0] - ends[0][0], ends[3][1] - ends[0][1]], l1 = hypot(...e1) || 1, l2 = hypot(...e2) || 1;
      return { mid, a: [e1[0] / l1, e1[1] / l1], b: [e2[0] / l2, e2[1] / l2], w: max(least, l1 / 2), h: max(least, l2 / 2) };
    }
    // How far a point is from it, 0 if it is on it.
    const away = (o, x, y) => { const dx = x - o.mid[0], dy = y - o.mid[1]; return hypot(max(0, abs(dx * o.a[0] + dy * o.a[1]) - o.w), max(0, abs(dx * o.b[0] + dy * o.b[1]) - o.h)); };
    // Its true shape on the table, once somebody asks for it.
    const shapeOf = (q) => { if (!q.rim) { q.g.updateWorldMatrix(true, true); const m = mask(shadowOf([q]), 3 / S), rim = []; for (let z = 1; z < m.h - 1; z++) for (let x = 1; x < m.w - 1; x++) { const k0 = z * m.w + x; if (m.on[k0] && !(m.on[k0 - 1] && m.on[k0 + 1] && m.on[k0 - m.w] && m.on[k0 + m.w])) rim.push(m.x0 + (x + 0.5) * m.cell, m.z0 + (z + 0.5) * m.cell); } q.rim = rim; q.cover = m; } return q; };
    function at(x, y) {
      const u = (x - cx) / f, w = (y - cy) / f;
      let best = null, bd = 1e9;
      for (const q of parts) {
        if (q.in || hangs(q)) continue;
        // One that is still sliding back, or waits over its place, can be caught there.
        if (q.job) { const [a, b] = point(q.g.position), d = hypot(a - u, b - w) + 5; if (d < min(40, bd)) { bd = d; best = q; } continue; }
        const { rim, cover } = shapeOf(q), p = ground(x, y, q.low), o = outline(q), small = min(o.w, o.h) < 24 / f;
        // What he touches is what he means. Beside it a small part has more room around it than a large one.
        let d = covers(cover, p.x, p.z) ? -1 : 1e9;
        if (d > 0) { for (let i = 0; i < rim.length; i += 2) d = min(d, hypot(rim[i] - p.x, rim[i + 1] - p.z)); d *= S; const beside = away(o, u, w); if (small ? beside > 9 : d > 9) { if (small || beside || d > 70) continue; d += 14; } if (small) d *= 0.45; }
        if (d < bd) { bd = d; best = q; }
      }
      return best;
    }
    // Is this point where the weapon comes together?
    function zone(u, w, more = 0) {
      const b = corners(whole).map((p) => point(p.applyQuaternion(lie0).add(home)));
      return u > min(...b.map((p) => p[0])) - more && u < max(...b.map((p) => p[0])) + more && w > min(...b.map((p) => p[1])) - more && w < max(...b.map((p) => p[1])) + more;
    }

    // ---------- he pulls a part ----------
    const loud = (q, base = 1) => g.play({ wood: "desk-wood", steel: "desk-steel", slide: "desk-steel", bolt: "desk-steel", cloth: "desk-cloth", leather: "desk-leather", stone: "desk-stone", rope: "desk-rope", splash: "desk-splash", glass: "desk-glass", dough: "desk-dough", click: "desk-click", spring: "desk-spring", mag: "desk-mag", tape: "desk-tape", lid: "desk-lid", shells: "desk-click", string: "desk-string", box: "desk-mag" }[q.spec.sound] || "desk-steel", base);
    const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* Not everywhere. */ } };
    // What hangs on his fingers: with two thumbs he may hold two parts at once.
    const holds = [], heldBy = (id) => holds.find((o) => o.id === id), hangs = (q) => holds.some((o) => o.q === q);
    // Is it the turn of this part? 2: yes. 1: as soon as the one before it is in, which hangs on his other thumb or wants his hand. 0: no.
    const turnOf = (q) => (q.i === n && phase === "build" ? 2 : q.i >= n && parts.slice(n, q.i).every((p) => p.waits || hangs(p)) ? 1 : 0);
    // What is done so far is written down. open: his hand is not done with the last of them.
    const write = () => { keep(s, k, n, bad, phase === "hand"); g.save(); };
    function take(q, e) {
      const p = ground(e.clientX, e.clientY, q.g.position.y);
      holds.push({ q, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, off: V(q.g.position.x - p.x, 0, q.g.position.z - p.z), touch: e.pointerType !== "mouse", t: 0, vx: 0, vz: 0 });
      q.job = null;
      q.waits = false;
      tag.textContent = nameOf(k, q.id);
      tag.hidden = false;
      g.play("desk-take");
      if (first && next(k, n) === q.id) shine(q, 30, 1.25);
      hands.seen({ how: "drag" });
      el.classList.add("holds");
    }
    // Back to where it lay.
    function lay(q, sec = 0.34) {
      const from = q.g.position.clone(), a = q.g.quaternion.clone(), job = (q.job = {}), high = max(0, from.y - q.rest.p.y);
      move(sec, (u) => { if (q.job !== job) return; const w = out(u); q.g.position.lerpVectors(from, q.rest.p, w); q.g.position.y = q.rest.p.y + high * (1 - soft(u)); q.g.quaternion.slerpQuaternions(a, q.rest.a, w); }, () => { if (q.job === job) { q.job = null; g.play("desk-lay", 0.8); } });
    }
    function drop(o) {
      holds.splice(holds.indexOf(o), 1);
      const more = holds.at(-1);
      if (more) tag.textContent = nameOf(k, more.q.id);
      tag.hidden = !more;
      el.classList.toggle("holds", !!more);
      if (place.userData.of === o.q) shineFor = 0;
      return o.q;
    }
    // Where his finger wants it. The part comes along a little late: a quick flick is over before it has got there, and counts all the same.
    const wish = (o, high) => ground(o.x, o.y - (o.touch ? 15 * out(min(1, o.t / 0.3)) : 0) * f, high).add(o.off);
    function release(o) {
      const { q } = o, far = hypot(o.x - o.x0, o.y - o.y0) / f, [u, w] = point(wish(o, max(q.low + 30 / S, q.g.position.y))), [a, b] = point(target(q).p), d = min(gapOf(q), hypot(u - a, w - b)), turn = turnOf(q);
      drop(o);
      // A mere touch: it hops and lies there again.
      if (far < 12 && d > 60) return lay(q, 0.2);
      if (turn && (d < 95 || zone(u, w, 12) || zone((o.x - cx) / f, (o.y - cy) / f))) return turn > 1 ? seat(q) : stay(q);
      if (!turn && (d < 60 || zone(u, w, -4))) return refuse(q);
      lay(q);
    }
    // The one before it is not in yet: it waits over its place, and goes in by itself as soon as it can, see step().
    function stay(q) {
      const from = q.g.position.clone(), a = q.g.quaternion.clone(), job = (q.job = {});
      q.waits = true;
      move(0.14, (u) => { if (q.job !== job) return; const to = target(q, q.spec.from || [0, 0]), w = soft(u); q.g.position.lerpVectors(from, to.p, w); q.g.position.y = from.y + (max(to.p.y, height() + q.tall * 0.5) + 14 / S - from.y) * w; q.g.quaternion.slerpQuaternions(a, to.a, w); });
    }
    // How far it is from its place, in points as he sees it.
    const gapOf = (q) => { const [a, b] = point(q.g.position), [c, d] = point(target(q).p); return hypot(a - c, b - d); };
    // It does not go in yet: it knocks against the weapon and slides back. The second time at the same place he is told.
    function refuse(q) {
      bad++;
      slips++;
      write();
      const from = q.g.position.clone(), to = target(q).p, dx = to.x - from.x, dz = to.z - from.z, l = hypot(dx, dz) || 1, step = min(l, 13 / S), job = (q.job = {});
      move(0.075, (u) => { if (q.job !== job) return; q.g.position.x = from.x + (dx / l) * step * hard(u); q.g.position.z = from.z + (dz / l) * step * hard(u); q.g.position.y = from.y - (from.y - q.low) * 0.35 * hard(u); }, () => {
        g.play("desk-no");
        buzz(18);
        push((dx / l) * 90, (dz / l) * 90, 0.35 * sign(dx || 1));
        if (q.job === job) lay(q, 0.46);
        if (slips > 1) { line("Сначала " + nameOf(k, next(k, n)).toLowerCase(), 2.8, "warn"); shine(of(next(k, n)), 1.8); }
      });
    }
    // It is his turn: a short glide, and it sits.
    function seat(q) {
      n++;
      slips = 0;
      q.in = true;
      // His hand has something to do with this one: until that is done nothing else can be taken, also while it is still busy with itself.
      if (q.spec.then) phase = "hand";
      write();
      if (bar.classList.contains("warn")) told = 0;
      const from = q.g.position.clone(), a = q.g.quaternion.clone(), way = q.spec.from || [0, 0], job = (q.job = {});
      const inn = () => {
        q.host.add(q.g);
        q.g.position.copy(q.local);
        q.g.quaternion.identity();
        gun.updateMatrixWorld(true);
        dressed(q);
        measure();
        loud(q);
        buzz(9);
        const l = hypot(way[0], way[1], way[2] || 0) || 1, w = V(0, -way[0] / l, -way[1] / l).applyQuaternion(gun.quaternion);
        push(w.x * 70, w.z * 70, (w.x * 0.12 + w.z * 0.2) * (q.i ? 1 : 0));
        if (typeof q.spec.act !== "object") glint(q);
        const p = target(q).p;
        fly(p.x - (w.x * 26) / S, p.y + q.tall / 2, p.z - (w.z * 26) / S, 7, 150 / S);
        const act = typeof q.spec.act === "object" ? byItself : ACTS[q.spec.act] || ACTS.rest;
        act(q, () => (q.spec.then ? handle(q) : onward()));
      };
      move(0.14, (u) => { if (q.job !== job) return; const to = target(q, way), w = soft(u); q.g.position.lerpVectors(from, to.p, w); q.g.position.y = from.y + (max(to.p.y, height() + q.tall * 0.35) - from.y) * w; q.g.quaternion.slerpQuaternions(a, to.a, w); }, () => {
        const up = q.g.position.clone();
        move(0.11, (u) => { if (q.job !== job) return; const to = target(q, way.map((c) => c * (1 - hard(u)))); q.g.position.copy(to.p); q.g.position.y = to.p.y + (up.y - to.p.y) * (1 - hard(u)); q.g.quaternion.copy(to.a); }, inn);
      });
    }

    // What comes next: his hand, another part, or the last touch. rests: so many parts are in and quiet. A quick hand lays the last one
    // down while the one before it is still busy with itself: the last touch waits for both of them.
    function onward() {
      if (++rests >= parts.length) wait(0.22, last);
      else if (first) wait(0.25, () => { if (phase === "build" && !holds.length && n < parts.length) shine(of(next(k, n)), 2.2); });
    }
    // He works on what has just gone in, see gestures.js. Nothing else can be taken meanwhile.
    function handle(q) {
      phase = "hand";
      still2 = 0;
      const step = paced(q.spec.then);
      work = hands.start(step, q, () => { made.add(step); work = null; phase = "build"; told = 0; write(); measure(); draw(); onward(); });
      adopt();
    }
    // What a part does by itself as soon as it is in: it takes "sec" seconds and is told like a movement of his hand, see kits.js.
    function byItself(q, end) {
      const o = q.spec.act;
      if (o.sound) g.play(...[o.sound].flat());
      move(o.sec || 0.6, (u) => { if (u < 1) hands.play(o, q, u); }, () => { hands.play(o, q, 1); made.add(o); glint(q); end(); });
    }

    // ---------- what every part does once it is in ----------
    const jump = (u, times, soften = 3) => Math.exp(-u * soften) * sin(u * times * P);
    const ACTS = {
      rest: (q, end) => wait(0.12, end),
      // Pressed together against what is behind it, and it jumps back.
      spring(q, end) {
        const l = q.box.max.y - q.box.min.y, fix = (q.spec.from?.[0] || 0) < 0 ? 1 : -1, press = (v2) => { q.body.scale.y = v2; q.body.position.y = (fix * l * (1 - v2)) / 2; };
        move(0.13, (u) => press(1 - 0.48 * soft(u)), () => move(0.42, (u) => press(1 - 0.48 * exp(-u * 5) * cos(u * 5.5 * P)), () => { press(1); end(); }));
      },
      // Once back and forth, to see whether it runs.
      rack(q, end) {
        const back = q.spec.back;
        wait(0.1, () => { g.play("desk-back", 0.55); move(0.12, (u) => { q.body.position.y = -back * soft(u); }, () => wait(0.05, () => { g.play("desk-fore", 0.6); move(0.075, (u) => { q.body.position.y = -back * (1 - hard(u)); }, () => { q.body.position.y = 0; push(60, 0, 0.12); end(); }); })); });
      },
      // It turns on its pin or around the barrel until it clicks.
      turn(q, end) {
        const by = q.spec.turn, at2 = q.spec.pivot ? V(q.spec.pivot[2], q.spec.pivot[0], q.spec.pivot[1]).sub(q.c) : V(), axis = q.id === "ring" ? V(0, 1, 0) : V(1, 0, 0), set2 = (a) => { q.body.quaternion.setFromAxisAngle(axis, a); q.body.position.copy(at2).sub(at2.clone().applyQuaternion(q.body.quaternion)); };
        set2(-by);
        wait(0.1, () => { g.play("desk-turn"); move(0.17, (u) => set2(-by * (1 - hard(u))), () => { set2(0); push(0, 34, 0.1); fly(...target(q).p.toArray(), 4, 120 / S); end(); }); });
      },
      // Screwed in.
      screw(q, end) { g.play("desk-turn", 0.8); move(0.42, (u) => { q.body.rotation.y = -(1 - out(u)) * 3 * P; q.body.position.y = -0.02 * (1 - out(u)); }, () => { q.body.rotation.y = q.body.position.y = 0; end(); }); },
      // It hits the end so hard that everything gives way.
      slam(q, end) { quake = 1; push(0, -120, -0.25); move(0.16, (u) => { q.body.position.z = 0.012 * jump(u, 1.5); }, () => { q.body.position.z = 0; end(); }); },
      settle(q, end) { move(0.26, (u) => { q.body.rotation.x = 0.05 * jump(u, 3, 4); }, () => { q.body.rotation.x = 0; end(); }); },
      slip(q, end) { move(0.2, (u) => { q.body.position.y = 0.014 * jump(u, 2, 4); }, () => { q.body.position.y = 0; end(); }); },
      tap(q, end) { move(0.2, (u) => { q.body.position.x = 0.012 * (1 - out(u)) * -1; }, () => { q.body.position.x = 0; g.play("desk-click", 0.5); end(); }); },
      press(q, end) { quake = 0.5; move(0.22, (u) => { q.body.position.x = -0.02 * abs(jump(u, 2.5, 5)); }, () => { q.body.position.x = 0; end(); }); },
      hum(q, end) { g.play("desk-hum"); move(0.42, (u) => { q.body.position.z = 0.0022 * sin(u * 70) * (1 - u); q.body.rotation.y = 0.5 * soft(u); }, () => { q.body.position.z = q.body.rotation.y = 0; end(); }); },
      light(q, end) { const l = q.own.lamp; l.visible = false; wait(0.12, () => { g.play("desk-beep"); l.visible = true; const p = l.getWorldPosition(V()); fly(p.x, p.y, p.z, 5, 60 / S, 0x8dff9a, 12); wait(0.12, () => { l.visible = false; wait(0.07, () => { l.visible = true; end(); }); }); }); },
      roll(q, end) { g.play("desk-turn"); move(0.4, (u) => { q.own.spin.rotation.y = -(1 - out(u)) * ((2 * P) / 3); }, () => { q.own.spin.rotation.y = 0; end(); }); },
      pluck(q, end) { move(0.5, (u) => { pull.wave = max(0, 1 - u * 6); pull.shake = 0.022 * jump(u, 9, 3.6); strung(); }, () => { pull.wave = pull.shake = 0; strung(); end(); }); },
      // The roll goes around twice and is gone.
      wind(q, end) {
        const roll = q.own._roll, list = Object.entries(q.own).filter(([name]) => name[0] !== "_").map(([, h]) => h), old = roll.position.clone();
        roll.visible = true;
        list.forEach((h) => { h.visible = false; });
        const next2 = (i) => {
          const h = list[i];
          if (!h) return move(0.14, (u) => { roll.scale.setScalar(max(0.01, 1 - u)); }, () => { roll.visible = false; roll.scale.setScalar(1); roll.position.copy(old); end(); });
          if (i) g.play("desk-tape");
          h.visible = true;
          move(0.3, (u) => { const a = u * 2 * P; roll.position.set(-0.075 * cos(a) - 0.05, h.position.y, h.position.z - 0.13 * sin(a) - 0.02); roll.rotation.x = a * 2; h.scale.set(1, 1, max(0.02, min(1, u * 1.15))); h.position.z = h.userData.z0 + (1 - min(1, u * 1.15)) * -0.075; }, () => { h.scale.z = 1; h.position.z = h.userData.z0; push(0, 24); next2(i + 1); });
        };
        list.forEach((h) => { h.userData.z0 = h.position.z; });
        next2(0);
      },
      // The barrels hang on their pin: they fall open.
      drop(q, end) { wait(0.16, () => { g.play("desk-back", 0.8); move(0.42, (u) => { hinge.rotation.x = OPEN * (1 - exp(-u * 6) * cos(u * 2.6 * P)); }, () => { hinge.rotation.x = OPEN; end(); }); }); },
      glint(q, end) { const p = target(q).p; fly(p.x + (46 / S), p.y + 14 / S, p.z, 3, 26 / S, 0xbfe6ff, 26); wait(0.16, end); },
    };

    // ---------- the last touch ----------
    const L = kit ? {} : LAST[k], arrow = new T.Mesh(new T.ShapeGeometry(new T.Shape([[-34, 0], [-14, -15], [-14, -6], [26, -6], [26, 6], [-14, 6], [-14, 15]].map((p) => new T.Vector2(p[0] / S, p[1] / S)))).rotateX(P / 2), keepJunk(new T.MeshBasicMaterial({ ...lit, blending: T.NormalBlending, side: T.DoubleSide })));
    arrow.visible = false;
    arrow.renderOrder = 4;
    scene.add(arrow);
    // The part he has to take, drawn a second time as pure light.
    const halo = new T.Group();
    function last() {
      phase = "last";
      shineFor = 0;
      if (kit) { still2 = 0; const step = paced(kit.last); work = hands.start(step, of(kit.last.on) || parts.at(-1), () => { made.add(step); work = null; done(); }); return adopt(); }
      line(L.text, 1e9);
      const q = of(L.id), src = q.own.spin || q.own.cord || q.body;
      for (const o of (src === q.body ? src.children[0] : src.children[0]).children) { const m = new T.Mesh(o.geometry, hot); m.renderOrder = 6; m.userData.lent = true; halo.add(m); }
      (src === q.body ? q.body : src).add(halo);
      const p = target(q).p, turn = L.how === "close" ? P / 2 : L.how === "spin" ? P / 2 : 0;
      const [u, w] = point(p), to = ground(px(L.how === "close" ? u + 150 : L.how === "spin" ? u + 70 : L.how === "draw" ? u - 60 : u + (L.arrow?.[0] ?? -8)), py(L.how === "close" ? w + 44 : L.how === "spin" ? w + 72 : L.how === "draw" ? w - 70 : w + (L.arrow?.[1] ?? -50)), 0);
      arrow.position.set(to.x, 6 / S, to.z);
      arrow.rotation.y = -turn;
      arrow.userData.home = arrow.position.clone();
      arrow.visible = true;
      adopt();
    }
    const rackTo = (v2) => { const q = of(L.id); q.body.position.y = -L.back * v2; };
    function begin(e) {
      const u = (e.clientX - cx) / f, w = (e.clientY - cy) / f;
      if (!zone(u, w, 46)) return false;
      grip = { id: e.pointerId, x: e.clientX, y: e.clientY, v: 0, notch: 0, armed: false, ly: e.clientY, sum: 0 };
      g.play("desk-take", 0.7);
      el.classList.add("holds");
      return true;
    }
    function pulls(e) {
      if (L.how === "pull") {
        const v2 = span(grip.x - e.clientX, 3, max(44, L.back * S * f * 1.25));
        if (grip.armed) { if (v2 < 0.55) letGo(); return; }
        rackTo((grip.v = v2));
        if (v2 >= 0.97) { grip.armed = true; rackTo(1); g.play("desk-back"); buzz(10); push(-70, 0, -0.1); line("Отпустите", 1e9); }
      } else if (L.how === "close") {
        const v2 = span(grip.y - e.clientY, 2, 62 * f);
        hinge.rotation.x = OPEN * (1 - (grip.v = v2));
        if (v2 >= 0.94) { grip = null; hinge.rotation.x = 0; g.play("desk-fore"); buzz(16); quake = 1; push(0, -150, -0.3); done(); }
      } else if (L.how === "draw") {
        const v2 = span(grip.x - e.clientX, 3, 0.2 * S * f), step = Math.floor(v2 * 9);
        grip.v = pull.drawn = pull.bow = v2;
        strung();
        if (step > grip.notch) { g.play("desk-notch", 1, v2); buzz(6); }
        grip.notch = step;
        if (v2 >= 0.98) { grip = null; pull.drawn = pull.bow = 1; strung(); g.play("desk-hook"); buzz(16); push(-110, 0, 0.1); done(); }
      } else {
        const d = (e.clientY - grip.ly) / (0.066 * S * f);
        grip.ly = e.clientY;
        grip.sum += abs(d);
        spinning.w = d * 14;
        of("barrels").own.spin.rotation.y += d;
        if (Math.floor(grip.sum / 0.7) > grip.notch) { grip.notch++; g.play("desk-notch", 0.8, min(1, grip.sum / 5)); }
        if (grip.sum > 4.6) { grip = null; g.play("desk-spin"); buzz(30); spinning.on = 0.001; wait(1.15, done); el.classList.remove("holds"); told = 0; still(); }
      }
    }
    const spinning = { w: 0, on: 0 };
    function letGo() {
      if (!grip) return;
      const { v: v2, armed } = grip;
      grip = null;
      el.classList.remove("holds");
      if (L.how === "pull") {
        if (armed) return move(0.065, (u) => rackTo(1 - hard(u)), () => { rackTo(0); g.play("desk-fore"); buzz(16); quake = 1; push(170, 0, 0.25); fly(...target(of(L.id)).p.toArray(), 12, 230 / S); done(); });
        move(0.14, (u) => rackTo(v2 * (1 - out(u))), () => { rackTo(0); if (v2 > 0.15) g.play("desk-click", 0.5); });
      } else if (L.how === "close") move(0.2, (u) => { hinge.rotation.x = OPEN * (1 - v2 * (1 - out(u))); });
      else if (L.how === "draw") { if (v2 > 0.1) g.play("desk-string", 0.7); move(0.32, (u) => { pull.drawn = pull.bow = max(0, v2 * exp(-u * 5) * cos(u * 5 * P)); strung(); }, () => { pull.drawn = pull.bow = 0; strung(); }); }
    }
    function still() { arrow.visible = false; halo.removeFromParent(); for (const m of [...halo.children]) m.removeFromParent(); }

    // ---------- it is done ----------
    function done() {
      if (phase !== "last") return;
      phase = "rise";
      ready0 = wall;
      still();
      told = 0;
      el.classList.remove("holds");
      // Only now he pays for it, and only now it is his.
      const prize = prizeOf(k), w = prize === "shots" ? shotsFor(shotsOf(s, k), bad) : prize === "wear" ? wearFor(k, bad) : undefined, was = lies(), got = produce(s, k, times, w);
      if (!got || got === "full") { phase = "last"; g.say(got ? g.nowhere() : "Не хватает деталей"); return shut(); }
      given = { ...got, clean: !bad, w, before: learned(s, k), knew: mastered(s, k) };
      // And where it lies now.
      given.to = Object.entries(lies()).filter(([at2, c]) => c > was[at2]).map(([at2]) => at2);
      // Clean work leaves something over: a piece of the material, or one on top for every five.
      if (!bad && prize === "left") given.left = gift(leftOf(k), 1) && leftOf(k);
      if (!bad && prize === "more") { given.more = Math.floor(got.n / 5); if (given.more && !gift(k, given.more)) given.more = 0; }
      // The loom gets more out of the same material.
      if (station === "loom") { given.third = third(s, k, got.n); if (given.third && !gift(k, given.third)) given.third = 0; }
      // And what his trained hand has got out of it besides.
      given.top = bounty(s, k, times)[0];
      if (did(s, k, bad) && lives(s, "gunsmith")) s.watched = k;
      g.gainXp(taught(k, got.n));
      // For the story it counts at once. What the story says to it he hears when he has got up, see changed().
      note(s, "craft:" + k, got.n);
      g.save();
      // The fifth time he has seen it often enough: he is at the next one already.
      if (!show) { g.play("desk-done", 0.7); buzz(20); return shut(true); }
      if (show > 1) wait(0.3, rise); else rise();
    }
    const lies = () => ({ gear: Object.values(s.gear).reduce((a, o) => a + (o?.k === k ? o.n : 0), 0), bag: sumOf(s.bag, k), chest: sumOf(s.chest, k) });
    // One more, for which nothing is taken: if there is no room at all it is not there.
    const gift = (i, c) => attempt(s, () => !bring(s, i, c));
    const centre = V(), upTo = V(), veil = new T.Mesh(new T.PlaneGeometry(6, 4).rotateX(-P / 2), keepJunk(new T.MeshBasicMaterial({ color: 0x0c0906, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false })));
    let aura = null;
    // lean: how it hangs in the light at the end, [back, round]. What is a box would look flat from above.
    const leans = (v) => new T.Quaternion().setFromAxisAngle(V(1, 0, 0), kit.lean[0] * v).multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), kit.lean[1] * v));
    function rise() {
      const at0 = gun.position.clone().add(middle.clone().applyQuaternion(lie0)), far = cam.position.length(), long = (whole.max.y - whole.min.y) * S, broad = k === "crossbow" ? whole.max.x - whole.min.x : whole.max.z - whole.min.z, grow = max(1.03, min(1.32, 590 / long, 200 / (broad * S))), rolls = kit ? kit.show === "roll" : k !== "crossbow", dusk = 46 / S, high = max(far * (1 - 1 / grow) + 0.03, rolls ? dusk + 0.02 + max(...corners(whole).map((p) => hypot(p.x - middle.x, p.z - middle.z))) : kit ? max(0.2, dusk + 0.03 + max(...corners(whole).map((p) => abs(p.z - middle.z) * sin(0.5) + abs(p.x - middle.x)))) : 0.2);
      upTo.copy(ground(px(0), py(rolls ? -56 : -50), high));
      // Whatever is broad for its length gets a little smaller on its way up, or its ends would be cut off by the edge and the words.
      const near = far / (far - high), deep = kit?.lean && corners(whole).map((p) => p.clone().sub(middle).applyQuaternion(lie0).applyQuaternion(leans(1)).z), reach = deep ? max(...deep) - min(...deep) : kit?.show === "turn" ? 2 * max(...corners(whole).map((p) => hypot(p.y - middle.y, p.z - middle.z))) : max(broad, rolls ? whole.max.x - whole.min.x : 0), size1 = kit ? min(1, 222 / (reach * S * near), 610 / (long * near)) : 1;
      for (const m of lines.children) m.visible = false;
      // The table around it gets dark, but nothing of the weapon dips into that when it turns.
      veil.position.y = dusk;
      veil.renderOrder = 7;
      scene.add(veil);
      gun.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      // The glow lies flat on that: a picture that looks at him would cut through what sways in front of it.
      aura = new T.Mesh(keepJunk(new T.PlaneGeometry(1, 1).rotateX(-P / 2)), keepJunk(new T.MeshBasicMaterial({ map: light.glow, blending: T.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0 })));
      aura.scale.set((long * 1.7) / S, 1, 330 / S);
      aura.position.copy(ground(px(0), py(rolls ? -56 : -50), dusk + 0.01));
      aura.renderOrder = 8;
      scene.add(aura);
      g.play("desk-rise");
      shown = { t: 0, a: 0, p: at0, size: 1 };
      // Only a glance: half a second by the clock on the wall, and nothing to tap.
      if (show < 2) tally();
      move(show < 2 ? 0.4 * pace : small ? 0.7 : 1.55, (u) => { const w = soft(min(1, u * 1.45)); shown.p = at0.clone().lerp(upTo, w); shown.size = 1 + (size1 - 1) * w; shown.w = w; const turn = soft(span(u, 0.12, 1));
        // Once around. The bow is too wide for that: it is shown from one side and from the other.
        shown.a = rolls ? (small || show < 2 ? P * 0.5 * sin(turn * P) : 2 * P * turn) : (kit?.show === "turn" ? 0.16 : 0.5) * sin(turn * (show < 2 ? 1 : 2) * P); shown.turn = kit?.show !== "turn" ? 0 : show < 2 ? P * 0.3 * sin(turn * P) : 2 * P * turn; veil.material.opacity = 0.62 * span(w, 0.3, 1); aura.material.opacity = 0.5 * w; }, () => { shown.a = 0; g.play("desk-done"); buzz(20); fly(upTo.x, upTo.y, upTo.z, 22, 420 / S, 0xffe0a0, 13); if (show < 2) { phase = "won"; wait(0.1 * pace, () => shut(true)); } else if (small) { phase = "won"; tally(); wait(0.75, () => press("have")); } else card(); });
    }
    // What is made in a moment needs no page of its own: that it is ready, how many there are, and he is back in the window.
    const small = kit && rareOf(k) < 3;
    // What clean work has brought him, in words.
    const gain = () => (given.clean ? '<p class="clean">Без ошибок' + ({ wear: ": " + betterBy(k), left: given.left ? ". Осталось: " + ITEMS[given.left].name.toLowerCase() : "", more: given.more ? ": ещё " + given.more + " сверху" : "" }[prizeOf(k)] || "") + "</p>" : "") + (given.top ? '<p class="clean">' + (given.top.k === k ? "Мастер: ещё " + given.top.n + " сверху" : "Мастер сберёг: " + ITEMS[given.top.k].name.toLowerCase()) + "</p>" : "");
    const above = () => (given.more || 0) + (given.third || 0) + (given.top?.k === k ? given.top.n : 0);
    const ready = () => readyLine(k, given.n + above());
    function tally() { const w = $(".prize"); w.innerHTML = "<h1>" + ready() + "</h1>" + (show > 1 && (given.more || given.left || given.top || prizeOf(k) === "wear") ? gain() : "") + (show > 1 && given.third ? '<p class="clean">На станке: ещё ' + given.third + "</p>" : ""); w.classList.toggle("quick", show < 2); w.hidden = false; void w.offsetWidth; w.classList.add("on"); }
    // The gunsmith has learned it, or he himself: that is told in one line, wherever there is no page for it.
    const master = () => (lives(s, "gunsmith") ? FOLK.gunsmith.name : "Оружейник"), taught2 = () => master() + " теперь соберёт " + (ITEMS[k].she ? "её" : "его") + " сам";
    const news = () => (show < 2 && !given.before && learned(s, k) ? taught2() : !given.knew && mastered(s, k) ? knownLine(k) : ready());
    function card() {
      const it = ITEMS[k], t = twice(s, k), w = $(".prize"), more = room(k), now = learned(s, k);
      if (kit) {
        w.innerHTML = "<h1>" + readyLine(k, given.n) + "</h1>" + (gain() || "<p>Ошибок: " + bad + "</p>") + '<div><button data-t="have" class="gold">Забрать</button></div>';
      } else w.innerHTML = "<h1>" + it.name + (it.she ? " готова" : " готов") + "</h1><p" + (given.clean ? ' class="clean">Без ошибок: на 15% прочнее' : ">Ошибок: " + bad + ". Без них было бы на 15% прочнее") + "</p>" + (t && !given.before ? "<p>" + pips(t) + (now ? taught2() : master() + " сможет собирать сам: " + t[0] + " из " + t[1]) + "</p>" : "") +
        '<div><button data-t="have" class="gold">Забрать</button>' + (more && more !== "full" ? '<button data-t="again">Собрать ещё</button>' : "") + "</div>";
      w.hidden = false;
      void w.offsetWidth;
      w.classList.add("on");
      phase = "won";
      $(".shut").hidden = true;
    }

    // ---------- the page with the drawing ----------
    // One touch, and it comes up to his eyes. Another one, and it lies there again.
    const pageAt = (u, w) => { const p = table.page, [a, b] = point(p.getWorldPosition(V())); return abs(u - a) < table.size[0] / 2 + 3 && abs(w - b) < table.size[1] / 2 + 3; };
    function look(up) {
      if (read === up || reading) return;
      read = up;
      reading = 1;
      g.play("desk-page");
      const p = table.page, home2 = (p.userData.home ??= { p: p.position.clone(), a: p.rotation.y }), far = cam.position.length() * S, big = min(3.05, (HIGH * 0.9) / table.size[1], (WIDE * 0.86) / table.size[0]), high = (far - far / big) * cos(TILT);
      const to = ground(px(0), py(2), high / S).multiplyScalar(S);
      table.pins.visible = !up;
      p.traverse((m) => { m.castShadow = !up && m.isMesh; });
      move(0.3, (u) => { if (table.page !== p) return; const w = soft(up ? u : 1 - u); p.position.set(home2.p.x + (to.x - home2.p.x) * w, home2.p.y + high * w, home2.p.z + (to.z - home2.p.z) * w); p.rotation.set(TILT * w, home2.a * (1 - w), 0, "YXZ"); }, () => { reading = 0; });
    }

    // ---------- fingers and keys ----------
    let hover = "";
    const press = (what) => { g.play("click"); if (what === "shut") shut(); else if (what === "have") shut(true); else if (what === "again") { shut(true, true); if (mastered(s, k) || !open(k)) leave(); } };
    // Fingers that lie on the glass and hold nothing: when something for them comes while they are there, they have it at once.
    const idle = new Map();
    // What a finger begins that comes down here. false: there is nothing for it to do yet.
    function begins(e) {
      if (phase === "last") return kit ? !!work && work.id === undefined && (work.down(e), true) : !grip && begin(e);
      if (phase === "hand" && work && work.id === undefined) { work.down(e); return true; }
      const q = phase === "build" || phase === "hand" ? at(e.clientX, e.clientY) : null;
      if (q) take(q, e);
      return !!q;
    }
    function adopt() {
      for (const [id, i] of [...idle]) {
        const e = { pointerId: id, pointerType: i.type, clientX: i.x0, clientY: i.y0 };
        // A thumb that only rests there is none of them.
        if (clock - i.t > 0.5 * pace && hypot(i.x - i.x0, i.y - i.y0) < 8 || !begins(e)) continue;
        idle.delete(id);
        touch.pointermove({ ...e, clientX: i.x, clientY: i.y });
      }
    }
    // Everything that hangs on a finger lies where it was.
    const letAll = () => { for (const o of [...holds]) lay(drop(o)); idle.clear(); heard.clear(); work?.cancel(); letGo(); };
    // When each of them was last heard of. One that lies on the glass is never quite still: silent for a second, it has gone and nobody has told.
    const heard = new Map(), gone = () => [...holds.map((o) => o.id), grip?.id, work?.id].some((id) => id !== undefined && wall - (heard.get(id) ?? wall) > 1);
    const touch = {
      pointerdown(e) {
        if (e.target.closest?.("[data-t]")) return;
        e.preventDefault();
        if (e.button > 0 || over || heldBy(e.pointerId)) return;
        if (e.isPrimary && gone()) letAll();
        heard.set(e.pointerId, wall);
        if (read) return look(false);
        // He is quicker than the picture. Only the finished thing is not gone before he has seen it: a thumb that was still at work does not count.
        if (phase === "rise" || phase === "won") { if (wall - ready0 > 0.3) { if (phase === "won" && small) press("have"); else hurry(); } return; }
        if (late()) hurry();
        if (over) return;
        if (!begins(e)) { if (phase === "build" && !holds.length && pageAt((e.clientX - cx) / f, (e.clientY - cy) / f)) return look(true); idle.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, type: e.pointerType, t: clock }); }
        try { el.setPointerCapture?.(e.pointerId); } catch { /* The finger is up again already. */ }
      },
      pointermove(e) {
        const o = heldBy(e.pointerId), i = idle.get(e.pointerId);
        if (heard.has(e.pointerId)) heard.set(e.pointerId, wall);
        if (o) { o.x = e.clientX; o.y = e.clientY; }
        else if (work?.id === e.pointerId) work.move(e);
        else if (grip?.id === e.pointerId) pulls(e);
        else if (i) { i.x = e.clientX; i.y = e.clientY; }
        else if (e.pointerType === "mouse" && !holds.length && !grip) { const now = phase === "build" && !read && (at(e.clientX, e.clientY) || pageAt((e.clientX - cx) / f, (e.clientY - cy) / f)) ? "grab" : phase === "last" && zone((e.clientX - cx) / f, (e.clientY - cy) / f, 30) ? "grab" : ""; if (now !== hover) el.style.cursor = hover = now; }
      },
      // Where he lets go counts as well: of a quick flick nothing else may have been told.
      pointerup(e) {
        const o = heldBy(e.pointerId);
        idle.delete(e.pointerId);
        heard.delete(e.pointerId);
        if (work?.id === e.pointerId) work.up(e);
        else if (o) { o.x = e.clientX; o.y = e.clientY; release(o); }
        else if (grip?.id === e.pointerId) { pulls(e); letGo(); }
      },
      pointercancel(e) { const o = heldBy(e.pointerId); idle.delete(e.pointerId); if (work?.id === e.pointerId) work.cancel(); else if (o) lay(drop(o)); else if (grip?.id === e.pointerId) letGo(); },
      click(e) { const b = e.target.closest?.("[data-t]"); if (b) press(b.dataset.t); },
      contextmenu(e) { e.preventDefault(); },
    };
    for (const [name, fn] of Object.entries(touch)) el.addEventListener(name, fn);
    // The game behind it hears no key.
    const key = (e) => { if (e.type === "keydown" && !e.repeat) { if (e.code === "Escape") { if (read) look(false); else press(phase === "won" ? "have" : "shut"); } else if (phase === "won" && ["Enter", "Space"].includes(e.code)) press("have"); } e.stopImmediatePropagation(); if (e.code !== "F5" && !e.ctrlKey && !e.metaKey) e.preventDefault(); };
    addEventListener("keydown", key, true);
    addEventListener("keyup", key, true);
    // A call, another window: whatever he holds lies where it was.
    const away2 = letAll;
    addEventListener("blur", away2);

    // ---------- one picture ----------
    // real: seconds on the wall. Everything that moves by itself goes as fast as his hands know the thing by now.
    function step(real) {
      const dt = real * pace;
      wall += real;
      clock += dt;
      if (size !== innerWidth + "x" + innerHeight) { for (const o of [...holds]) drop(o); idle.clear(); work?.cancel(); letGo(); fit(); }
      work?.tick(dt);
      if (over) return;
      hands.tick(dt);
      // Whoever has never sat here, or waits for long, is shown by a small hand how a part gets to its place.
      if (phase === "build" && !holds.length && !read && n < parts.length) { still2 += dt; seenFor = still2 > (first ? 0.9 : 0) ? hands.small(wants(), still2, seenFor, dt, first ? 4 : 7) : 0; } else if (phase === "build") { still2 = 0; seenFor = hands.small(null, 0, 0, dt); }
      // The part under his finger follows it, a little late, and leans into the way it goes.
      for (const o of [...holds]) {
        const { q } = o, turn = turnOf(q);
        o.t += dt;
        const lift = (30 / S) * out(min(1, o.t / 0.16)), to = wish(o, max(lift + q.low, q.g.position.y)), t = target(q), d = gapOf(q);
        // Near its place it is drawn there.
        const draws = turn ? 0.5 * span(d, 78, 34) : 0, near = soft(span(d, 125, 45)), x = to.x + (t.p.x - to.x) * draws, z = to.z + (t.p.z - to.z) * draws, w = 1 - exp(-dt * 24), px0 = q.g.position.x, pz0 = q.g.position.z;
        q.g.position.x += (x - px0) * w;
        q.g.position.z += (z - pz0) * w;
        q.g.position.y += (max(lift + q.low, max(near, over2(q)) * (height() + q.tall * 0.4)) - q.g.position.y) * w;
        o.vx += ((q.g.position.x - px0) / max(dt, 0.004) - o.vx) * min(1, dt * 12);
        o.vz += ((q.g.position.z - pz0) / max(dt, 0.004) - o.vz) * min(1, dt * 12);
        const lean = new T.Quaternion().setFromEuler(new T.Euler(max(-0.22, min(0.22, o.vz * 0.16)), 0, max(-0.22, min(0.22, -o.vx * 0.16))));
        q.g.quaternion.slerp(lean.multiply(q.rest.a.clone().slerp(t.a, near)), w);
        const [a, b] = point(q.g.position);
        if (o === holds.at(-1)) tag.style.transform = "translate(" + px(max(-WIDE / 2 + 34, min(WIDE / 2 - 60, a))).toFixed(1) + "px," + py(max(-150, b - q.tall * S * 0.5 - (q.spec.lie === "round" ? 50 : max(22, reach(q))))).toFixed(1) + "px) translate(-50%,-100%)";
        // As soon as it is near enough it goes by itself, or it knocks.
        if (o.t > 0.12 && turn > 1 && d < 30) { drop(o); seat(q); }
        else if (o.t > 0.2 && !turn && d < 24) { drop(o); refuse(q); }
      }
      // The one that had to wait for another: now it goes in, or back when the other one has been laid down again.
      for (const q of parts) if (q.waits) { const turn = turnOf(q); if (turn === 1) continue; q.waits = false; if (turn) seat(q); else lay(q); }
      // At the beginning they are laid out one after the other.
      for (const q of parts) if (q.fall !== undefined) {
        q.fall += dt;
        if (q.in || q.job || hangs(q) || q.fall > 0.36) { if (!q.in && !q.job && !hangs(q)) q.g.position.y = q.rest.p.y; delete q.fall; continue; }
        const u = span(q.fall, 0, 0.2);
        q.g.position.y = q.rest.p.y + ((1 - hard(u)) * 40 + (u < 1 ? 0 : 4 * sin(span(q.fall, 0.2, 0.36) * P))) / S;
        if (u === 1 && !q.fell) { q.fell = true; if (q.i % 2 === 0) g.play("desk-lay", 0.55); }
      }
      for (const m of moves.splice(0)) { m.t += dt; const u = min(1, m.t / m.sec); m.fn(u); if (over) return; if (u < 1) moves.push(m); else m.then?.(); if (over) return; }
      // The weapon swings back to where it lay.
      if (shown) {
        shown.t += dt;
        const rest = phase === "won" ? 1 : 0, a = shown.a + rest * 0.16 * sin(shown.t * 1.1), q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), a).multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), rest * 0.05 * sin(shown.t * 0.7)));
        gun.quaternion.copy(q);
        if (kit?.lean) gun.quaternion.multiply(leans(shown.w || 0));
        if (shown.turn) gun.quaternion.multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), shown.turn));
        gun.quaternion.multiply(lie0);
        gun.scale.setScalar(shown.size);
        gun.position.copy(shown.p).sub(middle.clone().applyQuaternion(gun.quaternion).multiplyScalar(shown.size));
        gun.position.y += rest * 0.006 * sin(shown.t * 1.6);
      } else {
        const k0 = 420, c0 = 24, small = min(dt, 0.033);
        for (const [a, b] of [["x", "vx"], ["z", "vz"], ["a", "va"]]) { nudge[b] += (-k0 * nudge[a] - c0 * nudge[b]) * small; nudge[a] += nudge[b] * small; }
        gun.position.set(home.x + nudge.x, home.y, home.z + nudge.z);
        gun.quaternion.setFromAxisAngle(V(0, 1, 0), nudge.a * 0.04).multiply(lie0);
      }
      // Free places glow up and fade, twice at the most.
      const t = clock - shines, glowing = shineFor && t < shineFor ? (0.55 - 0.45 * cos(t * 4.6)) * min(1, t * 5) * min(1, (shineFor - t) * 3) * bright : 0;
      fill.opacity += (glowing * 0.17 - fill.opacity) * min(1, dt * 16);
      edge.uniforms.ink.value += (glowing * 0.85 - edge.uniforms.ink.value) * min(1, dt * 16);
      place.visible = fill.opacity > 0.003;
      if (phase === "last" && !kit) {
        const w = 0.5 - 0.5 * cos(clock * 4.4), side = L.how === "close" || L.how === "spin";
        hot.opacity = grip ? 0.05 : 0.03 + 0.15 * w;
        arrow.material.opacity = grip ? max(0, arrow.material.opacity - dt * 5) : 0.5 + 0.45 * w;
        const go = (((clock * 0.9) % 1) * 16 - 8) / S;
        arrow.position.copy(arrow.userData.home);
        if (side) arrow.position.z -= go; else arrow.position.x -= go;
      }
      if (spinning.on) { spinning.on += dt; spinning.w += (46 - spinning.w) * min(1, dt * 1.9); if (spinning.on > 1.5) spinning.w *= exp(-(spinning.on - 1.5) * 0.16); of("barrels").own.spin.rotation.y += min(spinning.w, 46) * dt * (spinning.on > 1.7 ? max(0, 1 - (spinning.on - 1.7) / 2.4) : 1); quake = max(quake, 0.12 * min(1, spinning.on)) * (spinning.on > 2 ? 0 : 1); }
      for (const m of motes) { if (m.life <= 0) continue; m.life -= dt; const u = max(0, m.life / m.all); m.vy -= 1.1 * dt * m.fall; m.o.position.x += m.vx * dt; m.o.position.y += m.vy * dt; m.o.position.z += m.vz * dt; m.vx *= 1 - dt * 3; m.vz *= 1 - dt * 3; m.o.visible = m.life > 0; m.o.scale.setScalar(m.big * (0.4 + u)); m.o.material.opacity = min(1, u * 1.6); }
      if (told < 1e8 && told > -1) { told -= real; if (told <= 0) { bar.classList.remove("on"); told = -2; } }
      // The lamp lives a little.
      const flick = forge ? 1 + 0.13 * sin(clock * 6.1) + 0.08 * sin(clock * 11.9 + 1) + 0.05 * sin(clock * 23.3) : 1 + 0.025 * sin(clock * 7.3) + 0.018 * sin(clock * 12.9 + 1);
      // Now and then a spark climbs out of the coals.
      if (forge && Math.random() < dt * 2.6) fly((table.fire[0] + Math.random() * 30) / S, 20 / S, (table.fire[1] + (Math.random() - 0.5) * 230) / S, 1, 70 / S, 0xffb050);
      lamps[0].intensity = outside || day ? 0 : warm * flick;
      if (beam) beam.material.opacity = (forge ? 0.34 : 0.2) * flick;
      steam.forEach((o, i) => { const u = (clock * 0.21 + i / steam.length) % 1; o.position.set((table.mug[0] + 5 * sin(u * 5 + i * 2)) / S, (44 + u * 70) / S, (table.mug[1] - u * 22) / S); o.scale.setScalar((17 + u * 34) / S); o.material.opacity = 0.2 * sin(u * P); o.material.rotation = i + u; });
      quake = max(0, quake - dt * 5.5);
    }
    // How far it stands out upwards from its middle, for the name over it.
    const reach = (q) => { const o = outline(q); return abs(o.a[1]) * o.w + abs(o.b[1]) * o.h; };
    function paint() {
      const k0 = (quake * 2.4) / S, x = (Math.random() - 0.5) * k0, z = (Math.random() - 0.5) * k0;
      cam.position.x += x; cam.position.z += z;
      cam.updateMatrixWorld();
      R.setClearColor(0x0d0906, 1);
      R.render(scene, cam);
      cam.position.x -= x; cam.position.z -= z;
      cam.updateMatrixWorld();
    }

    // ---------- he gets up ----------
    // taken: he has what he wanted. on2: he goes on with another one, so nothing is shown in between.
    let seat0 = null;
    function shut(taken = false, on2 = false) {
      if (over) return;
      over = true;
      // Where the finished thing was last seen, and how wide, in pixels.
      if (given) { const [u, w] = point(shown ? shown.p : home.clone().add(middle.clone().applyQuaternion(lie0))); seat0 = [px(u), py(w), (whole.max.y - whole.min.y) * S * f * (shown ? shown.size * 1.1 : 1)]; }
      for (const o of [...holds]) drop(o);
      work?.close();
      work = null;
      hands.dispose();
      for (const [name, fn] of Object.entries(touch)) el.removeEventListener(name, fn);
      removeEventListener("keydown", key, true);
      removeEventListener("keyup", key, true);
      removeEventListener("blur", away2);
      still();
      empty(place); empty(spark);
      if (table) clear(table);
      scene.traverse((m) => { if (m.isMesh && !m.userData.lent) m.geometry.dispose(); });
      for (const j of junk) j.dispose();
      sun.dispose();
      for (const l of lamps) l.dispose();
      moves.length = 0;
      el.remove();
      on = null;
      if (!on2) leave();
    }
    function leave() {
      document.body.classList.remove("tabled");
      g.resize();
      g.changed();
      const panel = g.panel();
      // From the window he came from he goes on: it flies from the table to where it lies now, and one tap makes the next one.
      if (given && panel.mode) panel.open(panel.mode, { recipe: k, times, made: { k, n: given.n + above(), to: given.to, line: news(), from: seat0 }, down: down0 });
      else if (given) { g.resume(); g.say(news()); }
      else if (panel.mode) panel.open(panel.mode, { down: down0 }); else g.resume();
    }

    // ---------- everything is laid out ----------
    const hands = createGestures({ S, pace, scene, gun, whole, light, ink, keep: keepJunk, move, wait, play: (...a) => g.play(...a), buzz, fly, push, quake: (v) => { quake = max(quake, v); }, hop, line, el, lie: lie0, height, of, scale: () => f, pixel: (p) => { const [u, w] = point(p); return [px(u), py(w)]; }, paper: (x, y, high) => { const p = gun.worldToLocal(ground(x, y, high)); return [p.y, p.z]; } });
    // What a good finger does now, for the small hand and for a robot.
    const undone2 = () => phase !== "build";
    const wants = () => { const q = of(next(k, n)); if (!q || q.job) return null; const a = out0(q), [c, d] = point(target(q).p); return { how: "drag", from: a, to: [px(c), py(d) + 15 * f], lift: 0, free: true }; };
    const out0 = (q) => { const o = outline(shapeOf(q)), m = ground(px(o.mid[0]), py(o.mid[1]), q.low); let best = m, bd = 1e9; if (!covers(q.cover, m.x, m.z)) for (let i = 0; i < q.rim.length; i += 2) { const d = hypot(q.rim[i] - m.x, q.rim[i + 1] - m.z); if (d < bd) { bd = d; best = V(q.rim[i], q.low, q.rim[i + 1]); } } const [u, w] = point(best); return [px(u), py(w)]; };
    let beam = null, warm = 0;
    const steam = [];
    for (const q of parts) { q.in = q.i < n; if (!q.in) scene.add(q.g); }
    if (n > 3 && k === "shotgun") hinge.rotation.x = OPEN;
    if (string) { pull.wave = n > 4 ? 0 : 1; }
    fit();
    for (const q of parts) { if (q.in) { q.host.add(q.g); q.g.position.copy(q.local); q.g.quaternion.identity(); } dressed(q); }
    strung();
    gun.updateMatrixWorld(true);
    // What he has done before is done, what comes later has not begun.
    if (kit) { for (const [o, q] of chain) if (q.in && o !== paced(kit.last) && !(undone && q.i === n - 1 && q.spec.then && o === paced(q.spec.then))) made.add(o); draw(); }
    measure();
    warm = outside || day ? 0 : forge ? 0.95 : 0.42;
    if (!outside && !day) {
      beam = new T.Sprite(keepJunk(new T.SpriteMaterial({ map: light.glow, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, opacity: 0.34 })));
      beam.scale.set((forge ? 420 : 440) / S, (forge ? 560 : 380) / S, 1);
      if (forge) beam.material.color.setHex(0xff8a3c);
      beam.position.set(((table.fire || table.lamp)[0] + 26) / S, 40 / S, (table.fire || table.lamp)[1] / S);
      beam.renderOrder = 2;
      scene.add(beam);
      if (!forge) for (let i = 0; i < 3; i++) { const o = new T.Sprite(keepJunk(new T.SpriteMaterial({ map: light.steam, depthWrite: false, fog: false, opacity: 0 }))); steam.push(o); scene.add(o); }
    }
    for (let i = 0; i < 26; i++) { const o = new T.Sprite(keepJunk(new T.SpriteMaterial({ map: light.spark, blending: T.AdditiveBlending, depthWrite: false, fog: false }))); o.visible = false; o.renderOrder = 9; motes.push({ o, life: 0 }); scene.add(o); }
    parts.filter((q) => !q.in).forEach((q, i) => { q.fall = -0.06 - i * 0.045; });
    document.body.classList.add("tabled");
    document.body.append(el);
    gun.updateMatrixWorld(true);
    step(0);
    paint();
    if (undone) { phase = "hand"; wait(0.3, () => handle(parts[n - 1])); }
    else if (n >= parts.length) wait(0.3, last);
    else {
      if (!known(s, k) && !n) line("Соберите по порядку", 2.2);
      if (first) wait(0.55, () => { if (phase === "build" && !holds.length && n < parts.length) shine(of(next(k, n)), 2.6); });
    }
    g.play("desk-take");
    return {
      k, parts, scene, cam, gun, hinge, SET: set, took: performance.now() - start, frame(dt) { step(min(dt, 0.1)); if (!over) paint(); }, step, paint, shut, at, outline, zone, point, look, el,
      gun, pixel: (p) => { const [u, w] = point(p); return [px(u), py(w)]; },
      get n() { return n; }, get bad() { return bad; }, get phase() { return phase; }, get f() { return f; }, get mid() { return [cx, cy]; }, get table() { return table; }, get read() { return read; }, get told() { return told > 0 ? bar.textContent : ""; }, get held() { return holds[0]?.q.id || null; }, get holds() { return holds.map((o) => o.q.id); }, pace, show, get given() { return given; }, where, get work() { return work; }, get want() { return over ? null : work ? work.want : phase === "build" && n < parts.length && !undone2() ? wants() : null; },
      // Where a part lies, and where it belongs, as points of the screen: for a robot that plays it.
      from: (id) => { const q = shapeOf(of(id)), o = outline(q), m = ground(px(o.mid[0]), py(o.mid[1]), q.low); let best = m, bd = 1e9; if (!covers(q.cover, m.x, m.z)) for (let i = 0; i < q.rim.length; i += 2) { const d = hypot(q.rim[i] - m.x, q.rim[i + 1] - m.z); if (d < bd) { bd = d; best = V(q.rim[i], q.low, q.rim[i + 1]); } } const [u, w] = point(best); return [px(u), py(w)]; }, to: (id) => { const [u, w] = point(target(of(id)).p); return [px(u), py(w)]; },
    };
  }

  // ---------- in the window of the bench ----------
  // Every weapon wears small dots there: so often he has done it himself, of so many times. The window is built by others and is
  // built anew all the time, so they are put on whatever comes up in it.
  const pips = (t) => '<i class="twice" aria-label="Собрано: ' + t[0] + " из " + t[1] + '">' + Array.from({ length: t[1] }, (_, i) => '<i class="' + (i < t[0] ? "on" : "") + '"></i>').join("") + "</i>";
  const wall = document.getElementById("overlay"), mark = () => {
    for (const b of wall.querySelectorAll('[data-op^="recipe:"]')) { const k = b.dataset.op.slice(7), t = has(k) && knows(s, k) && twice(s, k); if (t && !b.querySelector(".twice")) b.insertAdjacentHTML("beforeend", pips(t)); }
  };
  if (wall && typeof MutationObserver === "function") new MutationObserver(mark).observe(wall, { childList: true, subtree: true });

  // ---------- what the game asks ----------
  let asked = 0;
  return {
    // Once his hands know it there is no table for it any more.
    has: (k) => has(k) && !mastered(s, k), open,
    // What the button says when something of it lies there already.
    begun: (k) => { const o = has(k) && !mastered(s, k) && stateOf(s, k); return o && o.n ? "Продолжить, " + o.n + " из " + PARTS[k].length : ""; },
    get on() { return !!on; },
    get now() { return on; },
    frame(dt) { on?.frame(dt); },
    close() { on?.shut(); },
    // He has shown it often enough: at the next meeting the gunsmith says so, in a quiet moment.
    tick(dt) {
      if (!s.watched || (asked -= dt) > 0) return;
      asked = 2;
      if (s.zone || !lives(s, "gunsmith") || g.waits()) return;
      // Asked when he opens his mouth: by then he may have seen another one.
      g.tell((who) => (who === "gunsmith" && s.watched ? word(s.watched) : ""), 12, () => { delete s.watched; g.save(); });
    },
  };
}
export { PARTS, doneOf };
