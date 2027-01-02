// What he puts on his guns with his own hands: a silencer or a longer barrel in front, a laser or a second grip on the rail, a larger magazine.
// Which gun has a place for which of them, what each one does for him and what it costs him, how it is written down with the gun, and what
// becomes of a gun whose shots are used up: it jams, he mends it, and after the third time it has served. Pure rules without a picture and without his things, so that everybody
// can ask here. What he does with them at the bench: gunwork.js, how they look: gunextras.js, the scene: gunshop.js.
import { ITEMS } from "./data.js";

// The three places of a gun, in the order in which they are written down.
export const PLACES = { muzzle: "Дуло", rail: "Планка", mag: "Магазин" };
// at: its place. In one place there is room for one thing, so silencer and barrel, laser and grip are a choice. What it does and what it costs him
// is said in one line by its note, see ITEMS. to: what becomes of the gun: dmg, range, rate, life (so many times as many shots), mag: so many times as many shots in it before he has to load it. aim:
// so many more of a hundred shots hit. lift: so many seconds until he has brought it up. quiet: nobody hears it but who stands beside the one
// who is hit. steady: on the move he aims as if he stood. beam: the red dot and its thin line. load: so much slower are his feet with it.
export const MODS = {
  silencer: { at: "muzzle", to: { quiet: true, dmg: 0.85, range: 0.9 } },
  longbarrel: { at: "muzzle", to: { range: 1.25, aim: 8, lift: 0.35 } },
  laser: { at: "rail", to: { aim: 12, beam: true } },
  foregrip: { at: "rail", to: { steady: true, load: 0.97 } },
  bigmag: { at: "mag", to: { life: 1.5, mag: 2, load: 0.97 } },
};
export const IDS = Object.keys(MODS);
export const isMod = (k) => Object.hasOwn(MODS, k);
// Whatever is not in here has no places: what he has nailed together himself falls apart. The quiet carbine has its silencer built in, the
// two barrels of the shotgun have no magazine, and the minigun is loud enough for anybody.
export const FITS = {
  pistol: ["silencer", "laser", "bigmag"],
  shotgun: ["longbarrel", "laser", "foregrip"],
  rifle: ["silencer", "longbarrel", "laser", "foregrip", "bigmag"],
  crossbow: ["laser", "foregrip"],
  smg: ["silencer", "longbarrel", "laser", "foregrip", "bigmag"],
  carbine: ["laser", "foregrip"],
  minigun: ["laser"],
};
export const fitsOn = (k, id) => !!FITS[k]?.includes(id);
export const canTune = (k) => !!FITS[k];
// The places this gun has.
export const placesOf = (k) => Object.keys(PLACES).filter((at) => FITS[k]?.some((id) => MODS[id].at === at));

// ---------- how it is written down ----------
// o.mods: what is on this very gun, ["silencer", "laser"], always in the same order and only when there is something. A list is never
// changed, there is a new one instead: copies of a gun share it.
export const modsOf = (o) => (Array.isArray(o?.mods) ? o.mods : []);
export const has = (o, id) => modsOf(o).includes(id);
// What lies in this place of it, or nothing.
export const inPlace = (o, at) => modsOf(o).find((id) => MODS[id].at === at) || null;
// Whatever a game says about it, only what fits is used, and one thing in each place.
export function sane(k, list) {
  const used = new Set(), all = Array.isArray(list) ? list : [];
  return IDS.filter((id) => all.includes(id) && fitsOn(k, id) && !used.has(MODS[id].at) && !!used.add(MODS[id].at));
}
// The same gun with other things on it. It keeps the share of its shots, also when a magazine goes: nothing is won by that and nothing lost.
export function equipped(o, list) {
  const mods = sane(o.k, list), { mods: old, ...bare } = o, q = { ...bare, ...(mods.length ? { mods } : {}) };
  if (Number.isFinite(o.w)) q.w = o.w > 0 ? Math.max(1, Math.round((o.w * fullOf(q)) / fullOf(o))) : 0;
  return q;
}
// What a thing has of its own, besides what it is and how many there are: how much of it is left, what is on a gun and how often it has been mended.
// Whoever takes a thing out of one list and puts it into another hands this on, see put() in inventory.js.
const more = (o) => ({ ...(o.mods?.length ? { mods: o.mods } : {}), ...(o.fix ? { fix: o.fix } : {}) });
export const ownOf = (o) => (modsOf(o).length || o?.fix ? { w: o.w, ...more(o) } : o.w);
// The other way round: what put() is told becomes part of the new thing.
export const withOwn = (o, own) => (own === undefined ? o : Object.assign(o, typeof own === "object" ? { w: own.w, ...more(own) } : { w: own }));
// The same on a shelf of the big places, where a thing is a row, see finds.js: [thing, how many, where it stands, how much is left, 0, its parts, how
// often it has been mended]. The fifth place was once for rounds, so an older version finds none there.
export const rowOf = (o) => (o.fix ? [o.w, 0, modsOf(o), o.fix] : modsOf(o).length ? [o.w, 0, o.mods] : o.w === undefined ? [] : [o.w]);
export const fromRow = ([w, , mods, fix]) => ((Array.isArray(mods) && mods.length) || fix ? { w, ...more({ mods, fix }) } : w ?? undefined);

