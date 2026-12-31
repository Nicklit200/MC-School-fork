// The board with the plans in the hall, and the pump: what his hand says about them, and how much water there is. The plans
// themselves are in the window of the base, see basewin.js.
import { sumOf } from "./inventory.js";
import { SOURCES, everyOf } from "./income.js";
import { can, hindered } from "./estate.js";
import { label } from "./site.js";

// So many bottles the pump keeps ready at home: the rule itself knows only when it is enough.
export const KEEPS = Array.from({ length: 50 }, (_, i) => i + 1).find((n) => SOURCES.pump.full?.({ chest: [{ k: "water", n }] })) || 0;
// How much water lies on the shelves, whether that is enough, how much waits for a place there, and when the next one comes.
export function water(s) {
  const { most, full } = SOURCES.pump, every = everyOf(s, "pump"), q = s.income.pump || { t: s.time, wait: 0 }, past = s.time - q.t, part = (past % every) / every;
  return { home: sumOf(s.chest, "water"), enough: !!full?.(s), wait: Math.min(most, q.wait + Math.floor(past / every)), part, next: every * (1 - part) };
}
// What the button with the hand says about the board and the pump, or nothing.
export const said = (s, o) => (o?.t === "site" ? (s.site ? label(s) : "") : o?.t === "board" ? "Планы дома" + (!hindered(s) && can(s, "house") ? ": можно строить дальше" : "") : o?.t === "well" && s.home.grade ? "Напиться у насоса" : "");
