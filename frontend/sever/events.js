// What has happened in a wood or a mine: an aeroplane has come down, a train has left its rails, somebody has pitched tents there.
// It is there for a few trips and then it is gone. Half of it he hears of on the radio at home, see radio.js, and finds it marked
// on the map. The other half he runs into. Rules and words without a screen; what it looks like is drawn by eventprops.js.
import { SPOTS, spotOf } from "./atlas.js";
import { LIE } from "./wheels.js";
import { been, down, opened } from "./posts.js";

// How far out a place lies: 1 his feet get him there, 2 the bicycle, 3 the motorcycle. Everything here grows with it.
export const ringOf = (zone) => ({ 1: 1, 2: 1, 9: 2, 10: 2, 11: 3 })[zone] || 1;
const wood = (zone) => ![2, 10].includes(zone);
// name, icon, hint: what stands on the map, see icons.js. zones: where it can happen, often: how likely there. line: what the
// voice on the radio says, one of them, % is the direction as he sees it from home. spy: what the hero says when he sees it.
// ground: the ground it needs, else any will do. worth: how good its best box is when it comes to blueprints, see prints.js.
// guard: who keeps watch over it, by ring. only: for whom it happens at all.
export const KINDS = {
  moto: {
    name: "Разбитый мотоцикл", icon: "moto", hint: "Кто-то разбился на мотоцикле", often: { 1: 3, 2: 1.5, 9: 2, 11: 1 }, worth: 0,
    line: ["Мотоциклист не доехал. Искать % от вас.", "Слышали рёв, потом удар. Это % от вас."],
    spy: ["Мотоцикл. Влетел прямо в дерево.", "Не вписался. А рюкзак ещё на нём."],
    guard: { 1: ["walker", "walker"], 2: ["runner", "farmer", "leaper"], 3: ["leaper", "leaper", "citizen"] },
  },
  camp: {
    name: "Лагерь выживших", icon: "camp", hint: "Палатки и тёплый костёр", often: { 1: 3, 2: 1.5, 9: 3, 10: 1, 11: 1 }, worth: 1,
    line: ["Нас шестеро, палатки % от старого дома. Приём!", "Лагерь % от вас замолчал ещё вчера."],
    spy: ["Палатки. Костёр ещё дымит. Эй, кто живой?", "Тут жили люди. Где же они?"],
    guard: { 1: ["walker", "walker", "runner", "walker"], 2: ["citizen", "citizen", "runner", "citizen"], 3: ["citizen", "citizen", "screamer", "citizen", "leaper"] },
  },
  plane: {
    name: "Упавший самолёт", icon: "plane", hint: "Борт упал, виден дым", often: { 1: 1.6, 9: 2.4, 11: 3 }, worth: 2, ground: () => "swath",
    line: ["Борт упал % от вас. Дым виден с дороги.", "Теряем высоту, садимся на лес % от посёлка!"],
    spy: ["Самолёт! Вон какую просеку прорубил.", "Крыло. Настоящий самолёт. И ещё горит."],
    guard: { 1: ["walker", "walker", "runner", "walker", "heavy"], 2: ["citizen", "citizen", "runner", "citizen", "heavy"], 3: ["soldier", "citizen", "leaper", "soldier", "citizen", "screamer"] },
  },
  train: {
    name: "Поезд сошёл с рельсов", icon: "train", hint: "Товарный состав на боку", often: { 1: 1.2, 2: 2.4, 9: 1.4, 10: 2.4 }, worth: 1, ground: (zone) => (wood(zone) ? "railway" : "siding"),
    line: ["Товарный сошёл с рельсов % от вас. Вагоны целы.", "Грохот был % от вас. Похоже, состав."],
    spy: ["Целый состав на боку. Вот это грохнуло.", "Тепловоз. А за ним вагоны, и не все пустые."],
    guard: { 1: ["walker", "heavy", "walker", "runner"], 2: ["heavy", "walker", "citizen", "spitter", "heavy"], 3: ["heavy", "soldier", "citizen", "leaper"] },
  },
  convoy: {
    name: "Брошенная колонна", icon: "convoy", hint: "Военные не вышли на связь", often: { 9: 2, 10: 2, 11: 3 }, worth: 2, ground: (zone) => (wood(zone) ? "road" : "canyon"),
    line: ["Колонна молчит вторые сутки. Последняя точка % от вас.", "Гранит, Гранит, ответьте! Они где-то % от вас."],
    spy: ["Военные. Оба грузовика брошены.", "Мешки с песком, гильзы. Кого они тут ждали?"],
    // The last ones of them lie there and stand up when he comes near.
    guard: { 1: ["walker", "walker"], 2: ["walker", "citizen", "runner"], 3: ["citizen", "leaper", "heavy"] }, dead: { 1: 1, 2: 2, 3: 4 },
  },
  post: {
    name: "Застава", icon: "post", hint: "Кто-то до сих пор держит пост", often: { 1: 1, 9: 3, 11: 3 }, worth: 2, ground: () => "road",
    line: ["Застава % от вас не отвечает. Но стреляет.", "Не ходите по дороге % от вас. Там пост. Мёртвый."],
    // This he says when it is over and quiet again: before that he needs his eyes for something else.
    spy: ["Он мёртв. А пост так и не сдал.", "Смены он так и не дождался."],
    // They stand where outpost.js has put them. The first one he hears of on the radio, see posts.js: only then there are others.
    only: (s) => been(s) > 0,
    guard: { 1: ["sentry", "sentry"], 2: ["sentry", "sentry"], 3: ["sentry", "sentry", "sentry"] },
  },
  trailer: {
    name: "Трейлер в лесу", icon: "trailer", hint: "Прицеп с закрытой дверью", often: { 1: 2, 2: 2, 9: 3, 10: 2, 11: 1 }, worth: 0,
    line: ["Прицеп стоит % от вас. Дверь закрыта изнутри.", "Кто-то стучал в прицепе % от вас. Мы не открыли."],
    spy: ["Трейлер. Дверь закрыта. Странно.", "Кто-то неплохо устроился. Шезлонг, жаровня."],
    guard: { 1: ["walker", "walker"], 2: ["farmer", "heavy"], 3: ["leaper", "citizen", "leaper"] },
  },
  den: {
    name: "Волчье логово", icon: "den", hint: "Волки натаскали костей", often: { 1: 1, 9: 2, 11: 2 }, worth: 0,
    line: ["Стая ушла % от вас и там залегла. Не суйтесь.", "Волки утащили рюкзак % от вас. Прямо в нору."],
    spy: ["Кости. Много костей. Это логово.", "Волчица. И она меня уже видит."],
    guard: { 1: ["wolf"], 2: ["wolf", "wolf"], 3: ["wolf", "wolf", "wolf"] },
  },
};
for (const k of Object.values(KINDS)) k.zones = Object.keys(k.often).map(Number);

