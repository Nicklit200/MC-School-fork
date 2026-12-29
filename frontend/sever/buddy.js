// The companion: a separate character who walks along, fights, looks after his own
// weapon, writes when it matters and can be talked to. The game only calls the few
// functions returned at the end. Every step works without the server: that one is
// asked only when a phrase is more than a simple order.
import { ITEMS, ZONES, BUILDS } from "./data.js";
import { POCKETS, put, make, sumOf, count, defence, take, stores, slotCount, maxHp, current, progress } from "./inventory.js";
import { KINDS, FOOD, ensure, parse, yesNo, clean, reluctant, threat, surplus, spareOf, line, enemies, clamp, BAG, cells, fromOf } from "./buddy-mind.js";
import { recipe, HANDS, AT, known, title, listed, tally, lacking, spendFrom, consume, whereFrom, book } from "./buddy-plan.js";
import { createEar } from "./ear.js";
import { glyph } from "./icons.js";
import "./buddy.css";

// Stands in for the companion while he is switched off.
const none = () => {}, asleep = { load: none, join: none, update: none, animate: none, hurt: none, settings: none, hear: none, arrived: none, connect: none, key: () => false, body: null, prey: null };
const HP = 100, CRUDE = 18, FISTS = { dmg: 7, rate: 0.6, reach: 1.4 };
const SHORT = { log: "дерево", stone: "камни", berry: "ягоды", fiber: "траву" };
const PLACES = { well: "колодец", fire: "костёр", crate: "ящик", cache: "красный ящик", truck: "пикап", bench: "верстак", chest: "сундук", house: "дом", ahead: "вперёд" };

