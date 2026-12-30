// The first thing he does when he is out: somebody runs at the hero from behind, and he is quicker.
// g: what it needs of the game, see game.js.
export function createMoment(g) {
  let on = null;
  return {
    get on() { return !!on; },
    // m: the companion, who stands outside now. then: called when it is over.
    start(m, then) { on = { m, then, t: 0 }; },
    // Called in every step of the clock as long as it lasts: nothing else moves then.
    step(dt) {
      on.t += dt;
      const { then } = on;
      on = null;
      then();
    },
    stop() { on = null; },
  };
}
