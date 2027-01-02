// A new part of his house is built with his own hands: what he has paid for is a building site until he has been through its scene, see
// handiwork.js, and with the last stroke it stands. No clock runs here, and nobody ever waits for a wall. Whoever goes away in the middle
// goes on another time: what he has done stays done. One site at a time. Rules and words without a screen, so that tests can cover them.
// How it looks meanwhile: scaffold.js.
import { PARTS, can, levelOf, next, rise, sync } from "./estate.js";
import { pay } from "./stock.js";

// ---------- the site ----------
// s.site: { id, to, hand }: which part, which level it becomes, and how much of it he has built, 0 to 1.
export const part = (s) => s.site?.hand || 0;
export const due = (s) => part(s) > 0.999;
// He presses the button: it is paid, and the site begins. Returns it, or nothing.
export function begin(s, id) {
  if (!can(s, id)) return null;
  const to = levelOf(s, id) + 1;
  pay(s, next(s, id).cost);
  s.site = { id, to, hand: 0 };
  sync(s);
  return s.site;
}
// It stands: now it is a part of the house. The game does that when he can look. Returns { id, to }.
export function finish(s) {
  const { id, to } = s.site;
  delete s.site;
  rise(s, id);
  return { id, to };
}

// ---------- his own hands ----------
export const mayHelp = (s) => !!s.site && !s.zone && !s.wave && !due(s);
// share: how much of the scene he has done by now, 0 to 1. Less than before is nothing new.
export function lend(s, share) {
  if (s.site && share > s.site.hand) s.site.hand = share > 0.999 ? 1 : share;
}

// ---------- words ----------
export const titleOf = ({ id, to }) => PARTS[id].levels[to - 1].name;
const low = (v) => titleOf(v).toLowerCase();
// What the hand says before it.
export const label = (s) => (due(s) ? "Почти готово" : (part(s) ? "Достроить: " : "Построить: ") + low(s.site));
// Where the story waits for it.
export const waits = (s) => (due(s) ? "Построено: " + low(s.site) + (s.zone ? ", ждёт вас дома" : "") : "Достройте: " + low(s.site));
// Told once when he comes home and it has been finished meanwhile.
export const told = (v) => "Готово: " + low(v);
