// The moment he holds a part of the bicycle in his hands: a bell, a word of the hero, and a card with what there is by now.
// And the wreck in the grass it may come from. The rules are in cycle.js.
import { ITEMS, ZONES } from "./data.js";
import { lockOf } from "./roads.js";
import { ALL, FULL, PARTS, SAYS, STAYS, chance, got as gathered, isBeyond, isFar, loot, needs, news } from "./cycle.js";
import { LIE, RUNS, SET, WHOLE, due, found, got as whole, kept, says } from "./wheels.js";
import * as grom from "./grom.js";

export function createParts(g) {
  const { s } = g;
  let card = null, rang = -9;
  const now = () => performance.now() / 1000;
  // Between the tasks and the map, like everything he is told of there, and it goes by itself.
  function hang(html, long) {
    card?.remove();
    const mine = (card = document.createElement("div")), side = (id, at) => document.getElementById(id)?.getBoundingClientRect()[at] || 0, from = Math.max(side("quest", "right"), side("me", "right")), to = (side("kit", "left") || side("map", "left"));
    mine.className = "brought part";
    mine.innerHTML = html;
    if (to - from > 120) mine.style.left = (from + to) / 2 + "px";
    document.body.append(mine);
    setTimeout(() => mine.classList.add("gone"), long);
    setTimeout(() => mine.remove(), long + 700);
  }
  function show(k, n, sum) {
    const slots = PARTS.flatMap((v) => Array.from({ length: needs(v) }, (_, i) => [v, i < gathered(s, v), v === k && i === n - 1]));
    hang('<span class="shine">' + g.art(k) + "</span><h3>" + ITEMS[k].name + "</h3><div><strong>" + sum + " из " + ALL + "</strong>" +
      slots.map(([v, have, fresh]) => '<i class="' + (have ? "have" : "") + (fresh ? " new" : "") + '">' + g.art(v) + "</i>").join("") + "</div>", 5600);
  }
  // It stands in the yard: that he has to sit on it and ride over the border himself, and where he can get with it from now on. The
  // mark stands over it until he does.
  const ready = () => { const open = ZONES.filter((z, i) => isFar(i) && !isBeyond(i) && !lockOf(s, i)).map((z) => z.name); hang('<span class="shine">' + g.art("bike") + "</span><h3>Велосипед готов</h3><div><p>" + (open.length ? "Сядьте на него и выезжайте за зелёную границу. Доедет: " + open.join(", ") : "Осталось очистить дорогу до бора") + "</p></div>", 7600); if (open.length) g.toward?.("bike"); };
  // One of the four parts of the motorcycle: all five pieces in a row, and how many of them there are by now.
  function piece(k, n) {
    const slots = SET.flatMap((v) => Array.from({ length: due(v) }, (_, i) => [v, i < kept(s, v), v === k]));
    hang('<span class="shine">' + g.art(k) + "</span><h3>" + ITEMS[k].name + "</h3><div><strong>" + n + " из " + WHOLE + "</strong>" + slots.map(([v, have, fresh]) => '<i class="' + (have ? "have" : "") + (have && fresh ? " new" : "") + '">' + g.art(v) + "</i>").join("") + "</div>", 6200);
  }
  // One of the parts of the car: all six in a row, what is in it already counts as well.
  function motor() {
    const got = grom.found(s);
    if (!got) return;
    g.play("clang");
    setTimeout(() => g.play("level"), 260);
    hang('<span class="shine">' + g.art(got.k) + "</span><h3>" + ITEMS[got.k].name + "</h3><div><strong>" + got.n + " из " + grom.PARTS.length + "</strong>" + grom.PARTS.map((k) => { const have = grom.isOn(s, k) || grom.ready(s, k); return '<i class="' + (have ? "have" : "") + (k === got.k ? " new" : "") + '">' + g.art(k) + "</i>"; }).join("") + "</div>", 6200);
    setTimeout(() => g.speak(grom.says(s, got.k, got.n)), 700);
  }
  // The motorcycle: he has found a part of it, or it stands. Told like the parts of the bicycle.
  function heavy() {
    const got = found(s);
    if (!got) return motor();
    g.play("clang");
    setTimeout(() => g.play("level"), 260);
    if (got.k === "moto") {
      setTimeout(() => { if (!g.busy()) hang('<span class="shine">' + g.art("moto") + "</span><h3>Мотоцикл готов</h3><div><p>Увозит 45 ячеек. На дорогу сквозь туман нужна канистра. В гараже к нему делают таран, щитки и ещё пять улучшений</p></div>", 7600); g.toward?.("moto"); }, 500);
      // The mechanic has the first word.
      return void setTimeout(() => g.speak(RUNS), 5000);
    }
    piece(got.k, got.n);
    setTimeout(() => g.speak(says(s, got.k, got.n === WHOLE)), 700);
  }
  return {
    // On the way to another place: there he may be told something else.
    hide() { card?.remove(); },
    // Asked after everything that changes what he has. Tells him of a new part once, as soon as no window is in the way.
    tell() {
      if (g.busy()) return;
      const got = news(s);
      if (!got) return heavy();
      g.play(now() - rang < 60 ? "level" : "bell");
      rang = -9;
      // When the story has just gone on, it has a title and words of its own.
      const story = document.getElementById("banner")?.className === "on" || g.task() === "build:bike";
      if (got.k === "bike") {
        // First the title of the new chapter and what he says to it.
        setTimeout(() => { if (!g.busy()) ready(); }, story ? 3600 : 500);
        if (!story) setTimeout(() => g.speak(SAYS.bike), 1500);
        return;
      }
      show(got.k, got.n, got.sum);
      const words = SAYS[got.k];
      if (!(got.all && story)) setTimeout(() => g.speak(got.all ? SAYS.all : words[Math.min(words.length, got.n) - 1]), 700);
    },
    // He opens a box: if there is one of them in it, he hears it before he sees it.
    look(o) { if (o.t === "crate" && chance(s, o.loot)) { rang = now(); g.play("bell"); } },
    // The first time he comes near one of them, he says what they are good for. The frame he announces every time.
    glimpse() {
      // A part of the motorcycle or of the car: he sees it before he can reach it.
      const near = (v) => v.piece && !v.empty && !v.told && (!v.R || v.R.open) && !(s.l || 0) && Math.hypot(v.x - s.x, v.z - s.z) < 7, at = g.world.objects.find(near) || g.world.place?.finds.find(near);
      if (at) { at.told = true; g.speak(LIE[at.piece].spy); }
      const o = g.world.objects.find((v) => v.t === "wreck" && !v.empty && !v.told && Math.hypot(v.x - s.x, v.z - s.z) < (v.fill.frame ? 9 : 7.5));
      if (!o) return;
      o.told = true;
      // What he had no room for the last time.
      if (o.fill.wait) g.speak(STAYS(o.fill.got));
      else if (o.fill.frame) g.speak(SAYS.frame);
      else if (!s.count["once:wreck"]) { s.count["once:wreck"] = 1; g.speak(SAYS.wreck); }
    },
    // He takes a part of the motorcycle or of the car from where it lies. Wheels of one kind fit into one cell.
    lift(o) {
      const k = o.piece, all = due(k) - kept(s, k), n = all - g.bring(s, k, all);
      if (!n) return g.fail("Ваш инвентарь полон");
      g.gain(k, n);
      o.empty = true;
      if (o.find) g.world.place.redraw(o);
      else { o.fill = { got: true }; g.world.restyle(o); }
      g.burst(o.x, 0.5, o.z, [0x8a9092, 0x5a4a3a, 0x9a5a34], 11, 0.9, 0.07);
      g.changed();
    },
    // He has searched an old bicycle: one part is his and goes into his backpack like everything he picks up, or there was nothing.
    // No window opens. Without any room with him it stays where it is, and he is told so: such a thing is never lost, and when he
    // comes back for it he need not look for it again.
    strip(o) {
      const w = o.fill, q = s.cycle, late = !!w.wait, k = late ? w.got : loot(s, w);
      w.got = k || "no";
      g.burst(o.x, 0.4, o.z, [0x9a5a34, 0x6e4a34, 0x8d8238], 7, 0.7, 0.06);
      if (k && g.bring(s, k, 1)) {
        w.wait = true;
        // Found is found: the dice are as they are after every find.
        if (!late && PARTS.includes(k)) { q.dry = 0; q.day = s.trips; }
        g.float(FULL(k), "warn", k);
        g.play(late ? "full" : "clang");
        return g.changed();
      }
      delete w.wait;
      if (late) q.late = true;
      o.empty = true;
      // Only the frame is seen no more: all the others were rust before and still are.
      if (w.frame) g.world.restyle(o);
      if (!k) {
        g.float("Пусто");
        g.play("drop");
        const n = (s.count["once:rust"] = (s.count["once:rust"] || 0) + 1);
        if (n % 3 === 1) setTimeout(() => g.speak(SAYS.empty[Math.floor(n / 3) % SAYS.empty.length]), 1500);
        return g.changed();
      }
      g.gain(k, 1);
      g.play("clang");
      g.changed();
    },
  };
}
