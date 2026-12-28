// Four lanes of V6 traffic with independent pass history for both drivers.
const ae = t => Math.max(0, Math.min(1, t))
const ad = i => (i - 1.5) * 3.81
export const trafficCount = 24
function ld(n, t = 0) {
  if (!n.signal) return n.x;
  let e = ae((n.turn + t - 1) / 2);
  return n.from + n.signal * 3.81 * e * e * (3 - 2 * e);
}
var fx = [[[0, 68], [1, 24], [2, 25], [3, 27], [2, 48], [1, 26]], [[1, 72], [0, 19], [2, 52], [3, 19], [1, 55], [2, 23]], [[2, 67], [1, 30], [3, 31], [0, 26], [2, 46], [1, 26]], [[1, 74], [2, 18], [0, 53], [1, 22], [3, 49], [2, 21]], [[0, 70], [2, 18], [1, 50], [3, 19], [2, 48], [0, 27]]];
function cd(n, t) {
  if (!n.queue.length) {
    let r = fx.filter(c => c !== n.last);
    n.last = r[Math.floor(Math.random() * r.length)];
    let o = n.last[0][0],
      a = n.lane === o || n.lane !== 3 - o && Math.random() < .5;
    n.queue = n.last.map(([c, l]) => [a ? 3 - c : c, l]);
  }
  let [e, i] = n.queue.shift();
  n.lane = e;
  let s = t + i * n.scale + Math.random() * 3;
  return {
    d: s,
    anchor: s - n.travel,
    x: ad(e),
    speed: n.speed,
    playerLine: null, rivalLine: null, rivalFollow: false,
    risk: Math.random(),
    pass: !1,
    follow: !1,
    signal: 0,
    turn: 0
  };
}
function dx(n, t, e) {
  n.plan.travel += t * n.plan.speed;
  let {
    traffic: i,
    p: s,
    r
  } = n;
  for (let l of i) l.signal && (l.turn += t, l.x = ld(l), l.turn >= 3 && (l.x = l.target, l.signal = 0));
  if (n.elapsed < (n.nextTurn ?? 2)) return;
  n.nextTurn = n.elapsed + 2.6 + Math.random() * 1.8;
  let o = i.filter(l => !l.signal && !l.pass && l.d - s.d > Math.max(55, (s.speed - l.speed) * 2.1) && l.d - s.d < 175),
    a = o[Math.floor(Math.random() * o.length)];
  if (!a) return;
  let c = Math.random() < .5 ? -1 : 1;
  for (let l of [c, -c]) {
    let h = a.x + l * 3.81;
    if (Math.abs(h) > 5.72) continue;
    let u = i.filter(f => f !== a && Math.abs(f.d - a.d) < 40);
    if (!i.some(f => f !== a && Math.abs(f.d - a.d) < 53 && Math.abs((f.signal ? f.target : f.x) - h) < 2) && !u.some(f => f.signal || Math.abs(f.x - h) < 2 && Math.abs(f.d - a.d) < 12 + 3 * Math.abs(f.speed - a.speed)) && !(u.filter(f => Math.abs(f.d - a.d) < 18).length >= 2) && !(e && Math.abs(r.x - h) < 2.3 && Math.abs(r.d - a.d) < 18)) {
      Object.assign(a, {
        signal: l,
        turn: 0,
        from: a.x,
        target: h
      });
      break;
    }
  }
}

export const road = { spawn: cd, predict: ld, moveTraffic: dx }
