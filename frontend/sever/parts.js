// The moment he holds a part of the bicycle in his hands: a bell, a word of the hero, and a card with what there is by now.
// And the wreck in the grass it may come from. The rules are in cycle.js.
import { ITEMS } from "./data.js";
import { PARTS, SAYS, chance, loot, needs, news, own } from "./cycle.js";

export function createParts(g) {
  const { s } = g;
  let card = null, rang = -9;
  const now = () => performance.now() / 1000;
  function show(k, n, all) {
    card?.remove();
    const mine = (card = document.createElement("div")), slots = PARTS.flatMap((v) => Array.from({ length: needs(v) }, (_, i) => [v, i < own(s, v), v === k && i === n - 1]));
    mine.className = "brought part";
    mine.innerHTML = "<h3>" + ITEMS[k].name + "</h3>" + '<span class="shine">' + g.art(k) + "</span><strong>" + (needs(k) > 1 ? n + " из " + needs(k) : "Найдена") + "</strong>" +
      "<div>" + slots.map(([v, have, fresh]) => '<i class="' + (have ? "have" : "") + (fresh ? " new" : "") + '">' + g.art(v) + "</i>").join("") + "</div>" + (all ? "<p>Остальное для велосипеда сделаете сами.</p>" : "");
    document.body.append(mine);
    setTimeout(() => mine.classList.add("gone"), all ? 7000 : 5200);
    setTimeout(() => mine.remove(), all ? 7700 : 5900);
  }
  return {
    // Asked after everything that changes what he has. Tells him of a new part once, as soon as no window is in the way.
    tell() {
      if (g.busy()) return;
      const got = news(s);
      if (!got) return;
      g.play(now() - rang < 60 ? "level" : "bell");
      rang = -9;
      if (got.k === "bike") { g.banner("Велосипед готов", "Дальние места открыты"); return void setTimeout(() => g.speak(SAYS.bike), 1200); }
      show(got.k, got.n, got.all);
      const words = SAYS[got.k];
      setTimeout(() => g.speak(got.all ? SAYS.all : words[Math.min(words.length, got.n) - 1]), 700);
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
      const k = loot(s, o.fill), n = k === "bolts" ? 2 : 1;
      if (g.bring(s, k, n) === n) return g.fail("Ваш инвентарь полон");
      o.fill.got = k;
      o.empty = true;
      g.world.restyle(o);
      g.burst(o.x, 0.4, o.z, [0x9a5a34, 0x6e4a34, 0x8d8238], 9, 0.8, 0.07);
      g.play("clang");
      g.float("+" + n + " " + ITEMS[k].name);
      g.changed();
    },
  };
}
