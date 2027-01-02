// Tools with a motor: the chainsaw. They do not strike. As long as the button is held they run, and one cut after the other
// goes into whatever is in front of him, also while he walks. First the rules, then the motor, then its life in the game.
import { ITEMS } from "./data.js";
import { buffed, equip, give, make, slotCount, unequip, wearOut } from "./inventory.js";
import { HANDS, bladePlace, bladeOf, handFor, inHands, kindOf } from "./inhand.js";
import { jammed, ownOf } from "./gunmods.js";
import { force, mighty, tempo } from "./skills.js";
import { broke, num } from "./guns.js";
import { grant, knows } from "./stock.js";
import { brace, loosen, spin } from "./saw.js";
import { hush, throttle } from "./sound.js";

export const powered = (k) => ITEMS[k]?.power || null;
export const cuts = (n) => num(left(n), "рез", "реза", "резов");
const left = (n) => Math.max(0, Math.ceil(n - 1e-6));
// Less than a fifth is left.
const few = (o) => o.w < ITEMS[o.k].wear / 5;
// How strong it is in a second, for the windows: one cut alone does not say much.
export const might = (k) => Math.round(powered(k) ? ITEMS[k].dmg / ITEMS[k].rate : ITEMS[k].dmg);
// A quick hand works faster with it as well.
export const paceOf = (s, k) => ITEMS[k].rate / tempo(s);
// What gives way to it besides zombies, named by the tool that it takes otherwise.
const EATS = { wood: "axe", stone: "pick" };

// In wood: so many seconds for what is one blow of an axe, and what a whole tree costs of its cuts.
export const WOOD = { beat: 0.25, wear: 2 };

