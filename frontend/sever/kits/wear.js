// What protects him, made at the bench: see kits.js. Finished it is the same thing as on himself: how it is cut is in armour.js and legs.js.
// Everything is drawn as it is when it is done, show(0) takes it back. Each of them has one moment: five plates that rattle are silent at
// once, a sheet of steel swells up, a roll of kevlar runs down, film comes off two black mirrors, brown boots stand there black.
import { bend, lay, wipe } from "./tailor.js";
import { beat, ends, flash, gone, hard, span, star } from "./shapes.js";
import { clamp, mix, out, soft } from "../skin.js";
import * as A from "./armour.js";
import * as L from "./legs.js";
import "./wearsound.js";

const { abs, cos, exp, floor, max, min, sin, PI: P } = Math;
// It still lies there by itself, as he knows it from his bag.
const alone = (c, u) => !c.q.in && u < 1;
// Something springs to its end: it goes beyond it and swings back. v: from 0 to 1, how fast, how often.
const spring = (v, fast = 7, often = 17) => (v < 1 ? 1 - exp(-v * fast) * cos(v * often) * (1 - v) : 1);
// A curve that goes up and comes down again.
const arc = (v) => sin(clamp(v) * P);
// A quick hand lays the next part down while he still works on the one before: it waits beside it, or it would hide what he does. to: where.
// busy() says so at every step of the work, waits() is asked as soon as the next one is in, comes() lets it go to its place at the end.
const busy = (c, u) => { c.q.busy = u < 1; };
const waits = (c, u, id, [a, b]) => { const w = c.q.in && c.part(id).q.busy; if (w || !c.live) { c.q.beside = w && [a, b]; c.slide(c.body, w ? a * soft(u) : 0, w ? b * soft(u) : 0, w ? -0.05 * arc(u) : 0); } return w; };
const comes = (c, id) => { const p = c.part(id), to = p.q.beside; if (!to) return; p.q.beside = null; if (!c.live) return c.slide(p.body, 0, 0); c.move(0.26, (v) => c.slide(p.body, to[0] * (1 - soft(v)), to[1] * (1 - soft(v)), -0.05 * arc(v)), () => { c.slide(p.body, 0, 0); c.play("desk-cloth"); c.push(0, 50, 0); }); };

// ---------- the vest ----------
// His tape goes across the line where the plates meet, and comes back below it.
const [T1, T2] = A.ROWS.map((y) => A.PLACE(0, y, 0)[1]), TX = A.PLACE(A.HALF, 0, 0)[0] + 0.03, CLIPS = [-1, 1].map((e) => A.PLACE(e * 0.102, 1.414, 0.15)), TUCKED = [-0.018, 0.355];
function vestState(c, { left, right, tight, radio }) {
  bend(c.part("back").own("all"), A.vestBack, { left: 1 - left, right: 1 - right, wings: 1 - tight });
  bend(c.own("all"), A.vestFront, { slack: 1 - 0.22 * (left + right) - 0.56 * tight });
  c.slide(c.own("one"), 0, 0.016 * (1 - left)); c.slide(c.own("two"), 0, 0.016 * (1 - right));
  c.slide(c.own("radio"), TUCKED[0] * (1 - radio), TUCKED[1] * (1 - radio), 0.004 * (1 - radio) - 0.09 * arc(radio)); c.spin(c.own("radio"), radio < 1 ? 0.1 * (1 - radio) - 2 * P * soft(radio) : 0);
}

// The roll of tape at this place of the paper.
const rolls = (c, a, b, x = 0) => c.slide(c.own("_roll"), a - A.ROLL[0], b - A.ROLL[1], x);

// ---------- the armour ----------
// The three places the hammer tests. How far the plate stands off until he has pressed it in, and its bolts until then.
const HITS = [[-0.012, -0.118], [-0.172, -0.172], [0.172, -0.172]], STANDS = 0.04, LOOSE = [0, 0, 0, 0];

