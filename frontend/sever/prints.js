// Blueprints of the weapons. In the beginning he can put together a pistol and nothing else. One whole blueprint for every other
// weapon lies somewhere out there: whoever has found it knows how for good, and so does the gunsmith who lives with him. They are
// rare, and the better the weapon, the farther out it is. Rules and words without a screen, so that tests can cover them.
import { ITEMS, ZONES } from "./data.js";

// from: the places where this one can be found, the likeliest first. rare: how often a trip there brings it when he opens everything.
// Whoever has looked for it in vain for long gets one in the end, see odds().
export const PLANS = {
  shotgun: { from: [3, 9, 10], rare: 0.1 },
  crossbow: { from: [9, 10, 3], rare: 0.09 },
  rifle: { from: [4, 5, 11], rare: 0.09 },
  smg: { from: [5, 7, 11, 12], rare: 0.08 },
  minigun: { from: [8, 6, 12], rare: 0.07 },
};
export const EASY = ["zipgun", "pistol"];
export const needsPrint = (k) => !!PLANS[k];
export const knows = (s, k) => !PLANS[k] || !!s.plans?.[k];
export const known = (s) => Object.keys(PLANS).filter((k) => knows(s, k)).length;
// The ones that may lie in this place and that he does not know yet.
export const open = (s, zone) => Object.keys(PLANS).filter((k) => !knows(s, k) && PLANS[k].from.includes(zone));
// So much there is to look into in every place when he opens everything, measured: an ordinary crate is half a point, a safe two. With
// that a small place and a large one count the same, one trip.
export const FULL = { 3: 6, 4: 7, 5: 18, 6: 12, 7: 7.5, 8: 20, 9: 3, 10: 3, 11: 4, 12: 16 };
// dry: so many full trips since the last one. The first five are only luck, then it gets likelier with every one of them, and after
// fourteen he has it for certain.
export const LAST = 14;
export const odds = (k, dry) => (dry >= LAST ? 99 : Math.min(1, PLANS[k].rare + Math.max(0, dry - 5) ** 2 * 0.02));
// He has looked into something that may hold one: a crate of soldiers, a safe, a locked wagon, the bag of a pilot. worth: how good
// a place it is for that, 0 never holds one, 9 always does: that is what those who rule a place carry with them. Returns the
// weapon, or nothing.
export function chance(s, zone, worth = 1, dice = Math.random) {
  const list = open(s, zone);
  if (!list.length || !(worth > 0)) return null;
  const share = Math.min(2, worth) / (FULL[zone] || 6), dry = (s.count["print:dry"] = (s.count["print:dry"] || 0) + share), k = list[Math.min(list.length - 1, Math.floor(dice() * list.length))];
  if (worth < 9 && dice() >= odds(k, dry) * share) return null;
  return k;
}
// He knows it from now on. True when it is new to him.
export function learn(s, k) {
  if (!PLANS[k] || knows(s, k)) return false;
  (s.plans ??= {})[k] = 1;
  s.count["print:dry"] = 0;
  s.count.print = (s.count.print || 0) + 1;
  return true;
}
// Where he should look for it, in words.
export const seek = (k) => "Чертёж: " + PLANS[k].from.map((z) => ZONES[z].name.toLowerCase()).slice(0, 2).join(" или ");
export const title = (k) => "Чертёж: " + ITEMS[k].name.toLowerCase();
// Older games: what somebody has made himself he knows, and so he does what his bench could make already.
export function recall(s) {
  const v = s.plans && typeof s.plans === "object" && !Array.isArray(s.plans) ? s.plans : {}, bench = Math.max(0, ...(s.built || []).map((b) => (b?.t === "gunbench" ? (b.grade || 0) + 1 : b?.t === "smithy" ? (b.grade || 0) + 2 : 0)));
  const old = !s.plans;
  s.plans = Object.fromEntries(Object.keys(PLANS).filter((k) => v[k] || s.count?.["craft:" + k] > 0 || (old && ((["crossbow", "smg"].includes(k) && bench > 1) || (["shotgun", "rifle"].includes(k) && bench > 0) || (k === "minigun" && s.prints?.length > 2)))).map((k) => [k, 1]));
  return s;
}
