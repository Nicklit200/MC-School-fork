// The run itself: keeps the clock, reads fingers and keys and shows what the rules in roads.js say.
import { createFog } from "./fog.js";
import { many, shootable } from "./boarders.js";
import { createBoardGlass } from "./boardglass.js";
import { createGlass } from "./chaseglass.js";
import { BRIEF, createDoing } from "./doing.js";
import { FIRE, RUN, canShoot, feelOf, finishRun, foesOf, left, startRun, stepRun } from "./roads.js";
import { bar, saying, shade } from "./clearing.js";
import { flareSign, glyph } from "./icons.js";
import { play } from "./sound.js";
import { rev } from "./fogsound.js";
import { v8 } from "./roar.js";
import { break8 } from "./ramming.js";
import "./howls.js";
import "./flaresound.js";
import { num } from "./guns.js";
import { ITEMS } from "./data.js";
import { HEARD } from "./gunbeam.js";
import { bare, read } from "./gunmods.js";
import { createLoader, fillOf } from "./magazine.js";
import { fleet } from "./skills.js";
import { room, stand } from "./wayside.js";

// Half of the screen is a direction. A narrow strip in the middle means straight on.
export const sideOf = (x, w) => { const u = x / w - 0.5; return Math.abs(u) < 0.03 ? 0 : Math.sign(u); };

