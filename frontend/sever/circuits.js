// What works by current in the far places: the bunker, see circuit.js, and the trading city, see works8.js. The game knows only
// this one and asks it wherever he is.
import { createCircuit } from "./circuit.js";
import { MALL } from "./mall.js";
import { createWorks } from "./works8.js";

export function createCircuits(g) {
  const under = createCircuit(g), mall = createWorks(Object.setPrototypeOf({ smoke: under.smoke }, g)), all = [under, mall];
  const here = () => (g.s.zone === MALL ? mall : under), of = (lock) => (mall.owns(lock) ? mall : under);
  let voice = null;
  return {
    enter() { for (const c of all) c.enter(); },
    on: (o) => here().on(o), label: (o) => here().label(o), no: (o) => here().no(o), use: (o) => here().use(o),
    owns: (lock) => all.some((c) => c.owns(lock)), why: (lock) => of(lock).why(lock), open: (o, wake) => of(o.door.lock).open(o, wake),
    get says() { return { ...under.says, ...mall.says }; }, get hue() { return { ...under.hue, ...mall.hue }; },
    muster: () => here().muster(), rouse: () => here().rouse(), power: () => here().power(), smoke: under.smoke,
    // Who wants to tell him something as soon as he has a quiet moment at home.
    calling(since) { voice = all.filter((c) => c.calling(since))[0] || null; return !!voice; },
    call: () => voice?.call(),
    // The picture leans over to the one he meets for the first time: who that is does not matter to circuit.js.
    meet: (f) => under.meet(f), gaze: (eye) => under.gaze(eye), exit: () => here().exit(), mined: (...a) => under.mined(...a), crosses: (...a) => under.crosses(...a),
    // line: which of the two stories the mark belongs to.
    goal: (k, line) => (line === "city" ? mall : under).goal(k),
    step(dt) { for (const c of all) c.step(dt); },
    show(...now) { for (const c of all) c.show(...now); },
    get mines() { return under.mines; }, get deeds() { return here().deeds; }, get on7() { return under.on7; }, get trade() { return mall.roof; }, get mall() { return mall; },
  };
}
