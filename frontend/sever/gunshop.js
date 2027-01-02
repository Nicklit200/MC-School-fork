// He improves one of his guns. It hangs large in the dark under good light, from each of its places a thin line leads to a field beside it. A touch on
// a field, and his eye glides there: below lies what fits, the part he touches stands on the gun as a ghost at once, and six bars show what it gives
// and what it takes. He leads it to its place with his finger, it clicks in, a turn or two make it fast. Whoever touches twice has it done for him.
// What he takes off again lies on his shelves. One that has jammed he wipes with a rag until it shines, one that has served he takes apart, and with any
// other he may shoot into the dark.
// What fits and what it is good for: gunmods.js, what becomes of his things: gunwork.js, how it all looks: gunparts.js and gunextras.js, the stage:
// gunstage.js, the fields and their lines: gunfields.js, the bars: gunbars.js, the shots: guntry.js. The world stands still meanwhile, the page is
// drawn by the renderer of the game with a scene of its own, that is gone as soon as he goes, like the table.
import "./gunshop.css";
import * as T from "three";
import { ITEMS } from "./data.js";
import { glyph } from "./icons.js";
import { Kit, item } from "./models.js";
import { count, leftOf, missing } from "./inventory.js";
import { added, bodyOf, partOf, partsOf, pieces } from "./gunparts.js";
import { INSTEAD, SEATS, WAY, axisOf, spotOf } from "./gunextras.js";
import { FITS, MODS, PLACES, bare, bestOf, has, inPlace, jammed, looks, modsOf, nextOf, placesOf, spent, wantsCare } from "./gunmods.js";
import { atBench, canCare, care, careOf, gunAt, guns, knowsCare, knowsFit, mount, partsOf as scrapOf, pick, pickFor, strip, unmount } from "./gunwork.js";
import { createBeam } from "./gunbeam.js";
import { FREE, REST, UNIT, createStage } from "./gunstage.js";
import { FIELD, WORD, arrange, createLines, outline, shade } from "./gunfields.js";
import { barsOf, compare, other, told as tells } from "./gunbars.js";
import { WORKS, createTry } from "./guntry.js";
import { FINGER } from "./gestures.js";
import { rareOf } from "./rarity.js";
import { toneOf } from "./wear.js";
import "./tablesound.js";
import { breath } from "./smithsound.js";

const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, round } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// A part looks a little different on every gun. Where its picture knows that, "bigmag@pistol", it is shown as it will be on this one.
const KNOWS = bare("bigmag@pistol") === "bigmag";
const low = (k) => ITEMS[k].name.toLowerCase(), soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3, hard = (u) => u * u, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), span = (v, a, b) => clamp((v - a) / (b - a));
// TURNS: so often he turns a part until it sits, the first times and later. OUT: so far it stands out before that.
const TURNS = [1.7, 0.6], OUT = { muzzle: 0.055, rail: 0.016, mag: 0.075 };
// From where he looks at each place when he goes near it.
const SIDE = { muzzle: { yaw: -0.58, roll: 0.16 }, rail: { yaw: -0.44, roll: -0.24 }, mag: { yaw: 0.34, roll: 0.05 } };
// The bow is not to be seen from the side: that one hangs so that he looks a little down on it.
const HANG = { crossbow: { yaw: -0.3, roll: 0.62 } };
// So many times its own length he can wipe in a second, however fast his thumb is.
const WIPE = 1.7;
// What he wipes, where it is not one barrel.
const WIPES = { shotgun: "стволы", minigun: "стволы", crossbow: "арбалет" };
// Before he knows it: what his finger has to do, each of them once in the game.
const KNOWN = "hint:gunfit";
// So long nobody has touched anything, then the gun hangs from the side again. So long he looks at what he has put on, then he sees all of it. HASTE: so
// many times as fast goes what moves by itself while he already wants something else.
const IDLE = 2.6, STAY = 1.15, HASTE = 2.6;
const TEAL = [0.25, 0.82, 0.73], PALE = [0.8, 0.9, 0.86], GOLD = [0.98, 0.78, 0.34];
const TURN = '<svg viewBox="0 0 88 88"><circle cx="44" cy="44" r="36"/><circle cx="44" cy="44" r="36" stroke-dasharray="0 999"/><path d="M76 22l10 17-19-1Z"/></svg>';
const AIM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.200a6.800 6.800 0 1 0 0 13.600 6.800 6.800 0 0 0 0-13.600Zm0 1.700a5.100 5.100 0 1 1 0 10.200 5.100 5.100 0 0 1 0-10.200ZM11.150 2h1.700v5h-1.700Zm0 15h1.700v5h-1.700ZM2 11.150h5v1.700H2Zm15 0h5v1.700h-5ZM12 10.600a1.400 1.400 0 1 1 0 2.800 1.400 1.400 0 0 1 0-2.800Z"/></svg>';

// What he has touched stands on the gun like this: a pale shape of light, brighter at its edges, with a line that runs through it.
const ghosts = () => {
  const uniforms = { k: { value: 0 }, t: { value: 0 }, hue: { value: new T.Color(0.3, 0.86, 0.78) } };
  return { uniforms, skin: new T.ShaderMaterial({
    transparent: true, depthWrite: false, depthFunc: T.LessEqualDepth, uniforms, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: "attribute vec3 color; varying vec3 n, v, c; varying float along; void main() { vec4 q = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -q.xyz; c = color; along = (modelMatrix * vec4(position, 1.)).x; gl_Position = projectionMatrix * q; }",
    // What is painted on it is still to be seen, as light and shade.
    fragmentShader: "uniform float k, t; uniform vec3 hue; varying vec3 n, v, c; varying float along; void main() { vec3 N = normalize(n); float f = pow(1. - abs(dot(N, normalize(v))), 1.7), lit = max(0., dot(N, normalize(vec3(-.45, .8, .5)))), ink = sqrt(dot(c, vec3(.3, .5, .2))), at = fract(along * .3 - t * .4), run = smoothstep(.8, .9, at) * (1. - smoothstep(.9, 1., at)); vec3 h = hue * (.16 + .5 * ink + .62 * lit * lit) ; gl_FragColor = vec4(mix(h, vec3(.84, 1., .96), clamp(f * .78 + run * .42 + pow(lit, 9.) * .5, 0., 1.)), (.56 + .4 * f + .16 * run) * k); }",
  }), hull: new T.MeshBasicMaterial({ colorWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }) };
};

// An old towel: the fold he holds it by, a red border, and black spots of oil from all the others he has wiped with it.
const SPOTS = [[-0.045, 0.024, 0.021], [0.038, -0.034, 0.026], [0.012, 0.046, 0.014], [-0.03, -0.045, 0.016], [0.06, 0.03, 0.012], [-0.005, -0.004, 0.012]];
function towel() {
  const sheet = new T.PlaneGeometry(0.2, 0.155, 18, 14), p = sheet.attributes.position, kit = new Kit(), root = new T.Group();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), r = hypot(x / 0.1, y / 0.0775);
    p.setXYZ(i, x * (1 + 0.09 * sin(y * 46 + 1)) + 0.006 * sin(y * 90), y * (1 + 0.11 * sin(x * 38 - 0.6)) - 0.012 * (x / 0.1) ** 2, 0.03 * exp(-r * r * 1.5) + 0.0065 * sin(x * 74 + 1.4 * sin(y * 42)) * (0.5 + 0.5 * r) + 0.004 * sin(y * 82 + x * 25) - 0.006 * r);
  }
  sheet.computeVertexNormals();
  kit.add("cloth", sheet, 0xcfc6ae).mesh(root);
  root.traverse((m) => {
    if (!m.isMesh) return;
    const q = m.geometry.attributes.position, c = m.geometry.attributes.color;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), side = abs(x); let k = 1; for (const [a, b, r] of SPOTS) k = min(k, 0.16 + 0.84 * soft(span(hypot(x - a, y - b), r * 0.5, r * 1.25))); const red = (side > 0.062 && side < 0.076) || side > 0.083 ? [0.9, 0.24, 0.16] : [1, 1, 1]; c.setXYZ(i, c.getX(i) * k * red[0], c.getY(i) * k * red[1], c.getZ(i) * k * red[2]); }
  });
  return root;
}

