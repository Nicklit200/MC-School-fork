// The voice of the old siren, and what else can be heard before the shop in the town. Like every motor of the game it only
// lives as long as somebody asks for it: every call carries it a third of a second further, then it fades by itself.
import { desk, more } from "./sound.js";

let horn = null;
function build({ ac, sfx }) {
  const t = ac.currentTime, out = ac.createGain(), tin = ac.createBiquadFilter(), body = ac.createBiquadFilter(), pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
  // A tin funnel: nothing below, a strong middle.
  tin.type = "bandpass"; tin.frequency.value = 1150; tin.Q.value = 0.75;
  body.type = "peaking"; body.frequency.value = 760; body.Q.value = 1.1; body.gain.value = 7;
  out.gain.value = 0;
  tin.connect(body).connect(out).connect(pan).connect(sfx);
  const all = [["sawtooth", 1, 0.5], ["square", 1.004, 0.2], ["sawtooth", 0.5, 0.18]].map(([type, k, v]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = 600 * k; g.gain.value = v; o.connect(g).connect(tin); o.start(t); return { o, k }; });
  return { ac, out, pan, all, until: 0, next: 0 };
}
// t: for how long it has been howling, loud: how near it is, side: from where, tired: from 0 to 1, how empty the battery is.
export function wail(t, loud, side = 0, tired = 0) {
  const d = desk();
  if (!d) return;
  if (horn && (horn.ac !== d.ac || d.ac.currentTime > horn.until + 0.5)) horn = null;
  const now = d.ac.currentTime, h = (horn ??= build(d));
  h.until = now + 0.35;
  if (now < h.next) return;
  h.next = now + 0.04;
  // It climbs quickly and sinks slowly. In the beginning it has to get up from below.
  const u = (t % 3.4) / 3.4, wave = u < 0.38 ? Math.sin(((u / 0.38) * Math.PI) / 2) : 0.5 + 0.5 * Math.cos(((u - 0.38) / 0.62) * Math.PI), start = Math.min(1, t / 1.1), f = (430 + 560 * wave) * (0.45 + 0.55 * start) * (1 - 0.42 * tired - (tired ? 0.05 * Math.sin(t * 17) * tired : 0));
  for (const { o, k } of h.all) { o.frequency.setTargetAtTime(f * k, now, 0.035); o.stop(now + 1); }
  h.pan.pan?.setTargetAtTime(Math.max(-1, Math.min(1, side)), now, 0.08);
  h.out.gain.cancelScheduledValues(now);
  h.out.gain.setTargetAtTime(0.21 * loud * (1 - 0.35 * tired), now, 0.05);
  h.out.gain.setTargetAtTime(0, h.until, 0.05);
}

more(({ tone, hiss, growl, rnd, sfx, echo }) => ({
  // Wires that are held together, a spark, and the relay.
  spark(t) { hiss(t, 0.05, 3400, 0.3); hiss(t + 0.07, 0.03, 5200, 0.24); tone(rnd(900, 1300), t, 0.03, 0.05, "square", sfx(), 0.001); if (Math.random() < 0.5) tone(118, t + 0.05, 0.22, 0.1, "sawtooth", sfx(), 0.01, 0.8); },
  relay(t) { for (const d of [0, 0.09]) { tone(1900, t + d, 0.02, 0.12, "square", sfx(), 0.001); hiss(t + d, 0.03, 2600, 0.3); } },
  // It has no strength left: down into the deep, and a click.
  dies(t, v = 1) { tone(620, t, 1.5, 0.16 * v, "sawtooth", sfx(), 0.02, 0.14); tone(312, t, 1.5, 0.12 * v, "square", sfx(), 0.02, 0.14); tone(1500, t + 1.45, 0.03, 0.06 * v, "square", sfx(), 0.001); },
  // Fists on the roof of a car, and on a shop window.
  clank(t, v = 1) { tone(rnd(150, 190), t, 0.13, 0.3 * v, "triangle", sfx(), 0.002, 0.6); hiss(t, 0.09, rnd(700, 1000), 0.36 * v, { q: 0.7 }); tone(rnd(480, 620), t, 0.2, 0.05 * v, "sine", sfx(), 0.002, 0.9); },
  pane(t, v = 1) { tone(rnd(105, 130), t, 0.14, 0.34 * v, "sine", sfx(), 0.002, 0.6); hiss(t, 0.06, 480, 0.3 * v, { type: "lowpass" }); for (const f of [2150, 3380]) tone(f * rnd(0.97, 1.03), t + 0.01, 0.16, 0.022 * v, "sine", sfx(), 0.002); },
  // Many feet that drag over the asphalt.
  tramp(t, v = 1) { hiss(t, 0.3, rnd(380, 620), 0.17 * v, { q: 0.6, attack: 0.08 }); hiss(t + rnd(0.05, 0.16), 0.2, rnd(900, 1500), 0.07 * v, { attack: 0.05 }); if (Math.random() < 0.4) growl(t, rnd(62, 88), 0.8, 0.2 * v); },
  // A shoulder against the door, and what stands behind it grates over the floor.
  shove(t) { tone(84, t, 0.18, 0.5, "sine", sfx(), 0.004, 0.55); hiss(t, 0.1, 360, 0.4, { type: "lowpass" }); },
  drag(t) { for (let i = 0; i < 5; i++) hiss(t + 0.05 + i * 0.05, 0.06, rnd(420, 900), 0.15, { q: 1.6 }); tone(rnd(190, 240), t + 0.06, 0.3, 0.05, "sawtooth", sfx(), 0.05, rnd(0.7, 1.2)); tone(rnd(520, 700), t + 0.1, 0.2, 0.02, "sawtooth", echo(), 0.04, 1.3); },
}));
