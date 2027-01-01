// The window «База»: his house as it stands now, large and alive, he turns it with a finger. Every part can be tapped, there or in
// the row below. The chosen one glows, and its next level stands there as a pale shape. Beside it: what it brings, what it
// takes, who has to live here, and one button. There is nothing to place and nothing to turn. Rules: estate.js, how a part
// grows afterwards: growth.js, how the window looks: base.css.
import * as T from "three";
import { U } from "./batch.js";
import { FOLK, ITEMS } from "./data.js";
import { count } from "./inventory.js";
import { glyph } from "./icons.js";
import { sketch } from "./places.js";
import { drawPart } from "./homestead.js";
import { guest, lines, met } from "./people.js";
import { IDS, PARTS, can, damage, hindered, levelOf, mendable, needs, next, open as many, topOf } from "./estate.js";
import { site } from "./growth.js";
import * as pins from "./pins.js";
import { rareOf } from "./rarity.js";
import * as works from "./site.js";

const YAW = 0.62, TILT = 0.86, GLIDE = 0.55, TURN = 0.95, ease = (k) => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// The pale shape: a body of light, brighter at its edges.
const GHOST = new T.ShaderMaterial({
  transparent: true, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { t: { value: 0 }, k: { value: 1 } },
  vertexShader: "varying vec3 n, v, p; void main() { vec4 w = modelMatrix * vec4(position, 1.), q = viewMatrix * w; p = w.xyz; n = normalMatrix * normal; v = -q.xyz; gl_Position = projectionMatrix * q; }",
  fragmentShader: "uniform float t, k; varying vec3 n, v, p; void main() { vec3 N = normalize(n); float f = pow(1. - abs(dot(N, normalize(v))), 1.6), up = max(0., N.y), line = smoothstep(.965, 1., fract(p.y * .5 - t * .22)); gl_FragColor = vec4(mix(vec3(.42, .78, .86), vec3(.93, 1., 1.), clamp(f + up * .45 + line, 0., 1.)), (.3 + f * .45 + up * .16 + line * .35) * k); }",
});
const wipe = (root) => root.traverse((m) => m.isMesh && !m.userData.shared && m.geometry.dispose());

