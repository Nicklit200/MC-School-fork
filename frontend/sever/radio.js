// The little radio at home. Now and then, when nothing else is going on, it crackles, and a voice says that something has happened
// somewhere: an aeroplane has come down, a camp does not answer. No window, nothing to choose: from then on it is marked on his
// map for two or three trips, and it really is there. What can happen, and what becomes of the mark, is told by events.js.
import { desk, more } from "./sound.js";
import { MOST, announce, passing, voice, whither } from "./events.js";
import { next, tell } from "./posts.js";
import { spotOf } from "./atlas.js";
import { STEPS } from "./data.js";
import { MOST as FITS } from "./bubble.js";

more(({ tone, hiss, rnd, sfx }) => ({
  // Static, and behind it somebody who speaks too far away to be understood by his voice alone.
  ether(t, v) {
    v *= 0.8;
    hiss(t, 0.07, 3200, 0.5 * v); hiss(t + 0.05, 3.1, 2400, 0.16 * v, { attack: 0.05, q: 0.6 });
    for (let i = 0; i < 9; i++) hiss(t + rnd(0, 3), rnd(0.03, 0.09), rnd(1600, 4200), 0.3 * v);
    for (let i = 0, a = t + 0.35; i < 15; i++) { const l = rnd(0.09, 0.19), f = rnd(105, 175); tone(f, a, l, 0.16 * v, "sawtooth", sfx(), 0.02, rnd(0.8, 1.12)); hiss(a, l, rnd(700, 1500), 0.2 * v, { q: 4, attack: 0.02 }); a += l + (i % 5 === 4 ? rnd(0.12, 0.26) : rnd(0.01, 0.05)); }
    hiss(t + 3.12, 0.05, 2800, 0.5 * v);
  },
}));

// How often there is something on the air when he comes home, how long it has to be quiet for it, and the table it stands on.
// MORE: with the set from the tower of the airfield, which hears further.
export const OFTEN = 0.5, MORE = 0.85, HUSH = [5, 11], TABLE = { x: 9.3, z: -6.6 };
// A post that is still held, see posts.js. First he hears it himself, far away: three bursts, see sentrysounds.js. CALM: so long nobody wants anything from
// him before that, THEN: so long after the first shot the voice comes. EARS: a phone is dumb until it has been touched, and so long that is waited for.
export const CALM = 3, THEN = 4.6, EARS = 12;
// Sentences for the plates over a head: two short ones go on one, long ones one after the other.
export const plates = (text) => { const list = []; for (const v of text.match(/[^.!?]+[.!?]+/g)?.map((q) => q.trim()) || [text]) { if (list.length && (list.at(-1) + " " + v).length <= FITS) list[list.length - 1] += " " + v; else list.push(v); } return list; };

export function createRadio(g) {
  const { s } = g, dice = g.dice || Math.random, near = () => Math.hypot(TABLE.x - s.x, TABLE.z - s.z) < 8;
  // The voice comes from the table when he is near it, else from the small one on his belt.
  const table = { ...TABLE, l: 0, name: "Рация", k: "radio" }, belt = { get x() { return s.x; }, get z() { return s.z; }, get l() { return s.l || 0; }, name: "Рация", k: "radio" };
  let hush = null, said = 0, far = null;
  // From the side where it lies on his map. Nobody else says anything until the voice has spoken, and if something comes in between it waits for the next quiet moment.
  function post(since) {
    if (!far) {
      const sign = next(s, g.can);
      if (!sign || since < (desk() ? CALM : CALM + EARS)) return false;
      const [x, z] = spotOf(sign.spot).at, pan = (x / (Math.hypot(x, z) || 1)) * 0.8;
      far = { sign, t: THEN, was: since, told: tell(s, sign) };
      if (s.wild) s.wild.air = s.trips;
      // Whoever has nothing else to go for follows it from now on.
      if (s.step >= STEPS.length - 1) s.track = "post";
      g.play("fire-far", 0.9, undefined, pan);
      g.save();
      return true;
    }
    // He did not wait for it and has been there in the meantime: nobody tells him what he has seen himself.
    if (!s.signs?.some((q) => q.no === far.sign.no && !q.came)) { far = null; return false; }
    far.t -= Math.max(0, since - far.was);
    far.was = since;
    if (far.t > 0) return true;
    const { sign, told } = far, list = told.line.map((v) => v.replace("%", whither(sign.spot)));
    far = null;
    list[0] = "Кшш... " + list[0];
    g.play("ether");
    g.say(near() ? table : belt, list, 3.6);
    g.after(list.length * 3600 + 500, () => g.speak(told.says));
    return true;
  }
  return {
    // Asked again and again as long as he is at home and nobody wants anything from him. since: for so many seconds. True when it
    // has just begun to speak.
    call(since) {
      // It asks for no luck, and not whether the set has spoken already since he came home.
      if (post(since)) return true;
      const w = s.wild;
      // Whoever has not been in a wood twice does not know yet what he should do with it. And only once for every time he has been out.
      if (!w || (w.trips || 0) < 2 || w.air === s.trips) return false;
      if (passing(s).length >= MOST) return false;
      if (hush === null) { if (dice() >= (s.count["once:radio12"] ? MORE : OFTEN)) { w.air = s.trips; return false; } hush = HUSH[0] + dice() * (HUSH[1] - HUSH[0]); }
      if (since < hush) return false;
      hush = null;
      w.air = s.trips;
      const sign = announce(s, g.can, dice);
      if (!sign) return false;
      const list = plates(voice(sign, s.trips));
      list[0] = "Кшш... " + list[0];
      g.play("ether");
      g.say(near() ? table : belt, list, 3.6);
      // The first time he says what he makes of it.
      if (!s.count["once:air"]) { s.count["once:air"] = 1; g.after(list.length * 3600 + 500, () => g.speak("Отмечу на карте. Может, кто-то ещё жив.")); } else if (said++ % 3 === 1) g.after(list.length * 3600 + 500, () => g.speak("Надо бы глянуть, пока другие не нашли."));
      g.save();
      return true;
    },
  };
}