// ---------- whom it catches ----------
// Everybody in an arc in front of him, the nearest first. ARC: how far to each side, MOST: no more at once than that.
// STOP: how often a cut spoils the blow of a small one who is just lifting his arms.
export const ARC = 0.9, MOST = 3, STOP = 0.2;
const turned = (s, f, facing) => { const a = Math.atan2(f.x - s.x, f.z - s.z) - facing; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
export function caught(s, foes, facing, reach, fine = () => true) {
  const far = (f) => Math.hypot(f.x - s.x, f.z - s.z);
  // Whoever stands on his toes cannot be missed.
  return foes.filter((f) => !f.sleep && far(f) <= reach + f.spec.size * 0.45 && turned(s, f, facing) <= ARC + (far(f) < 0.8 ? 0.6 : 0) && fine(f)).sort((a, b) => far(a) - far(b)).slice(0, MOST);
}
// What one cut takes from him. n: how many there have been, a master makes every fourth one count.
export const harm = (s, k, f, n = 1) => Math.max(1, Math.round(ITEMS[k].dmg * force(s) * (buffed(s, "fierce") ? 1.25 : 1) * (mighty(s) && n % 4 === 0 ? 1.8 : 1) * (1 - (f.spec.armor || 0)) * (0.92 + Math.random() * 0.16)));

// ---------- into the hand and away ----------
// Where in the backpack, or in another list, the best of those lies that fit, or -1.
function pick(s, fine, worth, list = s.bag.slice(0, slotCount(s))) {
  let at = -1, best = -Infinity;
  list.forEach((o, i) => { if (o && ITEMS[o.k].slot === "weapon" && fine(o.k) && worth(o) > best) { best = worth(o); at = i; } });
  return at;
}
// Of two saws the used one comes first.
export const sawIn = (s) => pick(s, powered, (o) => -o.w);
// What he had in his hand before the saw, else the hardest blade.
export const bladeIn = (s, list) => pick(s, (k) => !powered(k), (o) => (o.k === s.sheath ? 1e6 : ITEMS[o.k].dmg), list);
// One tap takes the saw out of his backpack into his hand, the next one puts it away again and gives him back what he had. Returns the key of
// what he strikes with now, "" for his bare hands, or null when there is no room.
export function toggle(s) {
  const p = bladePlace(s), w = s.gear[p], away = !!powered(w?.k), i = away ? bladeIn(s) : sawIn(s), to = p || handFor(s, "chainsaw");
  if (i < 0) return away && unequip(s, p) ? "" : null;
  equip(s, s.bag, i, to);
  if (!away && w) s.sheath = w.k;
  return s.gear[to].k;
}
// Somebody gives him what was his own, an old saw most of all: right into the hand that is free, or where else such a thing belongs.
// With both of them full it takes the place of its own kind, and what he had there goes into the backpack, or home when there is no room for it.
// w: how much of it is left. Returns what he should be told, or "" when he has a saw already: a second one he does not get.
export const OLD = 40;
// What one wears has been worn before as well, but it is no rag.
export function handOver(s, k = "chainsaw", w = ITEMS[k].def ? Math.round(ITEMS[k].wear * 0.6) : OLD) {
  // For a blade he puts no gun away, unless it has jammed.
  const it = ITEMS[k], hand = !!kindOf(k), p = hand ? handFor(s, k) : it.slot, to = hand && it.slot !== "gun" && kindOf(s.gear[p]?.k) === "gun" && !jammed(s.gear[p]) ? "" : p, old = s.gear[to], own = [...Object.values(s.gear), ...s.bag, ...s.chest].some((o) => o?.k === k), some = it.wear ? { w } : {};
  if (powered(k) && own) return "";
  const lies = (q) => (s.bag.some((o) => o?.k === q) ? " в рюкзаке" : " ждёт дома на складе");
  // It is his own from now on and stays with him at home, like everything he took along.
  if (s.took) s.took[k] = (s.took[k] || 0) + 1;
  // No place on him for it, or the same thing is there already.
  if (!it.slot || !to || old?.k === k || (hand && inHands(s).some((o) => o.k === k))) { grant(s, k, 1, some.w); return it.name + lies(k); }
  // His own saw comes to the front: that is what he strikes with from now on.
  const was = bladePlace(s);
  s.gear[to] = { ...make(k), ...some };
  if (powered(k)) { s.sheath = (old || s.gear[was])?.k || s.sheath; s.count["once:" + k] = 1; if (was && was !== to) [s.gear[was], s.gear[to]] = [s.gear[to], s.gear[was]]; }
  const told = it.name + (hand ? " в руках" : " на вас");
  if (!old) return told;
  grant(s, old.k, old.n, ownOf(old));
  return told + ". " + ITEMS[old.k].name + lies(old.k);
}

// ---------- the motor ----------
// In seconds. cord: from the pull to the first cut, tap: so long it runs at least, idle: so long it turns over afterwards,
// and in that time it is there at once.
export const TIMES = { cord: 0.3, tap: 0.45, idle: 1.6 };
export function createMotor() {
  const m = { on: "off", t: 0, gas: 0, due: 0 }, go = (on) => { m.on = on; m.t = 0; };
  return Object.assign(m, {
    // A finger on the trigger. Once it runs it only has to be kept going, so it stops as soon as he lets go.
    press() { m.gas = Math.max(m.gas, m.on === "run" ? 0.1 : TIMES.tap); },
    // Pulled without a finger on the trigger: it coughs and turns over.
    wake() { if (m.on === "off") go("cord"); },
    stop() { m.gas = m.due = 0; go("off"); },
    // Returns how many cuts are due, never more than one in a step. rate: seconds for one.
    step(dt, rate) {
      m.t += dt;
      if (m.on !== "run") m.due = Math.max(0, m.due - dt);
      if (m.on === "cord") { if (m.t < TIMES.cord) return 0; go(m.gas > 0 ? "run" : "idle"); }
      else if (m.gas > 0 && m.on !== "run") { go(m.on === "off" ? "cord" : "run"); if (m.on === "cord") return 0; }
      if (m.on === "idle" && m.t > TIMES.idle) go("off");
      if (m.on !== "run") return 0;
      if ((m.gas -= dt) <= 0) { m.gas = 0; go("idle"); return 0; }
      if ((m.due -= dt) > 0) return 0;
      m.due += rate;
      return 1;
    },
  });
}

// ---------- in the game ----------
const BLOOD = [0x6b1010, 0x861a14, 0x450a0a], DUST = [0xe9d3a8, 0xd4ab74, 0xb98a55, 0xf2e2c0], WRECK = [0xe8611a, 0x202427, 0xc3ccd1, 0x6c757b];
// g: what it needs of the game, see game.js.
export function createPower(g) {
  const { s } = g, m = createMotor(), look = { run: 0, fell: 0, load: 0, sway: 0, pull: 0, step: 0, move: 0, crouch: 0 };
  // tool: what runs, prey: whom he turns to, trunk: the tree in front of him, job: the one he works on with the other
  // button, log: the one of both that it is in.
  let tool = null, prey = null, trunk = null, job = null, log = null, jobAt = -9, bitAt = -9, wood = false, jam = 0, loud = 0, turn = 0, far = 0, smoke = 0, dust = 0, n = 0, now = 0, known = bladeOf(s);
  const mine = () => { const o = bladeOf(s); return powered(o?.k) ? o : null; }, has = (o) => HANDS.some((p) => s.gear[p] === o) || s.bag.includes(o);
  const near = (v, to, k) => v + (to - v) * Math.min(1, k), size = (f) => f.spec.size;

  function press(o) { if (tool !== o) { m.stop(); tool = o; } m.press(); }
  function stop() { m.stop(); tool = prey = trunk = job = log = null; hush(); }
  // The nearest one, but he does not jump between two of them.
  function seek(reach) {
    let best = null, bd = 1e9;
    for (const f of g.foes) {
      const d = g.dist(f);
      if (f.sleep || d > reach + size(f) * 0.45 + 0.8 || g.hidden(f)) continue;
      const v = d + turned(s, f, g.facing) * 0.35 - (f === prey ? 0.4 : 0);
      if (v < bd && !g.world.between(s, f)) { bd = v; best = f; }
    }
    return best;
  }
  // The tree he stands before with the saw in his hands.
  function timber(kind) {
    let best = null, bd = 1e9;
    for (const o of g.world.objects) if (o.node?.tool === kind && !o.empty) { const d = g.gap(o); if (d <= g.reachOf(o) && d < bd && turned(s, o, g.facing) < 1.2) { bd = d; best = o; } }
    return best;
  }
  function wear(w) {
    const { k } = tool, own = HANDS.find((p) => s.gear[p] === tool);
    if (!wearOut(s, tool, w)) return false;
    // Used up. What he had before comes back into his hand, at home also from the shelves, unless he has something in the other one. The motor
    // stays whole.
    const more = own && !bladePlace(s), shelf = more && bladeIn(s) < 0 && knows(s) ? s.chest : undefined, i = more ? bladeIn(s, shelf) : -1, whole = !!ITEMS.engine;
    stop();
    g.play("stall");
    g.burst(s.x + Math.sin(g.facing) * 0.7, 1, s.z + Math.cos(g.facing) * 0.7, WRECK, 14, 1.1, 0.085);
    if (i >= 0) equip(s, shelf || s.bag, i, own);
    g.float(s, (whole ? "Пила сломалась, мотор цел" : broke(k)) + (own && bladePlace(s) ? ". В руках " + ITEMS[bladeOf(s).k].name.toLowerCase() : ""), "warn");
    // Out there it goes into his backpack like everything else, and without any room in it it lies before him on the ground.
    if (whole && s.zone && give(s, "engine", 1)) g.lay([["engine", 1]]);
    else if (whole) { if (!s.zone) grant(s, "engine", 1); g.float(s, "+1 " + ITEMS.engine.name, "good", "engine"); }
    known = bladeOf(s);
    g.changed();
    return true;
  }
  // Chips fly out of the cut and back along the bar.
  function chips(o) {
    const d = Math.max(0.3, Math.hypot(s.x - o.x, s.z - o.z)), dx = (s.x - o.x) / d, dz = (s.z - o.z) / d, r = (o.r || 0.3) * 0.9, on = (v, mid, half) => Math.max(mid - half, Math.min(mid + half, v));
    g.burst(o.hw ? on(s.x, o.x, o.hw) : o.x + dx * r, 0.92, o.hw ? on(s.z, o.z, o.hd) : o.z + dz * r, DUST, 3, 0.8, 0.065, { x: dx * 1.7 - dz * 1.6, z: dz * 1.7 + dx * 1.6 });
    g.shake(0.03);
  }
  // As far into the wood as one blow of an axe.
  function eat(o) {
    bitAt = now;
    wood = true;
    o.shake = 0.2;
    if (!o.node) return;
    const done = g.chop(o);
    // No room for what it gives: he waits a moment before he tries again.
    if (done === false) { jam = 1.2; m.gas = 0; }
    if (done) wear(WOOD.wear);
  }
  // Into whoever is there. The one cut goes through all of them and counts once.
  function slash(list) {
    const { k } = tool;
    bitAt = now;
    wood = false;
    for (const f of list) {
      const hurt = g.takes(f, harm(s, k, f, n), k), d = Math.max(0.2, Math.hypot(f.x - s.x, f.z - s.z)), dx = (f.x - s.x) / d, dz = (f.z - s.z) / d, push = g.isBoss(f) ? 0.15 : g.isBig(f) ? 0.5 : 1;
      if (!hurt) continue;
      f.hp -= hurt;
      f.alert = true;
      f.calm = 0;
      f.flash = 0.13;
      f.push = { x: dx * push, z: dz * push };
      // A small one often cannot finish his blow with a saw in his chest, a big one always can.
      if (f.act && !g.isBoss(f) && !g.isBig(f) && Math.random() < STOP) { f.act = 0; f.wait = 0.55; }
      g.burst(f.x - dx * 0.2, 1.12 * size(f), f.z - dz * 0.2, BLOOD, 3, 0.75, 0.075, { x: dz * 1.5, z: -dx * 1.5 });
      // One number for a few cuts: six in a second cannot be read. Whoever falls says it with his experience.
      f.cut = (f.cut || 0) + hurt;
      if (!f.told || now - f.told > 1) f.told = now;
      if (f.hp > 0 && now - f.told > 0.42) { g.float(f, String(f.cut), f.cut > 60 ? "crit" : "hit"); f.cut = 0; f.told = now; }
    }
    g.shake(0.07);
    g.fight();
    wear(1);
    for (const f of list) if (f.hp <= 0) g.kill(f);
  }

  return {
    get motor() { return m.on; },
    // He turns to it and not where he walks.
    get busy() { return m.on === "run" && !!(prey || trunk || job); },
    slow: () => (m.on === "run" ? ITEMS[tool.k].slow || 1 : 1),
    stop,
    press() { press(mine()); },
    // The work of the other button: a tree, or boards that have to go. Called as long as it lasts, true while it cuts.
    work(o, t) { if (jam > 0) return false; press(t); job = o; jobAt = now; return m.on === "run"; },
    // held: his thumb is on the button.
    tick(dt, held) {
      now += dt;
      jam -= dt;
      const was = m.on, own = mine(), plain = bladeOf(s)?.k;
      if (plain && !own) s.sheath = plain;
      if (own !== known) {
        known = own;
        // It comes into his hand: one pull, and it is ready.
        if (own) { tool = own; m.wake(); if (!s.count["once:" + own.k]) { s.count["once:" + own.k] = 1; g.say("Пила работает, пока держите кнопку удара"); } }
      }
      if (held && own) { press(own); job = null; }
      if (now - jobAt > 0.12) job = null;
      // It is gone, or he has put it back on his shoulders after the tree.
      if (tool && (!has(tool) || (tool !== own && !job && now - jobAt > 0.3))) { m.stop(); tool = null; hush(true); }
      let due = tool ? m.step(dt, log ? WOOD.beat : paceOf(s, tool.k)) : 0;
      if (was === "off" && m.on === "cord") g.play("cord");
      // Every new roar is heard at once.
      if (was !== "run") loud = 0;
      if (m.on === "run") {
        const it = ITEMS[tool.k];
        prey = job ? null : seek(it.reach);
        trunk = job || prey || jam > 0 ? null : timber(EATS[it.power]);
        const to = job || prey || trunk, wooden = job || trunk;
        // It takes a moment until it is in a new trunk.
        if (wooden !== log) { log = wooden; if (log) { m.due = WOOD.beat; due = 0; bitAt = now; wood = true; } }
        if (log && (dust -= dt) < 0) { dust = 0.07; chips(log); }
        if (to) { const a = Math.atan2(to.x - s.x, to.z - s.z) - g.facing, d = Math.atan2(Math.sin(a), Math.cos(a)); g.facing += Math.max(-15 * dt, Math.min(15 * dt, d)); }
        if ((loud -= dt) <= 0) { loud = 0.7; g.noise(it.loud || 12); }
        if (due) {
          n++;
          const list = job ? [] : caught(s, g.foes, g.facing, it.reach, (f) => !g.hidden(f) && g.dist(f) < 9 && !g.world.between(s, f));
          if (list.length) slash(list); else if (log) eat(log);
        }
      } else prey = trunk = log = null;
      // He steps up to the trunk until the bar is in it.
      const tree = job || trunk;
      if (tree?.node && m.on !== "off") {
        const d = Math.hypot(tree.x - s.x, tree.z - s.z), k = Math.min(d - tree.r * (tree.size || 1) - 0.74, dt * 2) / d;
        if (k > 0) g.shove((tree.x - s.x) * k, (tree.z - s.z) * k);
      }
      // What can be heard and seen of it.
      const on = m.on, run = on === "run", bites = run && now - bitAt < 0.33;
      if (on === "run") throttle(1, look.load, wood); else if (on === "idle") throttle(0, 0); else if (was === "idle" && on === "off") hush(true);
      look.run = near(look.run, run ? 1 : on === "off" ? 0 : 0.45, dt * 9);
      look.load = near(look.load, bites ? 1 : 0, dt * 11);
      look.fell = near(look.fell, bites && wood ? 1 : run && (job || trunk) ? 0.8 : 0, dt * 9);
      look.pull = on === "cord" ? Math.min(1, m.t / TIMES.cord) : 0;
      turn += dt * (4 + 3.5 * look.load) * (run ? 1 : 0);
      look.sway = Math.sin(turn);
      if (run) spin((far = (far + dt * 11) % 1));
      if (on !== "off" && (smoke -= run ? dt : dt * 0.6) < 0) {
        smoke = 0.17;
        const c = Math.cos(g.facing), q = Math.sin(g.facing);
        g.puff(s.x + q * 0.66 - c * 0.2, 0.95, s.z + c * 0.66 + q * 0.2, 0x929ca3, run ? 0.46 : 0.36, 0.7);
      }
    },
    // Comes after the usual pose of the hero. mesh: what he holds, if it has a motor.
    brace(rig, k, mesh, walk) {
      if (!mesh || !powered(k)) return loosen(rig);
      brace(rig, mesh, Object.assign(look, walk));
    },
    // The quick button.
    swap() {
      const k = toggle(s);
      if (k === null) return g.fail("Рюкзак полон");
      m.stop();
      hush();
      g.play("equip");
      g.changed();
    },
    // On his own he does not fight with it: it is too loud and too dear. Something else in his other hand comes to the front, or what is in his
    // backpack. False when he has nothing else.
    yields() {
      if (!mine()) return true;
      const p = HANDS.find((v) => s.gear[v] && kindOf(s.gear[v].k) === "weapon" && !powered(s.gear[v].k));
      if (p) { g.front(p); return true; }
      if (bladeIn(s) < 0) return false;
      this.swap();
      return true;
    },
    // The number on the big button, and the small one: it shows what a tap brings.
    // How much of its chain is left is told by the ring around the button, not by a number.
    tally: () => "",
    hud(hit, small, set, art, fist) {
      const own = mine(), i = own ? bladeIn(s) : sawIn(s), o = s.bag[i], two = own && inHands(s).filter((v) => kindOf(v.k) === "weapon").length > 1;
      hit.classList.toggle("few", !!own && few(own));
      hit.classList.toggle("runs", m.on === "run");
      // With another weapon in his other hand that one has a button already.
      small.hidden = two || (!own && !o);
      if (small.hidden) return;
      set(small, o ? art(o.k) + this.tally(o) : fist);
      small.classList.toggle("few", !own && few(o));
      small.setAttribute("aria-label", own ? "Убрать пилу" : "Взять пилу");
    },
  };
}
