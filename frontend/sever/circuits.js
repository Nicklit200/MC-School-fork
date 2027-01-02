// What works by current in the far places: the bunker, see circuit.js, the trading city, see works8.js, and the old airfield, see works12.js. The game knows only
// this one and asks it wherever he is.
import { createCircuit } from "./circuit.js";
import { MALL } from "./mall.js";
import { createWorks } from "./works8.js";
import { FIELD } from "./flight.js";
import { createField } from "./works12.js";

export function createCircuits(g) {
  const under = createCircuit(g), lent = Object.setPrototypeOf({ smoke: under.smoke }, g), mall = createWorks(lent), field = createField(lent), all = [under, mall, field];
  const here = () => (g.s.zone === MALL ? mall : g.s.zone === FIELD ? field : under), of = (lock) => (mall.owns(lock) ? mall : field.owns(lock) ? field : under);
  let voice = null;
  return {
    enter() { for (const c of all) c.enter(); },
    on: (o) => here().on(o), label: (o) => here().label(o), no: (o) => here().no(o), use: (o) => here().use(o),
    owns: (lock) => all.some((c) => c.owns(lock)), why: (lock) => of(lock).why(lock), open: (o, wake) => of(o.door.lock).open(o, wake),
    get says() { return { ...under.says, ...mall.says, ...field.says }; }, get hue() { return { ...under.hue, ...mall.hue, ...field.hue }; },
    muster: () => here().muster(), rouse: () => here().rouse(), power: () => here().power(), smoke: under.smoke,
    // Who wants to tell him something as soon as he has a quiet moment at home.
    calling(since) { voice = all.filter((c) => c.calling(since))[0] || null; return !!voice; },
    call: () => voice?.call(),
    // The picture leans over to the one he meets for the first time: who that is does not matter to circuit.js.
    meet: (f) => under.meet(f), gaze: (eye) => field.gaze(under.gaze(eye)), exit: () => here().exit(), mined: (...a) => under.mined(...a), crosses: (...a) => under.crosses(...a),
    // The lift of this place as long as it runs: [what he pushes on his storey, the same where it brings him]. Nothing on a storey at which it does not stop.
    lift() { const l = g.s.l || 0, two = ["hoist", "top"].map((k) => here().deeds.find((o) => o.k === k)), i = two.findIndex((o) => o?.l === l); return i < 0 || here().no(two[i]) ? null : [two[i], two[1 - i]]; },
    // wide: how much further away the picture is, on top of the tower. tell12: the voice of the airfield.
    get wide() { return field.wide; }, tell12: (k) => field.tell12(k),
    // line: which of the stories the mark belongs to.
    goal: (k, line) => (line === "city" ? mall : line === "air" ? field : under).goal(k),
    step(dt) { for (const c of all) c.step(dt); },
    show(...now) { for (const c of all) c.show(...now); },
    get mines() { return under.mines; }, get deeds() { return here().deeds; }, get on7() { return under.on7; }, get trade() { return mall.roof; }, get mall() { return mall; }, get field() { return field; },
  };
}