export const KIT = {
  // ---------------------------------------------------------------- a back that falls open, five rattling plates, tape, a cover and two clicks
  vest: {
    where: "bench", scale: 400, at: [0, 6], show: "sway", left: "ingot",
    parts: [
      {
        id: "back", name: "Спинка", at: [-219, 62, 0], from: [0, 0.08], sound: "cloth",
        draw(o) { lay(o.own("all"), A.vestBack({})); },
        // It falls open like a shell: there the iron goes in.
        act: { sec: 0.34, sound: ["desk-leather", 0.7], show(u, c) { const k = alone(c, u) ? 0 : spring(u, 6, 12); bend(c.own("all"), A.vestBack, { left: k, right: alone(c, u) ? 0 : spring(clamp(u * 1.2 - 0.2), 6, 12), wings: k }); } },
      },
      {
        id: "plates", name: "Пластины", at: [228, -68, 0], from: [0, -0.1], sound: "steel",
        draw(o) { lay(o.own("all"), A.plates({})); lay(o.own("tape"), A.strips({})); lay(o.own("_roll", [...A.ROLL, 0]), A.tapeRoll()); },
        act: {
          sec: 0.6,
          show(u, c) {
            const off = alone(c, u), fly = [0, 1, 2, 3, 4].map((i) => (off ? 0 : soft(clamp((u - i * 0.15) / 0.36)))), k = off ? 0 : soft(clamp(u * 1.3));
            bend(c.own("all"), A.plates, { fly });
            gone(c, "_roll", u >= 1 && !c.q.in);
            rolls(c, mix(A.ROLL[0], -TX, k), mix(A.ROLL[1], T1, k), -0.05 * arc(k)); c.spin(c.own("_roll"), k * 5);
            fly.forEach((f, i) => beat(c, "fell" + i, f >= 1, () => { c.play("wear-plate", 0.8, i / 4); c.push((i % 3) * 16 - 16, 34, 0.04); const [a, b] = [[-0.07, -0.05], [0.07, -0.05], [-0.1, 0.16], [0, 0.16], [0.1, 0.16]][i]; c.sparks(a, b, 2, 0xe8f0ff); }));
            if (!c.live || u < 1) return;
            // Nothing holds them: they tremble until the tape has come to them.
            c.held = 0;
            c.play("wear-rattle", 0.7);
            c.move(40, (v) => { if (c.held >= 1) return; const t = v * 40; bend(c.own("all"), A.plates, { t, shake: [0.28, 0.72, 0.18, 0.5, 0.82].map((x) => (c.held > x ? 0 : 0.55 + 0.45 * exp(-t * 1.6))) }); });
          },
        },
        then: {
          do: "pull", text: "Приклейте пластины", tool: "hand", sound: "desk-tape", from: [-TX + 0.02, T1], to: [TX - 0.02, T1],
          show(u, c) {
            if (ends(c, u)) return;
            busy(c, u); if (u >= 1 && c.live) c.wait(0.3, () => comes(c, "front")); else if (u >= 1) comes(c, "front");
            const all = c.own("all"), roll = c.own("_roll"), set = (one, two) => bend(c.own("tape"), A.strips, { one, two }), at = (k, x) => { rolls(c, x, k ? T2 : T1); c.spin(roll, (x / 0.07) * (k ? -1 : 1)); };
            if (c.live && floor(u * 5) > floor((c.held || 0) * 5)) c.play("wear-rattle", 0.5 * (1 - u));
            c.held = u;
            if (u < 1) { set(u, 0); if (c.q.in) { at(0, mix(-TX, TX - 0.03, u)); gone(c, "_roll", false); } return; }
            bend(all, A.plates, { shake: [0, 0, 0, 0, 0], t: 0 });
            if (!c.live) { set(1, 1); gone(c, "_roll", true); return; }
            // The strip is torn off, and the second one shoots back by itself. All five are silent.
            c.play("wear-tear"); c.quake(0.5); c.push(70, 0, 0.1);
            set(1, 0);
            c.move(0.1, (v) => rolls(c, TX - 0.03, mix(T1, T2, soft(v))), () => { c.play("desk-tape", 0.9); c.move(0.2, (v) => { set(1, out(v)); at(1, mix(TX - 0.03, -TX, out(v))); }, () => { set(1, 1); c.play("wear-tear", 0.8); c.push(-50, 0, -0.06); c.move(0.16, (v) => c.grow(roll, 1 - v), () => { c.grow(roll, 1); gone(c, "_roll", true); }); }); });
          },
        },
      },
      {
        id: "front", name: "Чехол", at: [212, 46, 0], from: [0, 0.1], sound: "cloth",
        draw(o) { lay(o.own("all"), A.vestFront({})); lay(o.own("one"), A.buckle(-1)); lay(o.own("two"), A.buckle(1)); lay(o.own("radio", [...A.PLACE(0.1, 1.468, 0.14), 0]), A.radio()); lay(o.own("lamp"), A.lamp()); },
        // It sinks onto the iron, and the plates press through.
        act: { sec: 0.26, sound: ["desk-puff", 0.6], show(u, c) { waits(c, u, "plates", [0.48, 0.06]); if (c.q.in) bend(c.own("all"), A.vestFront, { slack: 1 - 0.9 * (1 - spring(u, 8, 9)) }); } },
      },
    ],
    last: {
      do: "hit", text: "Защёлкните ремни", on: "front", at: CLIPS, tool: "hand", sound: "wear-strap",
      show(u, c) {
        if (ends(c, u)) return;
        const d = c.q, to = [clamp(u * 2), clamp(u * 2 - 1)], from = d.at || [0, 0], turn = (d.turn = (d.turn || 0) + 1);
        d.at = to;
        if (u < 1 || !c.live) c.grow(c.own("lamp"), u >= 1 ? 1 : 0);
        if (!c.live) return vestState(c, { left: to[0], right: to[1], tight: u >= 1 ? 1 : 0, radio: u >= 1 ? 1 : 0 });
        // The strap is thrown over his shoulder and drawn into its buckle, and the front comes up on this side.
        const last = u >= 1, now = [...from];
        c.move(0.17, (v) => { if (d.turn === turn) { const k = spring(v, 5, 8); [0, 1].forEach((i) => { now[i] = mix(from[i], to[i], k); }); vestState(c, { left: now[0], right: now[1], tight: 0, radio: 0 }); } }, () => { const i = last ? 1 : 0; if (to[i] >= 1) { c.quake(0.4); c.push(i ? 30 : -30, 70, i ? 0.1 : -0.1); c.sparks(...CLIPS[i], 4, 0xe8f4ff); } });
        if (!last) return;
        // Then everything is drawn tight at once: out of the limp thing comes a hard one. The radio jumps out of its pouch onto the strap.
        c.wait(0.2, () => {
          c.play("wear-tight"); c.quake(1); c.push(0, 60, 0.05);
          for (const [a, b] of [[-0.24, 0.13], [0.24, 0.13], [0, 0.3]]) c.dust(a, b, 1, 0xe0d4b4);
          c.move(0.42, (v) => { const t = spring(v, 7, 15); vestState(c, { left: 1, right: 1, tight: v < 1 ? min(1.12, t) : 1, radio: soft(clamp(v * 1.6)) }); c.body.position.x = v < 0.5 ? -0.035 * arc(v * 2) : 0; });
          c.wait(0.26, () => { c.play("desk-click", 0.8); c.push(20, 40, 0.06); });
          c.wait(0.34, () => { c.play("wear-radio"); [0, 0.1, 0.18].forEach((t, i) => c.wait(t, () => c.grow(c.own("lamp"), i === 1 ? 0 : 1))); c.sparks(0.13, -0.24, 3, 0x9dff8a); });
        });
      },
    },
  },

  // ---------------------------------------------------------------- a flat sheet swells up under his finger, a cover, a band that is wound on
  helmet: {
    where: "bench", scale: 400, at: [0, -4], show: "sway", left: "steel",
    parts: [
      {
        id: "sheet", name: "Лист", at: [-215, 66, 0], from: [0, -0.1], sound: "steel",
        draw(o) { lay(o.own("all"), A.dome({})); },
        // It tips over and rocks like a coin until it lies still.
        act: { sec: 0.34, sound: ["wear-coin", 0.8], show(u, c) { bend(c.own("all"), A.dome, { tip: alone(c, u) ? 0 : out(min(1, u * 2.4)), rock: alone(c, u) || u >= 1 ? 0 : 0.17 * exp(-u * 4.2) * sin(u * 27) * min(1, u * 5) }); } },
        then: {
          do: "hold", text: "Выдавите купол", tool: "hand", at: [-0.02, 0.1], sec: 1, sound: "wear-swell",
          show(u, c) {
            if (ends(c, u)) return;
            busy(c, u);
            // Whoever was quick has laid the cover on it already: it is lifted by the steel.
            const lid = c.part("cover"), set = (swell) => { bend(c.own("all"), A.dome, { swell: lid.q.in ? min(1, swell) : swell }); if (lid.q.in) bend(lid.own("all"), A.cover, { flat: 1 - clamp(swell) }); };
            if (u < 1) return set(u < 0.03 ? 0 : 0.84 * u + 0.006 * sin(u * 90) * u);
            if (!c.live) return set(1);
            // It jumps into its form, and everything on the bench hears it.
            c.play("wear-gong"); c.quake(1); c.hop(0.7); c.push(0, 90, 0.1);
            for (const [a, b] of [[-0.26, 0.08], [0.25, 0.08], [0, 0.17]]) c.dust(a, b, 1, 0xd8dce0);
            c.sparks(0, -0.16, 10, 0xe4eeff);
            c.move(0.5, (v) => set(1 - 0.16 * exp(-v * 9) * cos(v * 26) * (1 - v)));
          },
        },
      },
      {
        id: "cover", name: "Чехол", at: [212, 92, 0], from: [0, -0.16], sound: "cloth",
        draw(o) { lay(o.own("all"), A.cover({})); },
        // It slides down over the steel, and its edge jumps in below the brim.
        act: { sec: 0.42, sound: ["desk-puff", 0.7], show(u, c) { const off = alone(c, u), v = clamp(u * 1.3); if (c.q.in && c.part("sheet").q.busy) { if (u < 0.1) bend(c.own("all"), A.cover, { flat: 1, on: 1 }); return; } bend(c.own("all"), A.cover, { flat: off ? 1 : 0, on: off ? 1 : v < 1 ? 0.94 * soft(v) : 1 - 0.06 * exp(-(u - 0.77) * 30) }); beat(c, "over", u > 0.74, () => { c.play("desk-click", 0.6); c.push(0, 60, 0); for (const a of [-0.24, 0.24]) c.dust(a, 0.08, 1, 0xa8b894); }); } },
      },
      {
        id: "belt", name: "Ремень", at: [224, -136, 0], from: [0.1, 0.05], sound: "leather",
        draw(o) { lay(o.own("belt"), A.belt({})); lay(o.own("chin"), A.chin({})); lay(o.own("_coil"), A.coil({})); },
        // The strap falls out of it, and the roll runs over to the right: from there the band comes.
        act: {
          sec: 0.34,
          show(u, c) {
            const off = alone(c, u), way = off ? 0 : soft(clamp(u * 1.25));
            c.grow(c.own("chin"), off ? 0 : clamp(u * 3.2)); if (!off) bend(c.own("chin"), A.chin, { swing: u < 1 ? exp(-u * 3) * sin(u * 15) : 0 });
            bend(c.own("belt"), A.belt, { lead: way }); bend(c.own("_coil"), A.coil, { way, turn: off ? 0 : -2 * P * (1 - way) });
            gone(c, "_coil", u >= 1 && !c.q.in);
            beat(c, "falls", u > 0.25 && c.q.in, () => c.play("desk-leather", 0.6));
          },
        },
      },
    ],
    // He turns the whole helmet, and it winds the band onto itself.
    last: {
      do: "turn", text: "Обмотайте каску", on: "belt", at: [-0.02, 0.0], r: 0.12, turns: 2, tool: "hand", sound: "desk-wind",
      show(u, c) {
        if (ends(c, u)) return;
        const set = (run, spin, swing = 0) => { bend(c.own("belt"), A.belt, { run, more: spin }); bend(c.own("chin"), A.chin, { spin: A.spun(run) + spin, swing }); bend(c.part("cover").own("all"), A.cover, { spin: A.spun(run) + spin }); bend(c.part("sheet").own("all"), A.dome, { spin: A.spun(run) + spin }); };
        bend(c.own("_coil"), A.coil, { left: 1 - u, turn: u * 26 });
        gone(c, "_coil", u >= 1);
        if (u < 1 || !c.live) return set(u, 0, u < 1 ? 0.5 * sin(u * 30) * min(1, u * 9) : 0);
        // It runs on a little, comes back, and a pin holds the band.
        c.play("wear-strap", 0.9); c.quake(0.5); c.sparks(0.1, 0.0, 6, 0xffe0a0);
        c.move(0.5, (v) => set(1, v < 1 ? -0.34 * exp(-v * 5) * sin(v * 10) : 0, exp(-v * 4) * sin(v * 17) * 0.9));
        c.wait(0.16, () => c.play("wear-gleam", 0.7));
      },
    },
  },

  // ---------------------------------------------------------------- his own vest, kevlar that runs down over it, steel, and the hammer that bounces off
  armor: {
    where: "bench", scale: 400, at: [0, 2], show: "sway", left: "kevlar",
    parts: [
      {
        id: "vest", name: "Жилет", at: [-232, 14, 0], from: [0.1, 0], sound: "leather", act: "press",
        draw(o) { const q = o.own("all"); lay(q, A.vestBack({}, A.under)); lay(q, A.vestFront({}, A.under)); for (const e of [-1, 1]) lay(q, A.buckle(e, A.under)); lay(o.own("radio"), A.radio(A.under)); },
      },
      {
        id: "kevlar", name: "Кевлар", at: [-222, 146, 0], from: [0, -0.1], sound: "cloth",
        draw(o) { lay(o.own("all"), A.suit({})); },
        // The roll is so heavy that the vest gives way below it, and the tape that held it tears.
        act: { sec: 0.42, show(u, c) { const off = alone(c, u), v = clamp(u * 2.2); bend(c.own("all"), A.suit, { flat: off ? 1 : u >= 1 ? 0 : 1 - soft(v), high: off || u >= 1 ? 0 : arc(v), held: off ? 1 : u > 0.5 ? 0 : 1, rock: off || u < 0.45 || u >= 1 ? 0 : exp(-(u - 0.45) * 6) * sin((u - 0.45) * 22) }); c.grow(c.part("vest").own("radio"), u >= 1 || (c.q.in && u > 0.42) ? 0 : 1); beat(c, "fell", u > 0.46 && c.q.in, () => { c.play("wear-drop"); c.play("wear-tear", 0.7); c.quake(0.8); c.push(0, 110, 0.05); for (const a of [-0.2, 0.2]) c.dust(a, -0.24, 1, 0xe0d4b4); }); } },
        then: {
          do: "pull", text: "Раскатайте кевлар", tool: "hand", sound: "wear-roll", from: [0, -0.235], to: [0, 0.15],
          show(u, c) {
            if (ends(c, u)) return;
            const all = c.own("all"), vest = c.part("vest"), set = (run, arms) => bend(all, A.suit, { run, arms });
            c.hide(vest.own("all"), u >= 1); if (c.q.in) c.grow(vest.own("radio"), 0);
            if (u < 1) return set(0.95 * u, 0);
            if (!c.live) return set(1, 1);
            // The last of it flaps over, and two small rolls run down both arms.
            c.play("desk-cloth", 0.9); c.push(0, 80, 0);
            c.move(0.08, (v) => set(0.95 + 0.05 * v, 0), () => { c.play("wear-roll", 0.8, 0.6); c.move(0.3, (v) => set(1, soft(v) ** 0.8), () => { set(1, 1); c.play("desk-cloth", 0.7); for (const e of [-1, 1]) c.dust(e * 0.18, 0.27, 1, 0xa8b094); c.push(0, 50, 0); }); });
          },
        },
      },
      {
        id: "shells", name: "Плечи", at: [212, 120, 0], from: [0, 0.1], sound: "steel",
        draw(o) { lay(o.own("all"), A.shells({})); },
        act: { sec: 0.46, show(u, c) { const f = [0, 0.16, 0.42, 0.58].map((a) => (alone(c, u) ? 0 : soft(clamp((u - a) / 0.38)))); bend(c.own("all"), A.shells, { far: f }); f.forEach((v, i) => beat(c, "on" + i, v >= 1, () => { c.play("wear-plate", i < 2 ? 0.9 : 0.6, i / 3); c.push(i % 2 ? 50 : -50, 30, i % 2 ? 0.1 : -0.1); c.sparks((i % 2 ? 1 : -1) * 0.19, i < 2 ? -0.18 : 0.16, 3, 0xe8f0ff); })); } },
      },
      {
        id: "plate", name: "Плита", at: [222, 19, 0], from: [0, -0.12], sound: "steel",
        draw(o) { lay(o.own("all"), A.chestplate({})); },
        // It falls from high above, everything gives way, and it lies there askew and stands off.
        act: { sec: 0.34, show(u, c) { const off = alone(c, u); beat(c, "fell", u > 0, () => { c.play("wear-slab"); c.quake(1); c.hop(0.8); c.push(0, 150, 0.1); for (const a of [-0.17, 0.17]) c.dust(a, -0.02, 1, 0xc8ccb8); c.sparks(0, -0.12, 8, 0xe8f0ff); }); bend(c.own("all"), A.chestplate, { high: off ? 0 : STANDS + (u < 1 ? 0.04 * exp(-u * 5) * abs(cos(u * 11)) : 0), tilt: off ? 0 : 0.8 + (u < 1 ? exp(-u * 4) * sin(u * 16) : 0), bolts: off ? A.FIRM : LOOSE }); } },
        // Under his hand it sinks into the kevlar, and its four bolts jump in one after the other.
        then: {
          do: "hold", text: "Вдавите плиту", tool: "hand", at: A.chestAt(0, 1.3), sec: 0.95,
          show(u, c) {
            if (ends(c, u)) return;
            const far = (c.most = c.live ? max(c.most || 0, u) : u), bolts = [0.3, 0.5, 0.7, 0.9].map((t) => soft(clamp((far - t) / 0.09)));
            bolts.forEach((v, i) => beat(c, "bolt" + i, v > 0.5, () => { c.play("wear-plate", 0.45, 0.4 + i * 0.2); c.play("desk-click", 0.7); c.sparks(...A.chestAt(...A.BOLTS[i]), 4, 0xfff0c8); c.push(i % 2 ? 24 : -24, 20, 0); }));
            bend(c.own("all"), A.chestplate, { high: u < 1 ? STANDS * (1 - soft(u)) : 0, tilt: u < 1 ? 0.8 * (1 - soft(u)) : 0, bolts: u < 1 ? bolts : A.FIRM });
            if (!c.live || u < 1) return;
            c.most = 0;
            c.play("desk-hook"); c.quake(0.9); c.push(0, 90, 0);
          },
        },
      },
      {
        id: "girdle", name: "Пояс", at: [212, -96, 0], from: [0, 0.12], sound: "leather",
        draw(o) { lay(o.own("all"), A.girdle({})); },
        act: { sec: 0.34, show(u, c) { const on = u < 1 && c.q.in; bend(c.own("all"), A.girdle, { open: on ? max(0, 1 - u * 3.4) : 0, swing: on ? exp(-max(0, u - 0.3) * 4) * sin(u * 16) : 0 }); beat(c, "shut", u > 0.3, () => { c.play("desk-hook", 0.8); c.sparks(0, 0.15, 5, 0xffe6b0); c.push(0, 50, 0); }); } },
      },
    ],
    // He tests it. It does not give way: the hammer flies back.
    last: {
      do: "hit", text: "Проверьте броню", on: "plate", at: HITS, tool: "hammer", sound: "wear-bare",
      show(u, c) {
        if (ends(c, u)) return;
        if (!c.live) { c.blows = 0; return; }
        const i = min(2, floor(u * 3 - 0.01)), full = u * 3 >= i + 1 - 0.01, [a, b] = HITS[i], ids = ["plate", "shells", "girdle", "kevlar"];
        c.play("wear-bounce", full ? 1 : 0.6, i);
        c.quake(full ? 1 : 0.5); c.hop(full ? 0.6 : 0.25); c.push([0, -90, 90][i], full ? 130 : 60, [0, -0.25, 0.25][i]);
        for (const [n, hex] of [[9, 0xffc86a], [6, 0xfff2c8]]) c.sparks(a, b, full ? n : 3, hex);
        // All of it jumps, and lies there as if nothing had happened.
        const turn = (c.q.turn = (c.q.turn || 0) + 1);
        c.move(0.3, (v) => { if (c.q.turn !== turn) return; const k = v < 1 ? exp(-v * 6) * sin(v * 15) : 0; for (const id of ids) { c.part(id).body.position.x = 0.02 * k; } bend(c.own("all"), A.chestplate, { tilt: [0, -1, 1][i] * 0.35 * k }); bend(c.part("girdle").own("all"), A.girdle, { swing: [0.3, -1, 1][i] * 0.5 * (v < 1 ? exp(-v * 3) * sin(v * 13) : 0) }); });
        if (u < 1) return;
        // And then the light runs over its plates, one after the other.
        [[-0.17, -0.17], [0, -0.1], [0.17, -0.17], [-0.2, 0.17], [0.2, 0.17], [0, 0.26]].forEach(([x, y], k) => c.wait(0.18 + k * 0.05, () => c.sparks(x, y, 5, 0xdff0ff)));
        c.wait(0.2, () => c.play("wear-gleam")); c.wait(0.42, () => c.play("wear-gleam", 0.8, 1));
      },
    },
  },

  // ---------------------------------------------------------------- his jeans, kevlar over them, scissors, and the film from both knees
  pads: {
    where: "bench", scale: 400, at: [0, -8], show: "sway", left: "plastic",
    parts: [
      { id: "jeans", name: "Джинсы", at: [224, 16, 0], from: [0.1, 0], sound: "cloth", draw(o) { lay(o.own("all"), L.jeans({})); }, act: { sec: 0.28, show(u, c) { bend(c.own("all"), L.jeans, { swing: u < 1 && c.q.in ? exp(-u * 4) * sin(u * 14) : 0 }); } } },
      {
        id: "kevlar", name: "Кевлар", at: [-212, -6, 0], from: [0, -0.1], sound: "cloth",
        draw(o) { lay(o.own("all"), L.kevlar({})); lay(o.own("waist"), L.waist()); lay(o.own("pouches"), L.pouches()); lay(o.own("_thread"), L.thread()); },
        // The roll lands at his waist and runs down over both legs: for a moment his trousers are a skirt.
        act: {
          sec: 0.52,
          show(u, c) {
            const off = alone(c, u), v = clamp((u - 0.18) / 0.72);
            bend(c.own("all"), L.kevlar, { run: off ? 0.1 : 0.1 + 0.9 * soft(v), flat: off ? 1 : 1 - soft(clamp(u * 5.5)) });
            c.grow(c.own("waist"), off ? 0 : clamp((u - 0.86) * 12));
            // Nothing is to be seen of his jeans from now on, not even a stitch.
            c.hide(c.part("jeans").own("all"), u >= 1 && c.q.in);
            beat(c, "lands", u > 0.16 && c.q.in, () => { c.play("wear-drop", 0.7); c.push(0, 60, 0); });
            [0.3, 0.45, 0.6, 0.75].forEach((t, i) => beat(c, "run" + i, u > t && c.q.in, () => c.play("wear-roll", 0.6, t)));
            beat(c, "belt", u > 0.92 && c.q.in, () => { c.play("desk-hook", 0.6); c.sparks(0, -0.33, 4, 0xe8f0ff); });
          },
        },
        then: {
          do: "cut", text: "Разрежьте штанины", tool: "scissors", path: [0, 1].map((u) => L.onPants(0, L.slit(u), 0).slice(0, 2)), falls: "_thread",
          show(u, c) {
            if (ends(c, u)) return;
            busy(c, u); if (u >= 1) comes(c, "shields");
            bend(c.own("all"), L.kevlar, { cut: u });
            c.hide(c.part("jeans").own("all"), u >= 1 || c.q.in); c.grow(c.own("_thread"), u > 0.5 && u < 1 ? 1 : 0);
            if (u < 1 || !c.live) { c.grow(c.own("pouches"), u >= 1 ? 1 : 0); return; }
            // Two legs again, and a pouch jumps out on each of them.
            c.play("desk-puff", 0.8); c.push(0, 50, 0);
            c.move(0.26, (v) => c.grow(c.own("pouches"), v < 1 ? max(0.02, spring(v, 6, 11)) : 1));
            for (const e of [-1, 1]) c.dust(e * 0.17, -0.05, 1, 0xa8b094);
          },
        },
      },
      {
        id: "shields", name: "Щитки", at: [-216, 106, 0], from: [0, 0.1], sound: "box",
        draw(o) { lay(o.own("straps"), L.straps({})); lay(o.own("shells"), L.shells()); lay(o.own("gloss"), L.gloss()); lay(o.own("_film"), L.film({})); L.KNEES.forEach(([a, b], i) => star(o, "_star" + i, a, b, 0.09)); },
        act: {
          sec: 0.3,
          show(u, c) {
            const off = alone(c, u);
            waits(c, u, "kevlar", [-0.46, 0]);
            bend(c.own("straps"), L.straps, { tight: off ? 0 : soft(clamp(u * 1.5 - 0.3)) });
            gone(c, "_film", u >= 1 && !c.q.in);
            for (const i of [0, 1]) c.grow(c.own("_star" + i), 0);
            beat(c, "wrap", u > 0.7 && c.q.in, () => { c.play("wear-tight", 0.55); c.push(0, 50, 0); });
          },
        },
      },
    ],
    last: {
      do: "pull", text: "Снимите плёнку", on: "shields", from: [L.KNEES[0][0] - 0.06, L.KNEES[0][1]], to: [L.KNEES[1][0] + 0.07, L.KNEES[1][1]], tool: "hand", sound: "wear-film",
      show(u, c) {
        if (ends(c, u)) return;
        const sheet = c.own("_film"), glow = (i) => { c.play("wear-gleam", 0.8, i); flash(c, "_star" + i, 0.34, 1.25); };
        c.come(c.own("gloss"), span(u, 0.06, 0.94), [[-0.16, 0], [0.16, 0]]);
        beat(c, "first", u > 0.52, () => glow(0));
        if (u < 1 || !c.live) { bend(sheet, L.film, { off: u, fly: 0 }); gone(c, "_film", u >= 1); return; }
        // It flies off the table, and both knees are black mirrors.
        c.play("wear-tear", 0.8); c.push(60, 0, 0.05);
        c.move(0.34, (v) => { bend(sheet, L.film, { off: 1, fly: v }); c.grow(sheet, v > 0.55 ? 1 - hard((v - 0.55) / 0.45) * 0.96 : 1); c.slide(sheet, 0.1 * v, -0.05 * v); }, () => { c.grow(sheet, 1); c.slide(sheet, 0, 0); gone(c, "_film", true); });
        c.wait(0.12, () => glow(1));
      },
    },
  },

  // ---------------------------------------------------------------- his low brown boots, a lining, high shafts, a lace, and the brush
  berets: {
    where: "bench", scale: 400, at: [12, -4], show: "sway", left: "hide",
    parts: [
      {
        id: "boots", name: "Ботинки", at: [-216, 67, 0], from: [0.1, 0], sound: "leather",
        draw(o) { lay(o.own("low"), L.low({})); lay(o.own("sole"), L.sole({})); lay(o.own("_socks"), L.socks({})); lay(o.own("gloss"), L.polish()); L.TIPS.forEach(([a, b], i) => star(o, "_star" + i, a, b, 0.14)); },
        // They step in: first the one behind, then the one in front.
        act: {
          sec: 0.42,
          show(u, c) {
            const h = alone(c, u) || u >= 1 ? 0 : [0.11 * max(0, 1 - hard(u * 2.9)), 0.11 * clamp(1 - hard(max(0, u - 0.34) * 2.9)) * min(1, u * 5)];
            for (const [n, f] of [["low", L.low], ["sole", L.sole], ["_socks", L.socks]]) bend(c.own(n), f, { lift: h });
            gone(c, "_socks", u >= 1 && !c.q.in);
            for (const i of [0, 1]) c.grow(c.own("_star" + i), 0);
            [0.35, 0.7].forEach((t, i) => beat(c, "step" + i, u > t && c.q.in, () => { c.play("wear-stomp", 0.9, i); c.quake(0.5); c.push(0, 90, i ? 0.08 : -0.08); c.dust(i ? 0.02 : -0.2, i ? 0.24 : 0.12, 1, 0xcbb999); }));
          },
        },
      },
      {
        id: "lining", name: "Подкладка", at: [232, -76, 0], from: [0, -0.15], sound: "cloth",
        draw(o) { lay(o.own("all"), L.lining({})); },
        // It goes in from above, and the old socks are no longer seen.
        act: { sec: 0.24, show(u, c) { const on = c.q.in && u < 1; bend(c.own("all"), L.lining, { up: on ? 0.05 * (1 - spring(u, 6, 10)) : 0 }); if (c.q.in || u >= 1) gone(c.part("boots"), "_socks", true); } },
      },
      {
        id: "shafts", name: "Голенища", at: [230, 92, 0], from: [0, -0.15], sound: "leather",
        draw(o) { lay(o.own("all"), L.shafts({})); lay(o.own("lace"), L.laces({})); },
        act: { sec: 0.24, show(u, c) { bend(c.own("all"), L.shafts, { up: c.q.in && u < 1 ? 0.045 * (1 - spring(u, 6, 10)) : 0 }); } },
        // At every crossing the open front closes a little more. The boot behind is laced half a beat later.
        then: {
          do: "sew", text: "Зашнуруйте берцы", path: L.lacing(), n: 6, r: 0.0001, sound: "wear-lace",
          show(u, c) {
            if (ends(c, u)) return;
            const set = (l) => { bend(c.own("all"), L.shafts, { laced: l }); bend(c.own("lace"), L.laces, { laced: l }); }, n = u * 6, back = clamp((n - 0.7) * 1.06, 0, 6);
            if (c.live && floor(n) > (c.n ?? 0)) { c.n = floor(n); c.push(floor(n) % 2 ? 22 : -22, -16, 0); }
            if (u < 1) return set([back, n]);
            c.n = 0;
            if (!c.live) return set(6);
            c.play("desk-hook", 0.6); c.quake(0.3);
            c.move(0.16, (v) => set([mix(back, 6, v), 6]), () => { set(6); c.play("desk-click", 0.6); });
          },
        },
      },
    ],
    last: {
      do: "rub", text: "Начистите до блеска", tool: "brush", on: "boots", sound: "wear-brush", path: [[0.22, 0.03], [-0.22, 0.13]], times: 3, x: -0.16,
      show(u, c) {
        if (ends(c, u)) return;
        // The first strokes bring the black, from the heels to the toes, the last one the shine.
        const far = clamp(u * 1.5), line = [[0.27, -0.04], [-0.29, 0.1]];
        for (const g of [c.own("low"), c.part("shafts").own("all")]) wipe(g, L.BROWNED, far, line);
        c.come(c.own("gloss"), span(u, 0.62, 1), line);
        if (!c.live) return;
        if (c.tool && u < 1 && (c.puff = (c.puff || 0) + 1) % 7 === 0) c.dust(c.tool[0], c.tool[1], 1, u < 0.6 ? 0x6a5138 : 0x8a8f92);
        if (u < 1) return;
        c.push(-40, 30, -0.05);
        L.TIPS.forEach((_, i) => c.wait(0.05 + i * 0.16, () => { c.play("wear-gleam", 0.9, i); flash(c, "_star" + i, 0.36, 1.5); }));
      },
    },
  },
};
