// He works on one of his guns. It hangs large over the bench, he turns it with a finger, takes a part from below, leads it to its place, it clicks
// in, and a turn or two fastens it. What he takes off again lies on his shelves. One that has jammed he wipes with a rag until it shines. What
// fits and what it is good for: gunmods.js, what becomes of his things: gunwork.js, how it all looks: gunparts.js and gunextras.js. The world
// stands still meanwhile, the page is drawn by the renderer of the game with a scene of its own, that is gone as soon as he goes, like the table.
import "./gunshop.css";
import * as T from "three";
import { ITEMS } from "./data.js";
import { glyph } from "./icons.js";
import { Kit, item } from "./models.js";
import { count, leftOf, missing } from "./inventory.js";
import { added, bodyOf, pieces } from "./gunparts.js";
import { INSTEAD, SEATS, WAY, axisOf, spotOf } from "./gunextras.js";
import { FITS, MODS, has, inPlace, jammed, looks, modsOf, wantsCare, nextOf, spent } from "./gunmods.js";
import { atBench, canCare, care, careOf, gunAt, guns, knowsCare, knowsFit, mount, partsOf, pick, pickFor, strip, unmount } from "./gunwork.js";
import { createBeam } from "./gunbeam.js";
import { desk, glows } from "./desk.js";
import { FINGER } from "./gestures.js";
import { rareOf } from "./rarity.js";
import { toneOf } from "./wear.js";
import "./tablesound.js";