// hp, max, armor, rise, quick: the hero as he is. retry: he may start again at once, for trying a road.
// balm: what heals him, { art, hp, long, left() }, long: so many seconds it takes to put it on. nimble: it does not slow him down. gun: its key with what is on it, see gunmods.js, or null, beam: it has a laser,
// jams: after its last shot it has only jammed, and is not gone.
// shots(): how often it still fires, few: below that the number turns red, aim, rate and calm: see startRun, sound: how it fires. arms(): every gun he has in his hands as it is now, the one in
// front first, each of them with all of that and with of: which one it is. onSwap(): the second one comes to the front, swap: so many seconds until it can fire. packed: what
// would help him lies in his backpack, by its name. knife: how often his knife cuts him free, steel: which one it is. onShot and onStab take a shot and
// one of these away, keep() writes the progress down and tells whether that worked, onEnd(done, how, result) is called once.
// by: "moto" when he rides the motorcycle, "grom" when he sits in the car. hung: what hangs on the motorcycle. car: how that one is, { hp, kit, look }, onDent(hp)
// writes down what it has lost. tour: a short ride over a road that is free, see startRun: no shots, no report at the end, and one
// tap takes him there at once.
export function createRunner({ R, s, road, by = "", car = null, hung = null, tour = false, back = false, gun = null, art = "", sound = "shot", punch = 40, quiet = false, beam = false, jams = false, shots = () => 0, few = 0, aim = null, rate = 0, calm = 0, arms = null, swap = 0.8, onSwap, packed = "", nimble = false, knife = 0, steel = "knife", balm = null, hp = 100, max = 100, armor = 0, rise = false, quick = 1, smooth = 1, retry = false, names, seed = Date.now() % 1e9, mild = false, steady = false, keep = () => true, figure, grade = 0, onShot, onStab, onHeal, onHurt, onLost, onEnd, onDent }) {
  // On the bicycle and on the motorcycle both his hands are on the handlebar: no gun and no bandage there, and no button for them. What he does about those
  // who are after him he does with his thumbs, see chase.js.
  if (by === "bike" || by === "moto") { gun = balm = null; arms = () => []; packed = ""; }
  // What he shoots with right now. All of it changes with the gun.
  const all = arms || (() => (gun ? [one] : []));
  let one = arms ? all()[0] || { gun: null, art: "", quiet: false, punch: 40, rate: 0, calm: 0 } : { gun, art, sound, punch, quiet, beam, jams, few, aim, rate, calm, broke: names?.broke };
  ({ gun = null, art = "", sound = "shot", punch = 40, quiet = false, beam = false, few = 0, aim = null, rate = 0, calm = 0 } = one);
  // What of a shot is heard, and the light of a laser gives him away a little farther.
  const loud = () => (quiet ? 5 : 13) + (beam ? HEARD : 0);
  const feel = feelOf(road, by, car?.kit || hung), wheels = feel !== RUN, engine = !!feel.engine, run = startRun(s, road, back, seed, { by, knife, hp, max, armor, rise, quick, smooth, aim, rate, punch, calm, noisy: loud(), car, kit: hung, tour, first: !!s?.count && !s.count["met:run:scrape"] }), view = createFog({ road, by, back, gun, guns: all().map((o) => o.gun), quiet, mild, steady, car, hung, steel, play, figure, grade, ridden: run.chase ? run.feel : null }), box = document.createElement("div"), fingers = new Map(), keys = new Set();
  run.nimble = nimble;
  // What is in the gun in front belongs to that very gun, and he loads it while he runs, see magazine.js.
  const loads = (run.loads = createLoader()), puts = () => { const o = gun ? one.of || (one.own ??= read(gun)) : null; loads.take(o, o ? fillOf(s || {}, o) : 0); };
  puts();
  view.meet(run);
  // Everything is prepared before the first step, so nothing jerks when somebody comes out of the fog.
  R.compile(view.scene, view.cam);
  view.warm(R);
  // As long as he sits in the car nothing gets hold of him: what is hit is the car, and that is what stands in the corner.
  const seated = () => !!run.feel?.car;
  // Fire: the car has it, and the motorcycle as well when it hangs on it. Nobody pulls at that from the ground.
  const torch = () => (run.wreck || run.off || (car && !seated()) ? null : [run.car, run.trim].find((q) => q?.kit.turbo) || null);
  let dead = false, bitten = 0, acc = 0, wantShot = null, wantStab = false, wantHeal = false, wantBoost = false, paused = false, over = false, closed = false, walked = 0, dry = false, tipUntil = 4.5, note = "", noteUntil = 0, freed = false;
  const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
  // At which landmarks nobody is left.
  const quietAt = left(s, road);
  const marks = (back ? [...road.groups].reverse() : road.groups).map((g) => ({ g, m: back ? road.length - g.at : g.at }));
  box.id = "run";
  box.className = (feel.car ? "driving" : engine ? "riding" : "") + (wheels && !feel.car ? " outer" : "") + (tour ? " tour" : "");
  box.innerHTML = '<div class="haze"></div><div class="life"><b></b><i class="line"><i></i></i><em></em></div><div class="way"><b></b><div class="line"><i></i>' + (tour ? [] : marks).map((k) => '<u style="left:' + (100 * k.m) / road.length + '%"></u>').join("") + '</div></div><button class="hold" data-run="pause" aria-label="Пауза">' + glyph("pause") + '</button>' + (tour ? '<button class="skip" data-run="skip">Сразу на место</button>' : "") + '<div class="arrow l">' + glyph("prev") + '</div><div class="arrow r">' + glyph("next") + '</div><i class="pad l">' + glyph("prev") + '</i><i class="pad r">' + glyph("next") + '</i><button class="fire" data-run="fire" aria-label="Выстрел" hidden>' + (art || glyph("bullet")) + '<b><i></i></b></button><button class="swap" data-run="swap" hidden></button><button class="boost" data-run="boost" aria-label="Форсаж" hidden><svg viewBox="0 0 100 100"><circle class="v" cx="50" cy="50" r="46"/></svg>' + glyph("fire") + '<b>Форсаж</b></button><button class="balm" data-run="heal" aria-label="Лечиться" hidden>' + (balm?.art || "") + '<b></b><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ring" cx="50" cy="50" r="46"/></svg></button><div class="combo" hidden></div><div class="kit"><span class="blade"></span></div><p class="tip" role="status"></p><div class="grip" hidden><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46"/><circle class="v" cx="50" cy="50" r="46"/></svg>' + glyph("knife") + '<b>Бейте!</b></div><div class="slip" hidden></div>';
  document.body.append(box);
  const doing = createDoing(box);
  const $ = (q) => box.querySelector(q), dots = [...box.querySelectorAll(".way u")];
  const say = (t, sec = 2) => { note = t; noteUntil = run.t + sec; };
  const armed = () => (gun ? shots() : 0);
  // Another gun is in front now: his eyes, his ears and the button know it, and it takes him a moment until it can fire.
  function bear(o) {
    one = o;
    ({ gun, art = "", sound = "shot", punch = 40, quiet = false, beam = false, few = 0, aim = null, rate = 0, calm = 0 } = o);
    Object.assign(run, { aim, punch, calm, rate: rate || RUN.rate, noisy: loud(), wait: Math.max(run.wait, swap) });
    run.draws = swap;
    puts();
    view.arm(gun, quiet, swap);
    const b = $(".fire"), t = document.createElement("template");
    t.innerHTML = art || glyph("bullet");
    b.firstElementChild.replaceWith(t.content.firstElementChild);
    b.style.setProperty("--draw", swap + "s");
    b.classList.remove("draws"); void b.offsetWidth; b.classList.add("draws");
    wantShot = null;
    dry = false;
  }
  // A word about somebody new, once.
  const teach = (k, text, sec = 4) => { const c = s?.count; if (!c || c["met:run:" + k]) return false; c["met:run:" + k] = 1; say(text, sec); return true; };
  // On the bicycle and on the motorcycle they come after him: what his thumbs do then is told by chaseglass.js.
  const ride = run.chase ? createGlass({ run, view, box, play, say, teach, engine, onHurt, lose: (n) => lose(n), slowly: (sec) => { if (!steady) slow = Math.max(slow, sec); } }) : null;
  // In the car they jump on to it from the side: boardglass.js.
  const hold = run.board ? createBoardGlass({ run, view, box, play, say, teach, letGo: () => letGo(), dent: (n, little) => dentBy(n, little), row: () => row(), slowly: (sec) => { if (!steady) slow = Math.max(slow, sec); } }) : null;
  // The backpack he has lost stands beside this road, and he is told so before the first step. at: where, { m, x } as they are written down, see
  // wayside.js, look: which one it is, see flare.js, then: he has it.
  let mine = null;
  function stray(at, look, then) {
    mine = { look, then };
    run.pack = stand(run, road, at);
    room(run, run.foes);
    view.stray(run.pack, look);
    R.compile(view.scene, view.cam);
    $(".way .line").insertAdjacentHTML("beforeend", '<s class="flare" style="left:' + (100 * run.pack.m) / road.length + '%">' + flareSign() + "</s>");
  }
  // The word flies up where the bullet went past.
  function miss(f) { const el = document.createElement("span"), [x, y] = view.spot(f, innerWidth, innerHeight); el.className = "miss"; el.textContent = "Мимо"; el.style.left = x + "px"; el.style.top = Math.max(60, y) + "px"; box.append(el); setTimeout(() => el.remove(), 900); }

  // ---------- fingers and keys ----------
  // The browser makes a click only of a tap with a single finger. So a touch counts at once, and the click behind it
  // is left out. A card that has only just come up does not take a finger that was already on its way.
  let touched = -1e9, shown = -1e9;
  const press = (b) => { if (!["fire", "heal", "boost", "swap"].includes(b.dataset.run)) play("click"); act(b.dataset.run); };
  // The nearest one who can be hit. Nobody can aim at a small figure while he runs, so every shot goes for him.
  // Somebody beside the way is no danger: who stands in front of him comes first.
  function target() {
    if (run.board) return shootable(run);
    let best = null, least = 1e9;
    for (const f of run.near) { if (!canShoot(run, f)) continue; const q = f.z - run.m + Math.abs(f.x - run.x) * 0.9; if (q < least && Math.abs(view.side(f)) < 0.96) { least = q; best = f; } }
    return best;
  }
  // Only the button fires: shots are dear, and thumbs lie everywhere. Any other finger steers to its side, and the one that
  // came down last decides. A finger that stays on the button goes on firing as soon as the gun is ready again.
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
    fingers.delete(e.pointerId);
    fingers.set(e.pointerId, sideOf(e.clientX, innerWidth));
    ride?.down(e.pointerId);
  }
  const slide = (e) => { if (fingers.has(e.pointerId)) fingers.set(e.pointerId, sideOf(e.clientX, innerWidth)); };
  const up = (e) => { fingers.delete(e.pointerId); ride?.up(e.pointerId); if (trigger === e.pointerId) trigger = null; };
  // Somebody has got hold of him: no shot from before counts any more. But the thumb that steers is still down, and it steers
  // on as soon as he is free.
  const seized = () => { keys.delete("Space"); trigger = null; wantShot = null; wantStab = wantHeal = false; };
  const letGo = () => { fingers.clear(); keys.clear(); ride?.drop(); trigger = null; wantShot = null; wantStab = wantHeal = false; };
  function key(e) {
    // The card that he is dead is not one of these here, and its button wants to be pressed.
    if (dead) return;
    const on = e.type === "keydown";
    if (e.code === "Space") { if (on && !paused && !over) keys.add("Space"); else keys.delete("Space"); }
    if (ride && on && !e.repeat && !paused && !over) ride.down(e.code);
    if (!on) ride?.up(e.code);
    if (["KeyA", "ArrowLeft", "KeyD", "ArrowRight"].includes(e.code)) { if (on && !paused) keys.add(e.code); else keys.delete(e.code); }
    else if (on && !e.repeat && seated() && ["Space", "KeyF", "KeyE"].includes(e.code)) { if ($(".slip").hidden) act(e.code === "Space" && gun && run.board ? "fire" : "boost"); else $(".slip button:focus")?.click(); }
    else if (on && !e.repeat && ["Space", "KeyF", "KeyE"].includes(e.code)) { if (run.held) wantStab = true; else if (e.code !== "Space" && torch()) act("boost"); else if (e.code === "Space") { if ($(".slip").hidden) act("fire"); else $(".slip button:focus")?.click(); } }
    else if (on && !e.repeat && e.code === "KeyH") act("heal");
    else if (on && !e.repeat && e.code === "KeyG") act("swap");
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
    if (k === "boost") {
      if (paused || over || !torch()) return;
      if (torch().cool) play("empty"); else wantBoost = true;
    } else if (k === "skip") { if (tour && !over) end(true); }
    else if (k === "fire") {
      if (paused || over || !gun || tour || (seated() && !run.board)) return;
      if (run.held) wantStab = true;
      else if (!armed()) play("empty");
      else if (target()) wantShot = target().id;
      else if (!run.board) say("Цель ещё далеко", 1);
    } else if (k === "heal") {
      if (paused || over || !balm?.left() || tour || seated()) return;
      if (run.held) wantStab = true;
      else if (run.cure) return;
      else if (run.hp >= run.max) say("Здоровье полное", 1);
      else wantHeal = true;
    } else if (k === "swap") {
      // The second gun comes to the front. In the middle of a grip his hands are not free for that.
      if (paused || over || tour || run.held || run.cure || !all()[1] || !onSwap?.()) return;
      play("equip");
      bear(all()[0]);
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

  // Is one of them as good as there? Or does he lie on the ground?
  const near = () => !!run.off || run.near.some((f) => f.state !== "down" && f.state !== "past" && !f.hit && f.z - run.m > -3 && f.z - run.m < 6.5 && Math.abs(f.x - run.x) < 3.5 && (f.state === "grab" || ["hunt", "charge", "chase", "reach"].includes(f.do)));
  // ---------- what happens ----------
  function pause(on) {
    if (over) return;
    paused = on;
    letGo();
    // Whoever puts his hands into his lap does not load meanwhile.
    loads.breaks();
    // Whoever turns round is no dead man: he is back where he set out, with all he carries, but whom he has got on this run does not count.
    // Out of a grip nobody turns round, and badly hurt he would not get far either: this is no door out of his death.
    // Two thumbs need a moment until they lie where they lay.
    if (!on && ride) slow = Math.max(slow, 0.9);
    const stuck = retry || tour ? "" : run.held || run.chase?.hang[-1] || run.chase?.hang[1] || many(run) ? "Вас держат, назад не повернуть." : near() ? "Они уже рядом, назад не повернуть." : run.hp <= run.max / 4 ? "Вы ранены, назад не добежать." : "";
    card(on ? "<h1>Пауза</h1><p>" + names.to + ": ещё " + num(Math.ceil(road.length - run.m), "метр", "метра", "метров") + ". " + (retry || tour ? "" : stuck || "Если повернуть назад, рюкзак цел, но убитые не в счёт.") + '</p><footer><button data-run="on" class="gold">Продолжить</button>' + (stuck ? "" : '<button data-run="quit">' + (retry || tour ? "Вернуться" : "Повернуть назад") + "</button>") + "</footer>" : null);
  }
  function card(html) { const c = $(".slip"); if (html && c.hidden) shown = performance.now(); c.hidden = !html; c.innerHTML = html || ""; c.querySelector("button")?.focus({ preventScroll: true }); }
  // So many of them groan that the ear needs a rest between two.
  let wound = 0, hush = 0, slow = 0, slowAt = -9, beatAt = 0, fear = 0;
  const voice = (name, v, pan, rest) => { if (run.t < hush) return; hush = run.t + rest; play(name, v, undefined, pan); };
  function event(e) {
    const f = e.id ? run.near.find((o) => o.id === e.id) || run.foes.find((o) => o.id === e.id) : null, pan = f ? Math.max(-0.95, Math.min(0.95, (f.x - run.x) / 7)) : 0;
    // He has it back. The flare stays where it is, behind him.
    if (e.t === "pack") { view.pack.take(); play("strap"); try { navigator.vibrate?.(26); } catch { /* Not everywhere. */ } say(mine.look ? "Рюкзак у вас!" : "Вещи у вас!", 2.4); return void mine.then(); }
    if (f && ["hurt", "ram", "thrown", "grip", "claw"].includes(e.t)) bitten = Math.sign(pan);
    if (ride) { if (e.t === "thrown") seized(); if (ride.event(e, f)) return; }
    if (hold?.event(e, f)) return;
    if (e.t === "seen" && f.look === "bloater" && gun && armed()) teach("bloater", "Бурдюк: выстрел издали, и он снесёт всех рядом");
    if (e.t === "wake") voice("groan", 0.85, pan, 0.3);
    else if (e.t === "seen") { if (f.do === "drift" || f.do === "stand") voice("groan", 0.35, pan, 0.8); }
    // A runner is heard before he is seen, and from which side.
    else if (e.t === "howl") { play("howl", 0.75, undefined, pan); hush = run.t + 0.5; }
    else if (e.t === "grab") voice("attack", 0.7, pan, 0.22);
    else if (e.t === "close") {
      play("whoosh", 1, undefined, pan);
      // Missed by a hand's breadth: the heart stops for a moment.
      if (run.t - slowAt > 7 && !steady && !seated()) { slow = 0.34; slowAt = run.t; }
    }
    else if (e.t === "coil") { play("coil", 1, undefined, pan); teach("leaper", "Прыгун: он прыгнет туда, куда ведёт линия. Уйдите с неё"); }
    else if (e.t === "pounce") play("leap", 1, undefined, pan);
    else if (e.t === "blast") { view.blast(f); play("splat", 0.9, undefined, pan * 0.6); }
    else if (e.t === "trip") { view.trip(e.high); play("thud"); onHurt?.(run.hp); }
    else if (e.t === "through") { view.smash(e.o, e.side); play("break", 1); play("bonk", 0.6); }
    // The car: whoever is small flies over the bonnet, the others stop it, and in the end it stands.
    else if (e.t === "bonk" || e.t === "slam8") {
      const big = e.t === "slam8", d = view.dash;
      play(e.hard ? "smash" : "bonk", e.hard ? 1 : big ? 1 : 0.8, undefined, pan * 0.5);
      if (e.hard) { play("screech", 0.8); d?.stop(pan); } else d?.bump(pan, big ? 1.5 : 0.7);
      for (let i = 0; i < (big ? 3 : f.over ? 2 : Math.random() < 0.4 ? 1 : 0); i++) setTimeout(() => d && !closed && view.dash === d && d.splat(-(f.x - run.x) * 0.45 + (Math.random() - 0.5) * 0.5 - 0.1, big ? 1.5 : 1), 60 + i * 70);
      dentBy(e.n, !e.hard);
      if (big && !e.hard) voice("roar", 0.5, pan, 0.6);
      // Whoever has just been stopped dead wants to hear no praise.
      if (e.hard) { run.car.row = 0; $(".combo").hidden = true; } else row();
      if (e.hard) teach("wall8", "Громила остановил «Гром». Красных объезжайте, пока нет тарана");
    }
    else if (e.t === "spiked") { play("splat", 0.35, undefined, pan); view.dash?.fly("sparks", f.x, -f.z, 5); row(); }
    else if (e.t === "burst8") { view.smash(e.o, e.side); play("break", 1); play("bonk", 0.7); view.dash?.bump(e.side, 0.9); dentBy(e.n, true); }
    else if (e.t === "hop8") { play("bonk", 0.7); view.dash?.jump(); dentBy(e.n, true); }
    else if (e.t === "scrape") { play("screech", 0.7, undefined, e.side * 0.6); view.dash?.bump(e.side, 1); view.dash?.fly("sparks", run.x + e.side, -run.m - 1.5, 9); dentBy(e.n, true); }
    else if (e.t === "crash8") { play("smash"); view.dash?.stop(e.side); view.dash?.fly("sparks", run.x, -run.m - 1.6, 14); dentBy(e.n); }
    else if (e.t === "boost") { play("boost"); view.dash?.bump(0, 0.5); }
    else if (e.t === "broken") { letGo(); play("boil"); view.dash?.boil(); say("«Гром» заглох! Дальше пешком", 3.4); }
    else if (e.t === "alight") { run.smooth = fleet(s); view.alight(); play("door"); slow = 0; tipUntil = run.t + 5; box.classList.remove("driving", "bite"); }
    // The motorcycle takes the small ones along, the big ones and the trees take him off it.
    // With the ram before the wheel, or in the fire, the big ones fly as well.
    else if (e.t === "ram") { view.ram(e.big); play("ram", e.n ? 1 : 0.6, undefined, pan * 0.4); if (e.big) { play("bonk", 1, undefined, pan * 0.4); voice("roar", 0.5, pan, 0.6); } if (e.n) { onHurt?.(run.hp); lose(e.n, true); } }
    else if (e.t === "thrown") { seized(); view.thrown(Math.sign(pan)); play("crash"); onHurt?.(run.hp); lose(e.n); say(e.thing ? "Вы вылетели из седла" : "Громила сбил вас", 1.6); }
    else if (e.t === "mount") play("kick");
    else if (e.t === "edge") play("rustle", 0.6, undefined, Math.sign(run.x) * 0.8);
    else if (e.t === "shot" || e.t === "miss" || e.t === "hit8") {
      const hit = e.t !== "miss";
      // One that has cost the gun nothing: the button shines for a moment.
      if (onShot?.()) { const b = $(".fire"); b.classList.remove("free"); void b.offsetWidth; b.classList.add("free"); }
      view.shot(run, f, hit, e.last);
      play(sound);
      setTimeout(() => play(e.t === "hit8" ? "attack" : hit ? "die" : "miss", 1, undefined, pan * 0.5), hit ? 90 : 50);
      if (!hit) miss(f);
      // Used up. With another one in his hands he goes on with that at once.
      const next = all()[0];
      const ends = one.jams ? "jam" : "snap";
      if (next?.of && next.of !== one.of) { const was = one.broke, k0 = bare(gun), k = bare(next.gun); setTimeout(() => play(ends), 160); bear(next); say(was + ". В руках " + (k !== k0 ? ITEMS[k].name.toLowerCase() : ITEMS[k].she ? "следующая" : "следующий"), 2.2); }
      // One that has jammed stays on its button, with the sign that it has to be mended.
      else if (!armed()) { dry = true; view.disarm(one.jams); setTimeout(() => play(ends), 160); say((one.broke || names.broke) + ". Уклоняйтесь", 2.6); if (one.jams) { $(".fire").classList.add("jammed"); $(".fire").insertAdjacentHTML("beforeend", '<i class="jam">' + glyph("craft") + "</i>"); } }
    }
    // It is in: the line under him and the ring around the button light up, and a thumb that has stayed there goes on firing.
    else if (e.t === "loaded") { doing.end(); const b = $(".fire"); b.classList.remove("filled"); void b.offsetWidth; b.classList.add("filled"); }
    else if (e.t === "cure") { wound = 0; play("bandage"); }
    // Nothing is used up before it is on.
    else if (e.t === "torn" && !f) { play("rend", 0.8); say("Перевязку сорвали", 1.4); }
    else if (e.t === "heal") { doing.end(); onHeal?.(run.hp); play("equip"); }
    else if (e.t === "rise") { onHurt?.(run.hp, true); view.release(); play("level"); say("Ещё не конец: вы поднялись на ноги"); box.classList.add("again"); }
    else if (e.t === "held") { seized(); noteUntil = 0; view.seize(f, Math.sign(pan)); play("grasp", 1, undefined, pan * 0.5); }
    else if (e.t === "stab") { view.stab(); onStab?.(); play("slash", 1); setTimeout(() => play("die"), 90); if (e.left) say("Нож выдержит ещё раз", 1.6); else { setTimeout(() => play("snap"), 260); say("Нож сломан", 1.6); } box.classList.remove("cut"); void box.offsetWidth; box.classList.add("cut"); }
    // They have him. There is nothing to be done any more: their hands, and then it is dark.
    else if (e.t === "caught") { seized(); ride?.drop(); view.seize(f, Math.sign(pan), true); play("grasp", 1, undefined, pan * 0.5); play("maul", 1); }
    else if (e.t === "hurt") { onHurt?.(run.hp); view.hurt(); play("hurt"); lose(e.n); if (packed && run.hp < run.max * 0.6) teach("packed", packed + " в рюкзаке. Держите в руке", 3.5); }
    else if (e.t === "lost") {
      const left = Math.ceil(road.length - run.m);
      over = true;
      play("death");
      // A try costs nothing, and he may go once more. In earnest he is dead: he falls, what is on the glass goes, and the rest is said
      // by whoever has sent him here. A tree is no zombie.
      if (retry && ride && !view.gone) view.die(bitten);
      if (retry) return card("<h1>Вас повалили</h1><p>До цели оставалось " + num(left, "метр", "метра", "метров") + ". Зомби этого забега остались в тумане.</p>" + '<footer><button data-run="again" class="gold">Ещё раз</button><button data-run="quit">Вернуться</button></footer>');
      dead = true;
      letGo();
      // Whoever was caught does not fall slowly: the hands on him, and a hard cut. Whoever has ridden into something falls as he always did.
      if (view.gone) box.classList.add("taken"); else view.die(bitten);
      box.classList.add("dead");
      onLost?.({ left, home: back && !road.from, crash: !run.taken && !!run.off && !run.near.some((o) => o.id === run.off.id) });
    } else if (e.t === "done") { if (tour) end(true); else finish(); }
  }
  // The same for the car, and it is written down at once.
  function dentBy(n, little) { onDent?.(run.car.hp); if (n >= 1) lose(Math.round(n), little); }
  // Several of them within a moment: that has to be seen.
  let comboAt = -9;
  function row() {
    const n = run.car?.row || 0, el = $(".combo");
    if (n < 3) return;
    comboAt = run.t;
    el.hidden = false;
    el.innerHTML = "<b>x" + n + "</b>" + (n > 11 ? "Кегельбан!" : n > 7 ? "Каток!" : n > 4 ? "Всмятку!" : "");
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
  }
  // The number that goes off his health.
  function lose(n, little) { $(".life em").textContent = "−" + n; box.classList.remove("bite", "graze"); void box.offsetWidth; box.classList.add(little ? "graze" : "bite"); }
  let result = null;
  function finish() {
    over = true;
    result = finishRun(s, run);
    if (!keep()) return card("<h1>Прогресс не записан</h1><p>Браузер не дал сохранить этот забег. Освободите место или разрешите хранение данных и попробуйте ещё раз.</p>" + '<footer><button data-run="keep" class="gold">Сохранить ещё раз</button><button data-run="next">Продолжить так</button></footer>');
    report();
  }
  // The bar begins where it stood before this run and grows to where it stands now, the number with it.
  let grown = null;
  function report() {
    play(result.freed ? "chapter" : "task");
    const text = run.left && names.stuck ? names.stuck : result.freed ? names.opens : result.killed ? "" : names.advice;
    card("<h1>" + names.here + "</h1>" + bar(result.was) + (text ? "<p>" + text + "</p>" : "") + '<footer><button data-run="next" class="gold">Дальше</button></footer>');
    grown = { t: -0.45, n: result.was };
  }
  function grow(dt) {
    const { was, now } = result, u = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(1, Math.max(0, (grown.t += dt) / 0.9)), n = Math.round(was + (now - was) * (1 - (1 - u) ** 3)), el = $(".slip .cleared");
    if (u < 1 && n === grown.n) return;
    grown = u < 1 ? { ...grown, n } : null;
    if (!el) return;
    // The last step brings the sign that it is free.
    if (n >= 100) return void (el.outerHTML = bar(n));
    el.dataset.k = shade(n);
    el.firstChild.style.width = n + "%";
    el.lastChild.textContent = saying(n);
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
    for (const [id, v] of fingers) if (!ride || ride.steers(id)) d = v;
    return d || (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  }
  function frame(dt) {
    if (closed) return;
    // The first time there is fire behind him: what the button is good for.
    if (run.t > 4.6 && !seated() && torch()) teach("nitro", "Кнопка с огнём: три секунды летят все");
    // The first picture after the road was built can bear a time from before that: nothing runs backwards here.
    dt = Math.max(0, dt);
    if (!paused && !over) {
      acc = Math.min(acc + dt * (slow > 0 ? 0.42 : 1), 0.12);
      slow -= dt;
      let stepped = false;
      // A finger that has stayed on the button does not tear the bandage out of his hands, only one that presses it anew.
      if ((trigger !== null || keys.has("Space")) && !tour && !run.held && !run.cure && !wantHeal && run.wait <= 0 && loads.able && armed()) wantShot = target()?.id || wantShot;
      while (acc >= RUN.step && run.state === "run") {
        stepped = true;
        acc -= RUN.step;
        const at = run.m, events = stepRun(run, { dir: steer(), shoot: wantShot, armed: armed(), stab: wantStab, heal: wantHeal && balm?.left() ? balm.hp : 0, long: balm?.long || 0, boost: wantBoost, tap: !!ride?.tap });
        if (wantShot && events.some((e) => e.t === "shot" || e.t === "miss" || e.t === "hit8")) wantShot = null;
        wantStab = wantHeal = wantBoost = false;
        ride?.done();
        walked += run.m - at;
        if (engine && run.by !== "foot") walked = 0;
        else if (wheels && run.by !== "foot") { if (walked > 2.3) { walked = 0; play("chain", 1); } }
        else if (walked > 2.18) { walked = 0; play("step", 0.8, 0); }
        events.forEach(event);
      }
      // A tap that came too early is not kept for later, unless the gun is ready in a moment. On a fast screen some
      // pictures have no step at all.
      const soon = Math.max(run.wait, loads.rest);
      if (stepped && !(soon > 0 && soon < 0.3)) wantShot = null;
    }
    if (closed) return;
    if (!paused && !over) { if (run.pack) fizz(); if (!seated()) heart(dt); if (wheels && run.by !== "foot") rush(); if (seated()) { if (!run.wreck) v8(view.dash.revs, { load: run.pace < 0.9 || run.car.boost ? 1 : 0.55, blower: !!run.car.kit.turbo }); } else if (engine && run.by !== "foot") rev(run.off ? (run.off.t > 1.4 ? 0.1 : 0) : Math.min(1.25, 0.12 + view.revs * 0.88 + (run.trim?.boost > 0 ? 0.3 : 0)), run.pace, Math.abs(run.vx) / feel.strafe); }
    if (grown) grow(dt);
    view.move(run, paused ? 0 : dt * (slow > 0 ? 0.42 : 1));
    R.setClearColor(view.scene.fog.color, 1);
    R.render(view.scene, view.cam);
    hud();
  }
  // The heart beats louder and faster the more of them are close, and when there is little life left in him.
  function heart(dt) {
    let n = 0;
    if (ride) for (const f of run.near) { if (["come", "chase", "reach", "hang", "ride"].includes(f.do) && Math.abs(f.z - run.m) < 8) n += 0.8; }
    else for (const f of run.near) { const away = f.z - run.m; if ((f.state === "seen" || f.state === "grab") && away > -0.5 && away < 9 && Math.abs(f.x - run.x) < 4.5 && f.do !== "stand") n += away < 5 ? 1 : 0.5; }
    fear += (Math.min(1, n / 3 + (run.hp / run.max < 0.36 ? 0.35 : 0)) - fear) * Math.min(1, dt * 3);
    if (fear > 0.22 && run.t > beatAt) { beatAt = run.t + 0.86 - fear * 0.42; play("heart", 0.35 + fear * 0.65); }
  }
  // The flare hisses: louder the nearer he is, and from its side.
  let hissAt = 0;
  function fizz() { const p = run.pack, d = Math.hypot(p.m - run.m, p.x - run.x); if (!p.got && p.m - run.m > 8 && p.m - run.m < feel.appear * 1.5) teach("pack", mine.look ? "Красный дым: ваш рюкзак. Пробегите рядом" : "Красный дым: ваши вещи. Пробегите рядом"); if (d < 16 && run.t > hissAt) { hissAt = run.t + 0.3; play("flare", (1 - d / 16) ** 1.5, undefined, Math.max(-0.8, Math.min(0.8, (p.x - run.x) / 4))); } }
  // On wheels the wind blows in his ears, and somebody who runs beside him can be heard breathing.
  let gustAt = 1.5;
  function rush() {
    if (run.t > gustAt) { gustAt = run.t + (engine ? 3.4 : 1.9) + Math.random() * 1.6; play("gust", 0.7 + Math.random() * 0.4, undefined, Math.random() - 0.5); }
    ride?.hear();
    hold?.hear();
  }
  const set = (el, k, v) => { if (el[k] !== v) el[k] = v; };
  function hud() {
    const n = armed(), p = tour ? (run.m - run.from) / (road.length - run.from) : run.m / road.length, inside = seated();
    const life = $(".life"), part = inside ? run.car.hp / 100 : run.hp / run.max;
    life.classList.toggle("car", inside);
    set(life.firstChild, "textContent", inside ? "«Гром» " + Math.ceil(run.car.hp) : String(run.hp));
    life.querySelector("i i").style.width = 100 * part + "%";
    life.dataset.k = part <= 0.35 ? "low" : part <= 0.65 ? "mid" : "";
    set($(".way b"), "textContent", Math.ceil(road.length - run.m) + " м");
    // How far the road is cleared he sees on the map and on the card at the end, never while he runs. Only that it is done he hears at once.
    if (run.free && !freed && !over) { freed = true; play("task"); say("Дорога зачищена", 3); }
    $(".way .line i").style.width = (p * 100).toFixed(1) + "%";
    // Red is only where somebody still waits, and nowhere any more when he has got the last of them.
    dots.forEach((d, i) => d.classList.toggle("off", marks[i].m < run.m || run.free || !quietAt[road.groups.indexOf(marks[i].g)]));
    // Where his backpack stands. What he has he looks for no more, and what lies behind him stays for the next time.
    if (run.pack) { const c = $(".way .flare").classList; c.toggle("got", run.pack.got); c.toggle("off", !run.pack.got && run.m > run.pack.m + 2); }
    // Whom he could hit is in his sights.
    const mark = n && !run.held && !over && !run.cure ? target() : null, fire = $(".fire"), blaze = torch();
    view.aim(mark);
    fire.hidden = !gun || over || !!run.off || (inside && !run.board) || tour;
    // The gun behind it, as long as it still fires.
    const spare = $(".swap"), behind = fire.hidden ? null : all()[1];
    spare.hidden = !behind;
    if (behind && spare.of !== behind.of) { spare.of = behind.of; spare.innerHTML = behind.art; spare.setAttribute("aria-label", "Взять: " + ITEMS[bare(behind.gun)].name.toLowerCase()); }
    const hot = $(".boost");
    hot.hidden = over || !blaze;
    if (!hot.hidden) { const { boost, cool } = blaze; hot.classList.toggle("on", !cool); hot.classList.toggle("burns", boost > 0); hot.querySelector(".v").style.strokeDashoffset = String(289 * (boost > 0 ? 1 - boost / break8.FIRE : cool / (break8.FIRE + (inside ? break8.COOL : FIRE.cool)))); }
    if (!$(".combo").hidden && run.t - comboAt > 1.3) $(".combo").hidden = true;
    // The button lights up while somebody is near enough.
    if (gun) { const left = Math.min(1, n / (few * 5 || 1)), bar = $(".fire b i").style, wide = Math.ceil(left * 100) + "%"; if (bar.width !== wide) bar.width = wide; fire.classList.toggle("empty", !n); fire.classList.toggle("some", left < 0.6 && left >= 0.3); fire.classList.toggle("few", left < 0.3); fire.classList.toggle("on", !!mark && run.wait <= 0 && loads.able); }
    const cure = $(".balm"), rest = balm?.left() || 0;
    cure.hidden = !rest || over || !!run.off || inside || tour;
    // As long as he puts it on: the ring closes, the bar shows how far it will go, and his gun is down.
    // Whoever has fallen binds nothing any more.
    if (run.state !== "run" || over) run.cure = null;
    const done = run.cure ? Math.min(1, run.cure.t / run.cure.long) : 0;
    box.classList.toggle("tending", !!run.cure);
    // Loading is an action like that one: the line, the word, and a ring around the button of the gun that closes together with them.
    const fill = over || run.state !== "run" || fire.hidden ? null : loads.share, ring = fire.classList;
    if (fill !== null) fire.style.setProperty("--fill", fill.toFixed(3));
    if (ring.contains("fills") !== (fill !== null)) ring.toggle("fills", fill !== null);
    doing.tick(run.cure ? { share: done, word: "Перевязываюсь" } : fill !== null && loads.long >= BRIEF ? { share: fill, word: "Перезаряжаюсь" } : null, 1);
    if (run.cure) {
      cure.querySelector(".ring").style.strokeDashoffset = String(289 * (1 - done));
      life.style.setProperty("--to", 100 * Math.min(1, (run.hp + run.cure.hp) / run.max) + "%");
      if (Math.floor(run.cure.t / 0.75) > wound) { wound = Math.floor(run.cure.t / 0.75); play("bandage", 0.7); }
    }
    if (rest) { set($(".balm b"), "textContent", rest > 1 ? String(rest) : ""); cure.classList.toggle("on", run.max - run.hp >= Math.min(balm.hp, run.max / 2) && !run.held); }
    // As many blades as it still cuts him free. In the car nobody gets hold of him, and in the saddle it is no use to him before he lies in the grass.
    const blades = $(".blade");
    blades.hidden = !run.knife || !!run.held || inside || over || (!!run.chase && !run.off);
    if (blades.children.length !== run.knife) blades.innerHTML = glyph("knife").repeat(run.knife);
    const tip = over ? "" : run.t < noteUntil ? note : run.t < tipUntil && !run.held && !tour ? (inside ? (run.car.kit.ram ? "Таран всё снесёт. Объезжайте только деревья и камни" : "Мелких давите. Красных громил и деревья объезжайте") : engine && run.by !== "foot" ? (run.trim?.kit.ram ? "Таран снесёт ящики. Машины и деревья объезжайте" : "Объезжайте машины и громил: удар насмерть") : run.by === "bike" ? "Объезжайте машины и деревья: удар насмерть" : gun && n && !dry ? (mouse ? "A и D: уклониться, пробел: выстрел" : "Слева и справа: уклониться. Стреляет только кнопка") : mouse ? "A и D или стрелки, чтобы уклониться" : "Держите палец слева или справа, чтобы уклониться") : "";
    set($(".tip"), "textContent", tip);
    // Somebody close who is out of the picture and can still reach him.
    let l = false, r = false;
    ride?.hud(over);
    hold?.hud(inside && !over && !run.wreck);
    if (!inside && !ride) for (const f of run.near) {
      const away = f.z - run.m;
      if ((f.state !== "seen" && f.state !== "grab") || f.hit || away > 9 || f.do === "stand") continue;
      if (away < 0.4 || Math.abs(view.side(f)) < 0.97 || Math.abs(f.x - run.x) > 5) continue;
      if (f.x < run.x) l = true; else r = true;
    }
    $(".arrow.l").classList.toggle("on", l);
    const way = run.held || over ? 0 : steer();
    $(".pad.l").classList.toggle("down", way < 0);
    $(".pad.r").classList.toggle("down", way > 0);
    $(".arrow.r").classList.toggle("on", r);
    box.classList.toggle("held", !!run.held && !over);
    $(".grip").hidden = !run.held;
    if (run.held) $(".grip .v").style.strokeDashoffset = String(289 * (run.held.t / RUN.hold));
  }
  return { run, view, frame, stray, act, end, get paused() { return paused; }, get over() { return over; }, foesOf };
}