// ---------- whether something has happened ----------
// A place nobody has told him about. About every second trip there is something, but never on his first one, never the same
// twice in a row, and whoever has had bad luck three times gets one for certain. What he has heard of is somewhere else.
export const LUCK = 0.38, PATIENCE = 3;
export function happens(s, zone, old, dice = Math.random) {
  if (!old?.trips) return null;
  // In the first oak wood he comes into a motorcycle hangs in a tree, with everything that belongs to it.
  const last = (old.past || []).at(-1);
  if (LIE.frame.zone === zone && !s.count?.["zone:" + zone] && last !== "moto" && !s.built?.some((b) => b.t === "moto") && !(s.signs || []).some((q) => q.kind === "moto")) return "moto";
  const chance = (old.dry || 0) >= PATIENCE ? 1 : LUCK, fits = (n) => Object.entries(KINDS).filter(([k, v]) => v.often[zone] && (!v.only || v.only(s)) && !(old.past || []).slice(-n).includes(k) && !(s.signs || []).some((q) => q.kind === k)), two = fits(2), list = two.length ? two : fits(1);
  if (dice() >= chance || !list.length) return null;
  let v = dice() * list.reduce((a, [, k]) => a + k.often[zone], 0);
  return (list.find(([, k]) => (v -= k.often[zone]) < 0) || list[0])[0];
}

