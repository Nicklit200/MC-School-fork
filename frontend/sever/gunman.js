// Somebody else with a gun: the gunsmith beside him, and whoever else stands there and shoots. He holds it, is thrown back by it and loads it like the hero, by the same
// numbers (gunmoves.js, gunhold.js). Whom he shoots at, and when, is decided by others: here it only becomes a movement.
import { ITEMS } from "./data.js";
import { wield } from "./gunhold.js";
import { distant } from "./gunfar.js";
import { live } from "./gunlive.js";
import { createMoves, smokes } from "./gunmoves.js";
import { bare, specOf } from "./gunmods.js";
import { fitted } from "./inhand.js";

// r: his figure, look: the gun and what is on it. It hangs in his hand from now on. Before step() his figure has been posed, as in every picture.
// fx: what casings and flashes come from, see gunfx.js, play(name, loud): for his sounds. Without them nothing is to be seen or heard of that.
// own: other numbers for his magazine than those of the hero, see sentry.js, and away: he is never seen from near, see gunfar.js.
export function createGunman(r, look = "smg", own = {}) {
  const k = bare(look), { mag = 0, fill = 0, away = false } = { ...(specOf(look) || ITEMS[k]), ...own }, mesh = fitted(away ? distant(k) : live(look, true), look), moves = createMoves();
  mesh.rotation.x = Math.PI;
  r.hold.add(mesh);
  moves.take(k, mesh.scale.x);
  // load: so long he has been loading, or null. quiet: seconds since his last shot. fires: its flash is still to come.
  let left = mag, load = null, long = fill, quiet = 9, fires = false;
  const g = {
    mesh, moves,
    // So many are in it, whether he is loading and how far he is, and whether it can go off now.
    get left() { return left; }, get loads() { return load !== null; }, get share() { return load === null ? null : Math.min(1, load / long); }, get able() { return load === null && (!mag || left > 0); },
    // It goes off, if it can. gap: until the next one. Returns whether it did.
    shot(gap = 0.14) { if (!g.able) return false; if (mag) left--; quiet = 0; fires = true; moves.shot(gap, mag > 0 && !left); return true; },
    // He loads now, for example when he has gone down behind something, and takes so many seconds for it. By himself he does it when it is empty, and when he has not shot for a while.
    reload(sec = fill) { if (load === null && left < mag) { load = 0; long = sec; } },
    // Something has taken his hands: he begins anew.
    breaks() { load = null; quiet = 0; },
    // Where its muzzle is, in the world.
    mouth(to) { mesh.updateWorldMatrix(true, false); return mesh.localToWorld(to.copy(mesh.userData.live.mouth)); },
    // near: somebody is there, aim: he has him before his barrel. move, phase: how he walks. crouch: how low he is, from 0 to 1, kneel: then he goes down on one knee, deep: and lower than that, behind something. calm: how much he is at ease.
    step(dt, { near = true, aim = near, move = 0, phase = 0, crouch = 0, kneel = 0, deep = 0, calm = 0, steady = false, fx = null, play = null } = {}) {
      quiet += dt;
      if (load === null) { if (left < mag && quiet > (left ? 2.2 : 0.3)) { load = 0; long = fill; } } else if ((load += dt) >= long) { load = null; left = mag; }
      moves.load(g.share);
      moves.step(dt, { aim: aim && load === null, near: near || load !== null, move, phase, crouch, empty: mag > 0 && !left, still: steady });
      wield(r, moves, mesh, { standing: Math.max(0, 1 - move * 5), crouch, kneel, deep, calm: near || load !== null ? 0 : calm });
      if (fx) {
        if (fires) fx.flash(mesh, k, !!specOf(look)?.quiet);
        for (const e of moves.heard) if (e === "brass") fx.brass(mesh, k); else if (e === "out") { if (k === "shotgun") fx.shells(mesh); else fx.drop(mesh.userData.live.part.mag); } else play?.(e, 0.4);
        fx.breath(mesh, smokes(moves), dt);
      }
      fires = false; moves.heard.length = 0;
    },
  };
  return g;
}