// ---------- how it looks, as one word ----------
// "smg+silencer+laser": whoever draws a thing by its name draws this gun with everything on it, see item() in models.js. A gun without
// anything is called what it always was.
export const looks = (o) => (modsOf(o).length ? o.k + "+" + o.mods.join("+") : o.k);
export const read = (look) => { const [k, ...mods] = String(look).split("+"); return { k, mods }; };
// What a part looks like on one gun and not on another one: "silencer@pistol".
export const bare = (look) => (look ? String(look).split(/[+@]/, 1)[0] : look);

// ---------- what such a gun can do ----------
const specs = new Map();
// Everything ITEMS says about it, with what its parts change. x: the gun itself, its look, or only what it is. Without parts it is the line in ITEMS.
export function specOf(x) {
  if (typeof x !== "string" && !modsOf(x).length) return ITEMS[x?.k];
  const look = typeof x === "string" ? x : looks(x), { k, mods } = read(look), it = ITEMS[k];
  if (!it || !mods.length) return it;
  let q = specs.get(look);
  if (!q) {
    q = { ...it };
    for (const id of mods) for (const [what, n] of Object.entries(MODS[id].to)) {
      if (what === "aim") q.aim += n;
      else if (what === "life") q.wear = Math.round(q.wear * n);
      else if (what === "load") q.load = (q.load || 1) * n;
      else if (what === "mag") { if (q.mag) q.mag *= n; }
      else if (typeof n === "number" && what !== "lift") q[what] *= n;
      else q[what] = n;
    }
    // A shot that nobody hears has a sound of its own. What was quiet before keeps its own.
    if (q.quiet && !it.quiet) q.sound = it.auto ? "hushes" : "hush";
    // A long barrel holds the shot together.
    if (q.spread && mods.includes("longbarrel")) { q.spread *= 0.8; q.fade *= 0.7; }
    specs.set(look, q);
  }
  return q;
}
// So often a new one fires, and so much everything else takes before it is through.
export const fullOf = (o) => specOf(o)?.wear;
// So much slower he goes with what he has at hand to shoot: a little.
export const loadOf = (gear) => [gear?.gun, gear?.weapon, gear?.quick].reduce((a, o) => a * (specOf(o)?.load || 1), 1);

// ---------- when its shots are used up ----------
// What he has nailed together falls apart. Every other gun has jammed: it stays his, with everything on it, and does nothing until he has
// mended it.
export const lasts = (k) => ITEMS[k]?.slot === "gun" && k !== "zipgun";
export const jammed = (o) => !!o && lasts(o.k) && Number.isFinite(o.w) && o.w <= 0;
// Can he shoot with it now?
export const ready = (o) => ITEMS[o?.k]?.slot === "gun" && o.w > 0;
export const JAM = "Заклинило. Почините на верстаке";
// As long as he has no gun bench he would look for it in vain at the one he has.
export const EARLY = "Заклинило. Нужен оружейный верстак";
// What it takes at the bench: a rag, and one or two small things of what it is made of. Much less than a new one.
export const CARE = {
  pistol: { cloth: 1, spring: 1 }, shotgun: { cloth: 1, spring: 1, birchplank: 1 }, rifle: { cloth: 1, spring: 1, copperbar: 1 }, crossbow: { cloth: 1, rope: 1, nails: 2 },
  smg: { cloth: 1, spring: 2, copperbar: 1 }, carbine: { cloth: 1, spring: 1, steel: 1 }, minigun: { cloth: 2, spring: 2, copperbar: 2 },
};
// But no mending makes it new: so much of its whole line it has as a new one, after the first time, the second and the third. One plays with such a gun
// for a good while and makes it better and better, and still not the whole game with the first one. o.fix: how often that was.
export const BEST = [1, 0.8, 0.6, 0.4];
export const timesOf = (o) => Math.min(BEST.length - 1, Math.max(0, Math.floor(+o?.fix) || 0));
export const bestOf = (o) => (lasts(o?.k) ? BEST[timesOf(o)] : 1);
// What the next mending would give back. After the last one there is none.
export const nextOf = (o) => (lasts(o?.k) && BEST[timesOf(o) + 1]) || 0;
// Worth his while only when at least half of what it gives back is used up: it can be done three times, and before that he would throw one of them away.
export const wantsCare = (o) => !!o && Number.isFinite(o.w) && o.w < (fullOf(o) * nextOf(o)) / 2;
// It has served: it has jammed once more, and nothing helps any longer. He takes it apart. What he has put on it is his again, and some of what it was made of.
export const spent = (o) => jammed(o) && !nextOf(o);
export const SCRAP = {
  pistol: { tube: 1 }, shotgun: { tube: 1, copperbar: 1 }, rifle: { tube: 1, copperbar: 2 }, crossbow: { spring: 1, rope: 1, ingot: 1 },
  smg: { tube: 1, spring: 1, plastic: 2, copperbar: 3 }, carbine: { tube: 1, steel: 1 }, minigun: { tube: 3, spring: 2, plastic: 3, copperbar: 6 },
};
export const DONE = "Отслужил. Соберите новый";