// ---------- the marks on the map ----------
// s.signs: [{ spot, kind, left, told, seen, seed }]. left: for so many trips it is still there. told: the radio said so, seen: he
// has stood before it. seed: which wood it is, as soon as he has been there: until it is gone he comes back into the same one.
// waits: it is there until he has been there and has done what he came for, and is one more than the two others, see posts.js.
export const MOST = 2, STAY = [2, 3], AGAIN = 2;
export const passing = (s) => (s.signs || []).filter((q) => !q.waits);
export const signsOn = (s, spot) => (s.signs || []).filter((q) => q.spot === spot && q.left > 0);
// He comes to a place: time goes by for all of them. spot: null at home, there it stands still. Returns what waits for him here.
export function arriving(s, spot) {
  const list = (s.signs || []).filter((q) => q.left > 0), here = spot && list.find((q) => q.spot === spot);
  if (spot) for (const q of list) if (!q.waits) q.left--;
  // The one he has come for is there for this trip, also when it is the last one.
  s.signs = list.filter((q) => q.left > 0 || q === here);
  return here || null;
}
// He has found something nobody has told him about: from now on it is marked as well, or he would never find his way back.
export function find(s) {
  const w = s.wild, signs = (s.signs ??= []);
  if (!w?.event) return null;
  w.seen = 1;
  const old = signs.find((q) => q.seed === w.seed);
  if (old) { old.seen = 1; return old; }
  const others = passing(s);
  if (others.length >= MOST) signs.splice(signs.indexOf(others.find((q) => q.seen) || others[0]), 1);
  const sign = { spot: w.spot, kind: w.event, left: AGAIN, told: 0, seen: 1, seed: w.seed, ground: w.ground, sky: w.sky, ...(w.form ? { form: w.form, back: w.back } : {}) };
  signs.push(sign);
  return sign;
}
// There is nothing left for him there. What waits for him goes on waiting: he has emptied the box behind their backs, and they still stand.
export function finish(s) { const w = s.wild; s.signs = (s.signs || []).filter((q) => q.seed !== w?.seed || !w || q.waits); }
// The radio tells of something. can: whether he could get to this place of the map now. Better things happen farther out, so
// the farthest places he can get to come up a little more often. Returns the new mark, or nothing.
export function announce(s, can, dice = Math.random) {
  const signs = (s.signs ??= []);
  if (passing(s).length >= MOST) return null;
  const free = SPOTS.filter((p) => can(p.zone) && !signs.some((q) => q.spot === p.id) && p.id !== s.wild?.spot), list = [];
  for (const p of free) for (const [k, v] of Object.entries(KINDS)) if (v.often[p.zone] && (!v.only || v.only(s)) && k !== s.wild?.past?.at(-1) && !signs.some((q) => q.kind === k)) list.push([p.id, k, v.often[p.zone] * (0.7 + ringOf(p.zone) * 0.3)]);
  if (!list.length) return null;
  let v = dice() * list.reduce((a, q) => a + q[2], 0);
  const [spot, kind] = list.find((q) => (v -= q[2]) < 0) || list[0], sign = { spot, kind, left: STAY[Math.floor(dice() * STAY.length)], told: 1 };
  signs.push(sign);
  return sign;
}