// g: what the game lends: { R, scene, s, play, say, save, changed, resize, mild, panel, rest, resume, gainXp, art(k), workshop(k): the page of its recipe }.
export function createGunshop(g) {
  const { s } = g, seen = new Set();
  let on = null;
  // k: which gun he means, or none. It opens at his own bench and nowhere else. id: a part that he wants to put on, then a gun without it.
  function open(k = null, id = null) {
    const at = !atBench(s) ? null : (id && pickFor(s, id)) || pick(s, k);
    if (on || !at) return false;
    if (!g.panel().mode) g.rest();
    try { on = show(at); } catch (e) { console.error(e); on = null; document.body.classList.remove("tuning"); g.resize(); g.resume(); return false; }
    if (id) on.show(id);
    return true;
  }

  function show(at) {
    const stage = createStage(g), { scene, gun } = stage, lines = createLines(scene), ghost = ghosts(), moves = [], hushAir = breath();
    // phase: "free", "seat": something glides by itself, "fasten": his finger turns it home, "care": he has the rag in his hand, "try": it fires.
    // place: the one his eye is at, picked: the part he has touched there. wish: what he has touched while something still moved by itself, done as soon
    // as his hands are free.
    let phase = "free", o = gunAt(at), place = "", picked = "", clock = 0, told = 0, over = false, hand = null, work = null, rag = null, idle = 0, shown = 0, stay = 0, ready = false, wish = null;

    // ---------- above the picture ----------
    const el = document.createElement("div");
    el.id = "gunshop";
    el.innerHTML = '<i class="dim"></i><div class="safe"><header><h1></h1><em><i></i></em></header><div class="rack"></div><div class="bars">' + barsOf().map(([k, name]) => '<div data-k="' + k + '"><span>' + name + "</span><i><b></b><u></u><s></s></i></div>").join("") + '</div><div class="fields"></div>' +
      '<section class="row"><div class="parts"></div><p class="tell"><b></b><span></span></p><button class="do" data-r="do"></button></section><div class="care"></div><button class="try" data-r="try" aria-label="Пристрелять">' + AIM + '</button>' +
      '<p class="line" role="status"><span></span><button data-r="make" hidden>Сделать</button></p><button class="shut" data-r="shut" aria-label="Закрыть">' + glyph("close") + '</button></div><i class="ring" hidden>' + TURN + '</i><i class="finger" hidden>' + FINGER + "</i>";
    const $ = (q) => el.querySelector(q), bar = $(".line"), ringEl = $(".ring"), finger = $(".finger"), safe = $(".safe"), fieldsEl = $(".fields");
    let wants = "";
    // p: what is missing for it can be made, one tap leads there.
    function line(text, sec = 2.8, p = "", cls = "") { $(".line span").textContent = text; wants = p; $(".line button").hidden = !p; bar.className = "line on " + cls; told = sec; }
    const hush = () => { told = min(told, 0.01); };
    const says = (id) => ITEMS[id].note.replace(/\.$/, "");

    // ---------- the gun ----------
    const box = new T.Box3(), v = V(), v2 = V();
    // core: what is drawn of it without the rest. small: its own magazine, where a larger one can take its place. works: what moves when it fires.
    let kind = "", core = null, small = null, works = null, fitted = new Map(), paint = [], spectre = null, S = 400;
    const clear = (q) => { q.removeFromParent(); q.traverse((m) => m.isMesh && m.geometry.dispose()); };
    // One of the things he puts on, drawn for this gun. Its own frame stands where it is turned: around the barrel, or around its small screw.
    function extra(id) {
      const { main, more } = added(o.k, id), where = MODS[id].at, axis = where === "muzzle" && SEATS[o.k].muzzle.length < 2 ? SEATS[o.k].muzzle[0][1] : 0, root = new T.Group(), body = new T.Group(), q = { id, k: o.k, place: where, root, body, screw: null, c: V(), long: V(), off: V(), spin: 0, u: 1 };
      body.position.set(0, 0, axis);
      const own = main.mesh(body);
      for (const m of own.children) m.geometry.translate(0, 0, -axis);
      for (const m of more) { const h = new T.Group(); h.position.set(m.at[2], m.at[0], m.at[1]); m.kit.mesh(h).children.forEach((n) => n.geometry.translate(-m.at[2], -m.at[0], -m.at[1])); h.userData.x = h.position.x; root.add(h); q.screw = h; }
      root.add(body);
      const b = new T.Box3().setFromObject(root, true);
      b.getCenter(q.c); b.getSize(q.long);
      q.tip = where === "mag" ? lower(root, b) : q.c;
      return q;
    }
    // The upper half of a magazine is in the gun, and it may be bent: the middle of what hangs out of it.
    function lower(root, b) {
      const all = V(), from = b.max.z - 0.34 * (b.max.z - b.min.z);
      let n = 0;
      root.traverse((m) => { const q = m.isMesh && m.geometry.attributes.position; for (let i = 0; i < (q?.count || 0); i++) if (q.getZ(i) > from) { all.x += q.getX(i); all.y += q.getY(i); all.z += q.getZ(i); n++; } });
      return n ? all.divideScalar(n) : b.getCenter(all);
    }
    // How a part stands: off: how far from its place, u: how far it is screwed home.
    function pose(q) {
      const w = WAY[q.id], far = OUT[q.place] * (1 - q.u), l = hypot(...w);
      q.root.position.set(q.off.x + (w[2] / l) * far, q.off.y + (w[0] / l) * far, q.off.z + (w[1] / l) * far);
      if (q.place === "muzzle" && SEATS[q.k].muzzle.length < 2) q.body.rotation.y = -q.spin;
      if (q.screw) { q.screw.rotation.x = q.spin; q.screw.position.x = q.screw.userData.x - 0.014 * (1 - q.u); }
    }
    // Everything there is of it just now: its corners in its own measure, [across, along, down].
    function corners() {
      const b = box.clone();
      for (const q of fitted.values()) { b.expandByPoint(v.copy(q.c).addScaledVector(q.long, 0.5)); b.expandByPoint(v.copy(q.c).addScaledVector(q.long, -0.5)); }
      return b;
    }
    function load() {
      o = gunAt(at);
      const fresh = kind !== o.k;
      if (fresh) {
        for (const q of [core, small, works?.root]) if (q) clear(q);
        for (const q of fitted.values()) clear(q.root);
        ghostly("");
        fitted = new Map();
        kind = o.k;
        const swaps = FITS[kind].some((id) => INSTEAD[id]), runs = (WORKS[kind] || []).filter((id) => bodyOf(kind) && partsOf(kind).includes(id) && !partOf(kind, id).inside);
        core = (bodyOf(kind, [...(swaps ? ["mag"] : []), ...runs]) || item(kind)).mesh(gun);
        small = swaps ? pieces(kind, "mag").main.mesh(gun) : null;
        works = runs.length ? { root: new T.Group(), spins: [] } : null;
        for (const id of runs) { const { main, more } = pieces(kind, id); main.mesh(works.root); for (const m of more) { const h = new T.Group(); h.position.set(m.at[2], m.at[0], m.at[1]); m.kit.mesh(h).children.forEach((n) => n.geometry.translate(-m.at[2], -m.at[0], -m.at[1])); works.root.add(h); if (m.name === "spin") works.spins.push(h); } }
        if (works) gun.add(works.root);
        // In its own measure, wherever it hangs just now.
        const was = gun.parent;
        gun.removeFromParent(); gun.position.set(0, 0, 0); gun.scale.setScalar(1); gun.updateMatrixWorld(true);
        box.setFromObject(core, true); if (small) box.expandByObject(small, true); if (works) box.expandByObject(works.root, true);
        was.add(gun);
      }
      for (const [id, q] of fitted) if (!has(o, id)) { clear(q.root); fitted.delete(id); }
      for (const id of modsOf(o)) if (!fitted.has(id)) { const q = extra(id); gun.add(q.root); fitted.set(id, q); pose(q); }
      stands();
      dirt();
      if (fresh) { stage.expose(bright(), !ready); face = ""; dues = dues.filter((look) => instead.has(look)); }
      layout(fresh);
      draw();
      // What he may put on it is drawn before he asks for it.
      if (fresh) for (const id of FITS[o.k]) owes(faceOf(id));
    }
    // What one sees of it: where a ghost stands the part below it is out of the way.
    function stands() {
      for (const q of fitted.values()) q.root.visible = q.place !== spectre?.place;
      if (small) small.visible = !has(o, "bigmag") && !INSTEAD[spectre?.id];
    }
    function ghostly(id) {
      if ((spectre?.id || "") === id) return;
      if (spectre) { clear(spectre.root); spectre = null; }
      if (id) {
        spectre = extra(id);
        const all = [];
        spectre.root.traverse((m) => m.isMesh && all.push(m));
        // First only how deep it lies, then its light: so nobody sees into it.
        for (const m of all) { m.material = ghost.skin; m.castShadow = m.receiveShadow = false; m.renderOrder = 5; const hull = new T.Mesh(m.geometry, ghost.hull); hull.renderOrder = 4; m.add(hull); }
        // A little before the steel, where both would lie in one plane. But half of a magazine is in the gun, and nothing of that shines through.
        ghost.skin.polygonOffset = ghost.hull.polygonOffset = spectre.place !== "mag";
        gun.add(spectre.root);
        ghost.uniforms.k.value = 0;
      }
      if (core) { stands(); ends(); }
    }
    // Where the lines end just now.
    const ends = () => { for (const q of fields) q.end.set(...endOf(q.at)); };

    // ---------- soot ----------
    // A gun that has been used for long is black in every corner. lanes: how clean it is by now, piece by piece along the barrel.
    const LANES = 22, lanes = new Float32Array(LANES);
    const die = (a, b) => { const n = sin(a * 91.7 + b * 47.3) * 43758.5; return n - Math.floor(n); }, laneOf = (y) => clamp(Math.floor(((y - box.min.y) / (box.max.y - box.min.y)) * LANES), 0, LANES - 1);
    function dirt() {
      const u = leftOf(o), k = jammed(o) ? 1 : wantsCare(o) ? 0.25 + 0.5 * (1 - u) : 0;
      paint = [];
      // What it looks like when it is clean, and for each corner in which lane it lies and how black it gets.
      for (const root of [core, small, works?.root]) root?.traverse((m) => {
        const c = m.isMesh && m.geometry.attributes.color, d = m.userData;
        if (!c) return;
        if (!d.clean) { const p = m.geometry.attributes.position; let up = 0; for (let q = m.parent; q && q !== gun; q = q.parent) up += q.position.y; d.clean = c.array.slice(); d.soil = m.geometry.attributes.skin?.array.slice(); d.lane = new Uint8Array(p.count); d.grime = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const y = p.getY(i) + up; d.lane[i] = laneOf(y); d.grime[i] = 0.6 + 0.4 * die(Math.floor(y * 60), Math.floor(p.getZ(i) * 60)); } }
        paint.push(m);
      });
      lanes.fill(1 - k);
      soot();
    }
    // How bright it is painted when it is clean.
    function bright() { let sum = 0, n = 0; for (const { geometry: q, userData: { clean } } of paint) for (let i = 0, c = q.attributes.color.itemSize; i < clean.length; i += c * 7) { sum += clean[i] * 0.3 + clean[i + 1] * 0.55 + clean[i + 2] * 0.15; n++; } return n ? sum / n : 0.1; }
    let black = -1;
    function soot() {
      const sum = lanes.reduce((a, b) => a + b, 0);
      if (sum === LANES && black === LANES && paint.every((m) => m.userData.done)) return;
      black = sum;
      for (const m of paint) {
        const c = m.geometry.attributes.color, skin = m.geometry.attributes.skin, { clean, soil, lane, grime } = m.userData, n = c.itemSize;
        for (let i = 0; i < lane.length; i++) { const d = (1 - lanes[lane[i]]) * grime[i], j = i * n; c.array[j] = clean[j] * (1 - 0.8 * d) + 0.02 * d; c.array[j + 1] = clean[j + 1] * (1 - 0.85 * d) + 0.013 * d; c.array[j + 2] = clean[j + 2] * (1 - 0.9 * d) + 0.007 * d; if (soil) skin.array[i * 4 + 3] = max(soil[i * 4 + 3], 255 * d); }
        c.needsUpdate = true;
        // A material that knows what dirt is hears of it as well.
        if (soil) skin.needsUpdate = true;
        m.userData.done = sum === LANES;
      }
    }

    // ---------- the fields beside it ----------
    // at: its place, x, y: where it stands just now in points, tx, ty: where it goes, see: how much one sees of it, a: and of its line.
    let fields = [], spots = {};
    const pointOf = (where) => { const [y, z, x] = spotOf(o.k, where); return [x, y, z]; };
    // Where a line ends: on the thing that is there, else on the bare steel of its place.
    function endOf(where) {
      const q = [...fitted.values()].find((p) => p.place === where) || (spectre?.place === where ? spectre : null), { muzzle, rail } = SEATS[o.k];
      if (q) return where === "rail" ? pointOf(where) : q.tip.toArray();
      return where === "muzzle" ? [muzzle[0][3], muzzle[0][0] - 0.004, muzzle[0][1]] : where === "rail" ? [rail[2], rail[0] + 0.06, rail[1] - 0.012] : pointOf(where);
    }
    const safeH = () => stage.box.h, safeW = () => stage.box.w;
    // How large it may be and where its middle is, and then where there is room for the fields beside it. fresh: another gun.
    function layout(fresh = false) {
      const { w, h } = stage.box, roots = [core, small, works?.root, ...[...fitted.values()].map((q) => q.root)], turn = stage.hang(HANG[kind]), seen = outline(gun, roots, turn), k = min(REST.wide / (seen.hi[0] - seen.lo[0]), REST.high / (seen.hi[1] - seen.lo[1])), [mx, my] = stage.middle, mine = [(mx - stage.box.l) / stage.f, (my - stage.box.t) / stage.f];
      // It turns around the middle of its box, moved so that what one sees of it hangs in the middle of the stage.
      const mid = corners().getCenter(V()), flat = mid.clone().applyQuaternion(turn), see = (p) => { const q = V(...p).applyQuaternion(turn); return [mine[0] + (q.x - seen.mid[0]) * k, mine[1] + (-q.y - seen.mid[1]) * k]; };
      mid.add(V(seen.mid[0] - flat.x, -seen.mid[1] - flat.y, 0).applyQuaternion(turn.clone().invert()));
      stage.frame(mid.toArray(), k, fresh);
      S = stage.scale * UNIT;
      spots = Object.fromEntries(placesOf(o.k).map((where) => [where, see(endOf(where))]));
      const map = shade(seen, { w, h, at: mine, S: k }), worn = wantsCare(o) || spent(o), taken = [[0, 0, FREE.left - 6, h], [w - 164, 0, w, 70 + barsOf().length * 21], [w - 58, 0, w, 52], [0, 0, 158, 46], [0, h - 84, 116, h], worn ? [w - 206, h - 104, w, h] : [w - 78, h - 72, w, h]], found = arrange(map, { w, h, spots, taken });
      fields = Object.entries(found).map(([where, [tx, ty]]) => { const old = fields.find((q) => q.at === where && q.k === o.k); return Object.assign(old || { at: where, k: o.k, x: tx, y: ty, a: 0, see: 0, size: 1, from: [0, 0], to: [0, 0], end: V() }, { tx, ty }); });
    }
    // Seen from its other side the mouth looks to the left: then the fields change sides as well.
    let other2 = false;
    function placeFields(dt) {
      const way = cos(stage.eye.yaw), mirror = ((stage.middle[0] - stage.box.l) / stage.f) * 2, busy = phase !== "free" && phase !== "seat" && !work?.fast, turned = stage.loose && !place, close = stage.eye.near > 1.35, k = 1 - exp(-dt * 15);
      if (abs(way) > 0.16) other2 = way < 0;
      // So close that what stands beside it would lie on the steel: it steps back as well.
      if (close !== el.classList.contains("close")) el.classList.toggle("close", close);
      let n = 0;
      for (const q of fields) {
        const own = q.at === place, a = busy || close ? 0 : turned ? 0.72 : 1, aside = place && !own;
        // The field of the open place stands at the right below it, out of the way of the gun and near his thumb, and the others small beside it: one touch, and he
        // is there.
        const x = own ? safeW() - FREE.right - 46 : aside ? safeW() - FREE.right + 17 + 50 * n++ : other2 ? mirror - q.tx : q.tx, y = own ? safeH() - 152 : aside ? safeH() - 145 : q.ty;
        q.x += (x - q.x) * k; q.y += (y - q.y) * k; q.size += ((aside ? 0.72 : 1) - q.size) * k; q.see += (a - q.see) * (1 - exp(-dt * (a > q.see ? 9 : 16))); q.a += ((aside ? 0 : a) - q.a) * (1 - exp(-dt * (aside ? 22 : 11)));
        const e = q.el, u = round(q.x * 20) / 20, w = round(q.y * 20) / 20, big = round(q.size * 100) / 100, see = round(q.see * 50) / 50;
        if (e && (q.sx !== u || q.sy !== w || q.sb !== big)) { q.sx = u; q.sy = w; q.sb = big; e.style.transform = "translate(calc(var(--p) * " + u + "), calc(var(--p) * " + w + ")) scale(" + big + ")"; }
        if (e && q.saw !== see) { q.saw = see; e.style.opacity = see; e.style.pointerEvents = see > 0.5 ? "auto" : "none"; }
        // Its line: from the field to the steel.
        stage.spot(q.x, q.y, q.from);
        stage.glass(gun.localToWorld(v2.copy(q.end)), q.to);
        q.half = (FIELD / 2) * stage.f; q.low = WORD * stage.f; q.hue = own ? TEAL : q.can ? GOLD : PALE; q.big = own ? 1.25 : q.can ? 1 + 0.16 * sin(clock * 3.4) : 0.95;
      }
      gun.updateWorldMatrix(true, false);
      lines.draw(fields, stage.W, stage.H, stage.f);
    }

    // ---------- cards and words ----------
    const toneAt = (q) => toneOf(leftOf(q)) + (jammed(q) ? " jam" : ""), gone = (q) => "--best:" + round(bestOf(q) * 100) + "%", lineOf = (q) => { const u = leftOf(q); return '<em class="' + toneAt(q) + '" style="' + gone(q) + '"><i style="width:' + max(jammed(q) ? 100 : 3, round(u * 100)) + '%"></i></em>'; };
    const faceOf = (id) => (KNOWS ? id + "@" + o.k : id), artOf = (id) => { seen.add(faceOf(id)); return g.art(faceOf(id)); };
    // The first time a picture is asked for it has to be drawn, and that takes a moment. It is not to be the one in which something clicks in or his eye
    // flies: it is drawn when everything hangs still, one after the other (dues), and until then the one before stands there (instead). seen: what has
    // been drawn. face: how the gun before him is shown just now.
    const instead = new Map();
    let dues = [], face = "", still = 0;
    const owes = (look) => { if (!seen.has(look) && !dues.includes(look)) dues.push(look); };
    function picture(look, now) {
      if (now && ready && face && !seen.has(look)) instead.set(look, face);
      if (!seen.has(look) && instead.has(look)) { owes(look); return instead.get(look); }
      seen.add(look);
      const art = g.art(look);
      if (now) face = art;
      return art;
    }
    function catchUp(dt) {
      still = ready && phase === "free" && !moves.length && !grip && !hand && !wish ? still + dt : 0;
      if (still < 0.45 || !dues.length) return;
      still = 0.3;
      const look = dues.shift();
      seen.add(look);
      g.art(look);
      if (instead.delete(look)) draw();
    }
    // How a part is just now: on the gun, among his things, or nowhere.
    const stateOf = (id) => (has(o, id) ? "on" : count(s, id) > 0 ? "" : "none"), fitsAt = (where) => FITS[o.k].filter((id) => MODS[id].at === where);
    let list = [];
    function draw() {
      const it = ITEMS[o.k], u = leftOf(o), em = $("header em");
      $("h1").innerHTML = it.name + (spent(o) ? "<small>" + (it.she ? "отслужила" : "отслужил") + "</small>" : jammed(o) ? "<small>заклинило</small>" : "");
      em.className = toneAt(o); em.style.cssText = gone(o); em.firstChild.style.width = (jammed(o) ? 100 : max(3, round(u * 100))) + "%";
      const mine = guns(s), rack = $(".rack"), down = rack.scrollTop;
      list = mine;
      rack.hidden = mine.length < 2;
      rack.innerHTML = mine.map((q, i) => { const v3 = gunAt(q); return '<button data-r="gun:' + i + '" class="' + (q.list === at.list && q.i === at.i ? "on" : "") + '" aria-label="' + ITEMS[v3.k].name + (jammed(v3) ? ", заклинило" : "") + '">' + (jammed(v3) ? '<i class="jam">' + glyph("craft") + "</i>" : "") + picture(looks(v3), q.list === at.list && q.i === at.i) + lineOf(v3) + "</button>"; }).join("");
      rack.scrollTop = down;
      // The fields stay what they are as long as it is the same gun: under his finger nothing goes away.
      if (fieldsEl.dataset.k !== o.k) { fieldsEl.dataset.k = o.k; fieldsEl.innerHTML = fields.map(({ at: where }) => '<button class="field" data-at="' + where + '"><i class="pic"></i><u></u><span>' + PLACES[where] + "</span></button>").join(""); }
      for (const q of fields) {
        const e = (q.el = fieldsEl.querySelector('[data-at="' + q.at + '"]')), id = inPlace(o, q.at), can = (q.can = !id && fitsAt(q.at).some((k) => count(s, k) > 0)), pic = e.firstChild, want = id || "plus";
        e.className = "field" + (id ? " r" + rareOf(id) + " full" : can ? " ready" : "") + (q.at === place ? " open" : place ? " aside" : "");
        e.setAttribute("aria-label", PLACES[q.at] + ": " + (id ? low(id) : "пусто"));
        if (pic.dataset.id !== want) { pic.dataset.id = want; pic.innerHTML = id ? artOf(id) : "<b></b>"; }
      }
      // So do the cards: on a phone a finger that has taken something from one of them is lost with it.
      const parts = $(".parts"), key2 = place && o.k + ":" + place;
      if (place && parts.dataset.k !== key2) { parts.dataset.k = key2; parts.innerHTML = fitsAt(place).map((id) => '<button data-id="' + id + '">' + artOf(id) + "<b></b><u></u></button>").join(""); }
      for (const b of place ? parts.children : []) {
        const { id } = b.dataset, how = stateOf(id), n = count(s, id), mark = how === "on" ? "check" : how === "none" ? "craft" : "", sign = b.lastElementChild;
        b.className = "part r" + rareOf(id) + " " + how + (picked === id ? " pick" : "") + (hand?.id === id || work?.q.id === id ? " away" : "");
        b.setAttribute("aria-label", ITEMS[id].name + ({ on: ", стоит", none: ", нет" }[how] || ""));
        b.children[1].textContent = n > 1 ? n : "";
        if (sign.dataset.mark !== mark) { sign.dataset.mark = mark; sign.hidden = !mark; sign.innerHTML = mark && glyph(mark); }
      }
      if (place) {
        const how = picked ? stateOf(picked) : "", [good, bad] = picked ? tells(picked) : ["", ""], go = $(".do"), tell = $(".tell");
        tell.firstChild.textContent = picked ? ITEMS[picked].name : ""; tell.firstChild.className = picked ? "r" + rareOf(picked) : "";
        tell.lastChild.innerHTML = good + (bad ? ", <i>" + bad + "</i>" : "");
        go.hidden = !picked;
        go.className = "do " + (how === "on" ? "off" : how === "none" ? "make" : "gold");
        go.textContent = how === "on" ? "Снять" : how === "none" ? "Сделать" : "Поставить";
      }
      ends();
      el.classList.toggle("near", !!place);
      bars();
      const box2 = $(".care"), done = spent(o), cost = done ? scrapOf(o) : careOf(s, o.k);
      box2.hidden = !(wantsCare(o) || done) || phase === "care";
      box2.classList.toggle("jam", jammed(o));
      // One that has served: what of it is his again.
      if (done) box2.innerHTML = '<div class="cost">' + Object.entries(cost).map(([k, n]) => '<span class="need">' + g.art(k) + "<b>+" + n + "</b></span>").join("") + '</div><button data-r="strip" class="go">Разобрать</button>';
      else if (!box2.hidden) box2.innerHTML = '<div class="cost">' + Object.entries(cost).map(([k, n]) => '<button data-r="need:' + k + '" class="need' + (count(s, k) < n ? " no" : "") + '" aria-label="' + ITEMS[k].name + ": есть " + count(s, k) + ", нужно " + n + '">' + g.art(k) + "<b>" + n + "</b></button>").join("") + '</div><button data-r="care" class="go' + (canCare(s, o) ? "" : " off") + '">Починить</button>';
      $(".try").hidden = jammed(o);
    }
    // What it is worth, and what it would be worth with the part he has touched.
    function bars() {
      const next = place && picked && stateOf(picked) !== "on" ? other(o, place, picked) : null, all = compare(s, o, next);
      for (const b of $(".bars").children) {
        const { stay: keep, more, less, gone: lost } = all[b.dataset.k], [solid, piece, dark] = b.lastChild.children, pc = (x) => (x * 100).toFixed(1) + "%";
        // The end of it that no mending brings back.
        dark.style.left = pc(keep + more + less); dark.style.width = pc(lost);
        solid.style.width = pc(keep);
        piece.className = more ? "more" : less ? "less" : "";
        piece.style.left = pc(keep); piece.style.width = pc(more || less);
        b.className = more ? "more" : less ? "less" : "";
      }
    }
    const card = (id) => el.querySelector('.part[data-id="' + id + '"]'), cardAt = (id) => { const b = card(id)?.getBoundingClientRect(); return b && b.width ? [b.left + b.width / 2, b.top + b.height / 2] : stage.spot(safeW() / 2, safeH() - 46); };

    // ---------- he goes near a place, and back ----------
    // So near that what belongs there fills the room above the row, and a good piece of the gun is with it. A magazine stands on that row: never does its lower
    // end vanish behind it.
    function nearer(pace = 13) {
      const q = spectre || fitted.get(picked) || [...fitted.values()].find((p) => p.place === place), { yaw, roll } = SIDE[place], [x, y, z] = q ? [q.c.x, q.c.y, q.c.z] : pointOf(place), wide = q ? max(0.2, q.long.y) : 0.26, high = q ? max(0.12, q.long.z) : 0.2, mag = place === "mag";
      const zoom = clamp(min(232 / (wide * S), 158 / (high * S)), mag ? 1.35 : 1.3, 3);
      stage.look({ yaw, roll, zoom, at: [x, y - (place === "muzzle" ? wide * 0.03 : 0), mag ? max(z + high * 0.13, z + high * 0.5 - 84 / (S * zoom)) : z - high * 0.08], lift: 22 }, pace);
    }
    const home = (pace = 9) => (place ? nearer(pace) : stage.look({}, pace));
    function enter(where, id = "") {
      if (phase !== "free" || hand) return;
      const all = fitsAt(where);
      place = where;
      wish = null;
      stay = 0;
      hush();
      // What is on it comes first, then what he has: so he sees at once what can be done here.
      picked = all.includes(id) ? id : inPlace(o, where) || all.find((k) => count(s, k) > 0) || all[0];
      ghostly(stateOf(picked) === "on" ? "" : picked);
      nearer();
      stage.mood(1, 1);
      g.play("smith-near");
      draw();
    }
    // Not while something hangs in the air or is being fastened there.
    function leave(loud = true) {
      if (!place || phase !== "free" || hand) return;
      if (grip?.id) let_();
      place = picked = "";
      stay = 0;
      ghostly("");
      stage.look({}, 10);
      stage.mood(1, 0);
      if (loud) g.play("smith-far");
      draw();
    }
    // He touches a part in the row: at once it stands there. Touched twice, it is put on for him.
    function choose(id) {
      if (place !== MODS[id].at) return;
      const how = stateOf(id);
      stay = 0;
      if (picked === id && !how) return quick(id);
      g.play("smith-touch");
      picked = id;
      ghostly(how === "on" ? "" : id);
      nearer();
      draw();
    }
    const toggle = (where) => (place === where ? leave() : enter(where));
    // Something moves by itself just now. What he touches meanwhile is not lost: he hears that it has been understood, and what still moves makes haste.
    // led: a part that his own hand has brought clicks in, and after that he has to fasten it. Then every finger is there for that and for nothing else.
    let led = false;
    const moving = () => (phase === "seat" && !led) || !!work?.fast, later = (fn) => { wish = fn; g.play("smith-touch", 0.7); };
    // The cross leads one step back: out of what he is doing just now, from a place to the whole gun, and only from there out of the door.
    function back() {
      g.play("click");
      if (hand) return drop();
      if (phase === "try") return tryer.stop();
      if (phase === "care" && rag) return rest();
      if (phase === "fasten" && !work.fast) return undo();
      if (place && phase === "free") return leave();
      if (place && phase !== "free" && !wish) return later(() => leave());
      shut();
    }

    // ---------- things that move ----------
    const move = (sec, fn, then) => { moves.push({ t: 0, sec, fn, then }); }, buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* Not everywhere. */ } };
    const worldOf3 = ([x, y, z], to = V()) => { gun.updateWorldMatrix(true, false); return gun.localToWorld(to.set(x, y, z)); }, worldOf = ([y, z, x = 0], to) => worldOf3([x, y, z], to);
    // Where a part belongs, as he sees it, and where that is on the glass.
    const placeOf = (id) => stage.glass(worldOf(spotOf(o.k, MODS[id].at), v2));
    // From where he pulls it, or where it flies to: a spot of the glass, as deep as its place lies, seen from its own middle.
    const offAt = (q, x, y, to) => gun.worldToLocal(stage.under(x, y, worldOf3([q.c.x, q.c.y, q.c.z], v2), to)).sub(q.c);

    // ---------- he takes a part ----------
    function lift(id, e) {
      const q = extra(id);
      picked = id;
      hand = { id, q, pid: e.pointerId, x: e.clientX, y: e.clientY, t: 0, touch: e.pointerType !== "mouse" };
      ghostly(id);
      gun.add(q.root);
      offAt(q, ...cardAt(id), q.off);
      pose(q);
      g.play("desk-take");
      el.classList.add("holds");
      draw();
      s.count[KNOWN] = 1;
    }
    // Where steel meets steel: that end of it which the gun holds.
    const seam = (q) => worldOf3([q.c.x, q.c.y - (q.place === "muzzle" ? q.long.y * 0.46 : 0), q.c.z - (q.place === "muzzle" ? 0 : q.long.z * 0.42)]);
    // It is not where it belongs: back into its card.
    function lay(q, sec = 0.3, then) {
      const from = q.off.clone(), to = V();
      phase = phase === "free" ? "free" : "seat";
      move(sec, (u) => { offAt(q, ...cardAt(q.id), to); q.off.lerpVectors(from, to, soft(u)); q.root.scale.setScalar(1 - 0.6 * hard(u)); pose(q); }, () => { clear(q.root); g.play("desk-lay", 0.5); draw(); then?.(); });
    }
    function drop() { const h = hand; hand = null; el.classList.remove("holds"); if (h) lay(h.q); }
    // Near enough: what was in its place comes off by itself, then it glides in and clicks. fast: nobody leads it, it comes from its card.
    function seat(h) {
      hand = early = null;
      led = !h.fast;
      el.classList.remove("holds");
      phase = "seat";
      ghostly("");
      const { q } = h, old = inPlace(o, MODS[h.id].at), way = WAY[h.id], goes = () => {
        if (small && INSTEAD[h.id]) { const m = small; g.play("smith-off", 0.7); stage.kick(0, -0.5); move(0.24, (u) => { m.position.set(0, -0.06 * hard(u), 0.34 * hard(u)); m.scale.setScalar(1 - 0.5 * hard(u)); }, () => { m.visible = false; m.position.set(0, 0, 0); m.scale.setScalar(1); }); }
        const from = q.off.clone(), stop = V((way[2] || 0) * 0.5, way[0] * 0.5, way[1] * 0.5);
        q.u = 0;
        move(h.fast ? 0.34 : 0.15, (u) => { const k = soft(u); q.off.lerpVectors(from, stop, k); if (h.fast) { q.root.scale.setScalar(0.45 + 0.55 * out(u)); q.off.z -= 0.05 * sin(u * P); } pose(q); }, () => move(0.1, (u) => { q.off.copy(stop).multiplyScalar(1 - hard(u)); pose(q); }, () => {
          q.off.set(0, 0, 0); q.root.scale.setScalar(1); pose(q);
          g.play("smith-seat"); buzz(14);
          // It is heavy: the gun gives way, and so does his eye.
          stage.kick(way[0] ? 1.5 : 0.2, way[1] ? -1.1 : 0.25, 0.35); stage.shake(0.75); stage.punch(0.7);
          stage.sparks(seam(q), 11, { far: 0.9 }); stage.blaze(seam(q).add(v2.set(-0.1, 0.1, 0.35)), 0.5);
          fasten(q, h);
        }));
      };
      if (!old) return goes();
      const was = fitted.get(old);
      fitted.delete(old);
      was.root.visible = true;
      loosen(was, 0.24, goes);
    }
    // It is unscrewed and flies home. Whatever that means for his things has happened already, or happens when the new one sits.
    function loosen(q, sec, then) {
      g.play("smith-off", 0.8);
      for (let i = 0; i < 3; i++) move(0.001 + i * sec * 0.3, () => {}, () => g.play("gun-thread", 0.5, 1 - i * 0.3));
      move(sec, (u) => { q.u = 1 - u; q.spin = -u * 3 * P; pose(q); }, () => { g.play("desk-click", 0.5); lay(q, 0.24, then); });
    }
    // Two touches, or the golden button: the same, but his hands do it by themselves.
    function quick(id) {
      if (phase !== "free" || hand || place !== MODS[id].at || stateOf(id) !== "") return;
      const q = extra(id);
      gun.add(q.root);
      offAt(q, ...cardAt(id), q.off);
      q.root.scale.setScalar(0.45);
      pose(q);
      g.play("desk-take");
      s.count[KNOWN] = 1;
      picked = id;
      seat({ id, q, fast: true });
      draw();
    }

    // ---------- he fastens it ----------
    // h: the finger that has brought it may go on at once. Most people let go as soon as it has clicked in: then any other one begins, and who is so quick that
    // it lies there before the part sits need not lift it again (early).
    let early = null;
    function fasten(q, h) {
      led = false;
      phase = "fasten";
      const slam = q.place === "mag", pid = [early, h.pid].find((n) => touches.has(n));
      work = { q, slam, fast: !!h.fast, pid, last: pid === undefined ? null : [...touches.get(pid)], far: 0, a: null, said: 0, turns: TURNS[+knowsFit(s)] };
      if (h.fast) {
        if (slam) move(0.12, (u) => { q.u = 0.5 * soft(u); pose(q); }, home2);
        else { let n = 0; move(0.46, (u) => { q.u = u; q.spin = soft(u) * 4.4 * P; pose(q); if (u * 5 > n) { n++; g.play("gun-thread", 0.7, u); stage.kick(0, 0.05, 0.08); } }, home2); }
      } else if (wish) { wish = null; return undo(); } else line(slam ? "Вставьте до щелчка" : "Закрутите", 1e9);
      draw();
    }
    // Every movement counts: a circle around it is best, but to and fro does it as well. A magazine wants to be pushed home.
    function turns(x, y) {
      const w = work, { f } = stage, [a, b] = w.last || [x, y], dx = x - a, dy = y - b;
      w.last = [x, y];
      if (w.slam) { w.far = clamp(w.far - dy / (64 * f), 0, 1); w.q.u = w.far * 0.55; pose(w.q); if (w.far >= 0.98) home2(); return; }
      const m = placeOf(w.q.id), n = Math.atan2(y - m[1], x - m[0]), d = w.a === null || hypot(x - m[0], y - m[1]) < 16 ? 0 : abs(n - w.a - round((n - w.a) / (2 * P)) * 2 * P);
      w.a = n;
      w.far += max(min(d, 1.1), hypot(dx, dy) / (80 * f));
      const u = clamp(w.far / (w.turns * 2 * P));
      w.q.u = u; w.q.spin = w.far; pose(w.q);
      if (w.far - w.said > 0.95) { w.said = w.far; g.play("gun-thread", 0.9, u); buzz(5); stage.kick(0, 0.06, 0.1); }
      if (u >= 1) home2();
    }
    // He would rather not: it goes back into its card, and what has been on the gun before is on it again.
    function undo() {
      const { q } = work;
      work = null;
      phase = "seat";
      hush();
      g.play("smith-off", 0.8);
      lay(q, 0.28, () => { phase = "free"; load(); if (place && picked) ghostly(stateOf(picked) === "on" ? "" : picked); });
    }
    function home2() {
      if (!work) return;
      const { q, slam } = work, first = !(s.count["fit:" + q.id] > 0), from = q.u;
      work = null;
      phase = "seat";
      hush();
      const next = mount(s, at, q.id);
      // His things have changed under his hands: then nothing has happened.
      if (!next) { phase = "free"; return lay(q, 0.3, load); }
      at = next;
      move(0.07, (u) => { q.u = from + (1 - from) * hard(u); pose(q); }, () => {
        q.u = 1; q.spin = 0; pose(q);
        fitted.set(q.id, q);
        phase = "free";
        g.play(slam ? "desk-mag" : "smith-home"); if (slam) g.play("smith-seat", 0.6);
        buzz(22);
        stage.kick(slam ? 0 : 1.1, slam ? 1.5 : 0.3, slam ? 0.2 : 0.7); stage.shake(slam ? 1 : 0.8); stage.punch(0.9);
        stage.sparks(seam(q), 22, { far: 1.3 }); stage.blaze(seam(q).add(v2.set(-0.1, 0.1, 0.35)), 0.8);
        stage.gleam();
        if (q.id === "laser") move(0.16, () => {}, () => g.play("gun-beam"));
        if (first) g.gainXp(12);
        stay = STAY;
        load();
        g.save();
      });
    }
    // He takes it off again, and it lies on his shelves.
    function takeOff(id) {
      const q = fitted.get(id), next = phase === "free" && !hand && q ? unmount(s, at, id) : null;
      if (!next) return;
      at = next;
      o = gunAt(at);
      picked = "";
      phase = "seat";
      fitted.delete(id);
      stage.kick(-0.5, 0.2, 0.4);
      loosen(q, 0.32, () => { phase = "free"; load(); g.save(); });
      if (small && INSTEAD[id]) { small.visible = true; small.position.set(0, -0.06, 0.34); move(0.34, () => {}, () => move(0.18, (u) => small.position.set(0, -0.06 * (1 - hard(u)), 0.34 * (1 - hard(u))), () => { g.play("desk-mag", 0.8); stage.kick(0, 0.8); stage.shake(0.5); })); }
      hush();
      draw();
    }
    // The button in the row: what it says it does.
    function act() {
      if (phase !== "free" || hand || !picked) return;
      const how = stateOf(picked);
      if (how === "none") return make(picked);
      if (how === "on") takeOff(picked); else quick(picked);
    }
    const make = (k) => { g.play("click"); shut(true); g.workshop(k); };

    // ---------- the rag ----------
    // What is missing for it has a name, and one tap leads to where it is made. k: what he has touched.
    function lacks(k = missing(s, careOf(s, o.k))[0]?.[0]) {
      if (!k) return;
      const no = missing(s, careOf(s, o.k)).some(([v3]) => v3 === k);
      line((no ? "Не хватает: " : "") + (no ? low(k) : ITEMS[k].name), no ? 5 : 2, no ? k : "");
    }
    function begin() {
      if (phase !== "free" || hand || !wantsCare(o)) return;
      if (!canCare(s, o)) { g.play("smith-no"); return lacks(); }
      leave(false);
      phase = "care";
      stage.look({ yaw: 0, roll: 0 }, 8);
      const body = towel();
      rag = { root: body, at: stage.spot(safeW() * 0.3, safeH() * 0.72), pid: null, near: false, last: 0, said: 0, heard: 0, y: 0, lo: 0, hi: 0, far: 0, gap: 0 };
      body.scale.setScalar(4.1);
      scene.add(body);
      g.play("desk-cloth");
      line("Протрите " + (WIPES[o.k] || "ствол") + " тряпкой", 1e9);
      draw();
    }
    // Where the rag goes the soot goes. Two times over it, and later once. What counts is everything his finger has passed since the last picture, not where the
    // rag is just now: the quicker his thumb the sooner it shines, and it never takes less than a good second.
    const alongOf = (x, y) => gun.worldToLocal(stage.under(x, y, v.set(0, 0, 0.34), v2).setZ(0)).y;
    function rub(x, y) { const u = alongOf(x, y); rag.far += abs(u - rag.y); rag.y = u; rag.lo = min(rag.lo, u); rag.hi = max(rag.hi, u); rag.at = [x, y]; }
    function wipe(dt) {
      const [x, y] = rag.at, p = stage.under(x, y - (rag.pid !== null && rag.touch ? 12 : 0), v.set(0, 0, 0.34), V()), q = rag.root, was = q.position.x;
      q.position.lerp(p, rag.near ? 1 - exp(-dt * 38) : 1);
      rag.near = true;
      q.rotation.set(0, 0, 0.3 + 0.2 * sin(q.position.x * 2.2));
      const { lo, hi, far } = rag, z = gun.worldToLocal(v.copy(p).setZ(0)).z, all = box.max.y - box.min.y, wide = all * 0.13, sec = (rag.gap = min(0.05, rag.gap + dt));
      rag.lo = rag.hi = rag.y; rag.far = 0;
      if (rag.pid === null || far < 0.0004 || z < box.min.z - 0.12 || z > box.max.z + 0.12) return;
      rag.gap = 0;
      // times: so often it has gone over this stretch. Most of it is wiped where the middle of the rag has been.
      const times = (far / max(hi - lo, 1e-4)) * min(1, (WIPE * all * sec) / far) * (knowsCare(s) ? 1.5 : 0.75), half = (u) => 1.2 * u - (u * abs(u)) / (2 * wide);
      let sum = 0, any = false;
      for (let i = 0; i < LANES; i++) {
        const y2 = box.min.y + ((i + 0.5) / LANES) * all, a = clamp(lo - y2, -wide, wide), b = clamp(hi - y2, -wide, wide);
        if (b > a && lanes[i] < 1) { lanes[i] = min(1, lanes[i] + ((half(b) - half(a)) / (wide * 2)) * times); any = true; }
        sum += lanes[i];
      }
      if (any) soot();
      if ((rag.last += far) - rag.said > 0.12 && clock - rag.heard > 0.075) { rag.said = rag.last; rag.heard = clock; g.play("gun-rag", 0.8, sum / LANES); buzz(4); stage.kick(0.12 * Math.sign(was - q.position.x), 0); if (Math.random() < 0.4) stage.puff(q.position, 1, { a: 0.1, hue: 0.16, big: 0.08 }); }
      // Nobody has to look for the last speck at either end.
      if (sum / LANES > 0.93) clean();
    }
    // He would rather not: the rag goes, and the soot is what it was.
    function rest() {
      const cloth = rag.root;
      rag = null;
      phase = "free";
      hush();
      g.play("desk-lay", 0.6);
      move(0.22, (u) => { cloth.scale.setScalar(4.1 * (1 - hard(u))); cloth.position.y -= 0.03 * u; }, () => clear(cloth));
      stage.look({}, 7);
      dirt();
      draw();
    }
    function clean() {
      const next = care(s, at), cloth = rag.root;
      rag = null;
      if (!next) { phase = "free"; clear(cloth); return load(); }
      at = next;
      o = gunAt(at);
      phase = "seat";
      lanes.fill(1); soot(); draw();
      move(0.3, (u) => { cloth.scale.multiplyScalar(0.94); cloth.position.y -= 0.05 * u; }, () => clear(cloth));
      // Light runs along it from one end to the other, then he tries whether it runs.
      g.play("smith-clean");
      stage.gleam(0.9);
      stage.look({}, 6);
      move(0.55, () => {}, () => {
        g.play("desk-back"); stage.kick(0.8, 0.2, -0.2);
        move(0.16, () => {}, () => { g.play("desk-fore"); buzz(18); stage.kick(-1.2, -0.3, 0.3); stage.shake(0.8); stage.sparks(worldOf3([0, (box.min.y + box.max.y) / 2, box.min.z]), 10); phase = "free"; line(ITEMS[o.k].name + (nextOf(o) ? " снова в строю" : " в строю, но чинить больше нельзя"), 3); load(); g.save(); });
      });
    }

    // It has served. It goes into the dark, what is still good of it goes to the shelves, and the next one comes out of the dark.
    function scrap() {
      if (phase !== "free" || hand || !spent(o)) return;
      leave(false);
      phase = "seat";
      g.play("desk-back"); g.play("smith-off", 0.9); buzz(18);
      stage.kick(-0.8, 0.5, 0.6); stage.shake(0.6);
      stage.sparks(worldOf3([0, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2]), 18, { far: 1.1 });
      stage.look({ yaw: stage.rest.yaw + 0.5, roll: stage.rest.roll + 0.3, zoom: 0.8 }, 5);
      stage.mood(0);
      move(0.55, () => {}, () => {
        phase = "free";
        const all = strip(s, at), next = guns(s)[0];
        g.play("smith-seat", 0.6); g.save();
        if (!all || !next) { shut(); return all && g.say("Детали на складе"); }
        at = next;
        load();
        enters();
        line("Детали на складе", 3);
      });
    }
    // The gun that lies before him now comes out of the dark.
    function enters() {
      Object.assign(stage.eye, { yaw: stage.rest.yaw - 0.75, roll: stage.rest.roll + 0.16, zoom: 0.86 });
      stage.look({}, 5.5);
      stage.mood(1);
      stage.gleam(0.9);
    }

    // ---------- three shots into the dark ----------
    // It costs him nothing: what is in it stays in it.
    const tryer = createTry(stage, { s, play: g.play, buzz, steady: () => !!s.steady });
    function test() {
      if (phase !== "free" || hand || jammed(o)) return;
      leave(false);
      hush();
      phase = "try";
      const q = fitted.get("silencer") || fitted.get("longbarrel"), works2 = works && { root: works.root, spins: works.spins };
      tryer.begin(o, { box, mag: fitted.get("bigmag")?.root || small, mouth: q ? q.c.y + q.long.y / 2 : SEATS[kind]?.muzzle?.[0][0] ?? box.max.y, across: SEATS[kind]?.muzzle?.map((m) => m[3]) || [0], axis: axisOf(kind), works: works2, mid: [(stage.eye.mx), stage.eye.my, stage.eye.mz] });
      draw();
    }
    function tried() { phase = "free"; stage.look({}, 6); stage.mood(1, 0); draw(); }

    // ---------- fingers and keys ----------
    // touches: the fingers that are on the glass just now, and where. grip: the one that does something, two: two of them that come closer or go apart.
    const touches = new Map();
    // spare: a finger of the other hand on a button.
    let grip = null, two = null, spare = null, told2 = -1e9;
    const grab = (e) => { try { el.setPointerCapture?.(e.pointerId); } catch { /* The finger is up again already. */ } };
    const press = (r) => {
      if (r === "shut") return back();
      if (r === "make") { const p = wants; if (p) make(p); return; }
      if (r === "try" && phase === "try") return tryer.more();
      // The golden button says something else by then: that touch is only one too many.
      if (moving() && !hand && r !== "do") { const mine = r.startsWith("gun:") && gunAt(list[+r.slice(4)]); return later(mine ? () => change(guns(s).find((q) => gunAt(q) === mine)) : () => press(r)); }
      if (phase !== "free" || hand) return;
      if (r === "do") act(); else if (r === "care") begin(); else if (r === "strip") scrap(); else if (r === "try") test(); else if (r.startsWith("need:")) { g.play("click"); lacks(r.slice(5)); } else if (r.startsWith("gun:")) change(list[+r.slice(4)]);
    };
    // Another one of his guns: this one goes into the dark, that one comes out of it.
    function change(q) {
      if (!q || (q.list === at.list && q.i === at.i)) return;
      g.play("desk-take");
      leave(false);
      for (const m of moves.splice(0)) m.then?.();
      if (phase !== "free") return;
      at = q;
      grip = two = null;
      hush();
      load();
      enters();
      g.play("smith-touch", 0.8);
    }
    const touch = {
      pointerdown(e) {
        if (e.button > 0 || over) return;
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        idle = stay = 0;
        const c = e.target.closest?.(".part"), q = e.target.closest?.(".field"), b = e.target.closest?.("[data-r]");
        // A browser makes a click out of the first finger on the glass only. While a thumb rests there the other hand is heard like this.
        if (b) { if (e.isPrimary === false) spare = { pid: e.pointerId, b, x: e.clientX, y: e.clientY }; return; }
        e.preventDefault();
        // A thumb that rests somewhere on the glass or turns the gun is no hindrance for the other hand. While something is being fastened the cards are only
        // glass like everything else: a magazine is pushed in from below, and that is where they lie.
        // By itself something may still glide into its place: then he is taken at his word a moment later.
        if ((c || q) && (phase === "free" || moving()) && !hand && !grip?.id && !grip?.field) { two = null; grip = { pid: e.pointerId, id: c?.dataset.id, field: q?.dataset.at, x0: e.clientX, y0: e.clientY }; (c || q).classList.add("down"); return grab(e); }
        // Whichever finger comes last has it, wherever the others are.
        if (phase === "fasten" && work && !work.fast) { work.pid = e.pointerId; work.last = [e.clientX, e.clientY]; work.a = null; }
        else if (phase === "care" && rag) { const y = alongOf(e.clientX, e.clientY); Object.assign(rag, { pid: e.pointerId, at: [e.clientX, e.clientY], touch: e.pointerType !== "mouse", y, lo: y, hi: y, far: 0 }); }
        else if (phase === "try") tryer.stop();
        else if (phase === "free" && !hand && grip?.turns && !two && touches.has(grip.pid)) { two = { a: grip.pid, b: e.pointerId, ...apart(grip.pid, e.pointerId) }; grip.how = "two"; stage.grab(); }
        else if (phase === "free" && !hand && !grip) { grip = { pid: e.pointerId, turns: true, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), how: "" }; }
        else if (phase === "seat") early = e.pointerId;
        else return;
        grab(e);
      },
      pointermove(e) {
        if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (hand?.pid === e.pointerId) { hand.x = e.clientX; hand.y = e.clientY; return; }
        if (work && !work.fast && work.pid === e.pointerId) { idle = 0; return turns(e.clientX, e.clientY); }
        if (rag?.pid === e.pointerId) { rub(e.clientX, e.clientY); idle = 0; return; }
        if (two && (two.a === e.pointerId || two.b === e.pointerId)) { const n = apart(two.a, two.b); stage.pinch(n.d / max(20, two.d), n.x - two.x, n.y - two.y); Object.assign(two, n); idle = 0; return; }
        if (grip?.pid !== e.pointerId) return;
        const X = e.clientX - grip.x0, Y = e.clientY - grip.y0;
        // Out of its card: only what he has, and what is not on the gun already.
        if (grip.id) { if (hypot(X, Y) > 9 && phase === "free" && place === MODS[grip.id].at && stateOf(grip.id) === "") { const { id } = grip; let_(); lift(id, e); } return; }
        if (!grip.turns) return;
        const now = performance.now(), sec = max(0.004, (now - grip.t) / 1000), dx = e.clientX - grip.x, dy = e.clientY - grip.y;
        if (!grip.how && hypot(X, Y) > 7) { grip.how = "turn"; stage.grab(); }
        if (grip.how !== "turn") return;
        grip.x = e.clientX; grip.y = e.clientY; grip.t = now;
        idle = 0;
        stage.turn(dx, dy, sec);
      },
      pointerup(e) {
        touches.delete(e.pointerId);
        if (spare?.pid === e.pointerId) { const { b, x, y } = spare; spare = null; if (b.isConnected && hypot(e.clientX - x, e.clientY - y) < 24) press(b.dataset.r); return; }
        if (hand?.pid === e.pointerId) {
          hand.x = e.clientX; hand.y = e.clientY;
          const h = hand, { f } = stage, [a, b] = placeOf(h.id), [x, y] = stage.glass(worldOf3([h.q.c.x + h.q.off.x, h.q.c.y + h.q.off.y, h.q.c.z + h.q.off.z], v2));
          told2 = performance.now();
          return hypot(h.x - a, h.y - b) < 96 * f || hypot(x - a, y - b) < 84 * f ? seat(h) : drop();
        }
        if (work && work.pid === e.pointerId) { work.pid = undefined; work.last = null; if (work.slam && work.far < 0.98) work.far *= 0.5; return; }
        if (rag?.pid === e.pointerId) { rag.pid = null; return; }
        if (two && (two.a === e.pointerId || two.b === e.pointerId)) { const left = two.a === e.pointerId ? two.b : two.a, p = touches.get(left); two = null; grip = p ? { pid: left, turns: true, x0: p[0], y0: p[1], x: p[0], y: p[1], t: performance.now(), how: "turn" } : null; if (!p) stage.let(true); return; }
        if (grip?.pid !== e.pointerId) return;
        const q = grip, tap = hypot(e.clientX - q.x0, e.clientY - q.y0) < 24;
        let_();
        told2 = performance.now();
        if (q.turns) { stage.let(performance.now() - q.t > 90); if (!q.how && phase === "free") aimed(e.clientX, e.clientY); return; }
        if (!tap) return;
        if (phase !== "free") { if (moving()) later(() => (q.field ? q.field !== place && enter(q.field) : choose(q.id))); return; }
        if (q.field) toggle(q.field); else if (q.id) choose(q.id);
      },
      pointercancel(e) { touches.delete(e.pointerId); if (spare?.pid === e.pointerId) spare = null; if (hand?.pid === e.pointerId) drop(); if (work && work.pid === e.pointerId) { work.pid = undefined; work.last = null; } if (rag?.pid === e.pointerId) rag.pid = null; if (two && (two.a === e.pointerId || two.b === e.pointerId)) { two = grip = null; stage.let(true); } if (grip?.pid === e.pointerId) { if (grip.turns) stage.let(true); let_(); } },
      click(e) { const b = e.target.closest?.("[data-r]"); if (b) return press(b.dataset.r); if (performance.now() - told2 < 700 || phase !== "free") return; const c = e.target.closest?.(".part"), q = e.target.closest?.(".field"); if (c) choose(c.dataset.id); else if (q) toggle(q.dataset.at); },
      contextmenu(e) { e.preventDefault(); },
      wheel(e) { idle = 0; stage.pinch(exp(-clamp(e.deltaY, -60, 60) * 0.004), 0, 0); stage.let(); },
    };
    // How far apart two fingers are, and what lies between them.
    const apart = (a, b) => { const [p, q] = [touches.get(a), touches.get(b)]; return { d: hypot(p[0] - q[0], p[1] - q[1]), x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2 }; };
    const let_ = () => { grip = null; for (const b of el.querySelectorAll(".down")) b.classList.remove("down"); };
    // A tap on the gun means what is there, a tap beside it leads back.
    function aimed(x, y) {
      const hit = [...fitted.values()].find((p) => stage.ray(x, y).intersectObject(p.root, true).length), near = hit?.place || placesOf(o.k).map((where) => [where, stage.glass(worldOf3(endOf(where)))]).filter(([, [a, b]]) => hypot(a - x, b - y) < 26 * stage.f).sort(([, p], [, q]) => hypot(p[0] - x, p[1] - y) - hypot(q[0] - x, q[1] - y))[0]?.[0];
      if (near && near !== place) enter(near); else if (place) leave();
    }
    for (const [name, fn] of Object.entries(touch)) el.addEventListener(name, fn, name === "wheel" ? { passive: true } : undefined);
    // The game behind it hears no key.
    const key = (e) => { if (e.type === "keydown" && !e.repeat) { if (e.code === "Escape") back(); else if (["ArrowLeft", "ArrowRight"].includes(e.code)) { idle = 0; stage.spin(e.code === "ArrowLeft" ? -3 : 3); } } e.stopImmediatePropagation(); if (e.code !== "F5" && !e.ctrlKey && !e.metaKey && !["Tab", "Enter", "Space"].includes(e.code)) e.preventDefault(); };
    addEventListener("keydown", key, true);
    addEventListener("keyup", key, true);
    // A call, another window: whatever hangs on his finger lies where it was.
    const away = () => { drop(); touches.clear(); two = spare = null; let_(); stage.let(true); if (work) { work.pid = undefined; work.last = null; } if (rag) rag.pid = null; };
    addEventListener("blur", away);

    // ---------- the picture fits the screen ----------
    let size = "";
    function fit() {
      stage.fit();
      const { l, t, w, h } = stage.box, { f } = stage;
      el.style.setProperty("--p", f.toFixed(4) + "px");
      Object.assign(safe.style, { left: l + "px", top: t + "px", width: w * f + "px", height: h * f + "px" });
      const [x, y] = stage.middle;
      $(".dim").style.setProperty("--x", x + "px"); $(".dim").style.setProperty("--y", y - 20 * f + "px");
      size = innerWidth + "x" + innerHeight;
      if (kind) { layout(); for (const q of fields) { q.x = q.tx; q.y = q.ty; } draw(); }
    }

    // ---------- one picture ----------
    function step(dt) {
      clock += dt;
      if (!ready && (made() || clock > 1.5)) appear();
      if (size !== innerWidth + "x" + innerHeight) { away(); fit(); }
      idle += dt;
      // Nobody touches it any more: it hangs from the side again, and after something has been put on he sees all of it.
      if (stage.loose && phase === "free" && !grip && !two && idle > IDLE) home(3.6);
      if (wish && phase === "free" && !hand) { const fn = wish; wish = null; fn(); if (over) return; }
      if (stay > 0 && phase === "free" && !hand && !grip && (stay -= dt) <= 0) leave(false);
      stage.step(dt, phase === "free" && !hand ? 1 : 0.3);
      const pace = wish || grip?.id || grip?.field ? HASTE : 1;
      if (moves.length) for (const m of moves.splice(0)) { m.t += dt * pace; const u = min(1, m.t / m.sec); m.fn(u); if (over) return; if (u < 1) moves.push(m); else m.then?.(); if (over) return; }
      // What hangs on his finger comes along a little late, and is drawn to where it belongs.
      if (hand) {
        const h = hand, { q } = h, { f } = stage, [a, b] = placeOf(h.id), lift2 = (h.touch ? 30 * out(min(1, h.t / 0.25)) : 0) * f, to = offAt(q, h.x, h.y - lift2, V()), [x, y] = stage.glass(worldOf3([q.c.x + to.x, q.c.y + to.y, q.c.z + to.z], v2)), [mx, my] = stage.glass(worldOf3([q.c.x, q.c.y, q.c.z], v2)), d = min(hypot(x - mx, y - my), hypot(h.x - a, h.y - lift2 - b)) / f, pulls = 0.6 * span(d, 92, 30);
        h.t += dt;
        q.off.lerp(to.multiplyScalar(1 - pulls), 1 - exp(-dt * 24));
        q.root.scale.setScalar(0.5 + 0.5 * out(min(1, h.t / 0.2)));
        pose(q);
        if (h.t > 0.14 && d < 30) seat(h);
      }
      if (rag) wipe(dt);
      if (over) return;
      catchUp(dt);
      if (phase === "try" && !tryer.step(dt)) tried();
      // The ghost comes up quickly, and breathes as long as it waits for him.
      ghost.uniforms.t.value = clock;
      if (spectre) ghost.uniforms.k.value += ((hand ? 0.72 : 0.9) + 0.1 * sin(clock * 4) - ghost.uniforms.k.value) * (1 - exp(-dt * 11));
      // A laser that is on it shines into the dark before it.
      if (has(o, "laser") && fitted.get("laser")?.root.visible && phase !== "care" && ready) beam.shine(gun, o.k, dt); else beam.off(dt);
      placeFields(dt);
      // The ring around what he turns.
      ringEl.hidden = phase !== "fasten" || !work || work.slam || work.fast;
      if (!ringEl.hidden) { const [a, b] = placeOf(work.q.id), c = ringEl.querySelectorAll("circle")[1]; ringEl.style.transform = "translate(" + a.toFixed(1) + "px," + b.toFixed(1) + "px) scale(" + (stage.f * 1.22).toFixed(3) + ")"; c.setAttribute("stroke-dasharray", (226 * work.q.u).toFixed(1) + " 999"); ringEl.querySelector("path").style.transform = "rotate(" + ((clock * 150) % 360).toFixed(0) + "deg)"; ringEl.querySelector("path").style.transformOrigin = "44px 44px"; }
      hint(dt);
      const show2 = phase === "fasten" && work?.fast ? "seat" : phase;
      if (el.dataset.phase !== show2) el.dataset.phase = show2;
      if (told < 1e8 && told > -1) { told -= dt; if (told <= 0) { bar.className = "line"; wants = ""; $(".line button").hidden = true; told = -2; } }
    }
    // A small hand shows what has to be done, the first times and to whoever waits for long.
    function hint(dt) {
      let way = null, taps = false;
      const { f } = stage;
      if (phase === "free" && !hand && !grip && !s.count[KNOWN] && ready) {
        if (!place && idle > 1.3) { const q = fields.find((p) => !inPlace(o, p.at) && fitsAt(p.at).some((id) => count(s, id) > 0)); if (q) { const p = stage.spot(q.x, q.y); way = [p, p]; taps = true; } }
        else if (place && idle > 0.9 && picked && stateOf(picked) === "") way = [cardAt(picked), placeOf(picked)];
      } else if (phase === "fasten" && work && !work.fast && work.pid === undefined && idle > (knowsFit(s) ? 2.5 : 0.4)) { const [a, b] = placeOf(work.q.id); way = work.slam ? [[a, b + 84 * f], [a, b + 20 * f]] : Array.from({ length: 9 }, (_, i) => [a + cos(i * 0.8 - 1.2) * 50 * f, b + sin(i * 0.8 - 1.2) * 50 * f]); }
      else if (phase === "care" && rag?.pid === null && idle > 0.5) way = [worldOf([box.min.y + 0.1, axisOf(o.k)]), worldOf([box.max.y - 0.05, axisOf(o.k)])].map((p) => stage.glass(p)).flatMap((p, i, l) => (i ? [p, l[0]] : [p]));
      if (!way) { finger.hidden = true; shown = 0; return; }
      shown += dt;
      const long = way.length > 3 ? 1.5 : 1.3, t = (shown % long) / long, e = taps ? 0 : soft(span(t, 0.12, 0.88)) * (way.length - 1), i = min(way.length - 2, Math.floor(e)), k = e - i, dip = taps ? 1 - 0.22 * sin(span(t, 0.3, 0.6) * P) : 0.9;
      finger.hidden = false;
      finger.style.opacity = min(1, shown * 4, (1 - t) * 8);
      finger.style.transform = "translate(" + (way[i][0] + (way[i + 1][0] - way[i][0]) * k).toFixed(1) + "px," + (way[i][1] + (way[i + 1][1] - way[i][1]) * k).toFixed(1) + "px) scale(" + dip.toFixed(3) + ")";
    }

    // ---------- he goes ----------
    // Whatever is not fastened yet is still his: it never left its place. on2: he goes to another page, and not back to the one he came from.
    function shut(on2 = false) {
      if (over) return;
      over = true;
      for (const [name, fn] of Object.entries(touch)) el.removeEventListener(name, fn);
      removeEventListener("keydown", key, true);
      removeEventListener("keyup", key, true);
      removeEventListener("blur", away);
      hushAir();
      tryer.dispose();
      beam.dispose(); lines.dispose();
      ghost.skin.dispose(); ghost.hull.dispose();
      stage.dispose();
      el.remove();
      on = null;
      document.body.classList.remove("tuning");
      g.resize();
      g.changed();
      if (on2) return;
      const panel = g.panel();
      if (panel.mode) panel.open(panel.mode); else g.resume();
    }

    // ---------- it comes out of the dark ----------
    const beam = createBeam(scene, { thick: 0.7, long: 3.4, order: 8 });
    document.body.classList.add("tuning");
    document.getElementById("toast")?.removeAttribute("class");
    document.body.append(el);
    fit();
    load();
    stage.mood(1);
    // Steel needs programs that the yard has not. Until they are there only the dark is to be seen, and the gun comes out of it a moment later.
    // The ghost has one of its own as well: it shall stand there at the first touch.
    gun.visible = false;
    const first = [ghost.skin, ghost.hull].map((m) => { const q = new T.Mesh(new T.PlaneGeometry(0.01, 0.01), m); scene.add(q); return q; }), needs = g.R.compile?.(scene, stage.cam), made = () => !needs?.size || [...needs].every((m) => g.R.properties?.get(m)?.currentProgram?.isReady?.() ?? true);
    first.forEach(clear);
    function appear() { ready = true; gun.visible = true; stage.look({}, 4.2); stage.gleam(1); }
    step(0.0001);
    g.play("smith-open");
    return {
      scene, cam: stage.cam, el, stage, frame(dt) { step(min(dt, 0.1)); if (!over) stage.paint(); }, step, shut, care: begin, try: test, enter, leave, choose,
      // The part he comes for from its page: its place, and it stands there.
      show(id) { enter(MODS[id].at, id); },
      get phase() { return phase; }, get at() { return at; }, get gun() { return o; }, get place() { return place; }, get shots() { return tryer.left; }, get picked() { return picked; }, get ready() { return ready; },
      get told() { return told > 0 ? $(".line span").textContent : place && picked ? says(picked) : ""; }, get held() { return hand?.id || ""; }, get turn() { return { ...stage.eye }; }, get fitted() { return [...fitted.keys()]; }, get ghost() { return spectre?.id || ""; }, get lanes() { return lanes; }, get wide() { return S; },
      // For a robot: where on the glass a part belongs, where its card is, where the barrel begins and ends, where the fields stand, and what stands there.
      spot: placeOf, card: cardAt, barrel: () => [worldOf([box.min.y, axisOf(o.k)]), worldOf([box.max.y, axisOf(o.k)])].map((p) => stage.glass(p)), fields: () => fields.map((q) => ({ at: q.at, x: q.tx, y: q.ty, a: q.see })), box, group: gun,
    };
  }
  return { open, get on() { return !!on; }, get now() { return on; }, frame(dt) { on?.frame(dt); }, close() { on?.shut(); } };
}
