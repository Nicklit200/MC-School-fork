// How finely the world is drawn: so many dots of the picture for every point of the glass. A phone that cannot keep up gets a coarser picture, and a steady one. But only if it really cannot:
// a jerk while something is being made is no reason, and neither is a phone that saves its battery and shows thirty pictures a second whatever one takes away from it. And as soon as it can
// again, the picture becomes fine again by itself. Until now one bad moment was enough, and everything stayed blurred until he opened the page anew.
const { max, min } = Math;
// most, least: the finest and the coarsest picture, step: so much at a time. slow: when most pictures take longer than that it is too much for it, quick: below that there is room for more, both in
// seconds. look: so many pictures are looked at together, calm: so many quick looks one after the other until it dares to go up, gain: what a coarser picture has to bring, or it was for nothing.
export const GRAIN = { most: 2, least: 1.25, step: 0.25, slow: 0.027, quick: 0.0195, look: 90, calm: 4, gain: 0.88 };

// dense: how many dots his glass has for a point. apply(): the picture gets its new size.
export function createGrain(dense, apply, o = GRAIN) {
  const top = min(o.most, dense || 1), low = min(o.least, top), times = new Float32Array(o.look);
  let ratio = top, n = 0, quick = 0, calm = o.calm, looks = 0, raised = -99, tried = null, stuck = 0;
  const set = (v) => { const old = ratio; ratio = max(low, min(top, v)); if (ratio !== old) apply(); };
  function judge(typical) {
    looks++;
    if (typical > o.slow) {
      quick = 0;
      // It had only just become finer: the next time it waits twice as long before it tries again.
      if (looks - raised <= 3) { calm = min(256, calm * 2); raised = -99; }
      // That takes its time whatever the picture is like, and no longer than it did then.
      if (stuck && typical < stuck * 1.3) return;
      if (ratio > low) { tried ??= { from: ratio, sec: typical }; stuck = 0; return set(ratio - o.step); }
      // As coarse as it gets, and not a bit quicker for it: then it may as well be fine.
      if (tried && typical > tried.sec * o.gain) { stuck = typical; const { from } = tried; tried = null; set(from); }
      return;
    }
    tried = null;
    if (typical >= o.quick) return void (quick = 0);
    stuck = 0;
    if (ratio < top && ++quick >= calm) { quick = 0; raised = looks; set(ratio + o.step); }
  }
  return {
    get ratio() { return ratio; },
    // Things that cost much are left out then.
    get coarse() { return ratio < 1.3; },
    // sec: so long it was since the picture before.
    frame(sec) {
      if (!(sec < 0.5)) return;
      times[n++] = sec;
      if (n < o.look) return;
      n = 0;
      // What most of them took, and not what a few of them have cost.
      judge(times.sort()[o.look >> 1]);
    },
  };
}