export function createBuddy(g) {
  if (!g.on) return asleep;
  const { s } = g, me = ensure(s), gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const foes = () => g.foes(), world = () => g.world(), near = (o) => gap(o, s);
  let b = null, held = null, task = { k: "follow" }, clock = 0, offer = null, bubble = 0, quietUntil = 0, backUntil = 0, target = null, refused = null, brain = null, thinking = false, voice = null, listening = false, wanted = null, seenLow = false, lastSmall = 0, resting = null, open = false, picked = 0, job = null, later = null;
  const cool = {}, ready = (id, sec) => { if ((cool[id] ?? -1e9) > clock) return false; cool[id] = clock + sec; return true; };

  // ---- Interface ----
  const ui = document.createElement("div");
  ui.id = "buddy";
  ui.innerHTML = '<button id="b-me" aria-label="Напарник: настройки"><span></span><b></b><i class="line"><i></i></i></button>' +
    '<button id="b-mic" class="round small" aria-label="Говорить с напарником" aria-pressed="false">' + mic() + '</button><button id="b-chat" class="round small" aria-label="Написать напарнику">' + talkIcon() + "</button>" +
    '<div id="b-offer" hidden role="alertdialog" aria-label="Предложение напарника"><p></p><button data-a="yes" class="yes">' + glyph("check") + 'Да</button><button data-a="no" class="no">' + glyph("close") + "Нет</button><i></i></div>" +
    '<div id="b-said" hidden></div><div id="b-speech" hidden></div>' +
    '<form id="b-talk" hidden autocomplete="off"><div class="log" aria-live="polite"></div><div class="chips"></div><div class="row"><input id="b-text" maxlength="200" placeholder="Напишите напарнику" aria-label="Сообщение напарнику" /><button class="send" aria-label="Отправить">' + glyph("next") + '</button><button type="button" class="shut" aria-label="Закрыть">' + glyph("close") + "</button></div></form>";
  document.getElementById("hud").append(ui);
  const $ = (id) => ui.querySelector("#" + id), sheet = document.createElement("div");
  sheet.id = "b-sheet";
  sheet.hidden = true;
  document.getElementById("hud").after(sheet);
  $("b-talk").querySelector(".chips").innerHTML = [["За мной"], ["Прикрой"], ["В бой", "Атакуй"], ["Отходи"], ["Жди"], ["Собери лут"], ["Полечи меня"], ["Тихо"]].map(([t, v]) => '<button type="button" data-say="' + (v || t) + '">' + t + "</button>").join("");
  const set = (el, k, v) => { if (el[k] !== v) el[k] = v; };
  function mic() { return '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.500a3.500 3.500 0 0 1 3.500 3.500v5a3.500 3.500 0 0 1-7 0V6A3.500 3.500 0 0 1 12 2.500ZM5 10.500h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.900V21h-2v-3.600a7 7 0 0 1-6-6.900Z"/></svg>'; }
  function talkIcon() { return '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 4h18v13h-9l-5 4v-4H3Zm4 4v2h10V8Zm0 3.500v2h7v-2Z"/></svg>'; }
  function record(who, text) {
    me.log.push({ who, text });
    if (me.log.length > 16) me.log.splice(0, me.log.length - 16);
    if (open) drawLog();
  }
  function drawLog() {
    const box = $("b-talk").querySelector(".log");
    box.replaceChildren(...me.log.slice(-7).map((m) => { const p = document.createElement("p"); p.className = m.who; p.textContent = (m.who === "me" ? "" : me.name + ": ") + m.text; return p; }));
    box.scrollTop = 1e6;
  }
  function say(text, quiet) {
    if (!text) return;
    $("b-speech").textContent = text;
    $("b-speech").className = "";
    bubble = 2.6 + text.length * 0.055;
    if (!quiet) record("he", text);
  }
  const tell = (key) => say(line(me, key));
  // A comment nobody asked for. Quiet characters keep most of them to themselves.
  const remark = (key, chance = 1) => { if (Math.random() < chance * me.chatty * 1.3 && clock > lastSmall) { lastSmall = clock + 14 + (1 - me.chatty) * 50; tell(key); } };
  function ask(id, text, yes, no, again = 80) {
    if (offer || thinking || !ready("ask:" + id, again)) return false;
    offer = { id, text, yes, no, t: 14 };
    $("b-offer").querySelector("p").textContent = me.name + ": " + text;
    $("b-offer").hidden = false;
    record("he", text);
    g.play("click");
    return true;
  }
  function answer(yes) {
    const o = offer;
    if (!o) return;
    closeOffer();
    if (yes) o.yes(); else { if (!["store", "first", "more", "take"].includes(o.id)) cool["ask:" + o.id] = clock + 170; o.no?.(); }
  }
  function closeOffer() { offer = null; $("b-offer").hidden = true; }
  $("b-offer").onclick = (e) => { const a = e.target.closest("[data-a]")?.dataset.a; if (a) { g.play("click"); answer(a === "yes"); } };

  function showTalk(on) {
    open = on;
    $("b-talk").hidden = !on;
    ui.classList.toggle("talking", on);
    if (on) { drawLog(); g.still(); $("b-text").focus(); } else { $("b-text").blur(); window.focus(); }
  }
  $("b-chat").onclick = () => showTalk(!open);
  $("b-talk").onsubmit = (e) => { e.preventDefault(); const v = $("b-text").value.trim(); $("b-text").value = ""; showTalk(false); if (v) hear(v); };
  $("b-talk").onclick = (e) => {
    const t = e.target.closest("[data-say]");
    if (t) { hear(t.dataset.say); showTalk(false); }
    if (e.target.closest(".shut")) showTalk(false);
  };
  $("b-text").onkeydown = (e) => { e.stopPropagation(); if (e.key === "Escape") showTalk(false); };

  // ---- Microphone ----
  async function toggleMic() {
    if (listening) return stopMic();
    if (!voice) return g.say("Микрофон появится, когда его подключат на сервере. Пока можно писать");
    if ($("b-mic").classList.contains("wait")) return;
    $("b-mic").classList.add("wait");
    try {
      await voice.start();
      listening = true;
      g.say(me.name + " вас слышит. Просто говорите");
    } catch { g.say("Нет доступа к микрофону. Разрешите его в браузере"); }
    $("b-mic").classList.remove("wait");
    $("b-mic").classList.toggle("on", listening);
    $("b-mic").setAttribute("aria-pressed", listening);
  }
  function stopMic() {
    if (!listening) return;
    listening = false;
    voice.stop();
    $("b-mic").classList.remove("on", "hot");
    $("b-mic").setAttribute("aria-pressed", false);
  }
  $("b-mic").onclick = toggleMic;
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopMic(); });

  // ---- Settings ----
  function settings() {
    if (!sheet.hidden) return;
    const v = { name: me.name, kind: me.kind, brave: me.brave, chatty: me.chatty, on: me.on }, first = !me.met;
    showTalk(false);
    g.hold(true);
    const esc = (t) => t.replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
    const slide = (k, name, low, high) => '<label class="slide"><b>' + name + "</b><span>" + low + '</span><input type="range" min="0" max="1" step="0.05" data-k="' + k + '" value="' + v[k] + '" aria-label="' + name + '" /><span>' + high + "</span></label>";
    sheet.innerHTML = "<section><h2>" + (first ? "Ваш напарник" : "Напарник") + "</h2>" +
      "<p>" + (first ? "Он будет с вами с самого начала. Выберите, какой он." : "Изменения действуют сразу.") + "</p>" +
      '<label class="name"><b>Имя</b><input id="b-name" maxlength="14" value="' + esc(v.name) + '" /></label>' +
      '<div class="kinds">' + Object.entries(KINDS).map(([k, o]) => '<button data-kind="' + k + '" aria-pressed="' + (k === v.kind) + '">' + glyph(o.icon) + "<b>" + o.name + "</b><small>" + o.about + "</small></button>").join("") + "</div>" +
      slide("brave", "Смелость", "бережёт себя", "лезет в бой") + slide("chatty", "Болтливость", "молчит", "болтает") +
      '<footer>' + (first ? "" : '<button data-go="off">' + (v.on ? "Отпустить" : "Позвать") + '</button><button data-go="no">Отмена</button>') + '<button data-go="ok" class="ok">' + (first ? "Познакомиться" : "Сохранить") + "</button></footer></section>";
    sheet.hidden = false;
    sheet.oninput = (e) => { if (e.target.dataset.k) v[e.target.dataset.k] = +e.target.value; };
    sheet.onkeydown = (e) => e.stopPropagation();
    sheet.onclick = (e) => {
      const kind = e.target.closest("[data-kind]")?.dataset.kind, go = e.target.closest("[data-go]")?.dataset.go;
      if (kind) {
        Object.assign(v, { kind, brave: KINDS[kind].brave, chatty: KINDS[kind].chatty });
        sheet.querySelectorAll("[data-kind]").forEach((el) => el.setAttribute("aria-pressed", el.dataset.kind === kind));
        sheet.querySelectorAll("[data-k]").forEach((el) => (el.value = v[el.dataset.k]));
        g.play("click");
      }
      if (!go) return;
      g.play("click");
      if (go !== "no") {
        Object.assign(me, { kind: v.kind, brave: v.brave, chatty: v.chatty, name: sheet.querySelector("#b-name").value.trim() || "Кай", met: true, on: go === "off" ? !me.on : me.on });
        load();
        g.save();
        if (first || (go === "off" && me.on)) setTimeout(() => tell("hi"), 700);
      }
      sheet.hidden = true;
      g.hold(false);
    };
  }
  $("b-me").onclick = settings;

  // ---- Body ----
  function drop() {
    if (!b) return;
    g.scene.remove(b.g);
    g.dispose(b.g);
    b = held = null;
  }
  function load() {
    drop();
    task = { k: "follow" };
    target = resting = wanted = job = later = null;
    closeOffer();
    ui.hidden = !me.met;
    ui.classList.toggle("off", !me.on);
    if (!me.met || !me.on) return stopMic();
    const r = body();
    g.scene.add(r.g);
    b = { ...r, rig: r, t: "buddy", name: me.name, x: s.x, z: s.z, l: s.l || 0, r: 0.3, size: 1, dir: g.facing(), phase: 0, move: 0, idle: 0, think: 0, still: 0, act: 0, wait: 0, lie: 0, way: null, down: me.hp <= 0, safe: 0 };
    grip();
    join();
  }
  // He is seen in what he wears.
  const body = () => { const look = KINDS[me.kind].look; return g.human({ ...look, pack: !!me.gear.back, ...(me.gear.head ? { cap: 0x7d4231, capTrim: 0x9c5a40 } : {}) }); };
  function dress() {
    g.scene.remove(b.g);
    g.dispose(b.g);
    const r = body();
    g.scene.add(r.g);
    Object.assign(b, r, { rig: r });
    held = null;
    grip();
  }
  function join() {
    if (!b) return;
    const a = g.facing() + 0.9;
    b.x = s.x - Math.sin(a) * 1.1;
    b.z = s.z - Math.cos(a) * 1.1;
    b.l = s.l || 0;
    b.way = null;
    b.still = 0;
    g.unstick(b);
  }
  function grip() {
    const k = me.weapon?.k || null;
    if (held?.k === k) return;
    if (held?.m) { b.hold.remove(held.m); g.dispose(held.m); }
    held = { k, m: k ? g.item(k).mesh(b.hold) : null };
    if (held.m) held.m.rotation.x = Math.PI / 2 - 0.25;
  }
  const arms = () => { const it = ITEMS[me.weapon?.k]; return !it ? FISTS : me.weapon.crude ? { dmg: 15, rate: 0.75, reach: 2.2 } : { dmg: it.dmg * 0.85, rate: it.rate * 1.15, reach: it.reach }; };
  const seesWay = (o) => { const d = gap(o, b); for (let i = 0.4; i < d - 0.5; i += 0.4) if (world().blocked(b.x + ((o.x - b.x) / d) * i, b.z + ((o.z - b.z) / d) * i, 0.27, "hero", b.l)) return false; return true; };
  // One step towards a point. True when he is close enough.
  function go(to, stop, speed, dt) {
    const d = gap(to, b);
    if (d <= stop) { b.way = null; return true; }
    if ((b.think -= dt) < 0 || !b.goal || gap(b.goal, to) > 1.5) {
      b.think = 0.4;
      b.goal = { x: to.x, z: to.z };
      b.way = seesWay(to) ? null : world().path(b, to);
    }
    while (b.way?.length && gap(b.way[0], b) < 0.3) b.way.shift();
    const n = b.way?.[0] || to, l = Math.max(0.01, gap(n, b)), x = b.x, z = b.z, dx = (n.x - b.x) / l, dz = (n.z - b.z) / l;
    face(Math.atan2(dx, dz), dt, 9);
    g.slide(b, dx * speed * dt, dz * speed * dt, 0.24, "hero");
    b.phase += dt * speed * 2.35;
    b.going = speed;
    b.still = Math.hypot(b.x - x, b.z - z) < speed * dt * 0.15 ? b.still + dt : 0;
    return false;
  }
  function face(a, dt, k = 8) { const t = a - b.dir; b.dir += Math.atan2(Math.sin(t), Math.cos(t)) * Math.min(1, dt * k); }
  const look = (o, dt) => face(Math.atan2(o.x - b.x, o.z - b.z), dt, 6);

  // ---- Fighting ----
  const hostile = (f) => !f.sleep && !f.spec.timid;
  const angry = (r, at = b) => foes().filter((f) => hostile(f) && f.alert && gap(f, at) < r);
  // The very first fight is the lesson of the hero.
  const lesson = () => s.step < 3 && s.hp > 45;
  function choose() {
    if (target && (!foes().includes(target) || (target.order !== undefined && gap(target, b) > 22))) target = null;
    if (clock < backUntil) { const f = angry(1.7)[0]; return f && gap(f, s) < 4 ? f : null; }
    if (target) return target;
    if (lesson()) return null;
    const calm = clock < quietUntil, reach = calm ? 2 : task.k === "guard" ? 8 : 5 + me.brave * 4;
    let best = null, bd = 1e9;
    for (const f of angry(calm ? 2.2 : 14)) {
      const d = gap(f, b), h = near(f);
      if (Math.min(d, h) > reach || (h > 13 && d > 3)) continue;
      // Whoever is about to hit the hero goes first.
      const score = d + h * (task.k === "guard" ? 1.4 : 0.6) - (f === b.last ? 1 : 0);
      if (score < bd && !(d > 3 && world().between(b, f))) { bd = score; best = f; }
    }
    return best;
  }
  function fight(f, dt) {
    const w = arms(), d = gap(f, b);
    b.last = f;
    if (b.act <= 0) {
      const hold = w.reach * 0.82 + f.spec.size * 0.25;
      if (d > hold || world().between(b, f, me.weapon?.k === "spear")) {
        go(f, 0.7, 4.3, dt);
        if (b.still > 1.2) { target = null; b.still = 0; b.last = null; }
        return;
      }
      look(f, dt * 2);
      if (b.wait > 0) return;
      b.act = 0.01;
      b.hit = false;
      b.len = w.rate;
      b.dir = Math.atan2(f.x - b.x, f.z - b.z);
      g.play("swing", 0.6);
    }
  }
  function swing(dt) {
    if (b.act <= 0) return;
    b.act += dt / b.len;
    if (!b.hit && b.act > 0.48) {
      b.hit = true;
      const f = b.last, w = arms();
      if (f && foes().includes(f) && gap(f, b) <= w.reach + f.spec.size * 0.45 && !world().between(b, f, me.weapon?.k === "spear")) {
        const n = Math.round(w.dmg * (0.9 + Math.random() * 0.2)), d = Math.max(0.2, gap(f, b)), k = f.kind === "boss" ? 0.6 : f.kind === "heavy" ? 1.1 : 2.8;
        f.push = { x: ((f.x - b.x) / d) * k, z: ((f.z - b.z) / d) * k };
        if (f.act && f.kind !== "boss" && f.kind !== "heavy") { f.act = 0; f.wait = 0.5; }
        for (const o of foes()) if (!o.spec.animal && gap(o, f) < 5) o.alert = true;
        if (me.weapon && --me.weapon.w <= 0) { me.weapon = null; grip(); g.play("break"); say("Оружие сломалось!"); cool["ask:arm"] = 0; }
        const dead = f.hp - n <= 0;
        g.strike(f, n);
        if (dead) { if (target === f) target = null; remark("kill", 0.6); }
      }
    }
    if (b.act >= 1) { b.act = 0; b.wait = 0.28 + (1 - me.brave) * 0.3; }
  }
  function hurt(n) {
    if (!b || b.down) return;
    me.hp -= Math.max(1, Math.round(n * 0.85 * (1 - Math.min(0.5, defence(me) / 100))));
    g.play("hurt", 0.6);
    g.float(b, "−" + n, "hurt");
    g.burst(b.x, 1.2, b.z);
    resting = null;
    if (task.k !== "follow" && task.k !== "guard" && task.k !== "wait") b.interrupted = clock;
    if (me.hp > 0) return;
    me.hp = 0;
    b.down = true;
    b.act = b.safe = 0;
    target = null;
    tell("down");
  }

  // ---- His own things ----
  const have = (k) => sumOf(me.bag, k);
  function spend(k, list = me.bag) {
    const i = list.findIndex((o) => o?.k === k);
    if (i < 0) return false;
    if (!--list[i].n) list[i] = null;
    return true;
  }
  const food = () => FOOD.find((k) => have(k));
  const rest = (sec, done) => { resting = { t: sec, done }; b.way = null; };
  function healSelf() {
    const k = have("bandage") ? "bandage" : have("med") ? "med" : null;
    if (!k) return false;
    rest(1.3, () => { if (spend(k)) { me.hp = Math.min(HP, me.hp + ITEMS[k].hp); g.play("bandage", 0.7); g.float(b, "+" + ITEMS[k].hp, "good"); } });
    return true;
  }
  function takeSpare() {
    const i = spareOf(s.bag);
    if (i < 0) return false;
    const old = me.weapon;
    me.weapon = s.bag[i];
    s.bag[i] = old && !old.crude ? old : null;
    grip();
    g.play("pick");
    g.changed();
    return true;
  }
  const nameOf = (k) => ITEMS[k].name.toLowerCase();
  function arm(urgent) {
    if (task.k === "arm" || (me.weapon && !me.weapon.crude)) return;
    const i = spareOf(s.bag), craft = () => { if (!me.weapon) { task = { k: "arm", back: task.k === "arm" ? "follow" : task.k }; } };
    if (i >= 0 && ask("arm", (me.weapon ? "У меня только палка. " : "У меня нет оружия. ") + "Дашь мне: " + nameOf(s.bag[i].k) + "?", () => { if (takeSpare()) say("Спасибо. Так спокойнее."); }, () => { say(me.weapon ? "Ладно, обойдусь палкой." : "Понял. Сделаю копьё из палки."); craft(); }, 200)) return;
    if (!me.weapon && !(offer?.id === "arm")) { if (i < 0 && ready("armsay", 60)) say(urgent ? "У меня нет оружия! Сейчас сделаю копьё." : "Оружия нет. Сделаю копьё из палки."); craft(); }
  }
  // A stick from the ground will do, a branch off a tree takes longer.
  function armStep(dt) {
    if (me.weapon) return (task = { k: "follow" });
    if (!task.o || (!world().objects.includes(task.o))) {
      const o = nearestOf((v) => v.t === "stick", 13) || nearestOf((v) => ["tree", "birch", "oak", "bush", "junk"].includes(v.t), 24);
      if (!o) return (task = { k: "follow" });
      task.o = o;
      task.t = 0;
    }
    const o = task.o, stick = o.t === "stick";
    if (!go(o, stick ? 0.6 : (o.r || 0.4) * (o.size || 1) + 0.75, 4.2, dt)) { if (b.still > 2) { task = { k: "follow" }; b.still = 0; } return; }
    if (resting) return;
    rest(stick ? 1.6 : 2.6, () => {
      if (stick && world().objects.includes(o)) g.finish(o);
      me.weapon = { ...make("spear"), w: CRUDE, crude: true };
      grip();
      g.play("craft", 0.7);
      say("Готово. Хоть какое-то копьё.");
      task = { k: "follow" };
      g.save();
    });
  }
  // On the way he picks up a little wood, stone and grass to make a proper spear himself.
  const NEED = { log: 4, stone: 2, fiber: 3 }, SRC = { log: "stick", stone: "pebble", fiber: "grass" };
  function betterSpear(dt) {
    if (!me.weapon?.crude) return false;
    const lack = Object.keys(NEED).filter((k) => (me.mats[k] || 0) < NEED[k]);
    if (!lack.length) {
      rest(2.4, () => { me.mats = {}; me.weapon = make("spear"); grip(); g.play("craft", 0.7); say("Собрал себе нормальное копьё. Твоих запасов не трогал."); g.save(); });
      return true;
    }
    if (!wanted && clock > picked) { picked = clock + 7; const o = nearestOf((v) => lack.some((k) => SRC[k] === v.t), 6); if (o && near(o) < 7) wanted = o; }
    if (!wanted) return false;
    if (!world().objects.includes(wanted) || near(wanted) > 9 || b.still > 1.5) { wanted = null; b.still = 0; return false; }
    if (go(wanted, 0.7, 3.6, dt)) { const o = wanted, [k, n] = o.node.gives; wanted = null; rest(0.5, () => { if (!world().objects.includes(o)) return; me.mats[k] = (me.mats[k] || 0) + n; g.finish(o); g.play("pick", 0.5); }); }
    return true;
  }
  const inside = (o) => Math.max(Math.abs(o.x), Math.abs(o.z)) < world().edge;
  const nearestOf = (test, r, at = b) => { let best = null, bd = r; for (const o of world().objects) { if (o.empty || o.lost > clock || !inside(o) || !test(o)) continue; const d = gap(o, at); if (d < bd) { bd = d; best = o; } } return best; };

  // ---- Loot ----
  const listOf = (o) => o.loot || o.store?.list || [];
  const lootable = () => [...world().objects.filter((o) => o.loot && !o.empty && !(o.lost > clock) && inside(o) && o.loot.some(Boolean)), ...g.corpses().filter((c) => !c.empty && c.fall >= 1 && c.store.list.some(Boolean) && !(c.lost > clock))];
  const lootNear = (r, at = s) => lootable().filter((o) => gap(o, at) < r).sort((p, q) => gap(p, b) - gap(q, b));
  function empty(o) {
    const list = listOf(o);
    let full = false;
    list.forEach((v, i) => {
      if (!v) return;
      // It stays in his bag until the hero has answered.
      if (ITEMS[v.k].slot === "weapon") offerFind(v);
      const left = put(me.bag, cells(me), v.k, v.n, v.w, v.m);
      list[i] = left ? { ...v, n: left } : null;
      if (left) full = true;
    });
    g.play("pick", 0.7);
    if (!full) { if (o.t !== "corpse") g.event("open:" + o.t); g.finish(o); }
    else o.lost = clock + 20;
    return !full;
  }
  function offerFind(v) {
    const better = (ITEMS[v.k].dmg || 0) > (me.weapon && !me.weapon.crude ? ITEMS[me.weapon.k].dmg : 0);
    return better && ask("find:" + v.k, "Нашёл: " + nameOf(v.k) + ". Можно взять себе?", () => {
      const i = me.bag.findIndex((o) => o?.k === v.k);
      if (i < 0) return say("Уже отдал тебе.");
      const old = me.weapon;
      me.weapon = me.bag[i];
      me.bag[i] = old && !old.crude ? old : null;
      grip();
      say("Спасибо!");
    }, () => say("Держи, твоё."), 5);
  }
  // Everything he does not need for wounds or hunger goes to the hero.
  function handOver() {
    if (job || offer?.id.startsWith("find")) return;
    const extra = surplus(me.bag, me.keep);
    if (!extra.length || near(b) > 2.6) return;
    let got = 0, full = false;
    for (const { i, k, n } of extra) {
      const o = me.bag[i], left = put(s.bag, slotCount(s), k, n, o.w, o.m), moved = n - left;
      if (left) full = true;
      if (!moved) continue;
      o.n -= moved;
      if (!o.n) me.bag[i] = null;
      got += moved;
      g.float(s, "+" + moved + " " + ITEMS[k].name);
      g.event("get:" + k, moved);
    }
    if (got) { g.play("pick"); if (ready("gave", 25)) say("Держи, нашёл для тебя."); g.changed(); }
    if (full && ready("full", 60)) say("У тебя рюкзак полон. Остальное пока несу я.");
  }

  // ---- Orders ----
  const spotOf = (what) => {
    if (what === "ahead") { const a = g.facing(), e = world().edge - 1.5; return { x: clamp(s.x + Math.sin(a) * 13, -e, e), z: clamp(s.z + Math.cos(a) * 13, -e, e), name: "вперёд" }; }
    if (what === "house") return s.zone ? null : { x: 7, z: -7, name: "дом" };
    return nearestOf((o) => o.t === what, 60, s);
  };
  // ---- Reaching a goal: is it there already, can it be made, where are the parts nearest ----
  const source = (k) => nearestOf((v) => v.node && !v.node.tool && v.node.gives[0] === k, 45);
  const station = (t) => nearestOf((v) => v.t === t, 90);
  // Boxes and the pickup of the hero: they are not loot, so the search never touches them.
  const stashes = () => world().objects.filter((o) => o.store).map((o) => ({ o, list: o.store === "chest" ? s.chest : o.store === "truck" ? s.truck : o.store.store })).filter((v) => v.list);
  const boxes = () => stashes().map((v) => v.list);
  const inBoxes = (k) => boxes().reduce((n, l) => n + sumOf(l, k), 0);
  const costOf = (j) => (j.build ? BUILDS[j.what].cost : recipe(j.what).cost);
  const lackOf = (j) => lacking(costOf(j), j.build ? tally(me.bag, ...stores(s)) : tally(me.bag));
  const begin = (j) => { job = { tries: 5, ...j }; later = null; task = { k: "follow" }; backUntil = 0; b.still = 0; };
  // Returns what he says about it. "plan" marks words that the server may have said better.
  function pursue(k, forced) {
    if (offer) closeOffer();
    if (job?.what === k) return { text: "Уже занимаюсь: " + title(k) + "." };
    if (k === "warm") { const f = station("fire"); if (f) perform({ do: "goto", what: "fire" }, true); return { text: f ? "Пошли к костру, погреемся." : "Костёр у нас только дома. Пойдём туда?" }; }
    if (k === "food") return feed();
    if (k === "water" && !have(k) && !sumOf(s.bag, k) && station("well")) { perform({ do: "goto", what: "well" }, true); return { text: "Попить можно из колодца. Пошли, покажу." }; }
    const name = title(k), item = !!ITEMS[k], r = recipe(k), can = r && HANDS.includes(r.at);
    if (item && !forced) {
      if (have(k)) { perform({ do: "give", what: k }, true); return { text: "Есть у меня. Держи: " + name + "." }; }
      const worn = Object.values(s.gear).some((o) => o?.k === k), mine = sumOf(s.bag, k);
      if (mine || worn) {
        if (can) ask("more", "У тебя уже есть: " + name + (mine > 1 ? " " + mine : "") + ". Сделать ещё?", () => tryFor(k), () => {}, 1);
        return { text: "У тебя это уже есть: " + name + "." };
      }
      if (inBoxes(k)) {
        ask("more", "На складе есть: " + name + ". Принести?", () => begin({ what: k, fetch: true }), () => (can ? tryFor(k) : say("Хорошо, пусть лежит.")), 1);
        return { text: "На складе есть: " + name + "." };
      }
      if (s.zone && sumOf(s.chest, k)) {
        const a = can ? tryMake(k) : {};
        return a.plan ? { ...a, text: "Дома такое есть, но идти далеко. " + a.text } : { text: "Дома на складе есть: " + name + ". Заберём, когда вернёмся." };
      }
    }
    return tryMake(k);
  }
  const tryFor = (k) => say(tryMake(k).text);
  function tryMake(k) {
    const name = title(k), r = recipe(k);
    if (BUILDS[k]) {
      const j = { what: k, build: true }, lack = lackOf(j);
      if (!Object.keys(lack).length) return { text: "На это всё есть: " + name + ". Ставь, где удобно." };
      begin(j);
      return { plan: true, text: line(me, "make").split(/[.!]/)[0] + ". Соберу: " + listed(lack) + ". А поставишь ты." };
    }
    if (SHORT[k]) {
      if (!source(k)) return { text: "Рядом этого нет: " + SHORT[k] + "." };
      perform({ do: "gather", what: k }, true);
      return { plan: true, text: "Сейчас соберу." };
    }
    if (r && !HANDS.includes(r.at)) return { text: "Это делают " + AT[r.at] + ", станком управляешь ты. Нужно: " + listed(r.cost) + "." };
    if (r) {
      if (r.at && !station(r.at)) return { text: "Это делают " + AT[r.at] + ", а здесь такого нет. " + (s.zone ? "Вернёмся домой, там сделаю." : "Сперва нужен верстак.") };
      const j = { what: k }, lack = lackOf(j), parts = Object.keys(lack);
      begin(j);
      return { plan: true, text: line(me, "make") + (parts.length ? " Найду: " + listed(lack) + ". Подожди." : " Всё есть, подожди.") };
    }
    // It cannot be made, so it has to be found.
    if (!lootNear(26).length) return { text: "Сделать это нельзя, а искать рядом негде. Где берут: " + whereFrom({ [k]: 1 }) + "." };
    begin({ what: k, find: true });
    return { plan: true, text: "Сделать это нельзя. Поищу в ящиках рядом: " + name + "." };
  }
  function feed() {
    const mine = food(), yours = FOOD.find((k) => sumOf(s.bag, k));
    if (mine) { perform({ do: "give", what: "food" }, true); return { text: "Держи: " + nameOf(mine) + "." }; }
    if (yours) return { text: "У тебя в рюкзаке есть " + nameOf(yours) + ". Поешь." };
    const box = FOOD.find(inBoxes);
    if (box) { ask("more", "На складе есть: " + nameOf(box) + ". Принести?", () => begin({ what: box, fetch: true }), () => {}, 1); return { text: "На складе есть еда." }; }
    if (count(s, "meat") + have("meat") && station("fire")) { begin({ what: "roast" }); return { plan: true, text: "Есть сырое мясо. Пожарю на костре." }; }
    if (source("berry")) { perform({ do: "gather", what: "berry" }, true); return { plan: true, text: "Рядом есть ягоды. Сейчас соберу." }; }
    if (lootNear(26).length) { begin({ what: "can", find: true }); return { plan: true, text: "Поищу еду в ящиках." }; }
    return { text: "Рядом еды нет. Мясо есть у оленей в бору, консервы в ящиках." };
  }
  // ---- Things for himself: he comes up, asks, and only then it is his ----
  const wornBy = (k) => Object.keys(s.gear).find((i) => s.gear[i]?.k === k);
  function receive(k, from) {
    if (offer) closeOffer();
    const name = title(k), hero = sumOf(s.bag, k) || wornBy(k), box = stashes().find((v) => sumOf(v.list, k));
    if (me.gear[ITEMS[k].slot]?.k === k) return "У меня уже есть: " + name + ".";
    if (box && (from === "box" || !hero)) { begin({ what: k, take: box }); return "Иду к ящику."; }
    if (hero && from !== "box") { begin({ what: k, take: "hero" }); return near(b) > 2 ? "Сейчас подойду." : null; }
    if (lootNear(26).length) { begin({ what: k, find: true, self: true }); return "Сейчас поищу в ящиках: " + name + "."; }
    const r = recipe(k);
    if (hero) { begin({ what: k, take: "hero" }); return "В ящике этого нет, но есть у тебя."; }
    if (r && HANDS.includes(r.at) && (!r.at || station(r.at))) { ask("more", "Здесь этого нет: " + name + ". Сделать себе?", () => { begin({ what: k, self: true }); say("Делаю. Подожди."); }, () => say("Хорошо."), 1); return "Здесь этого нет: " + name + "."; }
    return "Не вижу здесь: " + name + ".";
  }
  function own(o) {
    const slot = ITEMS[o.k].slot;
    let old = null;
    if (slot === "weapon") { old = me.weapon?.crude ? null : me.weapon; me.weapon = { ...o }; grip(); }
    else if (["back", "head", "body"].includes(slot)) {
      old = me.gear[slot];
      me.gear[slot] = { ...o };
      while (me.bag.length < cells(me)) me.bag.push(null);
      dress();
    } else {
      const left = put(me.bag, cells(me), o.k, o.n, o.w, o.m);
      me.keep[o.k] = (me.keep[o.k] || 0) + o.n - left;
      if (left) put(s.bag, slotCount(s), o.k, left, o.w, o.m);
    }
    if (old) put(me.bag, cells(me), old.k, 1, old.w, old.m);
    g.play("pick");
    g.changed();
    g.save();
  }
  function pass(k, take) {
    const n = ITEMS[k].slot ? 1 : 5, list = take === "hero" ? s.bag : take.list, o = list.find((v) => v?.k === k);
    if (o) {
      const cut = Math.min(n, o.n), item = { ...o, n: cut };
      if (!ITEMS[k].slot && !me.bag.some((v) => !v || (v.k === k && v.n + cut <= ITEMS[k].max))) return say("У меня сумка полна.");
      spendFrom(list, k, cut);
      own(item);
    } else {
      const slot = take === "hero" && wornBy(k);
      if (!slot) return say("Этого уже нет.");
      if (slot === "back") {
        // The hero keeps his things: they have to fit into the pockets.
        const extra = s.bag.slice(POCKETS).filter(Boolean), free = s.bag.slice(0, POCKETS).filter((v) => !v).length;
        if (extra.length > free) return say("Твои вещи не влезут в карманы. Выложи лишнее, тогда возьму.");
        for (let i = POCKETS; i < s.bag.length; i++) if (s.bag[i]) { s.bag[s.bag.findIndex((v) => !v)] = s.bag[i]; s.bag[i] = null; }
      }
      const item = s.gear[slot];
      s.gear[slot] = null;
      own(item);
    }
    say(k === "pack" ? "Спасибо! Теперь унесу вдвое больше." : "Спасибо. Взял: " + title(k) + ".");
  }
  // Gives back what he wears or holds. True when it lies in his bag, ready to hand over.
  function takeOff(k) {
    if (have(k)) return true;
    if (me.weapon?.k === k && !me.weapon.crude) {
      if (put(me.bag, cells(me), k, 1, me.weapon.w, me.weapon.m)) return false;
      me.weapon = null;
      grip();
      return true;
    }
    const slot = Object.keys(me.gear).find((i) => me.gear[i]?.k === k);
    if (!slot) return false;
    const item = me.gear[slot], full = me.bag.filter(Boolean).length + 1 > BAG;
    if (full) return false;
    me.gear[slot] = null;
    if (slot === "back") me.bag.splice(0, me.bag.length, ...Array.from({ length: BAG }, (_, i) => me.bag.filter(Boolean)[i] || null));
    put(me.bag, cells(me), item.k, 1, item.w, item.m);
    dress();
    return true;
  }
  const wears = (k) => (me.weapon?.k === k && !me.weapon.crude) || Object.values(me.gear).some((o) => o?.k === k);
  const drop1 = (why) => { job = null; if (why) say(why); };
  // One moment of work on the goal. Walks, gathers, asks, makes and brings.
  function toil(dt) {
    const j = job, k = j.what, idle = () => { if (near(b) > 2.4) go(s, 1.6, 4, dt); else look(s, dt); };
    if (j.take) {
      const o = j.take === "hero" ? s : j.take.o;
      if (!j.asked && !go(o, o === s ? 1.2 : Math.max(o.hw || 0, o.hd || 0, o.r || 0) + 0.8, 4.6, dt) && b.still < 1.5) return;
      if (o === s) look(s, dt);
      if (!j.asked && !offer) j.asked = ask("take", "Можно взять себе: " + title(k) + "?", () => { job = null; pass(k, j.take); }, () => { job = null; say("Хорошо, не беру."); }, 0);
      return;
    }
    if (j.done && j.self) {
      const o = me.bag.find((v) => v?.k === k);
      job = null;
      if (!o) return;
      const item = { ...o, n: Math.min(o.n, j.done) };
      spendFrom(me.bag, k, item.n);
      own(item);
      return say("Готово. Взял себе: " + title(k) + ".");
    }
    if (j.done) {
      if (!go(s, 1.3, 4.7, dt)) { if (b.still > 2) join(); return; }
      const n = Math.min(j.done, have(k)), o = me.bag.find((v) => v?.k === k);
      job = null;
      if (!o) return;
      const left = put(s.bag, slotCount(s), k, n, o.w, o.m), gave = n - left;
      spendFrom(me.bag, k, gave);
      if (left) return say("Рюкзак полон. Освободи место, отдам: " + title(k) + ".");
      if (ITEMS[k].slot === "weapon") cool["ask:arm"] = clock + 300;
      g.float(s, "+" + gave + " " + ITEMS[k].name);
      g.play("pick");
      g.event("get:" + k, gave);
      g.changed();
      g.save();
      return say("Готово. Держи: " + title(k) + ".");
    }
    if (j.fetch) {
      const o = stashes().find((v) => sumOf(v.list, k))?.o;
      if (!o) return drop1("Этого там уже нет.");
      if (!go(o, Math.max(o.hw || 0, o.hd || 0, o.r || 0) + 0.8, 4.7, dt) && b.still < 1.5) return;
      const n = Math.min(inBoxes(k), ITEMS[k].slot ? 1 : 5);
      return rest(0.8, () => {
        for (const list of boxes()) {
          const v = list.find((q) => q?.k === k);
          if (!v) continue;
          const cut = Math.min(n, v.n), left = put(me.bag, cells(me), k, cut, v.w, v.m);
          spendFrom(list, k, cut - left);
          j.done = cut - left;
          break;
        }
        g.changed();
        if (!j.done) drop1("Не могу взять, у меня сумка полна.");
      });
    }
    if (j.find && have(k)) return void (j.done = have(k));
    const lack = j.find ? { [k]: 1 } : lackOf(j), parts = Object.keys(lack);
    if (!parts.length) {
      if (j.build) return drop1("Материалы собраны: " + title(k) + ". Держи и ставь, где удобно.");
      const r = recipe(k), at = r.at ? station(r.at) : null;
      if (r.at && !at) return drop1("Детали есть, а доделать нужно " + AT[r.at] + ".");
      if (at && !go(at, Math.max(at.hw || 0, at.hd || 0, at.r || 0) + 0.9, 4.5, dt) && b.still < 1.5) return;
      return rest(r.at ? 2.4 : 1.8, () => {
        if (Object.keys(lackOf(j)).length) return;
        const before = me.bag.map((v) => v && { ...v }), n = r.n || 1;
        consume(r.cost, me.bag);
        const fresh = make(k, n);
        if (put(me.bag, cells(me), k, n, fresh.w)) { me.bag.splice(0, me.bag.length, ...before); return drop1("Сумка полна, некуда положить."); }
        g.play(k === "roast" ? "fire" : "craft", 0.8);
        g.event(k === "roast" ? "roast" : "craft:" + k, n);
        j.done = n;
        g.save();
      });
    }
    // Only what does not lie around is worth a question about the stores.
    const hard = parts.filter((p) => !source(p)), yours = j.build || j.no ? [] : hard.filter((p) => count(s, p));
    if (yours.length && !offer) {
      const want = Object.fromEntries(yours.map((p) => [p, Math.min(lack[p], count(s, p))]));
      ask("store", "Для дела нужно: " + listed(want) + ". Взять " + (s.zone ? "из твоего рюкзака?" : "с твоего склада?"), () => {
        for (const [p, n] of Object.entries(want)) if (take(s, p, n)) { const left = put(me.bag, cells(me), p, n); if (left) put(s.bag, slotCount(s), p, left); }
        g.changed();
        say("Спасибо. Продолжаю.");
      }, () => { j.no = true; say("Хорошо, твоё не трогаю. Поищу сам."); }, 0);
    }
    const easy = parts.map(source).filter(Boolean).sort((p, q) => gap(p, b) - gap(q, b))[0];
    if (easy) {
      if (!go(easy, 0.7, 4.5, dt)) { if (b.still > 2) { easy.lost = clock + 40; b.still = 0; } return; }
      return rest(0.5, () => {
        if (!world().objects.includes(easy)) return;
        const [p, n] = easy.node.gives;
        if (put(me.bag, cells(me), p, n)) return drop1("Моя сумка полна. Забери лишнее, и я продолжу.");
        g.finish(easy);
        g.play("pick", 0.6);
      });
    }
    if (yours.length) return idle();
    const box = j.tries > 0 && lootNear(26)[0];
    if (box) {
      if (!j.told && !j.find) { j.told = true; say("Не хватает: " + listed(lack) + ". Посмотрю в ящиках."); }
      if (!go(box, (box.hw ? Math.max(box.hw, box.hd) : box.r || 0) + 0.8, 4.6, dt)) { if (b.still > 2.5) { box.lost = clock + 30; b.still = 0; } return; }
      return rest(0.9, () => { j.tries--; empty(box); });
    }
    drop1("Не вышло: " + title(k) + ". Не хватает: " + listed(lack) + ". Где берут: " + whereFrom(lack) + ".");
  }
  // Something matters more than the request: he says so, the hero decides.
  function first(o) {
    if (!["need", "gather", "loot", "goto"].includes(o.do) || ["bandage", "med", "food", "water"].includes(o.what)) return false;
    const go2 = () => perform(o), wait = (fn) => () => { fn(); later = o; };
    if (offer) closeOffer();
    if (s.hp < maxHp(s) * 0.45) {
      if (have("bandage") || have("med") || sumOf(s.bag, "bandage") || sumOf(s.bag, "med")) return ask("first", "Ты ранен. Давай сперва перевяжу, потом остальное?", wait(() => perform({ do: "heal" })), go2, 45);
      const j = { what: "bandage" };
      if (Object.keys(lackOf(j)).every(source)) return ask("first", "Ты ранен, а бинтов нет. Сперва сделаю бинт?", () => { begin(j); later = o; say("Делаю бинт. Подожди."); }, go2, 45);
    }
    if (s.water < 15 && have("water")) return ask("first", "Ты сейчас упадёшь от жажды. Сперва попей моей воды?", wait(() => perform({ do: "give", what: "water" })), go2, 45);
    if (s.food < 15 && food()) return ask("first", "Ты еле стоишь от голода. Сперва поешь моей еды?", wait(() => perform({ do: "give", what: "food" })), go2, 45);
    return false;
  }
  // Facts that no courage helps against.
  function impossible(o) {
    if (o.do === "need") return known(o.what) ? null : "Не знаю, что это такое. Объясни иначе?";
    if (o.do === "gather") return !SHORT[o.what] ? "Такое я собирать не умею. Могу ветки, камни, ягоды и траву." : nearestOf((v) => v.node && !v.node.tool && v.node.gives[0] === o.what, 40) ? null : "Рядом этого нет: " + SHORT[o.what] + ".";
    if (o.do === "loot") return lootNear(22).length ? null : (stashes().length ? "Обыскивать тут нечего, это твои ящики. Скажи, какую вещь взять." : "Рядом нечего обыскивать.");
    if (o.do === "goto") return o.at || spotOf(o.what) ? null : "Не вижу здесь такого места.";
    if (o.do === "attack") return pickFoe(o) ? null : "Врагов не вижу.";
    if (o.do === "heal") return s.hp >= maxHp(s) ? "Ты цел и невредим." : have("bandage") || have("med") || sumOf(s.bag, "bandage") || sumOf(s.bag, "med") ? null : "Бинтов нет ни у меня, ни у тебя.";
    if (o.do === "healself") return me.hp > HP * 0.9 ? "Я цел." : have("bandage") || have("med") ? null : "Нечем. Дашь бинт?";
    if (o.do === "take") return o.what ? (ITEMS[o.what] ? null : "Такое я не унесу.") : spareOf(s.bag) >= 0 ? null : "У тебя в рюкзаке нет лишнего оружия.";
    if (o.do === "craft") return me.weapon ? "У меня уже есть оружие: " + nameOf(me.weapon.k) + "." : null;
    if (o.do === "give") { const k = o.what === "food" ? food() : o.what; return k && (have(k) || wears(k)) ? null : "У меня самого этого нет."; }
    return null;
  }
  const pickFoe = (o) => (o.at?.spec ? o.at : null) || foes().filter((f) => hostile(f) && gap(f, s) < 16 && (!o.what || f.kind === o.what)).sort((p, q) => near(p) - near(q))[0] || (o.what ? null : foes().filter((f) => !f.sleep && gap(f, s) < 12).sort((p, q) => near(p) - near(q))[0]) || null;
  const crowd = (o) => {
    const at = o.do === "attack" ? pickFoe(o) : o.do === "goto" ? o.at || spotOf(o.what) : o.do === "loot" ? lootNear(22)[0] : b;
    return at ? foes().filter((f) => hostile(f) && gap(f, at) < 6) : [];
  };
  // Does it. The words are his own when the server has not already chosen them.
  function perform(o, silent) {
    const key = o.do === "need" || o.do === "take" || o.do === "give" || o.do === "none" || o.do === "heal" || o.do === "healself" ? null : o.do;
    if (key && !silent) tell(key);
    if (b.down) return;
    if (["follow", "guard", "wait"].includes(o.do)) job = later = null;
    if (o.do === "need") { const a = pursue(o.what, o.make); if (!(silent && a.plan) && !(offer?.id === "more")) say(a.text); return; }
    if (["follow", "guard", "wait"].includes(o.do)) { task = { k: o.do }; target = null; backUntil = 0; if (o.do !== "wait") resting = null; }
    if (o.do === "back") { backUntil = clock + 9; target = null; task = { k: "follow" }; resting = null; }
    if (o.do === "quiet") { quietUntil = clock + 60; target = null; }
    if (o.do === "attack") { quietUntil = backUntil = 0; target = pickFoe(o); if (target) target.order = clock; }
    if (o.do === "loot") task = { k: "loot", left: 6 };
    if (o.do === "gather") task = { k: "gather", what: o.what, left: 5 };
    if (o.do === "goto") task = { k: "goto", to: o.at || spotOf(o.what), name: o.at?.name || PLACES[o.what] || "место" };
    if (o.do === "craft") task = { k: "arm" };
    if (o.do === "take") { const text = receive(o.what || s.bag[spareOf(s.bag)].k, o.from); if (text && !(silent && job) && offer?.id !== "more") say(text); }
    if (o.do === "heal") { task = { k: "heal", back: "follow" }; if (!silent) say("Сейчас перевяжу."); }
    if (o.do === "healself") { healSelf(); if (!silent) say("Перевяжусь."); }
    if (o.do === "give") {
      const k = o.what === "food" ? food() : o.what;
      if (!takeOff(k)) return say("Сперва разгружусь, иначе вещи не влезут.");
      const thing = me.bag.find((v) => v?.k === k), n = Math.min(me.keep[k] || 1, have(k)), left = put(s.bag, slotCount(s), k, n, thing.w, thing.m);
      if (left === n) return say("У тебя рюкзак полон.");
      spendFrom(me.bag, k, n - left);
      if (me.keep[k]) me.keep[k] = left;
      g.float(s, "+" + (n - left) + " " + ITEMS[k].name);
      g.changed();
      if (!silent) say("Держи.");
    }
  }
  // A refusal always comes with a reason and another way. Asking again persuades him.
  function obey(o) {
    if (b.down) return say("Дай отлежаться...");
    // Not having it is no answer when it can be made or found.
    if (o.do === "give" && o.what && !(o.what === "food" ? food() : have(o.what) || wears(o.what))) o = { ...o, do: "need" };
    if (o.do === "craft" && me.weapon && !me.weapon.crude) o = { ...o, do: "need", what: "spear", make: true };
    const no = impossible(o);
    if (no) return say(no);
    const why = reluctant(me, o.do, crowd(o)), again = refused && refused.do === o.do && clock - refused.at < 25;
    if (why && !(again && me.hp > 14)) {
      refused = { do: o.do, at: clock };
      tell(why);
      cool["ask:deal"] = 0;
      const heal = (have("bandage") || have("med")) && why === "hurt";
      if (heal) ask("deal", line(me, why) + " Сначала перевяжусь?", () => { healSelf(); }, null, 1);
      else if (why === "unarmed") { if (spareOf(s.bag) >= 0) { cool["ask:arm"] = 0; arm(); } else ask("deal", line(me, why) + " Сделаю копьё, потом пойду?", () => { task = { k: "arm" }; }, null, 1); }
      else ask("deal", line(me, why) + " Пойдём вместе, я прикрою?", () => perform({ do: "guard" }), null, 1);
      return;
    }
    refused = null;
    if (first(o)) return;
    if (why) { tell("persuaded"); return perform(o, true); }
    perform(o);
  }

  // ---- Conversation ----
  function heard(text) {
    $("b-said").textContent = text;
    $("b-said").hidden = false;
    clearTimeout(heard.timer);
    heard.timer = setTimeout(() => ($("b-said").hidden = true), 3200);
  }
  function hear(text) {
    text = String(text).trim().slice(0, 300);
    if (!text || !b) return;
    record("me", text);
    heard(text);
    if (offer) { const yn = yesNo(text); if (yn) return answer(yn === "yes"); }
    const o = parse(text), battle = angry(9, s).length > 0;
    if (o && (o.short || (o.urgent && battle) || !brain)) return obey(o);
    if (!brain) return tell("huh");
    think(text, o);
  }
  // What he knows right now, as short facts for the server.
  function scene() {
    const ids = {}, list = [];
    foes().filter((f) => !f.sleep && gap(f, s) < 18).sort((p, q) => near(p) - near(q)).slice(0, 8).forEach((f, i) => { ids["f" + (i + 1)] = f; list.push("f" + (i + 1) + ": " + f.spec.name + ", " + Math.round(near(f)) + " м от игрока, здоровье " + Math.ceil(f.hp) + (f.alert ? ", нападает" : ", не заметил нас")); });
    const seen = {}, things = [];
    for (const o of [...lootable(), ...world().objects.filter((v) => PLACES[v.t] || (v.node && !v.node.tool))].sort((p, q) => near(p) - near(q))) {
      const name = o.name || o.node?.name || PLACES[o.t] || "Ящик";
      if (seen[name] || things.length > 11 || near(o) > 30) continue;
      seen[name] = 1;
      const id = "o" + (things.length + 1);
      ids[id] = { x: o.x, z: o.z, r: o.r, hw: o.hw, hd: o.hd, name: name.toLowerCase() };
      things.push(id + ": " + name + ", " + Math.round(near(o)) + " м");
    }
    const bag = (l) => l.filter(Boolean).map((o) => ITEMS[o.k].name + " " + o.n).join(", ") || "пусто", danger = {};
    for (const k of ["attack", "loot", "goto", "gather", "need"]) { const why = reluctant(me, k, crowd({ do: k, what: k === "goto" ? "ahead" : null })); if (why) danger[k] = { hurt: "я ранен", unarmed: "у меня нет оружия", many: "врагов слишком много" }[why]; }
    const step = current(s)?.tasks.find((t) => progress(s, t) < t.n);
    return { ids, facts: {
      место: ZONES[s.zone].name, задание: step?.text || null, врагов_рядом: list, предметы_рядом: things,
      игрок: { имя: s.look?.name, здоровье: Math.ceil(s.hp), еда: Math.round(s.food), вода: Math.round(s.water), оружие: s.gear.weapon ? ITEMS[s.gear.weapon.k].name : "нет", рюкзак: bag(s.bag), крадётся: g.sneaking() },
      я: { здоровье: Math.ceil(me.hp), сытость: Math.round(me.food), оружие: me.weapon ? (me.weapon.crude ? "самодельное копьё из палки" : ITEMS[me.weapon.k].name) : "нет", сумка: bag(me.bag), надето: bag(Object.values(me.gear)), занят: { follow: "иду рядом", wait: "жду на месте", guard: "прикрываю", loot: "обыскиваю", gather: "собираю", goto: "иду на разведку", arm: "делаю оружие", heal: "лечу игрока" }[task.k], лежу_раненый: b.down },
      опасно: danger, в_ящиках_игрока: s.zone ? undefined : bag(boxes().flat()), делаю_сейчас: job ? title(job.what) : null, рецепты: book(), я_только_что_предложил: offer?.text || null, недавно_отказался: refused && clock - refused.at < 40 ? refused.do : null,
    } };
  }
  async function think(text, fallback) {
    if (thinking) return void (think.next = [text, fallback]);
    thinking = true;
    $("b-speech").textContent = "...";
    $("b-speech").className = "dots";
    bubble = 15;
    const { ids, facts } = scene(), body = b;
    let a = null;
    try {
      a = clean(await brain({ text, name: me.name, kind: me.kind, brave: Math.round(me.brave * 10), chatty: Math.round(me.chatty * 10), facts: JSON.stringify(facts), log: me.log.slice(-9, -1).map((m) => ({ who: m.who, text: m.text.slice(0, 300) })) }));
    } catch { /* The simple orders below still work. */ }
    thinking = false;
    bubble = 0;
    if (b !== body || !b) return;
    const next = think.next;
    think.next = null;
    if (!a || (!a.say && a.do === "none")) { if (fallback) obey(fallback); else if (ready("offline", 20)) say("Связь барахлит. Скажи проще: за мной, прикрой, отходи, жди."); }
    else {
      const o = { do: a.do, what: ids[a.what] ? null : a.what, at: ids[a.what] || null, from: fromOf(text) };
      // Searching for a thing that can be made is still a wish for that thing.
      if (["gather", "loot"].includes(o.do) && known(o.what) && !SHORT[o.what]) o.do = "need";
      if (o.do === "give" && o.what && !(o.what === "food" ? food() : have(o.what) || wears(o.what))) o.do = "need";
      if (o.at?.spec && o.do !== "attack") o.at = null;
      if (o.do === "goto" && !o.at && !PLACES[o.what]) o.what = "ahead";
      if (o.do === "attack" && !["walker", "runner", "heavy", "boss", "wolf"].includes(o.what)) o.what = null;
      const no = o.do !== "none" && !b.down ? impossible(o) : null;
      if (no) say(no);
      else {
        say(a.say || line(me, "follow"));
        if (a.refuse) refused = { do: fallback?.do || "attack", at: clock };
        if (o.do !== "none") { refused = null; closeOffer(); if (!first(o)) perform(o, true); }
      }
      g.save();
    }
    if (next) think(...next);
  }

  // ---- What he notices himself ----
  function notice() {
    const danger = angry(9, s), battle = danger.length > 0;
    const low = s.hp < maxHp(s) * 0.45;
    if (low && !seenLow) seenLow = clock;
    if (!low) seenLow = false;
    if (low && !battle && task.k !== "heal" && clock - seenLow > 1.5) {
      const mine = have("bandage") || have("med"), yours = sumOf(s.bag, "bandage") || sumOf(s.bag, "med");
      if (mine || yours) return ask("heal", "У тебя " + Math.ceil(s.hp) + " здоровья. Перевязать" + (mine ? "? Бинт мой." : " твоим бинтом?"), () => obey({ do: "heal" }), null, 40);
      if (lootNear(20).length) return ask("search", "Бинтов нет. Поискать вокруг?", () => obey({ do: "loot" }), null, 90);
    }
    if (job && !battle) return;
    if (!me.weapon && !lesson() && (battle || s.zone || s.step >= 6)) arm(battle);
    if (battle) {
      // Nobody searches crates in the middle of a fight.
      if (offer && ["loot", "crowd", "search", "feed", "drink", "hungry"].includes(offer.id)) closeOffer();
      return;
    }
    if (me.hp < 60 && !resting && !have("bandage") && !have("med") && sumOf(s.bag, "bandage") > 1) ask("bandage", "Я ранен, а бинтов нет. Дашь один?", () => { if (spend("bandage", s.bag)) { put(me.bag, cells(me), "bandage", 1); g.changed(); healSelf(); say("Спасибо."); } }, () => say("Ладно, потерплю."), 150);
    if (me.food < 22 && !food()) { const k = FOOD.find((v) => sumOf(s.bag, v)); if (k) ask("hungry", "Есть хочется. Поделишься: " + nameOf(k) + "?", () => { if (spend(k, s.bag)) { me.food = Math.min(100, me.food + ITEMS[k].food * 1.6); g.play("eat", 0.6); g.changed(); say("Вот теперь живём."); } }, () => say("Понял. Поищу сам."), 200); }
    if (s.food < 25 && food()) { const k = food(); ask("feed", "Ты давно не ел. Держи: " + nameOf(k) + "?", () => obey({ do: "give", what: "food" }), null, 120); }
    if (s.water < 25 && have("water")) ask("drink", "Тебе надо попить. Отдать мою воду?", () => obey({ do: "give", what: "water" }), null, 120);
    const pack = foes().filter((f) => hostile(f) && !f.alert && near(f) < 12);
    if (pack.length > 2 && clock > quietUntil && !lesson()) {
      const bold = me.brave > 0.55 && threat(pack) < 6 && me.weapon;
      ask("crowd", "Впереди " + enemies(pack.length) + ", нас не видят. " + (bold ? "Ударить первым?" : "Обойдём тихо?"), () => (bold ? obey({ do: "attack" }) : perform({ do: "quiet" })), () => say(bold ? "Как скажешь, жду." : "Тогда держимся вместе."), 100);
    }
    if (task.k === "follow" && s.step >= 6 && clock > quietUntil) {
      const n = lootNear(9).filter((o) => near(o) > 1.8).length;
      if (n && s.bag.slice(0, slotCount(s)).some((o) => !o)) ask("loot", n > 1 ? "Рядом есть что обыскать. Собрать для тебя?" : "Там могут быть вещи. Проверить?", () => obey({ do: "loot" }), null, 100 - me.chatty * 40);
    }
    remark("idle", 0.02);
  }
  function report(at, name) {
    const f = foes().filter((v) => hostile(v) && gap(v, at) < 9), l = lootable().filter((o) => gap(o, at) < 8).length;
    say((name === "вперёд" ? "Разведал. " : "Я у места: " + name + ". ") + (f.length ? "Рядом " + enemies(f.length) + (f.some((v) => v.kind === "heavy" || v.kind === "boss") ? ", есть крупный" : "") + ". " : "Врагов нет. ") + (l ? "Есть что обыскать." : ""));
  }
  function work(dt) {
    const speed = g.sneaking() && task.k !== "goto" ? 2.1 : near(b) > 4 || !["follow", "guard"].includes(task.k) ? 4.7 : 3.6;
    if (task.k === "arm") return armStep(dt);
    if (task.k === "heal") {
      if (!go(s, 1.1, 4.8, dt)) return;
      look(s, dt);
      return rest(1.1, () => {
        const list = have("bandage") || have("med") ? me.bag : s.bag, k = sumOf(list, "bandage") ? "bandage" : "med";
        task = { k: "follow" };
        if (near(b) > 2.2) return say("Стой на месте, а то не перевяжу!");
        if (!spend(k, list)) return;
        s.hp = Math.min(maxHp(s), s.hp + ITEMS[k].hp);
        g.play("bandage");
        g.float(s, "+" + ITEMS[k].hp, "good");
        g.changed();
      });
    }
    if (task.k === "loot" || task.k === "gather") {
      const o = task.o && (task.o.t === "corpse" ? !task.o.empty : world().objects.includes(task.o)) ? task.o : (task.o = task.left-- > 0 ? (task.k === "loot" ? lootNear(22)[0] : nearestOf((v) => v.node && !v.node.tool && v.node.gives[0] === task.what, 16) || nearestOf((v) => v.node && !v.node.tool && v.node.gives[0] === task.what, 40)) : null);
      if (!o) { task = { k: "follow" }; return; }
      if (!go(o, task.k === "gather" ? 0.65 : (o.hw ? Math.max(o.hw, o.hd) : (o.r || 0)) + 0.8, speed, dt)) { if (b.still > 2.5) { o.lost = clock + 30; task.o = null; b.still = 0; } return; }
      const t = task;
      return rest(t.k === "gather" ? 0.5 : 0.9, () => {
        t.o = null;
        if (t.k === "loot") { if (!empty(o)) task = { k: "follow" }; return; }
        if (!world().objects.includes(o)) return;
        const [k, n] = o.node.gives;
        if (put(me.bag, cells(me), k, n)) task = { k: "follow" };
        g.finish(o);
        g.play("pick", 0.6);
      });
    }
    if (task.k === "goto") {
      const o = task.to, stop = (o.hw ? Math.max(o.hw, o.hd) : o.r || 0) + 0.9;
      // Walls or water in between: as near as he gets is near enough.
      if (!go(o, stop, 4.4, dt) && b.still < 1.2) return;
      const { name } = task;
      b.still = 0;
      report(b, name);
      return rest(1.6, () => (task = { k: "follow" }));
    }
    if (task.k === "wait") return void (near(b) < 6 && look(s, dt));
    if (task.k === "follow" && clock > backUntil) {
      if (job) return toil(dt);
      if (later) { const o = later; later = null; return perform(o); }
    }
    if (betterSpear(dt)) return;
    const stop = b.move > 0.2 ? 1.5 : 2.2;
    if (near(b) > stop) {
      go(s, 1.3, clock < backUntil ? 4.9 : speed, dt);
      if (b.still > 2 || near(b) > 20) join();
    } else if (near(b) < 0.75) {
      const a = Math.atan2(b.x - s.x, b.z - s.z);
      g.slide(b, Math.sin(a) * dt * 1.6, Math.cos(a) * dt * 1.6, 0.24, "hero");
    }
  }
  let noticeAt = 0;
  function update(dt) {
    clock += dt;
    if (!me.met) { if (s.look && clock > 0.6) settings(); return; }
    if (!b) return;
    b.idle += dt;
    b.wait -= dt;
    b.going = 0;
    if (offer && (offer.t -= dt) <= 0) { const o = offer; closeOffer(); if (["arm", "store", "first", "more", "take"].includes(o.id)) o.no(); }
    me.food = Math.max(0, me.food - dt / 16);
    if (b.down) {
      b.safe = angry(7).length && near(b) < 25 ? 0 : b.safe + dt;
      if (b.safe > 5) { b.down = false; me.hp = 40; tell("up"); task = { k: "follow" }; }
    } else {
      const close = angry(6), f = choose(), weak = me.hp < 45 - me.brave * 30 && close.length > 0 && !target;
      if (me.hp < HP && !close.length && me.food > 15) me.hp = Math.min(HP, me.hp + dt * 0.5);
      // Whoever walks past a zombie on his own is noticed like anybody else.
      if (near(b) > 4 || !g.sneaking()) for (const v of foes()) if (hostile(v) && !v.alert && gap(v, b) < v.spec.sight * (clock < quietUntil || g.sneaking() ? 0.3 : 0.55) && !world().between(v, b)) v.alert = true;
      if (b.act > 0) swing(dt);
      else if (resting) {
        if (close.some((v) => gap(v, b) < 2.4)) resting = null;
        else if ((resting.t -= dt) <= 0) { const { done } = resting; resting = null; done(); }
      } else if (weak && close.some((v) => gap(v, b) < 3.5)) {
        // Badly hurt: get behind the hero, bandage there.
        if (ready("weak", 40)) tell("hurt");
        const v = close[0], a = Math.atan2(s.x - v.x, s.z - v.z);
        go({ x: s.x + Math.sin(a) * 2.6, z: s.z + Math.cos(a) * 2.6 }, 0.4, 4.6, dt);
      } else if (me.hp < 70 && (weak || !close.length) && (have("bandage") || have("med"))) healSelf();
      else if (f) fight(f, dt);
      else if (me.food < 40 && food() && !close.length) { const k = food(); rest(1.4, () => { if (spend(k)) { me.food = Math.min(100, me.food + ITEMS[k].food * 1.6); g.play("eat", 0.5); } }); }
      else work(dt);
      if (!angry(5).length) handOver();
      if ((noticeAt -= dt) < 0) { noticeAt = 0.5; notice(); }
    }
    b.lie = clamp(b.lie + (b.down ? dt : -dt) * 2);
    b.move += ((b.going ? Math.min(1, b.going / 4) : 0) - b.move) * Math.min(1, dt * 10);
    b.crouch = (b.crouch || 0) + ((resting ? 0.75 : g.sneaking() && near(b) < 6 ? 1 : 0) - (b.crouch || 0)) * Math.min(1, dt * 9);
    g.pose(b.rig, { phase: b.phase, move: b.move, idle: b.idle, crouch: b.down ? 0 : b.crouch, act: b.act, chop: !!me.weapon });
    b.g.position.set(b.x, b.lie * 0.17 + world().floor(b.x, b.z), b.z);
    b.g.rotation.set(-b.lie * 1.5, b.dir, 0, "YXZ");
  }
  function animate(dt) {
    if (!me.met) return;
    const card = $("b-me");
    set(card.children[0], "textContent", me.on ? me.name : me.name + ": позвать");
    set(card.children[1], "textContent", me.on ? String(Math.ceil(me.hp)) : "");
    const wide = (me.on ? me.hp : 0) + "%", bar = card.querySelector("i i");
    if (bar.style.width !== wide) bar.style.width = wide;
    card.classList.toggle("low", me.on && me.hp < 30);
    if (offer) $("b-offer").querySelector("i").style.width = (100 * offer.t) / 14 + "%";
    const box = $("b-speech");
    bubble -= dt;
    box.hidden = !b || bubble <= 0;
    if (box.hidden) return;
    // Out of sight he is still heard: the words wait at the edge of the screen.
    const [x, y] = g.screen(b.x, b.down ? 0.9 : 2.25, b.z), w = box.offsetWidth / 2 + 10, h = box.offsetHeight + 10;
    box.style.transform = "translate(" + clamp(x, w, innerWidth - w) + "px," + clamp(y, h + innerHeight * 0.15, innerHeight * 0.86) + "px) translate(-50%,-100%)";
  }

  return {
    load, join, update, animate, hurt, settings, hear,
    get body() { return b; },
    // Enemies may go for him while he stands.
    get prey() { return b && !b.down ? b : null; },
    arrived() { quietUntil = 0; target = null; task = { k: "follow" }; if (s.zone) remark("zone", 1.6); },
    connect(v) { brain = v.think || null; voice = v.voice || (v.hear ? createEar({
      clip: (blob) => { v.hear(blob).then((text) => hear(text), () => { /* Noise or no signal. */ }); },
      talking: (on) => $("b-mic").classList.toggle("hot", on),
    }) : null); if (v.voice) Object.assign(v.voice, { onText: hear, onEnd: stopMic }); },
    key(code) {
      if (!me.met) return false;
      if (code === "KeyT") { showTalk(true); return true; }
      if (code === "KeyV") { toggleMic(); return true; }
      if (offer && (code === "KeyY" || code === "KeyN")) { answer(code === "KeyY"); return true; }
      return false;
    },
    // For tests.
    get state() { return { me, task, thinking, offer, target, resting, refused, listening, quiet: clock < quietUntil }; }, obey, ask, scene, answer,
  };
}
