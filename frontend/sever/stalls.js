// Who lives on the roof of the trading city: four behind their tables, one behind the door, some at their fires, and a dog.
// And the window of the trade: on the left what she takes, on the right what she gives, one tap and it is done. What is on
// the tables comes from market.js, where everything stands from rooftop.js.
import { SPOTS8 } from "./city.js";
import { X8, Z8 } from "./mall.js";
import { ITEMS } from "./data.js";
import { count } from "./inventory.js";
import { FACES, ball, beast, box, clone, coarsely, cyl, dispose, fuse, human, pose } from "./models.js";
import { living, rest } from "./folk3d.js";
import { apart } from "./dice.js";
import { DOG, DWELLERS, STALLS, behind } from "./rooftop.js";
import { PRINT, TRADERS, deal, dealNo, lackPrints, offers } from "./market.js";
import { title } from "./prints.js";
import "./market.css";

const { hypot, sin, cos, atan2, min, max, random, PI } = Math, turned = (a) => atan2(sin(a), cos(a)), ease = (t) => { const v = max(0, min(1, t)); return v * v * (3 - 2 * v); };
// ---------- how they look ----------
const scarf = (hex, knot) => (k, part) => { if (part === "head") k.add("plain", ball, hex, [0, 0.19, -0.02], [0.26, 0.25, 0.28]).add("plain", ball, hex, [0, 0.03, -0.13], [0.14, 0.16, 0.1], [0.4, 0, 0]).add("plain", ball, knot, [0.03, 0.09, -0.16], [0.07, 0.06, 0.06]); };
const PEOPLE = {
  // The one with the food: a green apron, a red scarf.
  food: { who: "food", female: true, skin: 0xe0aa88, hairColor: 0x7a5a3c, hair: 1, top: 0xf0e4c8, apron: 0x3a8a4a, pants: 0x5a4a5c, boots: 0x5e4028, bare: true, more: scarf(0xc83a30, 0xe85a48) },
  // Everything about him has something in a pocket.
  parts: { who: "parts", skin: 0xd09a78, hairColor: 0x2c2622, hair: 1, beard: 1, top: 0x2f6ea8, trim: 0x24486a, pants: 0x34485a, boots: 0x2a2624, cap: 0xe08a2c, capTrim: 0xa85c18, bare: true, more(k, part) { if (part === "torso") { k.add("plain", box, 0x24486a, [0, 0.12, 0.13], [0.3, 0.3, 0.03]); for (const i of [-1, 1]) k.add("plain", box, 0x24486a, [i * 0.1, 0.38, 0.115], [0.05, 0.3, 0.03]).add("shiny", cyl, 0xc8d0d4, [i * 0.07, 0.17, 0.155], [0.03, 0.16, 0.03]); } if (part === "head") for (const i of [-1, 1]) k.add("shiny", cyl, 0x8ac0dc, [i * 0.05, 0.255, 0.11], [0.085, 0.03, 0.085], [1.2, 0, 0]); } },
  // He counts gold without looking at it.
  arms: { who: "arms", skin: 0xb8846a, hairColor: 0x3a2e28, hair: 5, beard: 2, top: 0x3c3a38, armor: 0x2c3430, pouch: 0x4a4038, pants: 0x3a3e36, boots: 0x1c1a18, wide: 1.2, bare: true, more(k, part) { if (part === "head") k.add("plain", box, 0x141212, [0.045, 0.165, 0.115], [0.075, 0.05, 0.02]).add("plain", box, 0x141212, [0, 0.2, 0.02], [0.225, 0.016, 0.24], [0, 0, -0.18]); if (part === "torso") k.add("plain", box, 0x6a4a2c, [0, 0.24, 0.17], [0.06, 0.56, 0.02], [0, 0, 0.6]); } },
  // As old as some of his maps.
  maps: { who: "maps", skin: 0xe0b498, hairColor: 0xeeeae2, hair: 5, beard: 2, top: 0x6a4a8a, coat: 0x5a3e78, trim: 0xd8b060, pants: 0x4a4048, boots: 0x3a2e28, hat: 0x7a5a3a, more(k, part) { if (part === "head") { k.add("plain", ball, 0xeeeae2, [0, -0.03, 0.07], [0.15, 0.26, 0.1]); for (const i of [-1, 1]) k.add("shiny", cyl, 0xd8b050, [i * 0.047, 0.155, 0.122], [0.07, 0.014, 0.07], [1.5, 0, 0]); } if (part === "torso") k.add("plain", box, 0xd8b060, [0, 0.2, 0.125], [0.03, 0.5, 0.02]); } },
  guard: { who: "guard", skin: 0xc89070, hairColor: 0x2a2420, hair: 1, beard: 1, top: 0x4a5a3c, trim: 0x8a7656, jacket: true, vest: true, pants: 0x3e4638, boots: 0x23221f, cap: 0x3c4a3a, capTrim: 0x5a6a50 },
  keeper: { who: "keeper", female: true, skin: 0xd8a080, hairColor: 0x8a3a20, hair: 3, top: 0x5a4a3c, trim: 0x3a2e26, jacket: true, armor: 0x3c4638, pants: 0x2f3a44, boots: 0x3a2a20 },
  cook: { who: "cook", skin: 0xb07a58, hairColor: 0x1e1a18, hair: 5, beard: 3, top: 0xe8e0d0, apron: 0xc8b89a, pants: 0x46423c, boots: 0x2a2420, wide: 1.14, bare: true },
  smoker: { who: "smoker", skin: 0xd8a484, hairColor: 0x9a968e, hair: 0, beard: 2, top: 0x8a5a3a, trim: 0xb89a6a, jacket: true, pants: 0x3f4a56, boots: 0x3a2a20 },
  washer: { who: "washer", female: true, skin: 0xe8b898, hairColor: 0xd8b060, hair: 4, top: 0x5a9ab0, pants: 0x3a4a6a, boots: 0x5e4028, bare: true },
  gardener: { who: "gardener", female: true, skin: 0x9a6848, hairColor: 0x1c1816, hair: 3, top: 0xd8a03c, pants: 0x4a5a44, boots: 0x4a6a3a, bare: true, hat: 0xe0c078 },
};
for (const [k, v] of Object.entries(PEOPLE)) FACES[k + "8"] = v;
const bodies = {}, body = (k) => living(PEOPLE[k]) || clone((bodies[k] ??= apart(k.length * 811 + k.charCodeAt(0) * 53, () => fuse(coarsely(() => human(PEOPLE[k]))))));
// Not a wolf any more: small, sandy, one ear hangs.
function hound() {
  const r = beast("wolf"), sand = [0.42, 0.22, 0.09], pale = [0.66, 0.5, 0.32];
  r.g.traverse((m) => { const c = m.isMesh && m.geometry.attributes.color; if (!c) return; for (let i = 0; i < c.count; i++) { const l = c.getX(i), t = l > 0.22 ? pale : l > 0.06 ? sand : null; if (t) c.setXYZ(i, ...t.map((v) => v * 0.8)); } });
  r.g.scale.setScalar(0.72);
  return r;
}
// ---------- how they stand ----------
const limb = (o, x, y = 0, z = 0) => o.rotation.set(x, y, z);
const HOW = {
  // His arms crossed, both hands on the table, a hand at the chin.
  stand(r, t) { const [a, b] = r.arms; limb(a.up, -0.62, 0, 0.2); limb(a.low, -1.5, 0, 0.95); limb(b.up, -0.62, 0, -0.2); limb(b.low, -1.38, 0, -0.95); r.head.rotation.set(0.02, sin(t * 0.45) * 0.4, 0); },
  sell(r, t, on) { const [a, b] = r.arms, w = on ? sin(t * 5) * 0.5 + 0.5 : 0; limb(a.up, -0.78, 0, 0.12); limb(a.low, -0.5, 0, 0.1); limb(b.up, -0.78 - w * 0.5, 0, -0.12 - w * 0.2); limb(b.low, -0.5 - w * 0.4); r.torso.rotation.x = 0.16; r.head.rotation.x = on ? -0.12 + w * 0.12 : 0.1 + sin(t * 0.7) * 0.05; },
  stir(r, t) { const [a, b] = r.arms; limb(b.up, -1.02 + sin(t * 2.4) * 0.12, sin(t * 2.4 + 1.5) * 0.18, -0.1); limb(b.low, -0.62); limb(a.up, 0.2, 0, -0.35); limb(a.low, -1.1, 0, 0.6); r.torso.rotation.x = 0.26; r.head.rotation.x = 0.22; },
  sit(r, t) { r.hips.position.y = 0.56; for (const [i, l] of r.legs.entries()) { limb(l.up, -1.42, 0, (i ? 1 : -1) * 0.14); limb(l.low, 1.36); } const [a, b] = r.arms, w = ease((sin(t * 0.8) - 0.5) * 3); limb(a.up, -0.72, 0, 0.1); limb(a.low, -0.7, 0, 0.3); limb(b.up, -0.72 - w * 0.5, 0, -0.1); limb(b.low, -0.7 - w * 1.3, 0, -0.2); r.torso.rotation.x = 0.2; r.head.rotation.x = 0.05 - w * 0.1; },
  stoop(r, t) { const [a, b] = r.arms, w = sin(t * 1.9); r.hips.position.y = 0.84; for (const [i, l] of r.legs.entries()) { limb(l.up, -0.55, 0, (i ? 1 : -1) * 0.12); limb(l.low, 0.75); } r.torso.rotation.x = 0.72; limb(a.up, -1.1 + w * 0.16, 0, 0.1); limb(a.low, -0.2); limb(b.up, -1.1 - w * 0.16, 0, -0.1); limb(b.low, -0.2); r.head.rotation.x = -0.1; },
};
const SAYINGS = { cook: ["Ещё минут пять.", "Соли бы. Соли нет."], smoker: ["Садись, грейся.", "Внизу опять поёт."], washer: ["Сохнет плохо. Осень.", "Тихо сегодня."], gardener: ["Не топчи грядку.", "Солнца тут много."], guard: ["Сюда они не лезут."], keeper: ["Смотрю за дверью."] };