// The picture in points, as at the table: so high it always is, and so wide at least.
const HIGH = 373, WIDE = 663, FOV = 24, TILT = 0.3;
const P = Math.PI, { sin, cos, max, min, abs, hypot, exp, round } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const low = (k) => ITEMS[k].name.toLowerCase(), soft = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3, hard = (u) => u * u, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), span = (v, a, b) => clamp((v - a) / (b - a));
// On its card a part has one word. TURNS: so often he turns it until it sits, the first times and later. OUT: so far it stands out before that.
const SHORT = { silencer: "Глушитель", longbarrel: "Ствол", laser: "Лазер", foregrip: "Рукоять", bigmag: "Магазин" }, TURNS = [1.7, 0.6], OUT = { muzzle: 0.055, rail: 0.016, mag: 0.075 };
// What he wipes, where it is not one barrel.
const WIPES = { shotgun: "стволы", minigun: "стволы", crossbow: "арбалет" };
// Before he knows it: what his finger has to do, each of them once in the game.
const KNOWN = "hint:gunfit";
const TURN = '<svg viewBox="0 0 88 88"><circle cx="44" cy="44" r="36"/><circle cx="44" cy="44" r="36" stroke-dasharray="0 999"/><path d="M76 22l10 17-19-1Z"/></svg>';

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
  const { s } = g;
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
    const { R } = g, scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 2, 0.02, 40), junk = [], keep = (v) => (junk.push(v), v), light = glows(), moves = [];
    for (const o of Object.values(light)) keep(o);
    // phase: "free", "seat": something glides by itself, "fasten": his finger turns it home, "care": he has the rag in his hand.
    let phase = "free", o = gunAt(at), S = 400, W = 0, H = 0, f = 1, cx = 0, cy = 0, size = "", clock = 0, told = 0, over = false, table = null, hand = null, work = null, sure = "", sureFor = 0, rag = null, quake = 0, idle = 0, shown = 0;

    // ---------- above the picture ----------
    const el = document.createElement("div");
    el.id = "gunshop";
    el.innerHTML = '<header><h1></h1><em><i></i></em></header><div class="rack"></div><nav class="parts"></nav><div class="care"></div><p class="line" role="status"><span></span><button data-r="make" hidden>Сделать</button></p><i class="ring" hidden>' + TURN + '</i><i class="finger" hidden>' + FINGER + '</i><button class="shut" data-r="shut" aria-label="Закрыть">' + glyph("close") + "</button>";
    const $ = (q) => el.querySelector(q), bar = $(".line"), ringEl = $(".ring"), finger = $(".finger");
    let wants = "";
    // p: what is missing for it can be made, one tap leads there.
    function line(text, sec = 2.8, p = "", cls = "") { $(".line span").textContent = text; wants = p; $(".line button").hidden = !p; bar.className = "line on " + cls; told = sec; }
    const hush = () => { told = min(told, 0.01); };
    const says = (id) => ITEMS[id].note.replace(/\.$/, "");

    // ---------- light ----------
    // The same kinds as in the yard: with others the renderer would have to build all its programs anew.
    const sun = new T.DirectionalLight(0xfff0dc, 3.5), sky = new T.HemisphereLight(0xd2e0f0, 0x6a5846, 1.9);
    scene.fog = new T.Fog(0, 60, 90);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0005;
    scene.add(sun, sun.target, sky);
    let many = 0;
    g.scene?.traverseVisible((q) => { if (q.isPointLight) many++; });
    const lamps = Array.from({ length: max(1, many) }, () => { const l = new T.PointLight(0xffb765, 0, 4, 1.4); scene.add(l); return l; });
    const veil = new T.Mesh(keep(new T.PlaneGeometry(9, 6).rotateX(-P / 2)), keep(new T.MeshBasicMaterial({ color: 0x0c0906, transparent: true, opacity: 0.6, depthWrite: false, fog: false, toneMapped: false })));
    const halo = new T.Sprite(keep(new T.SpriteMaterial({ map: light.glow, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, transparent: true, opacity: 0 }))), sit = new T.Group(), gun = new T.Group();
    halo.renderOrder = 7;
    scene.add(veil, sit, halo);
    sit.add(gun);
    const beam = createBeam(scene, { thick: 0.55, long: 0.95, order: 8 });
    const motes = Array.from({ length: 26 }, () => { const m = new T.Sprite(keep(new T.SpriteMaterial({ map: light.spark, blending: T.AdditiveBlending, depthWrite: false, fog: false, transparent: true }))); m.visible = false; m.renderOrder = 9; scene.add(m); return { m, life: 0, all: 1, v: V(), big: 0.01 }; });
    const sparks = (p, n, hue = 0xffd890, far = 0.5) => { for (const q of motes) { if (n <= 0) return; if (q.life > 0) continue; n--; const a = Math.random() * 2 * P, r = (0.3 + Math.random() * 0.7) * far; q.life = q.all = 0.26 + Math.random() * 0.32; q.v.copy(right).multiplyScalar(cos(a) * r).addScaledVector(up, sin(a) * r + 0.1 * far).addScaledVector(back, Math.random() * far * 0.4); q.big = (9 + Math.random() * 8) / S; q.m.material.color.setHex(hue); q.m.position.copy(p); } };

    // ---------- where he looks ----------
    const right = V(1, 0, 0), up = V(), back = V(), ray = new T.Raycaster(), plane = new T.Plane(), v = V(), v2 = V(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), base = new T.Quaternion(), home = V();
    const px = (u) => cx + u * f, py = (w) => cy + w * f, glass = (p) => { v.copy(p).project(cam); return [((v.x + 1) * W) / 2, ((1 - v.y) * H) / 2]; };
    const aim = (x, y) => { ray.setFromCamera({ x: (x / W) * 2 - 1, y: 1 - (y / H) * 2 }, cam); return ray.ray; };
    // The point of the gun that lies under this spot of the glass, in the plane in which it hangs.
    const under = (x, y, to = V()) => { plane.setFromNormalAndCoplanarPoint(back, sit.position); return aim(x, y).intersectPlane(plane, to) || to.copy(sit.position); };
    // turn: how he has turned it, and where it goes by itself when his hand has something to do on it.
    const turn = { yaw: -0.5, roll: 0.22, w: 0, p: 0, to: { yaw: 0, roll: 0, k: 3.2 } }, nudge = { x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0 }, push = (x, y, a = 0) => { nudge.vx += x / S; nudge.vy += y / S; nudge.va += a; };
    const front = (k = 7) => { turn.to = { yaw: round(turn.yaw / (2 * P)) * 2 * P, roll: round(turn.roll / (2 * P)) * 2 * P, k }; turn.w = turn.p = 0; };

    // ---------- the gun ----------
    const mid = V(), box = new T.Box3();
    let kind = "", core = null, small = null, fitted = new Map(), paint = [];
    const clear = (q) => { q.removeFromParent(); q.traverse((m) => m.isMesh && m.geometry.dispose()); };
    // One of the things he puts on, drawn for this gun. Its own frame stands where it is turned: around the barrel, or around its small screw.
    function extra(id) {
      const { main, more } = added(o.k, id), place = MODS[id].at, axis = place === "muzzle" && SEATS[o.k].muzzle.length < 2 ? SEATS[o.k].muzzle[0][1] : 0, root = new T.Group(), body = new T.Group(), q = { id, k: o.k, place, root, body, screw: null, c: V(), off: V(), spin: 0, u: 1 };
      body.position.set(0, 0, axis);
      const own = main.mesh(body);
      for (const m of own.children) m.geometry.translate(0, 0, -axis);
      for (const m of more) { const h = new T.Group(); h.position.set(m.at[2], m.at[0], m.at[1]); m.kit.mesh(h).children.forEach((n) => n.geometry.translate(-m.at[2], -m.at[0], -m.at[1])); h.userData.x = h.position.x; root.add(h); q.screw = h; }
      root.add(body);
      new T.Box3().setFromObject(root, true).getCenter(q.c);
      return q;
    }
    // How a part stands: off: how far from its place, u: how far it is screwed home.
    function pose(q) {
      const w = WAY[q.id], far = OUT[q.place] * (1 - q.u), l = hypot(...w);
      q.root.position.set(q.off.x + (w[2] / l) * far, q.off.y + (w[0] / l) * far, q.off.z + (w[1] / l) * far);
      if (q.place === "muzzle" && SEATS[q.k].muzzle.length < 2) q.body.rotation.y = -q.spin;
      if (q.screw) { q.screw.rotation.x = q.spin; q.screw.position.x = q.screw.userData.x - 0.014 * (1 - q.u); }
    }
    function load() {
      o = gunAt(at);
      if (kind !== o.k) {
        if (core) { clear(core); if (small) clear(small); }
        for (const q of fitted.values()) clear(q.root);
        fitted = new Map();
        kind = o.k;
        const swaps = FITS[kind].some((id) => INSTEAD[id]);
        core = (bodyOf(kind, swaps ? ["mag"] : []) || item(kind)).mesh(gun);
        small = swaps ? pieces(kind, "mag").main.mesh(gun) : null;
        box.setFromObject(core, true);
        // Its middle is where it turns. What he may put on needs its room as well.
        const long = box.max.y - box.min.y, deep = box.max.z - box.min.z, more = FITS[kind].some((id) => MODS[id].at === "muzzle") ? 0.27 : 0;
        S = min(560, 452 / (long + more), 236 / max(0.3, deep + (small ? 0.2 : 0)));
        box.getCenter(mid);
        if (small) mid.z += 0.06;
        gun.position.copy(mid).negate();
        size = "";
      }
      for (const [id, q] of fitted) if (!has(o, id)) { clear(q.root); fitted.delete(id); }
      for (const id of modsOf(o)) if (!fitted.has(id)) { const q = extra(id); gun.add(q.root); fitted.set(id, q); pose(q); }
      if (small) small.visible = !has(o, "bigmag");
      dirt();
      draw();
    }

    // ---------- soot ----------
    // A gun that has been used for long is black in every corner. lanes: how clean it is by now, piece by piece along the barrel.
    const LANES = 22, lanes = new Float32Array(LANES);
    function dirt() {
      const u = leftOf(o), k = jammed(o) ? 1 : wantsCare(o) ? 0.25 + 0.5 * (1 - u) : 0;
      paint = [];
      for (const root of [core, small]) root?.traverse((m) => { const c = m.isMesh && m.geometry.attributes.color; if (c) { m.userData.clean ??= c.array.slice(); paint.push(m); } });
      lanes.fill(1 - k);
      soot();
    }
    const die = (a, b) => { const n = sin(a * 91.7 + b * 47.3) * 43758.5; return n - Math.floor(n); }, laneOf = (y) => clamp(Math.floor(((y - box.min.y) / (box.max.y - box.min.y)) * LANES), 0, LANES - 1);
    function soot() {
      for (const m of paint) {
        const c = m.geometry.attributes.color, p = m.geometry.attributes.position, clean = m.userData.clean, n = c.itemSize;
        for (let i = 0; i < p.count; i++) { const y = p.getY(i), d = (1 - lanes[laneOf(y)]) * (0.6 + 0.4 * die(Math.floor(y * 60), Math.floor(p.getZ(i) * 60))), j = i * n; c.array[j] = clean[j] * (1 - 0.8 * d) + 0.02 * d; c.array[j + 1] = clean[j + 1] * (1 - 0.85 * d) + 0.013 * d; c.array[j + 2] = clean[j + 2] * (1 - 0.9 * d) + 0.007 * d; }
        c.needsUpdate = true;
      }
    }

    // ---------- cards and words ----------
    const toneAt = (q) => toneOf(leftOf(q)) + (jammed(q) ? " jam" : ""), lineOf = (q) => { const u = leftOf(q); return '<em class="' + toneAt(q) + '"><i style="width:' + max(jammed(q) ? 100 : 3, round(u * 100)) + '%"></i></em>'; };
    // How a part is just now: on the gun, among his things, or nowhere.
    const stateOf = (id) => (has(o, id) ? "on" : count(s, id) > 0 ? "" : "none");
    let list = [];
    function draw() {
      const it = ITEMS[o.k], u = leftOf(o), em = $("header em");
      $("h1").innerHTML = it.name + (spent(o) ? "<small>" + (it.she ? "отслужила" : "отслужил") + "</small>" : jammed(o) ? "<small>заклинило</small>" : "");
      em.className = toneAt(o); em.firstChild.style.width = (jammed(o) ? 100 : max(3, round(u * 100))) + "%";
      const mine = guns(s), rack = $(".rack"), down = rack.scrollTop;
      list = mine;
      rack.hidden = mine.length < 2;
      rack.innerHTML = mine.map((q, i) => { const v3 = gunAt(q); return '<button data-r="gun:' + i + '" class="' + (q.list === at.list && q.i === at.i ? "on" : "") + '" aria-label="' + ITEMS[v3.k].name + (jammed(v3) ? ", заклинило" : "") + '">' + (jammed(v3) ? '<i class="jam">' + glyph("craft") + "</i>" : "") + g.art(looks(v3)) + lineOf(v3) + "</button>"; }).join("");
      rack.scrollTop = down;
      // The cards stay what they are and only change their looks: on a phone a finger that has taken something from one of them is lost with it.
      const row = $(".parts");
      if (row.dataset.k !== o.k) { let last = ""; row.dataset.k = o.k; row.innerHTML = FITS[o.k].map((id) => { const same = last === MODS[id].at; last = MODS[id].at; return '<button data-id="' + id + '" data-same="' + (same ? 1 : "") + '">' + g.art(id) + "<span></span><u></u></button>"; }).join(""); }
      for (const b of row.children) {
        const { id } = b.dataset, how = stateOf(id), mark = !how ? "" : how === "none" ? "plus" : sure === id ? "close" : "check", u2 = b.lastElementChild;
        b.className = "part r" + rareOf(id) + " " + how + (b.dataset.same ? " same" : "") + (sure === id ? " sure" : "") + (hand?.id === id || work?.q.id === id ? " away" : "");
        b.setAttribute("aria-label", ITEMS[id].name + ({ on: ", стоит", none: ", нет" }[how] || ""));
        b.children[1].textContent = sure === id ? "Снять?" : SHORT[id];
        if (u2.dataset.mark !== mark) { u2.dataset.mark = mark; u2.hidden = !mark; u2.innerHTML = mark && glyph(mark); }
      }
      const box2 = $(".care"), done = spent(o), cost = done ? partsOf(o) : careOf(s, o.k);
      box2.hidden = !(wantsCare(o) || done) || phase === "care";
      box2.classList.toggle("jam", jammed(o));
      // One that has served: what of it is his again.
      if (done) box2.innerHTML = '<div class="cost">' + Object.entries(cost).map(([k, n]) => '<span class="need">' + g.art(k) + "<b>+" + n + "</b></span>").join("") + '</div><button data-r="strip" class="go">Разобрать</button>';
      else if (!box2.hidden) box2.innerHTML = '<div class="cost">' + Object.entries(cost).map(([k, n]) => '<button data-r="need:' + k + '" class="need' + (count(s, k) < n ? " no" : "") + '" aria-label="' + ITEMS[k].name + ": есть " + count(s, k) + ", нужно " + n + '">' + g.art(k) + "<b>" + n + "</b></button>").join("") + '</div><button data-r="care" class="go' + (canCare(s, o) ? "" : " off") + '">Починить</button>';
    }
    const card = (id) => el.querySelector('.part[data-id="' + id + '"]'), cardAt = (id) => { const b = card(id)?.getBoundingClientRect(); return b && b.width ? [b.left + b.width / 2, b.top + b.height / 2] : [px(0), py(150)]; };

    // ---------- things that move ----------
    const move = (sec, fn, then) => { moves.push({ t: 0, sec, fn, then }); }, buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* Not everywhere. */ } };
    const worldOf = (at3, to = V()) => { gun.updateWorldMatrix(true, false); return gun.localToWorld(to.set(at3[2] || 0, at3[0], at3[1])); };
    // Where a part belongs, as he sees it, and where that is on the glass.
    const placeOf = (id) => glass(worldOf(spotOf(o.k, MODS[id].at), v2));
    // From where he pulls it, or where it flies to: a spot of the glass, seen from its own middle.
    const offAt = (q, x, y, to) => { under(x, y, to); gun.updateWorldMatrix(true, false); return gun.worldToLocal(to).sub(q.c); };

    // ---------- he takes a part ----------
    function lift(id, e) {
      const q = extra(id);
      front();
      sure = "";
      hand = { id, q, pid: e.pointerId, x: e.clientX, y: e.clientY, t: 0, touch: e.pointerType !== "mouse" };
      gun.add(q.root);
      offAt(q, ...cardAt(id), q.off);
      pose(q);
      g.play("desk-take");
      line(says(id), 1e9);
      el.classList.add("holds");
      draw();
      s.count[KNOWN] = 1;
    }
    // It is not where it belongs: back into its card.
    function lay(q, sec = 0.3, then) {
      const from = q.off.clone(), to = V();
      phase = phase === "free" ? "free" : "seat";
      move(sec, (u) => { offAt(q, ...cardAt(q.id), to); q.off.lerpVectors(from, to, soft(u)); q.root.scale.setScalar(1 - 0.55 * hard(u)); pose(q); }, () => { clear(q.root); g.play("desk-lay", 0.7); draw(); then?.(); });
    }
    function drop() { const h = hand; hand = null; el.classList.remove("holds"); if (h) { hush(); lay(h.q); } }
    // Near enough: what was in its place comes off by itself, then it glides in and clicks.
    function seat(h) {
      hand = null;
      phase = "seat";
      const { q } = h, old = inPlace(o, MODS[h.id].at), way = WAY[h.id], goes = () => {
        if (small && INSTEAD[h.id]) { const m = small; push(0, 40); move(0.24, (u) => { m.position.set(0, -0.06 * hard(u), 0.34 * hard(u)); m.scale.setScalar(1 - 0.5 * hard(u)); }, () => { m.visible = false; m.position.set(0, 0, 0); m.scale.setScalar(1); }); }
        const from = q.off.clone(), stop = V((way[2] || 0) * 0.5, way[0] * 0.5, way[1] * 0.5);
        q.u = 0;
        move(0.16, (u) => { q.off.lerpVectors(from, stop, soft(u)); pose(q); }, () => move(0.12, (u) => { q.off.copy(stop).multiplyScalar(1 - hard(u)); pose(q); }, () => {
          q.off.set(0, 0, 0); pose(q);
          g.play("desk-click"); buzz(10);
          push(-way[0] * 260, way[1] * 160, 0.05);
          sparks(worldOf(spotOf(o.k, q.place)), 5);
          fasten(q, h);
        }));
      };
      if (!old) return goes();
      const was = fitted.get(old);
      fitted.delete(old);
      loosen(was, 0.26, goes);
    }
    // It is unscrewed and flies home. Whatever that means for his things has happened already, or happens when the new one sits.
    function loosen(q, sec, then) {
      for (let i = 0; i < 3; i++) move(0.001 + i * sec * 0.3, () => {}, () => g.play("gun-thread", 0.6, 1 - i * 0.3));
      move(sec, (u) => { q.u = 1 - u; q.spin = -u * 3 * P; pose(q); }, () => { g.play("desk-click", 0.6); lay(q, 0.26, then); });
    }

    // ---------- he fastens it ----------
    // h: the finger that has brought it may go on at once. Most people let go as soon as it has clicked in: then any other one begins.
    function fasten(q, h) {
      phase = "fasten";
      const slam = q.place === "mag", on2 = touches.has(h.pid);
      work = { q, slam, pid: on2 ? h.pid : undefined, last: on2 ? [h.x, h.y] : null, far: 0, a: null, said: 0, turns: TURNS[+knowsFit(s)] };
      line(slam ? "Вставьте до щелчка" : "Закрутите", 1e9);
      draw();
    }
    // Every movement counts: a circle around it is best, but to and fro does it as well. A magazine wants to be pushed home.
    function turns(x, y) {
      const w = work, [a, b] = w.last || [x, y], dx = x - a, dy = y - b;
      w.last = [x, y];
      if (w.slam) { w.far = clamp(w.far - dy / (64 * f), 0, 1); w.q.u = w.far * 0.55; pose(w.q); if (w.far >= 0.98) home2(); return; }
      const m = placeOf(w.q.id), n = Math.atan2(y - m[1], x - m[0]), d = w.a === null || hypot(x - m[0], y - m[1]) < 16 ? 0 : abs(n - w.a - round((n - w.a) / (2 * P)) * 2 * P);
      w.a = n;
      w.far += max(min(d, 1.1), hypot(dx, dy) / (80 * f));
      const u = clamp(w.far / (w.turns * 2 * P));
      w.q.u = u; w.q.spin = w.far; pose(w.q);
      if (w.far - w.said > 0.95) { w.said = w.far; g.play("gun-thread", 0.9, u); buzz(5); push(0, 8, 0.02); }
      if (u >= 1) home2();
    }
    function home2() {
      const { q, slam } = work, first = !(s.count["fit:" + q.id] > 0), from = q.u;
      work = null;
      phase = "seat";
      const next = mount(s, at, q.id);
      // His things have changed under his hands: then nothing has happened.
      if (!next) { phase = "free"; hush(); return lay(q, 0.3, load); }
      at = next;
      move(0.08, (u) => { q.u = from + (1 - from) * hard(u); pose(q); }, () => {
        q.u = 1; q.spin = 0; pose(q);
        fitted.set(q.id, q);
        phase = "free";
        quake = slam ? 1 : 0.5;
        g.play(slam ? "desk-mag" : "gun-home"); buzz(18);
        push(slam ? 0 : -70, slam ? -120 : 0, 0.12);
        sparks(worldOf(spotOf(o.k, q.place)), 12, 0xffe6b0, 0.7);
        if (q.id === "laser") move(0.18, () => {}, () => g.play("gun-beam"));
        line(says(q.id), 3.2);
        if (first) g.gainXp(12);
        load();
        g.save();
      });
    }
    // One touch asks, the second one takes it off.
    function takeOff(id) {
      const q = fitted.get(id), next = q && unmount(s, at, id);
      if (!next) return;
      at = next;
      o = gunAt(at);
      sure = "";
      phase = "seat";
      fitted.delete(id);
      front();
      loosen(q, 0.34, () => { phase = "free"; load(); g.save(); });
      if (small && INSTEAD[id]) { small.visible = true; small.position.set(0, -0.06, 0.34); move(0.36, () => {}, () => move(0.2, (u) => small.position.set(0, -0.06 * (1 - hard(u)), 0.34 * (1 - hard(u))), () => { g.play("desk-mag", 0.8); push(0, -60); })); }
      hush();
      draw();
    }
    function touched(id) {
      const how = stateOf(id), b = card(id);
      g.play("click");
      if (how === "on") { if (sure === id) return takeOff(id); sure = id; sureFor = 3; line(says(id), 3); return draw(); }
      sure = "";
      line(says(id), how ? 5 : 3.2, how ? id : "");
      draw();
      card(id)?.classList.add("pick");
      if (!how) { front(5); glow = { id, t: 1.4 }; }
      return b;
    }

    // ---------- the rag ----------
    // What is missing for it has a name, and one tap leads to where it is made. k: what he has touched.
    function lacks(k = missing(s, careOf(s, o.k))[0]?.[0]) {
      if (!k) return;
      const no = missing(s, careOf(s, o.k)).some(([v]) => v === k);
      line((no ? "Не хватает: " : "") + (no ? low(k) : ITEMS[k].name), no ? 5 : 2, no ? k : "");
    }
    function begin() {
      if (phase !== "free" || !wantsCare(o)) return;
      if (!canCare(s, o)) { g.play("full"); return lacks(); }
      phase = "care";
      front(6);
      const body = towel();
      rag = { root: body, x: px(-120), y: py(60), pid: null, near: false, last: 0, said: 0, turn: 0 };
      body.scale.setScalar(clamp(370 / S, 0.8, 1.35));
      scene.add(body);
      g.play("desk-cloth");
      line("Протрите " + (WIPES[o.k] || "ствол") + " тряпкой", 1e9);
      draw();
    }
    // It has served. What is still good of it goes to the shelves, and the next one lies before him.
    function apart() {
      if (phase !== "free" || !spent(o)) return;
      phase = "seat";
      front(4);
      g.play("desk-back"); buzz(18); push(-60, 0, 0.1);
      sparks(worldOf([mid.y, box.min.z]), 14);
      const long = gun.scale.x;
      move(0.42, (u) => gun.scale.setScalar(long * (1 - 0.94 * soft(u))), () => {
        gun.scale.setScalar(long);
        phase = "free";
        const all = strip(s, at), next = guns(s)[0];
        g.play("desk-good"); g.save();
        if (!all || !next) return shut();
        at = next; sure = "";
        load(); fit();
        line("Детали на складе", 3);
      });
    }
    // Where the rag goes the soot goes. Two times over it, and later once.
    function wipe(dt) {
      const p = under(rag.x, rag.y - (rag.pid !== null && rag.touch ? 14 : 0), V()).addScaledVector(back, 44 / S), w = 1 - exp(-dt * 20), q = rag.root, was = q.position.x;
      q.position.lerp(p, rag.near ? w : 1);
      rag.near = true;
      q.quaternion.copy(cam.quaternion).multiply(q1.setFromAxisAngle(v.set(0, 0, 1), 0.3 + 0.2 * sin(q.position.x * 9)));
      if (rag.pid === null) return;
      const local = gun.worldToLocal(v.copy(q.position).addScaledVector(back, -44 / S)), far = abs(q.position.x - was), wide = (box.max.y - box.min.y) * 0.13, on2 = local.z > box.min.z - 0.12 && local.z < box.max.z + 0.12;
      if (!on2 || far < 0.0004) return;
      let all = 0, any = false;
      for (let i = 0; i < LANES; i++) { const y = box.min.y + ((i + 0.5) / LANES) * (box.max.y - box.min.y), d = abs(y - local.y); if (d < wide && lanes[i] < 1) { lanes[i] = min(1, lanes[i] + (far / (wide * 2)) * (knowsCare(s) ? 1.5 : 0.75) * (1.2 - d / wide)); any = true; } all += lanes[i]; }
      if (any) soot();
      if ((rag.last += far) - rag.said > 0.12) { rag.said = rag.last; g.play("gun-rag", 0.8, all / LANES); buzz(4); push(Math.sign(q.position.x - was) * 7, 0); if (Math.random() < 0.5) sparks(q.position, 1, 0xfff4dc, 0.3); }
      // Nobody has to look for the last speck at either end.
      if (all / LANES > 0.93) clean();
    }
    function clean() {
      const next = care(s, at), cloth = rag.root;
      rag = null;
      if (!next) { phase = "free"; clear(cloth); return load(); }
      at = next;
      o = gunAt(at);
      phase = "seat";
      lanes.fill(1); soot(); draw();
      move(0.3, (u) => { cloth.scale.multiplyScalar(0.94); cloth.position.addScaledVector(up, -0.012 * u); }, () => clear(cloth));
      // It shines from one end to the other, then he tries whether it runs.
      const shine = worldOf([box.min.y, axisOf(o.k)]), end = worldOf([box.max.y, axisOf(o.k)]);
      g.play("desk-good");
      move(0.5, (u) => { halo.position.lerpVectors(shine, end, soft(u)).addScaledVector(back, 0.1); halo.scale.setScalar(150 / S); halo.material.opacity = 0.9 * sin(u * P); if (u < 1 && Math.random() < 0.6) sparks(halo.position, 1, 0xffffff, 0.35); }, () => {
        halo.material.opacity = 0;
        g.play("desk-back"); push(-50, 0, -0.06);
        move(0.16, () => {}, () => { g.play("desk-fore"); buzz(18); push(120, 0, 0.14); quake = 0.8; phase = "free"; sparks(worldOf([mid.y, box.min.z]), 10); line(ITEMS[o.k].name + (nextOf(o) ? " снова в строю" : " в строю, но чинить больше нельзя"), 3); load(); g.save(); });
      });
    }

    // ---------- fingers and keys ----------
    // touches: the fingers that are on the glass just now.
    const touches = new Set();
    let grip = null, told2 = -1e9, glow = null;
    const press = (r) => {
      if (r === "shut") { g.play("click"); shut(); } else if (r === "make") { const p = wants; g.play("click"); if (p) { shut(true); g.workshop(p); } }
      else if (phase !== "free" || hand) return; else if (r === "care") begin(); else if (r === "strip") apart(); else if (r.startsWith("need:")) { g.play("click"); lacks(r.slice(5)); } else if (r.startsWith("gun:")) { const q = list[+r.slice(4)]; if (!q || (q.list === at.list && q.i === at.i)) return; g.play("desk-take"); at = q; sure = ""; grip = null; hush(); for (const m of moves.splice(0)) m.then?.(); load(); fit(); turn.yaw -= 0.7; front(5); }
    };
    const touch = {
      pointerdown(e) {
        if (e.button > 0 || over) return;
        touches.add(e.pointerId);
        idle = 0;
        const c = e.target.closest?.(".part"), b = e.target.closest?.("[data-r]");
        if (b) return;
        e.preventDefault();
        // A thumb that rests somewhere on the glass or turns the gun is no hindrance for the other hand. While something is being fastened the cards are only
        // glass like everything else: a magazine is pushed in from below, and that is where they lie.
        if (c && phase === "free" && !hand && !grip?.id) { grip = { pid: e.pointerId, id: c.dataset.id, x0: e.clientX, y0: e.clientY }; try { el.setPointerCapture?.(e.pointerId); } catch { /* The finger is up again already. */ } return; }
        // Whichever finger comes last has it, wherever the others are.
        if (phase === "fasten" && work) { work.pid = e.pointerId; work.last = [e.clientX, e.clientY]; work.a = null; }
        else if (phase === "care" && rag) Object.assign(rag, { pid: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType !== "mouse" });
        else if (phase === "free" && !grip) { grip = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), how: "" }; turn.to = null; }
        else return;
        try { el.setPointerCapture?.(e.pointerId); } catch { /* The finger is up again already. */ }
      },
      pointermove(e) {
        if (hand?.pid === e.pointerId) { hand.x = e.clientX; hand.y = e.clientY; return; }
        if (work && work.pid === e.pointerId) return turns(e.clientX, e.clientY);
        if (rag?.pid === e.pointerId) { rag.x = e.clientX; rag.y = e.clientY; return; }
        if (grip?.pid !== e.pointerId) return;
        const X = e.clientX - grip.x0, Y = e.clientY - grip.y0;
        // Out of its card: only what he has, and what is not on the gun already.
        if (grip.id) { if (hypot(X, Y) > 9 && phase === "free" && stateOf(grip.id) === "") { const { id } = grip; grip = null; lift(id, e); } return; }
        const now = performance.now(), dt = max(0.004, (now - grip.t) / 1000), dx = e.clientX - grip.x, dy = e.clientY - grip.y;
        grip.x = e.clientX; grip.y = e.clientY; grip.t = now;
        if (!grip.how && hypot(X, Y) > 7) grip.how = "turn";
        if (!grip.how) return;
        const a = (dx / f) * 0.0105, b = (dy / f) * 0.0105;
        turn.yaw += a; turn.roll += b;
        turn.w = clamp(turn.w * 0.5 + (a / dt) * 0.5, -8, 8); turn.p = clamp(turn.p * 0.5 + (b / dt) * 0.5, -6, 6);
      },
      pointerup(e) {
        touches.delete(e.pointerId);
        if (hand?.pid === e.pointerId) { hand.x = e.clientX; hand.y = e.clientY; const h = hand, [a, b] = placeOf(h.id); told2 = performance.now(); if (hypot(h.x - a, h.y - b) < 92 * f || hypot(...[0, 1].map((i) => glass(gun.localToWorld(v2.copy(h.q.c).add(h.q.off)))[i] - [a, b][i])) < 80 * f) return seat(h); return drop(); }
        if (work && work.pid === e.pointerId) { work.pid = undefined; work.last = null; if (work.slam && work.far < 0.98) work.far *= 0.5; return; }
        if (rag?.pid === e.pointerId) { rag.pid = null; return; }
        if (grip?.pid !== e.pointerId) return;
        const q = grip;
        grip = null;
        told2 = performance.now();
        if (q.id) { if (hypot(e.clientX - q.x0, e.clientY - q.y0) < 22 && phase === "free") touched(q.id); return; }
        if (performance.now() - q.t > 90) turn.w = turn.p = 0;
        // A tap on something that is on the gun asks the same as a tap on its card.
        if (!q.how && phase === "free") { const hit = [...fitted.values()].find((p) => aim(e.clientX, e.clientY) && ray.intersectObject(p.root, true).length); if (hit) touched(hit.id); }
      },
      pointercancel(e) { touches.delete(e.pointerId); if (hand?.pid === e.pointerId) drop(); if (work && work.pid === e.pointerId) { work.pid = undefined; work.last = null; } if (rag?.pid === e.pointerId) rag.pid = null; if (grip?.pid === e.pointerId) grip = null; },
      click(e) { const b = e.target.closest?.("[data-r]"); if (b) return press(b.dataset.r); const c = e.target.closest?.(".part"); if (c && performance.now() - told2 > 700 && phase === "free") touched(c.dataset.id); },
      contextmenu(e) { e.preventDefault(); },
      wheel(e) { turn.to = null; turn.w += clamp(e.deltaY, -60, 60) * 0.02; },
    };
    for (const [name, fn] of Object.entries(touch)) el.addEventListener(name, fn, name === "wheel" ? { passive: true } : undefined);
    // The game behind it hears no key.
    const key = (e) => { if (e.type === "keydown" && !e.repeat) { if (e.code === "Escape") shut(); else if (["ArrowLeft", "ArrowRight"].includes(e.code)) { turn.to = null; turn.w = e.code === "ArrowLeft" ? -3 : 3; } } e.stopImmediatePropagation(); if (e.code !== "F5" && !e.ctrlKey && !e.metaKey && !["Tab", "Enter", "Space"].includes(e.code)) e.preventDefault(); };
    addEventListener("keydown", key, true);
    addEventListener("keyup", key, true);
    // A call, another window: whatever hangs on his finger lies where it was.
    const away = () => { drop(); touches.clear(); grip = null; if (work) { work.pid = undefined; work.last = null; } if (rag) rag.pid = null; };
    addEventListener("blur", away);

    // ---------- the picture fits the screen ----------
    function fit() {
      const css = getComputedStyle(document.documentElement), pad = (name) => parseFloat(css.getPropertyValue(name)) || 0;
      W = innerWidth; H = innerHeight;
      const l = pad("--sl"), r = W - pad("--sr"), t = pad("--st"), b = H - pad("--sb") * 0.6;
      f = min((b - t) / HIGH, (r - l) / WIDE) || 1;
      cx = (l + r) / 2; cy = (t + b) / 2;
      R.setPixelRatio(min(g.mild?.() ? 1.25 : 2.25, window.devicePixelRatio || 1));
      R.setSize(W, H);
      cam.aspect = W / H;
      cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
      const far = H / f / (2 * Math.tan((FOV * P) / 360)) / S;
      cam.position.set(0, far * cos(TILT), far * sin(TILT));
      cam.lookAt(0, 0, 0);
      cam.near = far * 0.2; cam.far = far * 2.4;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      cam.matrixWorld.extractBasis(right, up, back);
      const need = round(max(WIDE, min(1100, W / f)) / 10) * 10;
      if (table?.wide !== need || table.S !== S) {
        if (table) { table.root.traverse((m) => m.isMesh && m.geometry.dispose()); table.root.removeFromParent(); for (const j of table.junk) j.dispose(); }
        table = Object.assign(desk(kind === "carbine" ? "rifle" : kind, need, "bench"), { wide: need, S });
        table.root.scale.setScalar(1 / S);
        scene.add(table.root);
      }
      const half = (need / 2 / S) * 1.12, deep = (H / f / 2 / S) * 1.2, a = V(-0.5, 1.2, -0.3).normalize().multiplyScalar(2.4);
      sun.position.copy(a);
      Object.assign(sun.shadow.camera, { left: -half, right: half, top: deep * 1.3, bottom: -deep * 1.3, near: 0.2, far: 4.8 });
      sun.shadow.normalBias = 0.6 / S;
      sun.shadow.camera.updateProjectionMatrix();
      lamps[0].position.set((-need / 2 + 96) / S, 210 / S, -60 / S); lamps[0].distance = 1500 / S; lamps[0].intensity = 0.5;
      // It hangs between his eyes and the cloth, a little above the middle: below it lie the parts.
      const high = 126 / S;
      veil.position.set(0, 40 / S, 0);
      plane.setFromNormalAndCoplanarPoint(V(0, 1, 0), V(0, high, 0));
      aim(px(8), py(-24)).intersectPlane(plane, home);
      // So much nearer it is, and so much smaller it has to be.
      sit.scale.setScalar((far - high) / far);
      sit.position.copy(home);
      base.setFromRotationMatrix(new T.Matrix4().makeBasis(v.copy(back).negate(), right.clone(), up.clone().negate()));
      size = W + "x" + H;
    }

    // ---------- one picture ----------
    function step(dt) {
      clock += dt;
      if (size !== innerWidth + "x" + innerHeight) { away(); fit(); }
      if (sure && (sureFor -= dt) < 0) { sure = ""; draw(); }
      // How it hangs: turned by his finger, with some run left, or on its way to where his hand needs it.
      if (turn.to) { const k = 1 - exp(-dt * turn.to.k); turn.yaw += (turn.to.yaw - turn.yaw) * k; turn.roll += (turn.to.roll - turn.roll) * k; } else if (!grip) { turn.yaw += turn.w * dt; turn.roll += turn.p * dt; turn.w *= exp(-dt * 2.6); turn.p *= exp(-dt * 3.4); }
      const little = min(dt, 0.033);
      for (const [a, b] of [["x", "vx"], ["y", "vy"], ["a", "va"]]) { nudge[b] += (-420 * nudge[a] - 24 * nudge[b]) * little; nudge[a] += nudge[b] * little; }
      const calm = phase === "free" && !hand ? 1 : 0.25;
      sit.quaternion.setFromAxisAngle(right, turn.roll + 0.018 * calm * sin(clock * 0.9)).multiply(q1.setFromAxisAngle(up, turn.yaw + 0.03 * calm * sin(clock * 0.6))).multiply(q2.setFromAxisAngle(back, -nudge.a * 0.1)).multiply(base);
      sit.position.copy(home).addScaledVector(right, nudge.x).addScaledVector(up, -nudge.y + (2.2 * calm * sin(clock * 1.3)) / S);
      sit.updateMatrixWorld(true);
      for (const m of moves.splice(0)) { m.t += dt; const u = min(1, m.t / m.sec); m.fn(u); if (over) return; if (u < 1) moves.push(m); else m.then?.(); if (over) return; }
      // What hangs on his finger comes along a little late, and is drawn to where it belongs.
      if (hand) {
        const h = hand, { q } = h, [a, b] = placeOf(h.id), to = offAt(q, h.x, h.y - (h.touch ? 30 * out(min(1, h.t / 0.25)) : 0) * f, V()), d = hypot(h.x - a, h.y - (h.touch ? 30 * f : 0) - b) / f, pulls = 0.55 * span(d, 90, 34);
        h.t += dt;
        q.off.lerp(to.multiplyScalar(1 - pulls), 1 - exp(-dt * 22));
        pose(q);
        if (h.t > 0.14 && d < 32) seat(h);
      }
      if (rag) wipe(dt);
      if (over) return;
      // The place where it belongs shines.
      const id = hand?.id || (glow && (glow.t -= dt) > 0 ? glow.id : (glow = null, "")), lit = id ? 0.55 + 0.35 * sin(clock * 6) : 0;
      if (phase !== "seat" || id) { halo.material.opacity += (lit - halo.material.opacity) * min(1, dt * 12); if (id) { halo.position.copy(worldOf(spotOf(o.k, MODS[id].at))).addScaledVector(back, 0.03); halo.scale.setScalar((MODS[id].at === "mag" ? 170 : 140) / S); } }
      // A laser that is on it shines over the bench.
      if (has(o, "laser") && fitted.has("laser") && phase !== "care") beam.shine(gun, o.k, dt); else beam.off(dt);
      for (const q of motes) { if (q.life <= 0) continue; q.life -= dt; const u = max(0, q.life / q.all); q.v.addScaledVector(up, -0.9 * dt); q.m.position.addScaledVector(q.v, dt); q.m.visible = q.life > 0; q.m.scale.setScalar(q.big * (0.4 + u)); q.m.material.opacity = min(1, u * 1.6); }
      // The ring around what he turns, and for a magazine an arrow in his hand.
      ringEl.hidden = phase !== "fasten" || work.slam;
      if (!ringEl.hidden) { const [a, b] = placeOf(work.q.id), c = ringEl.querySelectorAll("circle")[1]; ringEl.style.transform = "translate(" + a.toFixed(1) + "px," + b.toFixed(1) + "px) scale(" + f.toFixed(3) + ")"; c.setAttribute("stroke-dasharray", (226 * work.q.u).toFixed(1) + " 999"); ringEl.querySelector("path").style.transform = "rotate(" + ((clock * 150) % 360).toFixed(0) + "deg)"; ringEl.querySelector("path").style.transformOrigin = "44px 44px"; }
      hint(dt);
      if (el.dataset.phase !== phase) el.dataset.phase = phase;
      if (told < 1e8 && told > -1) { told -= dt; if (told <= 0) { bar.className = "line"; wants = ""; $(".line button").hidden = true; told = -2; } }
      quake = max(0, quake - dt * 5.5);
    }
    // A small hand shows what has to be done, the first times and to whoever waits for long.
    function hint(dt) {
      idle += dt;
      let way = null;
      if (phase === "free" && !hand && !grip && !s.count[KNOWN] && idle > 1.1) { const id = FITS[o.k].find((k) => stateOf(k) === ""); if (id) way = [cardAt(id), placeOf(id)]; }
      else if (phase === "fasten" && work.pid === undefined && idle > (knowsFit(s) ? 2.5 : 0.4)) { const [a, b] = placeOf(work.q.id); way = work.slam ? [[a, b + 84 * f], [a, b + 20 * f]] : Array.from({ length: 9 }, (_, i) => [a + cos(i * 0.8 - 1.2) * 44 * f, b + sin(i * 0.8 - 1.2) * 44 * f]); }
      else if (phase === "care" && rag?.pid === null && idle > 0.5) way = [worldOf([box.min.y + 0.1, axisOf(o.k)]), worldOf([box.max.y - 0.05, axisOf(o.k)])].map(glass).flatMap((p, i, l) => (i ? [p, l[0]] : [p]));
      if (!way) { finger.hidden = true; shown = 0; return; }
      shown += dt;
      const long = way.length > 3 ? 1.5 : 1.3, t = (shown % long) / long, e = soft(span(t, 0.12, 0.88)) * (way.length - 1), i = min(way.length - 2, Math.floor(e)), k = e - i;
      finger.hidden = false;
      finger.style.opacity = min(1, shown * 4, (1 - t) * 8);
      finger.style.transform = "translate(" + (way[i][0] + (way[i + 1][0] - way[i][0]) * k).toFixed(1) + "px," + (way[i][1] + (way[i + 1][1] - way[i][1]) * k).toFixed(1) + "px) scale(0.9)";
    }
    function paint2() {
      const k = (quake * 2.2) / S, x = (Math.random() - 0.5) * k, z = (Math.random() - 0.5) * k;
      cam.position.x += x; cam.position.z += z;
      cam.updateMatrixWorld();
      R.setClearColor(0x0d0906, 1);
      R.render(scene, cam);
      cam.position.x -= x; cam.position.z -= z;
      cam.updateMatrixWorld();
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
      beam.dispose();
      scene.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
      for (const j of [...junk, ...(table?.junk || [])]) j.dispose();
      sun.dispose(); for (const l of lamps) l.dispose();
      el.remove();
      on = null;
      document.body.classList.remove("tuning");
      g.resize();
      g.changed();
      if (on2) return;
      const panel = g.panel();
      if (panel.mode) panel.open(panel.mode); else g.resume();
    }

    // ---------- everything hangs there ----------
    document.body.classList.add("tuning");
    document.getElementById("toast")?.removeAttribute("class");
    document.body.append(el);
    load();
    fit();
    step(0.0001);
    paint2();
    g.play("desk-rise", 0.7);
    return {
      scene, cam, el, frame(dt) { step(min(dt, 0.1)); if (!over) paint2(); }, step, shut, care: begin, show: touched,
      get phase() { return phase; }, get at() { return at; }, get gun() { return o; }, get told() { return told > 0 ? $(".line span").textContent : ""; }, get held() { return hand?.id || ""; }, get turn() { return { ...turn }; }, get fitted() { return [...fitted.keys()]; }, get lanes() { return lanes; }, get wide() { return S; },
      // For a robot: where on the glass a part belongs, where its card is, where the barrel begins and ends, and what stands there.
      place: placeOf, card: cardAt, barrel: () => [worldOf([box.min.y, axisOf(o.k)]), worldOf([box.max.y, axisOf(o.k)])].map(glass), box, group: gun,
    };
  }
  return { open, get on() { return !!on; }, get now() { return on; }, frame(dt) { on?.frame(dt); }, close() { on?.shut(); } };
}
