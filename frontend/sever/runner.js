// The run itself: keeps the clock, reads fingers and keys and shows what the rules in roads.js say.
import { createFog } from "./fog.js";
import { RUN, canShoot, foesOf, finishRun, left, startRun, stepRun, total } from "./roads.js";
import { glyph } from "./icons.js";
import { play } from "./sound.js";
import { num } from "./guns.js";

// Half of the screen is a direction. A narrow strip in the middle means straight on.
export const sideOf = (x, w) => { const u = x / w - 0.5; return Math.abs(u) < 0.03 ? 0 : Math.sign(u); };

// hp, max, armor, rise, quick: the hero as he is. retry: he may start again at once, for trying a road.
// balm: what heals him, { art, hp, left() }. gun: its key or null, shots(): how often it still fires, few: below that
// the number turns red, aim, rate and calm: see startRun, sound: how it fires. onShot and onStab take a shot and the
// knife away, keep() writes the progress down and tells whether that worked, onEnd(done, how, result) is called once.
export function createRunner({ R, s, road, back = false, gun = null, art = "", sound = "shot", quiet = false, shots = () => 0, few = 0, aim = null, rate = 0, calm = 0, knife = false, balm = null, hp = 100, max = 100, armor = 0, rise = false, quick = 1, retry = false, names, seed = Date.now() % 1e9, mild = false, steady = false, keep = () => true, onShot, onStab, onHeal, onHurt, onLost, onEnd }) {
  const view = createFog({ road, back, gun, quiet, mild, steady }), run = startRun(s, road, back, seed, { knife, hp, max, armor, rise, quick, aim, rate, calm }), box = document.createElement("div"), fingers = new Map(), keys = new Set();
  view.meet(run);
  // Everything is prepared before the first step, so nothing jerks when somebody comes out of the fog.
  R.compile(view.scene, view.cam);
  let acc = 0, wantShot = null, wantStab = false, wantHeal = false, paused = false, over = false, closed = false, walked = 0, dry = false, tipUntil = 4.5, note = "", noteUntil = 0;
  const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const marks = (back ? [...road.groups].reverse() : road.groups).map((g) => ({ g, m: back ? road.length - g.at : g.at }));
  box.id = "run";
  box.innerHTML = '<div class="haze"></div><div class="life"><b></b><i class="line"><i></i></i><em></em></div><div class="way"><b></b><div class="line"><i></i>' + marks.map((k) => '<u style="left:' + (100 * k.m) / road.length + '%"></u>').join("") + '</div></div><button class="hold" data-run="pause" aria-label="Пауза">' + glyph("pause") + '</button><div class="arrow l">' + glyph("prev") + '</div><div class="arrow r">' + glyph("next") + '</div><button class="fire" data-run="fire" aria-label="Выстрел" hidden>' + (art || glyph("bullet")) + '<b></b></button><button class="balm" data-run="heal" aria-label="Лечиться" hidden>' + (balm?.art || "") + '<b></b></button><div class="kit"><span class="blade">' + glyph("knife") + '</span></div><p class="tip" role="status"></p><div class="grip" hidden><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle class="v" cx="50" cy="50" r="46"/></svg>' + glyph("knife") + '<b>Бейте ножом!</b></div><div class="slip" hidden></div>';
  document.body.append(box);
  const $ = (q) => box.querySelector(q), dots = [...box.querySelectorAll(".way u")];
  const say = (t, sec = 2) => { note = t; noteUntil = run.t + sec; };
  const armed = () => (gun ? shots() : 0);
  // The word flies up where the bullet went past.
  function miss(f) { const el = document.createElement("span"), [x, y] = view.spot(f, innerWidth, innerHeight); el.className = "miss"; el.textContent = "Мимо"; el.style.left = x + "px"; el.style.top = Math.max(60, y) + "px"; box.append(el); setTimeout(() => el.remove(), 900); }

  // ---------- fingers and keys ----------
  // The browser makes a click only of a tap with a single finger. So a touch counts at once, and the click behind it
  // is left out. A card that has only just come up does not take a finger that was already on its way.
  let touched = -1e9, shown = -1e9;
  const press = (b) => { if (!["fire", "heal"].includes(b.dataset.run)) play("click"); act(b.dataset.run); };
  // The nearest one who can be hit. Nobody can aim at a small figure while he runs, so everything but a tap on a zombie goes for him.
  const target = () => run.foes.filter((f) => canShoot(run, f)).sort((a, b) => a.z - b.z)[0];
  // Second fingers that have fired. One that stays on the screen takes over the wheel. A finger that stays on the button
  // goes on firing, whoever was missed gets the next one as soon as the gun is ready.
  const late = new Map();
  let trigger = null;
  function down(e) {
    const b = e.target.closest("[data-run]");
    if (b) {
      if (e.pointerType === "mouse") return;
      e.preventDefault();
      touched = performance.now();
      if (touched - shown > 300) press(b);
      if (b.dataset.run === "fire") trigger = e.pointerId;
      return;
    }
    e.preventDefault();
    if (paused || over) return;
    if (run.held) { wantStab = true; return; }
    const f = armed() > 0 ? view.pick(e.clientX, e.clientY, run, innerWidth, innerHeight) : null;
    // A finger that fired does not steer, and one that steers does not fire.
    if (f) { wantShot = f.id; return; }
    const side = sideOf(e.clientX, innerWidth), near = fingers.size && gun ? target() : null;
    // One finger steers, the other one shoots, wherever it lands.
    // With a broken gun as well: his thumb goes on tapping, and that must not turn the hero.
    if (near) { if (armed() > 0) wantShot = near.id; else play("empty"); late.set(e.pointerId, { side, at: performance.now() }); return; }
    fingers.set(e.pointerId, side);
  }
  const slide = (e) => { const side = sideOf(e.clientX, innerWidth); if (fingers.has(e.pointerId)) fingers.set(e.pointerId, side); else if (late.has(e.pointerId)) late.get(e.pointerId).side = side; };
  const up = (e) => { fingers.delete(e.pointerId); late.delete(e.pointerId); if (trigger === e.pointerId) trigger = null; };
  const letGo = () => { fingers.clear(); late.clear(); keys.clear(); trigger = null; wantShot = null; wantStab = wantHeal = false; };
  function key(e) {
    const on = e.type === "keydown";
    if (e.code === "Space") { if (on && !paused && !over) keys.add("Space"); else keys.delete("Space"); }
    if (["KeyA", "ArrowLeft", "KeyD", "ArrowRight"].includes(e.code)) { if (on && !paused) keys.add(e.code); else keys.delete(e.code); }
    else if (on && !e.repeat && ["Space", "KeyF", "KeyE"].includes(e.code)) { if (run.held) wantStab = true; else if (e.code === "Space") { if ($(".slip").hidden) act("fire"); else $(".slip button:focus")?.click(); } }
    else if (on && !e.repeat && e.code === "KeyH") act("heal");
    else if (on && !e.repeat && e.code === "Escape") { if (!over) pause(!paused); }
    // The game behind the run hears nothing.
    else return e.stopImmediatePropagation();
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  const lost = () => { letGo(); if (!over) pause(true); };
  const hide = () => document.hidden && lost();
  const click = (e) => { const b = e.target.closest("[data-run]"); if (b && performance.now() - touched > 800) press(b); };
  function act(k) {
    if (k === "fire") {
      if (paused || over || !gun) return;
      if (run.held) wantStab = true;
      else if (!armed()) play("empty");
      else if (target()) wantShot = target().id;
      else say("Цель ещё далеко", 1);
    } else if (k === "heal") {
      if (paused || over || !balm?.left()) return;
      if (run.held) wantStab = true;
      else if (run.hp >= run.max) say("Здоровье полное", 1);
      else wantHeal = true;
    } else if (k === "pause") pause(true);
    else if (k === "on") pause(false);
    else if (k === "quit") end(false, "quit");
    else if (k === "again") end(false, "again");
    else if (k === "keep") finish();
    else if (k === "next") end(run.state === "done");
  }
  box.addEventListener("pointerdown", down);
  box.addEventListener("pointermove", slide);
  box.addEventListener("pointerup", up);
  box.addEventListener("pointercancel", up);
  box.addEventListener("click", click);
  window.addEventListener("keydown", key, true);
  window.addEventListener("keyup", key, true);
  window.addEventListener("blur", lost);
  document.addEventListener("visibilitychange", hide);
  // Upright the game rests, and afterwards he says when it goes on.
  const fit = () => { if (innerWidth <= innerHeight) lost(); view.size(innerWidth, innerHeight); };
  window.addEventListener("resize", fit);
  fit();

  // ---------- what happens ----------
  function pause(on) {
    if (over) return;
    paused = on;
    letGo();
    card(on ? "<h1>Пауза</h1><p>" + names.to + ": ещё " + num(Math.ceil(road.length - run.m), "метр", "метра", "метров") + '.</p><footer><button data-run="on" class="gold">Продолжить</button><button data-run="quit">Вернуться</button></footer>' : null);
  }
  function card(html) { const c = $(".slip"); if (html && c.hidden) shown = performance.now(); c.hidden = !html; c.innerHTML = html || ""; c.querySelector("button")?.focus({ preventScroll: true }); }
  function event(e) {
    const f = run.foes.find((o) => o.id === e.id), pan = e.side * 0.75;
    if (e.t === "seen" && f.group === "hay") play("rustle", 1, undefined, f.side * 0.85);
    if (e.t === "seen") play("groan", f.group === "hay" ? 0.6 : 0.9, undefined, f.from === "right" || f.from === "left" ? f.side * 0.85 : pan * 0.6);
    else if (e.t === "grab") play("attack", 0.85, undefined, pan * 0.6);
    else if (e.t === "shot" || e.t === "miss") {
      const hit = e.t === "shot";
      onShot?.();
      view.shot(run, f, hit);
      play(sound);
      setTimeout(() => play(hit ? "die" : "miss", 1, undefined, pan * 0.5), hit ? 90 : 50);
      if (!hit) miss(f);
      if (!armed()) { dry = true; view.disarm(); setTimeout(() => play("snap"), 160); say(names.broke + ". Уклоняйтесь", 2.6); }
    }
    else if (e.t === "heal") { onHeal?.(run.hp); play("bandage"); }
    else if (e.t === "rise") { onHurt?.(run.hp, true); play("level"); say("Ещё не конец: вы поднялись на ноги"); }
    else if (e.t === "held") { letGo(); view.hurt(); play("attack", 1); }
    else if (e.t === "stab") { view.stab(); onStab?.(); play("hit"); play("die"); say("Нож сломался, зато вы живы"); }
    else if (e.t === "hurt") { onHurt?.(run.hp); view.hurt(); play("hurt"); $(".life em").textContent = "−" + e.n; box.classList.remove("bite"); void box.offsetWidth; box.classList.add("bite"); }
    else if (e.t === "lost") {
      over = true;
      play("death");
      onLost?.();
      card("<h1>Вас повалили</h1><p>До цели оставалось " + num(Math.ceil(road.length - run.m), "метр", "метра", "метров") + ". " + (retry ? "" : "Вы еле доползли назад, здоровья почти не осталось. Подлечитесь и попробуйте снова. ") + "Зомби этого забега остались в тумане.</p>" + '<footer>' + (retry ? '<button data-run="again" class="gold">Ещё раз</button><button data-run="quit">Вернуться</button>' : '<button data-run="quit" class="gold">Вернуться</button>') + "</footer>");
    } else if (e.t === "done") finish();
  }
  let result = null;
  function finish() {
    over = true;
    result = finishRun(s, run);
    if (!keep()) return card("<h1>Прогресс не записан</h1><p>Браузер не дал сохранить этот забег. Освободите место или разрешите хранение данных и попробуйте ещё раз.</p>" + '<footer><button data-run="keep" class="gold">Сохранить ещё раз</button><button data-run="next">Продолжить так</button></footer>');
    report();
  }
  function report() {
    const rest = result.left.reduce((a, b) => a + b, 0);
    play(result.freed ? "chapter" : "task");
    const text = result.freed ? "Дорога свободна. " + names.link + " Теперь туда и обратно можно пройти без забега." + (names.opens || "") : result.killed ? "Убито зомби: " + result.killed + ". В тумане " + (rest === 1 ? "остался " : "осталось ") + rest + " из " + total(road) + "." : "В тумане " + (rest === 1 ? "остался 1 зомби." : "осталось " + rest + " зомби.") + (names.advice ? " " + names.advice : "");
    card("<h1>" + names.here + "</h1><p>" + text + '</p><ul class="fields">' + road.groups.map((g, i) => '<li class="' + (result.left[i] ? "" : "ok") + '">' + g.name + "<b>" + (result.left[i] || glyph("check")) + "</b></li>").join("") + '</ul><footer><button data-run="next" class="gold">Дальше</button></footer>');
  }
  function end(done, how) {
    if (closed) return;
    closed = true;
    for (const [n, f] of [["keydown", key], ["keyup", key]]) window.removeEventListener(n, f, true);
    window.removeEventListener("blur", lost);
    window.removeEventListener("resize", fit);
    document.removeEventListener("visibilitychange", hide);
    box.remove();
    view.clear();
    onEnd?.(done, how || "done", result);
  }

  // ---------- the clock ----------
  function steer() {
    let d = 0;
    for (const [id, o] of late) if (performance.now() - o.at > 180) { late.delete(id); fingers.set(id, o.side); }
    for (const v of fingers.values()) d = v;
    return d || (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  }
  function frame(dt) {
    if (closed) return;
    if (!paused && !over) {
      acc = Math.min(acc + dt, 0.12);
      let stepped = false;
      if ((trigger !== null || keys.has("Space")) && !run.held && run.wait <= 0 && armed()) wantShot = target()?.id || wantShot;
      while (acc >= RUN.step && run.state === "run") {
        stepped = true;
        acc -= RUN.step;
        const at = run.m, events = stepRun(run, { dir: steer(), shoot: wantShot, armed: armed(), stab: wantStab, heal: wantHeal && balm?.left() ? balm.hp : 0 });
        if (wantShot && events.some((e) => e.t === "shot" || e.t === "miss")) wantShot = null;
        wantStab = wantHeal = false;
        walked += run.m - at;
        if (walked > 1.8) { walked -= 1.8; play("step", 0.8, 0); }
        events.forEach(event);
      }
      // A tap that came too early is not kept for later, unless the gun is ready in a moment. On a fast screen some
      // pictures have no step at all.
      if (stepped && !(run.wait > 0 && run.wait < 0.3)) wantShot = null;
    }
    if (closed) return;
    view.move(run, paused ? 0 : dt);
    R.setClearColor(view.scene.fog.color, 1);
    R.render(view.scene, view.cam);
    hud();
  }
  const set = (el, k, v) => { if (el[k] !== v) el[k] = v; };
  function hud() {
    const n = armed(), p = run.m / road.length;
    const life = $(".life"), part = run.hp / run.max;
    set(life.firstChild, "textContent", String(run.hp));
    life.querySelector("i i").style.width = 100 * part + "%";
    life.dataset.k = part <= 0.35 ? "low" : part <= 0.65 ? "mid" : "";
    set($(".way b"), "textContent", Math.ceil(road.length - run.m) + " м");
    $(".way .line i").style.width = (p * 100).toFixed(1) + "%";
    // Red is only where somebody still waits.
    dots.forEach((d, i) => d.classList.toggle("off", marks[i].m < run.m || !run.foes.some((f) => f.group === marks[i].g.id && f.state !== "down")));
    const fire = $(".fire");
    fire.hidden = !gun || over;
    // The button lights up while somebody is near enough.
    if (gun) { set($(".fire b"), "textContent", String(n)); fire.classList.toggle("empty", !n); fire.classList.toggle("few", n < few); fire.classList.toggle("on", !!n && !run.held && run.wait <= 0 && !!target()); }
    const cure = $(".balm"), rest = balm?.left() || 0;
    cure.hidden = !rest || over;
    if (rest) { set($(".balm b"), "textContent", rest > 1 ? String(rest) : ""); cure.classList.toggle("on", run.max - run.hp >= Math.min(balm.hp, run.max / 2) && !run.held); }
    $(".blade").hidden = !run.knife || !!run.held;
    const tip = run.t < noteUntil ? note : run.t < tipUntil && !run.held ? (gun && n && !dry ? (mouse ? "A и D: уклониться, пробел: выстрел" : "Один палец уклоняется, второй стреляет в ближайшего") : mouse ? "A и D или стрелки, чтобы уклониться" : "Держите палец слева или справа, чтобы уклониться") : "";
    set($(".tip"), "textContent", tip);
    // Somebody close who is out of the picture and can still reach him.
    let l = false, r = false;
    for (const f of run.foes) {
      if ((f.state !== "seen" && f.state !== "grab") || f.hit || f.z <= run.m || f.z - run.m >= RUN.range) continue;
      // Where he will stand when they meet: who is already reaching out keeps his spot.
      const q = view.side(f), t = (f.z - run.m) / RUN.speed, x = f.x + Math.max(-RUN.walk * t, Math.min(RUN.walk * t, (f.state === "grab" ? f.aim : run.x) - f.x));
      if (Math.abs(q) > 0.97 && Math.abs(x - run.x) < RUN.touch * 1.28 + RUN.strafe * (t - 0.05)) { if (q < 0) l = true; else r = true; }
    }
    $(".arrow.l").classList.toggle("on", l);
    $(".arrow.r").classList.toggle("on", r);
    $(".grip").hidden = !run.held;
    if (run.held) $(".grip .v").style.strokeDashoffset = String(289 * (run.held.t / RUN.hold));
  }
  return { run, view, frame, act, end, get paused() { return paused; }, get over() { return over; }, foesOf };
}
