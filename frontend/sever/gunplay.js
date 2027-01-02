// The guns of the hero in the yard and out there: what game.js has decided becomes a movement here. He gets a gun from where it hangs and puts it back, stands with
// it, shoots and loads it; its casings, its flash and its sounds come along. Which shot hits what, and when he may shoot, game.js knows.
import { dispose } from "./models.js";
import { createGunfx } from "./gunfx.js";
import { live } from "./gunlive.js";
import { HOLD, KICK, createMoves, smokes } from "./gunmoves.js";
import { wield } from "./gunhold.js";
import { aside, createSling } from "./sling.js";
import { bare, read, specOf } from "./gunmods.js";
import { hasty } from "./skills.js";
import "./guns.css";
import "./gunsound.js";

const { PI: P, min } = Math;
// So many seconds it takes until he shoots with a gun that hangs on him, by where that is, with slow hands. A gun he has in his hands goes off at once.
export const DRAW = { thigh: 0.26, chest: 0.24, belt: 0.3, side: 0.42, back: 0.46 };
// How heavy a gun sounds while he loads it, from 0 to 1.
export const WEIGHT = { pistol: 0, zipgun: 0.2, smg: 0.45, carbine: 0.5, crossbow: 0.5, shotgun: 0.8, rifle: 0.85, minigun: 1 };
// For a calm change of what he has in his hand, when nobody waits for it.
const SLOW = 0.78;
// How large a gun is in his hand: as the one who drew it has scaled it.
const fist = (mesh, k) => { const h = HOLD[k], u = mesh.scale.x; if (h) mesh.position.set(0, h.grip[0] * u, h.grip[1] * u); };

// What it looks like: what it is, and what is on it.
const looks = (v) => (v.mods?.length ? v.k + "+" + v.mods.join("+") : v.k);