// g: what the game lends it. build(id): puts the next level there, fix(): mends the fence, still(on): the world waits, frame(dt):
// but they live on, shoot: takes a picture of a thing.
export function createBase(g) {
  const { s, R, cam, sun, scene } = g, root = document.createElement("div"), usual = new T.Vector3(), eye = new T.Vector3(), at = new T.Vector3(), mid = new T.Vector3(), goal = new T.Vector3(), ray = new T.Raycaster(), v = new T.Vector3();
  root.id = "base";
  root.hidden = true;
  document.getElementById("builder").before(root);
  let on = false, k = 0, id = "house", yaw = YAW, aim = YAW, far = 50, want = 50, ghost = null, due = null, t = 0, grab = null, card = "", pick = "", wide = false, beat = 0, todo = [];
  const shots = new Map();

  // ---------- pictures ----------
  // The part as it is, or as it will be when it stands for the first time.
  const key = (i) => i + ":" + Math.max(1, levelOf(s, i)) + (i === "mast" ? ":" + levelOf(s, "house") : "");
  function shot(i) {
    // What is only half built in the yard is whole in its picture.
    const cut = U.lift.value;
    U.lift.value = 99;
    const c = document.createElement("canvas"), l = Math.max(1, levelOf(s, i)), { root: m } = sketch(0, s, (W) => drawPart(W, i, { ...s.estate, [i]: l }, {})), box3 = new T.Box3().setFromObject(m), size = box3.getSize(new T.Vector3()), centre = box3.getCenter(new T.Vector3());
    // In its own colours, not in the glow of the chosen part.
    const glow = U.lure.value;
    U.lure.value = 0;
    g.shoot(m, c, 168, 116, (q) => {
      const d = (Math.max(size.x * 0.82 + size.z * 0.58, (size.y * 0.75 + (size.x * 0.58 + size.z * 0.82) * 0.62) * 1.45) * (i === "fence" || i === "farm" ? 0.42 : i === "mine" || i === "mast" ? 0.5 : 0.52)) / Math.tan(0.21) / 1.45;
      q.position.set(centre.x + Math.sin(YAW) * d * 0.72, centre.y + d * 0.66, centre.z + Math.cos(YAW) * d * 0.72);
      q.lookAt(centre);
      q.far = 400;
    });
    U.lure.value = glow;
    wipe(m);
    U.lift.value = cut;
    return c.toDataURL();
  }
  function haunt() {
    if (ghost) { ghost.removeFromParent(); wipe(ghost); ghost = null; }
    if (!on || !next(s, id)) return;
    const { root: m } = sketch(0, s, (W) => drawPart(W, id, { ...s.estate, [id]: levelOf(s, id) + 1 }, s.folk)), light = (q) => q.userData.type === "decal" || q.userData.type === "glass" || q.userData.type === "cut";
    m.traverse((q) => { if (q.isMesh || q.isSprite) { q.castShadow = q.receiveShadow = false; if (light(q) || q.isSprite) q.visible = false; else q.material = GHOST; q.renderOrder = 4; } });
    scene.add((ghost = m));
  }

  // ---------- the card ----------
  // What comes out of this room, in pictures, each on the colour of its rarity.
  const shows = (list) => (list ? '<p class="shows">' + list.map((k) => '<span class="r' + rareOf(k) + '" role="img" aria-label="' + ITEMS[k].name + '">' + g.art(k) + "</span>").join("") + "</p>" : "");
  const art = (n) => g.art(n), pips = (l, n) => '<i class="pips">' + Array.from({ length: n }, (_, i) => '<i class="' + (i < l ? "on" : i === l ? "next" : "") + '"></i>').join("") + "</i>";
  const chips = (cost) => '<ul class="cost">' + Object.entries(cost).map(([q, n]) => { const have = count(s, q); return '<li role="button" data-op="thing:' + q + '" class="' + (have < n ? "short" : "") + (q === pick ? " on" : "") + '" aria-label="' + ITEMS[q].name + ": " + have + " из " + n + '">' + art(q) + "<b>" + Math.min(have, 999) + "<small>/" + n + "</small></b></li>"; }).join("") + "</ul>";
  // Nobody knows who it is that calls for help: it may be the one he needs. Whoever has said his name is known.
  function caller(k) {
    const known = met(s, k), unknown = Object.keys(s.folk).some((q) => guest(s, q) && !met(s, q));
    return !(known && s.folk[k]) && !unknown && !s.follow && !s.wave ? lines(s).find((e) => e.id === "find" && (!known || s.cast[e.spot] === k)) : null;
  }
  const hint = (k, call) => (call ? "Кто-то зовёт на помощь" : s.follow ? "С вами идёт человек" : Object.keys(s.folk).some((q) => guest(s, q)) ? "Поговорите с гостем во дворе" : "Ищите живых людей");
  function text() {
    const p = PARTS[id], l = levelOf(s, id), n = next(s, id), top = topOf(id), stop = hindered(s), list = needs(s, id), hurt = id === "fence" ? damage(s) : null, cur = n || p.levels[l - 1];
    const lost = list.find((q) => !q.ok && q.folk), call = lost && caller(lost.folk);
    const face = (q) => '<i class="face" style="background-image:url(' + g.face(q.folk) + ')"></i>';
    // What is missing for it is said in words. Whoever is there already looks on from the row of the levels.
    const who = list.filter((q) => !q.ok).map((q) => '<p class="who">' + (q.folk ? face(q) : glyph(q.icon || "craft")) + "<span>" + q.text + (q.folk ? "<small>" + hint(q.folk, call) + "</small>" : "") + "</span></p>").join(""), crew = list.filter((q) => q.ok && q.folk).map((q) => '<i class="crew" aria-label="' + q.text + '">' + face(q) + glyph("check") + "</i>").join("");
    // The fence remembers what the horde has done to it.
    const harm = hurt?.n ? hurt.fallen ? "Проломов: " + hurt.fallen + ", повреждено: " + (hurt.n - hurt.fallen) : "Повреждено секций: " + hurt.n : "", head = "<header><small>" + p.name + (n ? l ? ", уровень " + (l + 1) : "" : "") + "</small><h2>" + cur.name + '</h2><div class="rank">' + pips(l, top) + crew + "</div></header>", named = (cost) => (pick && cost?.[pick] ? '<p class="say thing"><b>' + ITEMS[pick].name + "</b> " + (g.from(pick) || "") + "</p>" : "");
    // As long as there is something to mend with, that comes before anything better.
    if (harm && mendable(s) && !s.wave) return head + '<div class="body"><div class="hurt"><p>' + harm + "</p>" + named(hurt.cost) + chips(hurt.cost) + '</div></div><footer><button data-op="fix" class="gold">Починить</button></footer>';
    // It is being built just now: how long still, who is at it, and that he can take a hand in it himself.
    if (s.site?.id === id) return head +
      '<div class="body"><div class="going"><ul class="halves"><li class="own' + (s.site.hand > 0.999 ? " done" : "") + '">' + glyph("craft") + "<span>Ваша половина</span><b>" + (s.site.hand > 0.999 ? glyph("check") : "руками") + '</b><i class="line"><i></i></i></li><li class="alone">' + glyph("clock") + '<span>Остальное само</span><b class="left"></b><i class="line"><i></i></i></li></ul><p class="crew2">' + (works.crew(s, id).map((k) => '<i class="face" style="background-image:url(' + g.face(k) + ')" aria-label="' + FOLK[k].name + '"></i>').join("") || "<span>Идёт сама, даже пока вас нет</span>") + "</p></div>" +
      '<ul class="gives">' + cur.gives.map(([q, w]) => "<li>" + glyph(q) + "<span>" + w + "</span></li>").join("") + "</ul>" + shows(cur.shows) + "</div>" +
      (works.mayHelp(s) ? '<footer><button data-op="help" class="gold">' + (s.site.hand ? "Достроить" : "Построить") + " руками<small>" + (works.after(s) ? "останется " + works.span(works.after(s)) : "и сразу готово") + "</small></button></footer>" : works.due(s) ? '<p class="done">' + glyph("check") + "Готово, закройте окно и смотрите</p>" : s.wave ? '<p class="stop">В атаку никто не строит</p>' : '<p class="done">' + glyph("check") + "Ваша половина готова</p>");
    return head + '<div class="body">' + (stop ? '<p class="stop">' + stop + "</p>" : named(n?.cost) || who || '<p class="say">' + (harm || cur.say) + "</p>") + '<ul class="gives">' + cur.gives.map(([q, w]) => "<li>" + glyph(q) + "<span>" + w + "</span></li>").join("") + "</ul>" + shows(cur.shows) + (n ? chips(n.cost) : "") + "</div>" +
      (call ? '<footer><button data-op="seek:' + call.line + '" class="gold">Показать дорогу</button></footer>' : n ? "<footer>" + pins.button(s, "part:" + id, { glyph }) + '<button data-op="build" class="gold"' + (can(s, id) ? "" : " disabled") + ">" + (l ? "Улучшить" : "Построить") + "<small>" + works.promise(s, id) + "</small></button></footer>" : '<p class="done">' + glyph("check") + "Лучше уже не сделать</p>");
  }
  function draw() {
    const ready = many(s);
    if (!root.firstChild) {
      root.innerHTML = '<div class="view"></div><h1>База</h1><div class="flags"></div><aside></aside><nav></nav><button data-op="shut" class="x" aria-label="Закрыть">' + glyph("close") + "</button>";
      root.querySelector("nav").innerHTML = IDS.map((i) => '<button data-op="part:' + i + '" aria-label="' + PARTS[i].name + '"><i class="pic"></i><span>' + (PARTS[i].short || PARTS[i].name) + "</span></button>").join("");
      root.querySelector(".flags").innerHTML = IDS.map((i) => '<button data-op="part:' + i + '" data-flag="' + i + '" aria-label="' + PARTS[i].name + '" hidden>' + glyph("craft") + "</button>").join("");
    }
    const html = text();
    if (html !== card) root.querySelector("aside").innerHTML = card = html;
    tick();
    root.querySelectorAll("nav button").forEach((b, n) => {
      const i = IDS[n], l = levelOf(s, i), pic = shots.get(key(i));
      b.className = (i === id ? "on" : "") + (l ? "" : " none") + (ready.includes(i) ? " ready" : "") + (l >= topOf(i) ? " full" : "") + (s.site?.id === i ? " site" : "") + (i === "fence" && damage(s).n ? " bad" : "");
      if (b.dataset.l !== String(l)) { b.dataset.l = l; b.querySelector(".pips")?.remove(); b.insertAdjacentHTML("beforeend", pips(l, topOf(i))); }
      const p = b.firstChild; if (pic && p.dataset.k !== key(i)) { p.dataset.k = key(i); p.style.backgroundImage = "url(" + pic + ")"; }
    });
    todo = IDS.filter((i) => !shots.has(key(i)));
  }
  // What changes while he looks at it. The button under his finger stays the same one.
  function tick() {
    const q = s.site?.id === id && root.querySelector(".going .left");
    if (!q) return;
    // The game stands still while he looks, the clock on the wall does not.
    works.work(s);
    const text = works.due(s) ? "готово" : "ещё " + works.span(works.left(s));
    if (q.textContent !== text) q.textContent = text;
    root.querySelector(".going .own .line i").style.width = (s.site.hand * 100).toFixed(1) + "%";
    root.querySelector(".going .alone .line i").style.width = (works.alone(s) * 100).toFixed(1) + "%";
  }
  // The signs over what can be built now.
  function flags() {
    const ready = many(s), w = innerWidth, h = innerHeight, aside = root.querySelector("aside").offsetLeft, foot = root.querySelector("nav").offsetTop;
    for (const b of root.querySelectorAll("[data-flag]")) {
      const i = b.dataset.flag, q = site(i, levelOf(s, i) + 1), show = ready.includes(i) && i !== id && k > 0.9;
      if (!show) { b.hidden = true; continue; }
      v.set((q.r[0] + q.r[2]) / 2, i === "fence" ? 2.4 : i === "mast" ? q.high - 3 : Math.min(4.4, q.high * 0.6), i === "fence" ? q.r[3] - 0.6 : (q.r[1] + q.r[3]) / 2).project(cam);
      const x = ((v.x + 1) * w) / 2, y = ((1 - v.y) * h) / 2;
      b.hidden = x > aside - 20 || y > foot - 14 || x < 14 || y < 40;
      b.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%,-50%)";
    }
  }
  function choose(i, quiet) {
    if (!PARTS[i]) return;
    if (i !== id && !quiet) g.play("click");
    id = i;
    pick = "";
    const q = site(id, Math.min(topOf(id), levelOf(s, id) + 1)), ring = q.ring || id === "mast";
    // A little nearer to it, but the whole house stays in the picture.
    goal.set(((q.r[0] + q.r[2]) / 2) * (ring ? 0 : 0.42) + 0.6, 0, ((q.r[1] + q.r[3]) / 2) * (ring ? 0.2 : 0.42) - 1);
    want = q.ring ? 60 : 47;
    U.mark.value.set(q.r[0] - 0.3, q.r[1] - 0.3, q.r[2] + 0.3, q.r[3] + 0.3);
    // The fence goes all around: it alone glows, and not everything inside it.
    U.hollow.value = q.ring ? 1.4 : 0;
    if (ghost) { ghost.removeFromParent(); wipe(ghost); ghost = null; }
    due = 2;
    draw();
    root.querySelector('nav [data-op="part:' + i + '"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }
  // Which part lies under a finger: the smallest one whose ground the ray meets at the height of its walls.
  function under(x, y) {
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), cam);
    const { origin: o, direction: d } = ray.ray;
    for (const h of [4.6, 3, 1.6, 0.2]) {
      const u = (h - o.y) / d.y, X = o.x + d.x * u, Z = o.z + d.z * u;
      const hit = IDS.filter((i) => !["fence", "mast"].includes(i)).map((i) => [i, site(i, Math.max(1, levelOf(s, i)))]).filter(([i, q]) => q.high >= h + 0.4 && !(h > 0.5 && !levelOf(s, i)) && !(i === "store" && q.light) && X > q.r[0] && X < q.r[2] && Z > q.r[1] && Z < q.r[3]).sort((a, b) => (a[1].r[2] - a[1].r[0]) * (a[1].r[3] - a[1].r[1]) - (b[1].r[2] - b[1].r[0]) * (b[1].r[3] - b[1].r[1]))[0];
      if (hit) return hit[0];
      if (h < 1 && (Math.abs(Math.abs(X) - 19) < 1.3 && Math.abs(Z) < 20 || (Math.abs(Z + 19) < 1.3 || Math.abs(Z - 18) < 1.3) && Math.abs(X) < 20)) return "fence";
    }
    return null;
  }

  // ---------- his finger ----------
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-op]");
    // A second tap on a window that is gone already builds nothing more.
    if (!on || !b || b.disabled) return;
    const [op, a] = b.dataset.op.split(":");
    if (op === "shut") return close();
    if (op === "part") return choose(a);
    if (op === "seek") { g.follow(b.dataset.op.slice(5)); return close(); }
    // What such a thing is called, and where it is found.
    if (op === "thing") { pick = pick === a ? "" : a; g.play("click"); return draw(); }
    if (op === "pin") { g.pin(b.dataset.op.slice(4)); return draw(); }
    if (op === "fix") { const n = g.fix(); if (n) { g.play("build"); draw(); } return; }
    if (op === "help") { close(); return g.help(); }
    if (op === "build" && can(s, id)) { const i = id; if (g.build(i)) leave(); else draw(); }
  });
  root.addEventListener("pointerdown", (e) => { if (e.target.closest("aside, nav, button")) return; grab = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, a: aim, far: 0 }; root.setPointerCapture?.(e.pointerId); });
  root.addEventListener("pointermove", (e) => { if (!grab) return; grab.far = Math.max(grab.far, Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0)); if (grab.far > 7) aim = clamp(grab.a - (e.clientX - grab.x0) * 0.0062, YAW - TURN, YAW + TURN); });
  const drop = (e) => { if (!grab) return; const q = grab; grab = null; if (e.type === "pointerup" && q.far <= 7) { const i = under(q.x0, q.y0); if (i) choose(i); } };
  root.addEventListener("pointerup", drop);
  root.addEventListener("pointercancel", drop);

  function shade(big) {
    if (wide === big) return;
    wide = big;
    // In his plans there is no border.
    for (const p of g.world.place?.W.rim || []) p.visible = !big;
    const f = big ? 33 : 19;
    Object.assign(sun.shadow.camera, { left: -f, right: f, top: f, bottom: -f });
    sun.shadow.camera.updateProjectionMatrix();
    cam.far = big ? 170 : 90;
    cam.updateProjectionMatrix();
    R.shadowMap.autoUpdate = !big;
    R.shadowMap.needsUpdate = true;
  }
  function open(i) {
    if (on) return;
    on = true;
    aim = yaw = YAW;
    t = 0;
    card = "";
    g.still(true);
    root.hidden = false;
    const ready = many(s);
    choose(i && PARTS[i] ? i : s.site ? s.site.id : ready[0] || (next(s, id) ? id : IDS.find((q) => next(s, q)) || "house"), true);
    mid.copy(goal);
    far = want + 6;
    g.play("open");
  }
  // What it leaves behind when it is shut: nothing.
  function tidy() {
    on = false;
    grab = null;
    root.hidden = true;
    U.lure.value = 0;
    U.mark.value.set(0, 0, 0, 0);
    haunt();
  }
  // Shut again before the picture had moved at all: then nothing has to glide back.
  function close() { if (!on) return; tidy(); g.play("click"); if (!k) g.still(false); }
  // The part grows now: the picture goes on from here, see growth.js.
  function leave() { tidy(); k = 0; shade(false); }

  // Called when the usual picture is set, in every frame.
  function look(dt) {
    if (!on && !k) return;
    k = clamp(k + (on ? dt : -dt) / GLIDE, 0, 1);
    shade(k > 0);
    if (!k) { cam.clearViewOffset(); g.still(false); return; }
    t += dt;
    if (on) g.frame(dt);
    if (on && beat % 20 === 0) { if (!s.site && root.querySelector(".going")) draw(); else tick(); }
    const e = ease(k), m = 1 - Math.exp(-dt * 6), home = g.eye(), { dir } = g.world.mood, { fog } = scene;
    yaw += (aim - yaw) * (1 - Math.exp(-dt * 12));
    far += (want - far) * m;
    mid.lerp(goal, m);
    // The narrower the picture beside the card, the further away.
    const card = root.querySelector("aside")?.offsetWidth || 0, row = root.querySelector("nav")?.offsetHeight || 0, F = far * Math.max(1, 1.32 / ((innerWidth - card) / Math.max(1, innerHeight - row)));
    usual.copy(cam.position);
    eye.set(home.x, home.y + 0.7, home.z).lerp(at.copy(mid).setY(1.4), e);
    cam.position.copy(usual).lerp(at.set(mid.x + Math.sin(yaw) * Math.cos(TILT) * F, 1.4 + Math.sin(TILT) * F, mid.z + Math.cos(yaw) * Math.cos(TILT) * F), e);
    cam.lookAt(eye);
    if (on) cam.setViewOffset(innerWidth, innerHeight, (card / 2) * e, (row / 2) * e, innerWidth, innerHeight); else cam.setViewOffset(innerWidth, innerHeight, (cam.view?.offsetX || 0) * 0.8, (cam.view?.offsetY || 0) * 0.8, innerWidth, innerHeight);
    cam.updateMatrixWorld();
    fog.near += (F * 1.1 - fog.near) * e;
    fog.far += (F * 1.1 + 70 - fog.far) * e;
    sun.target.position.set(0, 0, 0);
    sun.position.set(dir[0] * 1.9, dir[1] * 1.9, dir[2] * 1.9);
    if (++beat % 5 === 0) R.shadowMap.needsUpdate = true;
    if (!on) return;
    const glow = 0.5 + Math.sin(t * 3.2) * 0.5;
    U.lure.value = levelOf(s, id) ? 0.35 + glow * 0.4 : 0;
    GHOST.uniforms.t.value = t;
    GHOST.uniforms.k.value = 0.72 + glow * 0.28;
    if (due && --due === 0) { due = null; haunt(); }
    // The pictures below come one after the other, so nothing stands still.
    else if (k === 1 && !due && todo.length && beat % 2) { const i = todo[0]; shots.set(key(i), shot(i)); draw(); }
    flags();
  }
  return { open, close, look, leave, choose, get on() { return on || k > 0; }, get id() { return id; }, get focus() { return on || k ? { x: 400, z: 400 } : null; }, get heart() { return on ? mid : null; }, refresh: () => on && draw(), shots, key(e) { if (e.code === "Escape" || e.code === "KeyB") close(); else if (e.code === "ArrowLeft") aim = clamp(aim - 0.12, YAW - TURN, YAW + TURN); else if (e.code === "ArrowRight") aim = clamp(aim + 0.12, YAW - TURN, YAW + TURN); } };
}
void FOLK;
