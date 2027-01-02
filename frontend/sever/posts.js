// The posts on the roads that are still held: who gets to hear of the first one and when, what each of them looks like, and the line of three that leads
// from one to the next. Rules and words without a screen, so that tests can cover them. How a post looks is drawn by outpost.js, who stands there and how he
// fights is told by sentry.js, the marks on the map belong to events.js, and the voice that speaks of them to radio.js.

// Whoever wants to go there needs something that reaches as far as they do. What he had once he knows how to get again.
const GUNS = ["pistol", "shotgun", "rifle", "smg", "carbine", "minigun"], did = (s, k) => s.count?.[k] || 0;
const holds = (s) => [...Object.values(s.gear || {}), ...(s.bag || []), ...(s.chest || []), ...(s.truck || []), ...(s.built || []).flatMap((b) => (Array.isArray(b?.store) ? b.store : []))];
export const armed = (s) => GUNS.some((k) => did(s, "get:" + k) || did(s, "craft:" + k)) || holds(s).some((o) => GUNS.includes(o?.k));

// ---------- what each of them looks like ----------
// n: so many he has been to before this one. Never the same twice in a row, and to every third one he comes from behind, each time to another kind:
// the first is a lesson, the second has more to it, and at the third everything he has learnt is the other way round.
export const FORMS = ["road", "camp", "lorry"], EVERY = 3;
export const look = (n) => ({ form: FORMS[(n + Math.floor(n / EVERY)) % FORMS.length], back: n % EVERY === EVERY - 1 ? 1 : 0 });
// How many he has been to. Whoever comes back to one of them comes to the same one.
export const been = (s) => did(s, "posts");
// He comes to one: what it looks like, and what is special about it. sign: the mark on the map, if there is one.
export function come(s, sign) {
  const n = been(s), q = sign?.form ? { form: sign.form, back: sign.back || 0 } : look(n);
  if (!sign?.seen && !sign?.came) s.count.posts = n + 1;
  return { ...q, ...(sign?.first ? { first: 1 } : {}), ...(sign?.no ? { no: sign.no } : {}) };
}

// ---------- what one finds there ----------
// The automatic one sees in his hands. Its magazine is nearly all there is left of it, and it has been mended so often that nobody can do it once more. The
// first of them has one for certain, and later every fourth.
export const KEPT = [45, 3], RARE = 0.25;
export const gun = (first, dice) => (first || dice() < RARE ? { gives: [["smg", first ? KEPT[0] : Math.round(30 + dice() * 30), KEPT[1]]] } : null);
// In the box on the lorry lie two of the parts that an automatic of his own needs twice each, and in that of the third post how it is built.
export const BOX = { tube: 1, receiver: 1, powder: 3 }, PLAN = "smg";

// ---------- three of them ----------
// The first one is always the same wood, one of many hundred: he comes from below on the screen and has it on the right above him, where he sees farthest.
// The road is straight, oaks and firs stand around it, and nothing that has grown there gets in his way. At dusk one sees the fire in the drum from afar.
export const FIELD = { seed: 17177, ground: "road", sky: "dusk" };
// Where they lie. Each of them waits on the map until he has been there.
export const THREE = [
  { spot: "oak1", zone: 9, more: { first: 1, form: "road", back: 0, ...FIELD }, line: ["Застава % от вас не отвечает.", "Но стреляет."], says: "В дубраве стреляют. Очередями." },
  { spot: "oak2", zone: 9, line: ["Слышу вторую заставу, % от вас.", "Тоже мёртвые. И тоже стреляют."], says: "Ещё одна. Сколько же их осталось?" },
  { spot: "black1", zone: 11, line: ["Последняя застава % от вас.", "Их там трое. Чертёж автомата у них."], says: "Чертёж автомата. Ради этого стоит." },
];
// So many of them have been taken. OPEN: the third one counts only when he has looked into its box as well, for the drawing lies in it.
export const taken = (s) => Math.min(THREE.length, did(s, "post:down")), heard = (s) => did(s, "post:told") > 0;
const waits = (s) => (s.signs || []).find((q) => q.kind === "post" && q.no === taken(s) + 1) || null;
// The next one he should hear of now, or nothing. can: whether he could get to a zone. He has been in the oak wood before: on the first trip there
// something else waits for him, see happens() in events.js. A mark that has got lost comes again.
export function next(s, can) {
  const i = taken(s), q = THREE[i];
  if (!q || waits(s) || !armed(s) || !(did(s, "zone:9") > 0) || !can(q.zone)) return null;
  return { spot: q.spot, kind: "post", left: 6, told: 1, waits: 1, no: i + 1, ...(q.more || {}) };
}
// He has heard of it: it is on his map from now on, also when there are two others.
export function tell(s, sign) { s.signs = [...(s.signs || []).filter((q) => q.spot !== sign.spot), sign]; s.count["post:told"] = Math.max(did(s, "post:told"), sign.no); return THREE[sign.no - 1]; }
// What goes on at the one he is at: the last one of them lies, he has looked into the box. True when that is new.
export function down(s) {
  const w = s.wild;
  if (!w || w.down) return false;
  w.down = 1;
  s.count["posts:down"] = did(s, "posts:down") + 1;
  settle(s);
  return true;
}
export function opened(s) {
  const w = s.wild;
  if (!w || w.open) return false;
  w.open = 1;
  settle(s);
  return true;
}
function settle(s) {
  const w = s.wild, sign = (s.signs || []).find((q) => q.seed === w.seed);
  if (!w.down || (w.no === THREE.length && !w.open)) return;
  if (w.no && w.no === taken(s) + 1) s.count["post:down"] = w.no;
  // What he has left there waits for him a little longer, and not for ever.
  if (sign?.waits) { sign.waits = 0; sign.left = 3; }
}
export const WHOLE = THREE.length, TITLE = "Три заставы", OVER = "Все три сняты, чертёж у вас";
const NAME = { oak1: "Дубовый лес", oak2: "Волчий лес", black1: "Чёрный лес" };
// The line beside the story, see flight.js for another one.
export function errand(s) {
  const i = taken(s), q = THREE[i], e = (id, text, goal) => ({ line: "post", title: TITLE, id, text, goal, step: Math.min(i, WHOLE - 1) });
  // He stands there, all of them lie, and the box is still shut: that is what he has come for.
  if (heard(s) && s.zone && s.wild?.event === "post" && s.wild.zone === s.zone && s.wild.down && !s.wild.open) return e("box", "Открыть армейский ящик", "post:" + s.zone);
  if (!heard(s) || !q) return null;
  if (waits(s)) return e("take", "Снять заставу: " + NAME[q.spot], "post:" + q.zone);
  // The next one he hears of at home. Into the black wood he first has to find the way.
  return q.zone !== 9 && !did(s, "zone:" + q.zone) ? e("way", "Добраться до Чёрного леса", "zone:" + q.zone) : e("listen", "Послушать рацию дома", "zone:0");
}