// fits(mesh, look): makes a drawing as large as it has to be in a hand. hero(): his figure, it changes with his clothes.
export function createGunplay({ scene, s, hero, play, puff, floor, fits = (m) => m }) {
  const m = createMoves(), sling = createSling(), fx = createGunfx(scene, { floor, size: 1.15, puff });
  // Every gun he has with him is built once and stays ready: in the middle of a fight there is no time for it. So each of them is built while nobody is near, one after the other, with a
  // pause between them, and not only when he takes it into his hand.
  const ready = new Map(), PAUSE = 0.35;
  let waits = [], calm = 0;
  // fires: it has just gone off, and its flash is still to come, now that one knows where the gun is, and as soon as he has it up, see takeover.js. tick: how long this picture is.
  let now = null, plan = null, fires = false, tick = 0;
  // What hangs on him for it. Two things have perhaps just changed their places: then the thing itself counts, and not where it was.
  const awayOf = (h) => { const list = hero().kit?.list || [], same = (o) => (o.look || o.k) === h?.look; return (list.find((o) => o.of && o.of === h?.o) || list.find((o) => o.slot === h?.p && same(o)) || list.find(same))?.away || (h?.m && s.gear.back ? bag(hero()) : null); };
  // What does not hang on him, an axe for the next tree, comes out of his backpack over his shoulder, and goes back into it.
  const packs = new WeakMap(), bag = (r) => { let o = packs.get(r); if (!o && r.load) packs.set(r, (o = { userData: { thing: r.load, place: "back", side: 1 } })); return o || null; };
  const isLive = (mesh) => !!mesh?.userData.live;
  // of: the thing itself. Two pistols of the same kind are two things: one of them goes back while the other one comes.
  function mesh(look, of) {
    let g = ready.get(of || look);
    // Something has been put on it or taken off: it may still be in his hand as it was, tidy() takes it away.
    if (g && g.userData.look !== look) { ready.set(g, g); g = null; }
    if (!g) { g = live(look, true); fits(g, look); g.rotation.x = P; g.userData.size = g.scale.x; g.userData.look = look; ready.set(of || look, g); }
    g.scale.setScalar(g.userData.size);
    fist(g, read(look).k);
    g.visible = true;
    return g;
  }
  const gone = (g) => { g.removeFromParent(); dispose(g); };
  return {
    m, fx, sling, KICK,
    // A gun for his hand, or nothing for everything else. hand: where it hangs on, of: the thing itself, if it is one of his own.
    mesh(look, hand, of = null) { const k = bare(look); if (!HOLD[k]) return null; const g = mesh(look, of); hand.add(g); return g; },
    // What he carries has changed: what he no longer has is not kept, and what is new will soon be ready.
    tidy(gear) {
      const has = [gear.weapon, gear.gun, gear.quick];
      for (const [of, g] of ready) if (!has.includes(of) && now?.m !== g && sling.putting?.mesh !== g) { gone(g); ready.delete(of); }
      waits = has.filter((v) => v && HOLD[v.k] && ready.get(v)?.userData.look !== looks(v)); calm = 0;
    },
    // How the next change goes: sec: so much time there is for it, hands: whether his hand brings the old thing back. Without a word it is a calm one.
    plan(sec, hands = true) { plan = sec === null ? null : { sec, hands }; },
    // was, held: { k, look, p, m, o }, as in hold() of game.js. Whatever was in his hand leaves it, and the new thing comes.
    change(was, held, calm = true) {
      const r = hero(), how = plan || (calm ? { sec: SLOW, hands: true } : { sec: 0, hands: false }), old = was?.m, gone = () => { old.removeFromParent(); if (!isLive(old)) dispose(old); };
      plan = null; now = held;
      if (held?.m) m.take(held.k, held.m.scale.x); else m.take("");
      if (!r.fine || !r.kit) { if (old) gone(); return; }
      sling.change(r, old ? { k: was.k, mesh: old, away: awayOf(was) } : null, held?.m ? { k: held.k, mesh: held.m, away: awayOf(held) } : null, { ...how, done: old ? gone : undefined });
    },
    // His figure is a new one: nothing is on its way any more.
    fresh() { sling.finish(); now = null; plan = null; m.take(""); },
    // So long he needs until this gun can go off. at: the place on him it is in.
    quick(p) { const d = hero().kit?.list.find((o) => o.slot === p)?.away?.userData; return hero().fine && d?.place ? (DRAW[d.place] || 0.3) * (1 - hasty(s)) : 0; },
    // The same for the one that is already on its way into his hands: he hurries now.
    hurry(p) { const d = sling.draw; if (!d) return 0; const sec = this.quick(p) * (d.v < 0 ? 1 : 1 - d.v); sling.hurry(sec); return sec; },
    // It goes off. gap: until it can go off again, last: nothing is left in it.
    shot(gap, last = false) { m.shot(gap, last); fires = true; },
    // share: how far he is with loading, see magazine.js. ready(): this gun is in his hands, and nothing is on its way any more.
    load(share) { m.load(share); },
    ready: (look) => now?.look === look && !sling.busy,
    jam() { m.jam(); },
    drop() { m.drop(); },
    get jams() { return m.does === "jam"; },
    get busy() { return sling.busy; },
    get draws() { return !!sling.draw; },
    // His hand is on its way with the old one.
    get puts() { return !!sling.putting?.hands; },
    // So much the picture shakes from it. With steady eyes it does not.
    jolt: (k) => (s.steady ? 0 : KICK[k]?.jolt || 0.1),
    // Where his gun ends, in the world. Nothing when it is not in his hand.
    mouth(to) { const g = now?.m; if (!isLive(g) || !g.parent || !g.visible) return null; g.updateWorldMatrix(true, false); return g.localToWorld(to.copy(g.userData.live.mouth)); },
    // In every frame before his figure is posed. o: see step() in gunmoves.js.
    step(dt, o) {
      calm = o.near || sling.busy ? 0 : calm + dt;
      if (waits.length && calm > PAUSE) { calm = 0; const v = waits.shift(); if (ready.get(v)?.userData.look !== looks(v)) mesh(looks(v), v); }
      tick = dt; m.step(dt, { ...o, still: !!s.steady }); sling.step(dt); fx.step(dt);
    },
    // How many of them are ready, and how many still wait for a quiet moment.
    get stock() { return [ready.size, waits.length]; },
    // After everything else has moved him. free: his hands have nothing else to do than to hold it. deep: how small he makes himself behind something. Returns whether they do.
    pose({ free, standing, crouch, calm, busy, deep = 0 }) {
      const r = hero(), g = now?.m, gun = isLive(g);
      if (!r.fine) return false;
      for (const o of r.kit?.list || []) if (o.away) {
        const v = sling.hangs(o.away), { place, on } = o.away.userData;
        if (v !== null) o.away.visible = v;
        // The strap before his chest ends at both ends of the gun: without that it would stick out into the air.
        if (place === "chest") on.userData.strap.visible = o.away.visible || v !== null;
      }
      if (!gun || !free) { if (gun) fist(g, now.k); if (!gun) m.heard.length = 0; if (gun && !free && sling.busy) sling.finish(); return false; }
      wield(r, m, g, { draw: sling.draw, standing, crouch, calm, busy, kneel: 1, deep });
      sling.show(r, true);
      // What came out of it in this moment.
      if (fires && !(r.over?.k > 0.35)) { fires = false; fx.flash(g, now.k, !!specOf(now.look)?.quiet); }
      for (const e of m.heard) { const part = g.userData.live.part; if (e === "brass") fx.brass(g, now.k); else if (e === "out") { if (now.k === "shotgun") fx.shells(g); else fx.drop(part.mag); } else play(e, 0.75, WEIGHT[now.k]); }
      m.heard.length = 0;
      fx.breath(g, smokes(m) && !specOf(now.look)?.quiet, tick);
      return true;
    },
    // And what is no gun finds its way after he has been told how to stand with it, or his hand would be somewhere else. What lies in his other hand as well.
    brings() { const r = hero(); if (!r.fine) return; if (!isLive(now?.m)) sling.show(r); aside(r, tick); },
  };
}
// For a figure that only shows him, in a window: he stands there with it, and nothing happens.
const still = new WeakMap();
export function shows(r, k, mesh, dt) {
  if (!HOLD[k] || !r.fists) return false;
  let m = still.get(r);
  if (!m) still.set(r, (m = createMoves()));
  m.take(k, mesh.scale.x); m.step(min(dt, 0.1));
  wield(r, m, mesh, { standing: 1, calm: 1 });
  return true;
}

