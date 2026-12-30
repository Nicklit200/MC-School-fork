// What can be heard in the fog and nowhere else.
import { more } from "./sound.js";

more(({ tone, hiss, growl, rnd, sfx, echo }) => ({
  // Somebody who runs: a scream that climbs, far away in the fog.
  howl(t, v) { const f = rnd(300, 380); growl(t, rnd(165, 205), 0.95, 0.5 * v, 1.7); tone(f, t, 0.8, 0.05 * v, "sawtooth", sfx(), 0.12, 1.75); tone(f * 1.52, t + 0.06, 0.7, 0.028 * v, "sawtooth", echo(), 0.14, 1.6); hiss(t, 0.7, 1500, 0.13 * v, { q: 1.6, attack: 0.15, bend: 1.6, wet: 0.5 }); },
  heart(t, v) { tone(58, t, 0.13, 0.62 * v, "sine", sfx(), 0.006, 0.55); tone(49, t + 0.15, 0.16, 0.46 * v, "sine", sfx(), 0.008, 0.55); },
  // An arm that goes past his ear.
  whoosh(t, v) { hiss(t, 0.3, 620, 0.42 * v, { bend: 3.2, attack: 0.1, q: 1.3 }); hiss(t + 0.05, 0.22, 2600, 0.12 * v, { bend: 0.4, attack: 0.05 }); },
  thud(t) { tone(92, t, 0.2, 0.55, "sine", sfx(), 0.003, 0.4); hiss(t, 0.12, 480, 0.5, { type: "lowpass" }); for (let i = 0; i < 4; i++) hiss(t + 0.05 + i * 0.05, 0.06, rnd(700, 1900), 0.2); },
  // On wheels: the bell, the chain, breath behind his back.
  ring(t) { for (const d of [0, 0.13, 0.3]) for (const f of [2093, 2794, 4186]) tone(f * rnd(0.995, 1.005), t + d, 0.55, f > 4000 ? 0.018 : 0.05, "sine", sfx(), 0.001); },
  chain(t, v) { hiss(t, 0.018, rnd(3400, 5200), 0.1 * v, { q: 2 }); tone(rnd(900, 1100), t, 0.02, 0.018 * v, "square", sfx(), 0.001); },
  gust(t, v) { hiss(t, 0.7, 520, 0.2 * v, { attack: 0.3, q: 0.5, bend: 1.3 }); },
  pant(t, v) { for (const d of [0, 0.17]) { hiss(t + d, 0.12, d ? 900 : 1300, 0.2 * v, { attack: 0.04, q: 1.4 }); tone(75, t + d, 0.06, 0.2 * v, "sine", sfx(), 0.003, 0.6); } },
}));
