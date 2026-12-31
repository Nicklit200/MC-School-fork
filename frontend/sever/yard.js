// What he rides stands at home in its place: how it is put together there, and what the things at home are called. The house
// itself and everything that belongs to it grows by itself, see estate.js.
import { BUILDS, FOLK, LOOSE, NODES } from "./data.js";
import { built, enough, isFort, missing, note, staffed } from "./inventory.js";
import { lives } from "./people.js";
import { pay } from "./stock.js";
import { berthOf } from "./bay.js";

const low = (t) => t[0].toLowerCase() + t.slice(1), FIXED = { well: "Колодец", truck: "«Гром»" };
export const titleOf = (o) => (o.ruin ? "Пролом в заборе" : isFort(o.built) ? (o.t === "gate" ? "Ворота" : "Забор") : o.built ? BUILDS[o.t].name : o.folk ? (o.rig ? o.name : "Комната: " + FOLK[o.folk].name) : (o.t === "well" && o.fresh ? "Насос" : LOOSE[o.t] || FIXED[o.t]) || NODES[o.t]?.name || "");
// Something of which there is only one stands already.
export const stands = (s, t) => enough(s, t);
// The station or the person that is missing for it, in words, or nothing.
export function lacks(s, t) {
  const { at, who, lvl } = BUILDS[t];
  if (who && !lives(s, who)) return "Нужен " + FOLK[who].job;
  if (staffed(s, BUILDS[t])) return "";
  return built(s, at) ? "Нужен " + low(BUILDS[at].name) + " " + lvl + " уровня" : "Сначала " + low(BUILDS[at].name);
}
// Bicycle or motorcycle for its full price. Returns it, or nothing if that is not possible.
export function build(world, s, { t }) {
  const { cost, cells, name } = BUILDS[t], own = berthOf(s, t);
  if (!own || stands(s, t) || lacks(s, t) || missing(s, cost).length) return null;
  pay(s, cost);
  note(s, "build:" + t);
  const b = { t, x: own.x, z: own.z, rot: own.rot, store: Array(cells).fill(null) };
  s.built.push(b);
  world.add(t, b.x, b.z, b.rot, { built: b, ...world.lodge(t), store: b, name });
  world.changed();
  return b;
}
