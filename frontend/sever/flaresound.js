// The burning flare beside his backpack, and the moment when he grabs it.
import { more } from "./sound.js";

more(({ tone, hiss, rnd, sfx }) => ({
  // Called again and again as long as he is near it: each piece runs into the next one.
  flare(t, v) { hiss(t, 0.46, rnd(3300, 3900), 0.16 * v, { attack: 0.1, q: 0.6, bend: 0.94 }); hiss(t, 0.44, 900, 0.1 * v, { attack: 0.12, q: 0.8 }); for (let i = 0; i < 3; i++) hiss(t + rnd(0, 0.3), 0.02, rnd(2600, 6200), 0.3 * v); },
  // Cloth that is pulled up, the buckle, and then the weight of it on his back.
  strap(t, v) { hiss(t, 0.14, 1500, 0.4 * v, { attack: 0.02, bend: 1.8, q: 0.9 }); hiss(t + 0.1, 0.24, 620, 0.34 * v, { attack: 0.06, bend: 2.3, q: 1.2 }); for (const [d, f] of [[0.3, 2400], [0.335, 1750]]) tone(f, t + d, 0.05, 0.09 * v, "triangle", sfx(), 0.001, 0.7); tone(122, t + 0.36, 0.16, 0.5 * v, "sine", sfx(), 0.003, 0.55); hiss(t + 0.36, 0.1, 420, 0.5 * v, { type: "lowpass" }); tone(587, t + 0.4, 0.16, 0.09 * v, "triangle", sfx(), 0.004, 1); tone(880, t + 0.5, 0.26, 0.09 * v, "triangle", sfx(), 0.004, 1); },
}));
