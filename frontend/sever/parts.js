// The moment he holds a part of the bicycle in his hands: a bell, a word of the hero, and a card with what there is by now.
// And the wreck in the grass it may come from. The rules are in cycle.js.
import { ITEMS, ZONES } from "./data.js";
import { lockOf } from "./roads.js";
import { PARTS, SAYS, chance, isFar, loot, needs, news, own } from "./cycle.js";

export function createParts(g) {
  const { s } = g;
  let card = null, rang = -9;
  const now = () => performance.now() / 1000;
  // Between the tasks and the map, like everything he is told of there, and it goes by itself.
  function hang(html, long) {
    card?.remove();
    const mine = (card = document.createElement("div")), side = (id, at) => document.getElementById(id)?.getBoundingClientRect()[at] || 0, from = Math.max(side("quest", "right"), side("me", "right")), to = side("map", "left");
    mine.className = "brought part";
    mine.innerHTML = html;
    if (to - from > 120) mine.style.left = (from + to) / 2 + "px";
    document.body.append(mine);
    setTimeout(() => mine.classList.add("gone"), long);
    setTimeout(() => mine.remove(), long + 700);
  }
  function show(k, n) {
    const slots = PARTS.flatMap((v) => Array.from({ length: needs(v) }, (_, i) => [v, i < own(s, v), v === k && i === n - 1]));
    hang('<span class="shine">' + g.art(k) + "</span><h3>" + ITEMS[k].name + "</h3><div><strong>" + (needs(k) > 1 ? n + " из " + needs(k) : "Есть") + "</strong>" +
      slots.map(([v, have, fresh]) => '<i class="' + (have ? "have" : "") + (fresh ? " new" : "") + '">' + g.art(v) + "</i>").join("") + "</div>", 5600);
  }
  // It stands in the yard: where he can get with it from now on.
  const ready = () => { const open = ZONES.filter((z, i) => isFar(i) && !lockOf(s, i)).map((z) => z.name); hang('<span class="shine">' + g.art("bike") + "</span><h3>Велосипед готов</h3><div><p>" + (open.length ? "Можно ехать: " + open.join(", ") : "Осталось очистить дорогу до бора") + "</p></div>", 7000); };
  return {
    // On the way to another place: there he may be told something else.
    hide() { card?.remove(); },
    // Asked after everything that changes what he has. Tells him of a new part once, as soon as no window is in the way.
    tell() {
      if (g.busy()) return;
      const got = news(s);
      if (!got) return;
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
      show(got.k, got.n);
      const words = SAYS[got.k];
      if (!(got.all && story)) setTimeout(() => g.speak(got.all ? SAYS.all : words[Math.min(words.length, got.n) - 1]), 700);
    },
    // He opens a box: if there is one of them in it, he hears it before he sees it.
    look(o) { if (o.t === "crate" && chance(s, o.loot)) { rang = now(); g.play("bell"); } },
    // The first time he comes near enough on this trip, he sees something in the grass.
    glimpse() {
      const o = g.world.objects.find((v) => v.t === "wreck");
      if (!o || o.empty || o.told || Math.hypot(o.x - s.x, o.z - s.z) > 7.5) return;
      o.told = true;
      g.speak(SAYS.wreck);
    },
    // He has searched it. What he takes is gone from it, and without room for it he can come back.
    strip(o) {
      const k = loot(s, o.fill), most = k === "bolts" ? 2 : 1, n = most - g.bring(s, k, most);
      if (!n) return g.fail("Ваш инвентарь полон");
      o.fill.got = k;
      o.empty = true;
      g.world.restyle(o);
      g.burst(o.x, 0.4, o.z, [0x9a5a34, 0x6e4a34, 0x8d8238], 9, 0.8, 0.07);
      g.play("clang");
      // Of a part the card tells him.
      if (k === "bolts") g.float("+" + n + " " + ITEMS[k].name);
      g.changed();
    },
  };
}