export function createStalls(g) {
  const { s } = g;
  let W = null, folk = [], dog = null, clock = 0, wordAt = 14, near = "", last = null, open = "";
  const L = () => s.l || 0, far = (o) => ((o.l || 0) === L() ? hypot(o.x - s.x, o.z - s.z) : 99), any = (list) => list[Math.floor(random() * list.length)];
  const words = (p, text, long) => { g.bubble.say(p, text, long || 0); };

  // ---------- the window ----------
  const face = (k) => '<i class="pic" style="background-image:url(' + g.faces.face(k + "8") + ')"></i>';
  function view({ art, glyph }) {
    const k = open, t = TRADERS[k];
    if (!t) return "";
    const thing = (i, n, own) => { const p = i === PRINT; return "<span>" + (p ? '<i class="tube8"></i>' : art(i)) + "<b>" + (n > 1 ? "×" + n : "") + "</b><small>" + (p ? title(lackPrints(s)[0] || "minigun") : ITEMS[i].name) + (own === undefined ? "" : '<em class="' + (own < n ? "few" : "") + '">у вас ' + own + "</em>") + "</small></span>"; };
    const rows = offers(s, k).map((o, i) => { const no = dealNo(s, o), own = count(s, o.take); return '<li><button data-op="trade:' + i + '" class="' + (no ? "off" : "") + (last === k + i ? " done" : "") + '" aria-label="Отдать: ' + ITEMS[o.take].name + ", " + o.n + ". Получить: " + (o.give === PRINT ? title(lackPrints(s)[0] || "minigun").toLowerCase() : ITEMS[o.give].name + ", " + o.m) + (no ? ". " + no : "") + '">' + thing(o.take, o.n, own) + '<u class="arrow8"></u>' + thing(o.give, o.m) + '<s aria-hidden="true">' + (o.left ? "<i></i>".repeat(min(4, o.left)) : "нет") + "</s></button></li>"; }).join("");
    return '<section class="bazaar ' + k + '"><header>' + face(k) + "<h2>" + t.name + "</h2><span>" + t.trade + '</span></header><p class="heads"><b>Отдаёте</b><b>Получаете</b></p><ul>' + rows + '</ul><p class="note">' + t.note + " К следующей вылазке всё сменится.</p></section>";
  }
  // One tap on a row.
  function run(i) {
    const k = open, o = offers(s, k)[+i], no = dealNo(s, o);
    if (no) { g.play("full"); g.say(no); return false; }
    deal(s, k, +i);
    last = k + i;
    s.count["deal:" + k] = (s.count["deal:" + k] || 0) + 1;
    g.play("coins8");
    g.event("deal"); g.note("get:" + o.give, o.m);
    g.changed();
    const p = folk.find((v) => v.k === k);
    if (p) { p.busy = 3; p.thanks = true; }
    return true;
  }

  return {
    view, run, get open() { return open; },
    speak(k, text, long) { const p = folk.find((v) => v.k === k); if (p) words(p, text, long); },
    leave() { for (const p of folk) { p.g.removeFromParent(); dispose(p.g); } dog?.g.removeFromParent(); if (dog) dispose(dog.g); folk = []; dog = null; W = null; open = ""; },
    enter(w, place, deed) {
      W = w; wordAt = 10; near = ""; last = null;
      const put = (k, look, x, z, l, turn, does, more) => { const r = body(look), y = place.floor(x, z, l); r.g.position.set(x, y, z); r.g.rotation.y = turn; r.g.visible = false; W.root.add(r.g); folk.push({ ...r, rig: r, k, name: TRADERS[k]?.name || "", x, z, l, dir: turn, home: turn, does, idle: random() * 20, busy: 0, ...more }); };
      for (const q of STALLS) { const p = behind(q); put(q.k, q.k, X8 + p.x, Z8 + p.z, 2, q.turn, "sell"); const E = Math.abs(sin(q.turn)) > 0.5; deed("trade", { x: X8 + q.x, z: Z8 + q.z, l: 2, hw: E ? 0.5 : 1.35, hd: E ? 1.35 : 0.5 }, { on: () => true, key: "Торговать: " + TRADERS[q.k].name, open: () => { open = q.k; last = null; g.play("open"); g.window("trade"); } }); }
      put("guard", "guard", SPOTS8.guard.x, SPOTS8.guard.z, 1, 0.6, "stand");
      for (const q of DWELLERS) put(q.k === "guard" ? "keeper" : q.k, q.k === "guard" ? "keeper" : q.k, X8 + q.x, Z8 + q.z, 2, q.turn, q.does);
      const r = hound(), [x, z] = DOG[0]; dog = { ...r, rig: r, x: X8 + x, z: Z8 + z, l: 2, dir: 0, phase: 0, idle: 0, move: 0, i: 0, wait: 4 }; r.g.visible = false; W.root.add(r.g);
    },
    step(dt) {
      if (!W) return;
      clock += dt;
      if (L() < 1) return;
      for (const p of folk) { p.idle += dt; if (p.busy > 0) p.busy -= dt; }
      if (L() !== 2) return;
      // Whoever sells says a word when he comes to the table, and thanks him when he goes.
      const at = folk.find((p) => TRADERS[p.k] && far(p) < 2.5);
      if (at && at.k !== near && !g.bubble.busy) { near = at.k; words(at, any(TRADERS[at.k].hello)); wordAt = 9; }
      if (!at) near = "";
      const glad = folk.find((p) => p.thanks);
      if (glad && !g.shut() && !g.bubble.busy) { glad.thanks = false; words(glad, any(TRADERS[glad.k].done)); wordAt = 9; }
      if ((wordAt -= dt) < 0) { wordAt = 9 + random() * 9; const list = folk.filter((p) => far(p) < 9 && p.l === 2), p = any(list); if (p && !g.bubble.busy) words(p, any(TRADERS[p.k]?.idle || SAYINGS[p.k])); }
      // The dog goes from one to the other and lies down beside the fire.
      const d = dog; d.idle += dt;
      if ((d.wait -= dt) > 0) { d.move = max(0, d.move - dt * 4); return; }
      const [tx, tz] = DOG[d.i], dx = X8 + tx - d.x, dz = Z8 + tz - d.z, q = hypot(dx, dz);
      if (q < 0.25) { d.i = (d.i + 1) % DOG.length; d.wait = 4 + random() * 7; if (random() < 0.3 && far(d) < 8) g.play("bark8", 0.4); return; }
      d.dir += turned(atan2(dx, dz) - d.dir) * min(1, dt * 6); d.move = min(1, d.move + dt * 3); d.x += sin(d.dir) * dt * 1.5; d.z += cos(d.dir) * dt * 1.5; d.phase += dt * 6.4;
    },
    show(dt) {
      if (!W) return;
      const l = L();
      for (const p of folk) {
        const on = l === p.l && hypot(p.x - s.x, p.z - s.z) < 17 && (l === 2 || !!W.roomAt(p.x, p.z, 1)?.open);
        if (p.g.visible !== on) p.g.visible = on;
        if (!on) continue;
        // They look at him when he is near.
        const d = far(p), to = d < 3.4 ? atan2(s.x - p.x, s.z - p.z) : p.home, wide = p.does === "sell" ? 0.7 : p.does === "stand" ? 2.4 : 0.3, want = p.home + max(-wide, min(wide, turned(to - p.home)));
        p.dir += turned(want - p.dir) * min(1, dt * 4);
        pose(p.rig, { idle: p.idle });
        rest(p.rig, p.idle, p.does === "sit" || p.does === "stoop" ? 0 : 1, { taken: true });
        HOW[p.does]?.(p.rig, p.idle, g.bubble.speaks(p) || p.busy > 0);
        p.g.rotation.y = p.dir;
      }
      if (!dog) return;
      const on = l === 2; dog.g.visible = on;
      if (!on) return;
      pose(dog.rig, { phase: dog.phase, move: dog.move, idle: dog.idle });
      // At rest he sits, and his tail beats.
      const sits = 1 - dog.move; dog.hips.rotation.x = -0.42 * sits; dog.hips.position.y -= 0.02 * sits; for (const i of [2, 3]) { dog.legs[i].up.rotation.x = -0.9 * sits + dog.legs[i].up.rotation.x * dog.move; dog.legs[i].low.rotation.x = 1.5 * sits; } dog.head.rotation.x += 0.2 * sits;
      dog.g.position.set(dog.x, W.floorAt(dog.x, dog.z, 2) - 0.03 * sits, dog.z); dog.g.rotation.y = dog.dir + sin(dog.idle * 9) * 0.02 * sits;
    },
    get folk() { return folk; }, get dog() { return dog; },
  };
}