// ---------- words ----------
// Where it lies when one looks from the house: the map has north at its top.
export function whither(spot) {
  const [x, z] = spotOf(spot)?.at || [0, -1];
  return Math.abs(x) > Math.abs(z) ? (x < 0 ? "к западу" : "к востоку") : z < 0 ? "к северу" : "к югу";
}
export const voice = (sign, n = 0) => { const l = KINDS[sign.kind].line; return l[n % l.length].replace("%", whither(sign.spot)); };
export const spy = (kind, n = 0) => { const l = KINDS[kind].spy; return l[n % l.length]; };
// "ещё 2 вылазки", for the map.
export const leftOf = ({ left }) => (left > 1 ? "ещё " + left + " вылазки" : left === 1 ? "ещё 1 вылазка" : "последний раз");

// ---------- in the wood ----------
// What goes on around the thing itself while he is there: he sees it, those who lie there stand up, and when everything is taken
// it has done its time. stage: { kind, x, z, r } from the drawing. warm(): what he thinks at the fire of a camp.
export function createHappening(g) {
  const { s } = g;
  let stage = null, told = 0, look = 0, calm = 0;
  const far = (o) => Math.hypot(o.x - s.x, o.z - s.z), box = () => g.world.place.finds.find((f) => f.o.prize), men = () => g.foes.filter((f) => f.keeps && f.hp > 0);
  // A post: when the last one of them lies it has been taken, and then he wants to see what is in the box.
  function held() {
    if (!men().length && down(s)) { calm = 0; g.save(); }
    if (box()?.seen && opened(s)) g.save();
    if (s.wild.down && !s.wild.over && (calm = g.busy() ? 0 : calm + 0.2) > 1.6) { s.wild.over = 1; g.speak(spy("post", s.wild.seed)); g.save(); }
  }
  return {
    enter() { stage = g.world.place?.W.stage || null; told = s.wild?.seen ? 1 : 0; look = 0; },
    // The mark on the small map: from 25 m on, or from the start when the radio has told him.
    mark: () => (stage && (s.wild?.told || s.wild?.seen || far(stage) < 25 + stage.r) ? stage : null),
    get stage() { return stage; },
    // Where the golden mark leads at a post: to the nearest one who still stands, else to the box. Nowhere as long as they fight: then he sees himself where they are.
    goal(zone) {
      if (s.zone !== zone || stage?.kind !== "post" || (!s.wild.no && !s.wild.down)) return { zone: s.zone === zone ? 0 : zone };
      const list = men().sort((a, b) => far(a) - far(b)), f = box();
      if (list.some((v) => v.alert)) return {};
      return list.length ? { at: far(list[0]) < 14 ? list[0] : { x: stage.x, z: stage.z, l: 0, high: 2 } } : f && !f.empty ? { at: f } : { zone: 0 };
    },
    tick(dt) {
      if (!stage || (look -= dt) > 0) return;
      look = 0.2;
      if (stage.kind === "post") held();
      if (!told && far(stage) < stage.r + 6.5 && !g.busy()) { told = 1; find(s); if (stage.kind !== "post") g.speak(spy(stage.kind, s.wild.seed)); g.save(); }
      // The fire of a camp is still warm: once on every trip, when he comes near it, he thinks of his meat.
      else if (told && stage.kind === "camp" && g.warm && !s.wild.warm && !s.wild.fire && far(stage) < 5 && !g.busy()) { s.wild.warm = 1; g.speak(g.warm()); }
      // One after the other, and only those he has come near to.
      for (const f of g.foes) if (f.dormant && Math.hypot(f.x - s.x, f.z - s.z) < 4.6) { f.dormant = false; f.rise = 0.6 - Math.random() * 1.4; }
    },
    // He goes away. Has he taken everything that is worth it?
    leave() {
      const boxes = g.world?.place?.finds.filter((f) => f.o.prize) || [];
      if (stage && s.wild?.event && boxes.length && boxes.every((f) => f.empty)) finish(s);
      stage = null;
    },
  };
}
