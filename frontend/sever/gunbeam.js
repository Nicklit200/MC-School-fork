// The red light of a laser: a short thin line in the air before the gun that soon grows dark. It shows where the barrel looks, and it does not say exactly whom
// he will hit. In the yard, on the road and on everything he rides it is the same one. Where it leaves the gun: eyeOf() in gunextras.js. Nothing of it is there
// for a gun without one.
import * as T from "three";
import { eyeOf } from "./gunextras.js";

const { min } = Math;
// As long as it shines the dead notice him from so many times as far, and on the road a shot with it is heard so many metres farther.
export const SEEN = 1.3, HEARD = 3;
// So many metres of it one sees at all, and how it fades: bright for a hand's breadth, half as strong after a third of the way.
export const LONG = 2.6;
const PARTS = 12, fade = (u) => (1 - u) ** 2.2, RED = new T.Color(0xff2616), DEEP = new T.Color(0xb00a04);
// Two thin stripes across each other, so that one sees it from every side. Along +z, one metre long, one piece of both after the other: so it can end before its
// end.
function rays() {
  const at = [], tint = [], tri = [];
  for (let i = 0; i <= PARTS; i++) for (const [x, y] of [[0.5, 0], [0, 0.5]]) {
    const u = i / PARTS, n = at.length / 3;
    at.push(-x, -y, u, x, y, u);
    // On its way it becomes a deeper red than it is at the gun.
    const hue = RED.clone().lerp(DEEP, u);
    for (let j = 0; j < 2; j++) tint.push(hue.r, hue.g, hue.b, fade(u));
    if (i < PARTS) tri.push(n, n + 1, n + 4, n + 4, n + 1, n + 5);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(tint, 4));
  g.setIndex(tri);
  return g;
}
// thick: how thick the line is, from high above it has to be more. long: how much of it one sees.
export function createBeam(scene, { thick = 1, long = LONG, order = 5 } = {}) {
  const line = new T.Mesh(rays(), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide }));
  const from = new T.Vector3(), to = new T.Vector3();
  let k = 0;
  line.name = "beam";
  line.frustumCulled = false;
  line.renderOrder = order;
  line.visible = false;
  scene.add(line);
  const show = () => { line.visible = k > 0.02; line.material.opacity = k; };
  return {
    // to: where it is gone.
    get on() { return k > 0.3; }, get from() { return from; }, get to() { return to; }, line,
    // mesh: the gun as item() has drawn it, k0: which one. It goes where the barrel goes, with every kick and every breath of his. stop: { x, z } of who or
    // what stands in its way, it does not go through him.
    shine(mesh, k0, dt, stop = null) {
      const [along, down, across] = eyeOf(k0);
      k = min(1, k + dt * 9);
      mesh.updateWorldMatrix(true, false);
      mesh.localToWorld(from.set(across, along, down));
      mesh.localToWorld(to.set(across, along + 1, down)).sub(from).setLength(long).add(from);
      line.position.copy(from);
      line.scale.set(0.022 * thick, 0.022 * thick, long);
      line.lookAt(to);
      line.geometry.setDrawRange(0, 12 * (stop ? min(PARTS, Math.round((PARTS * Math.hypot(stop.x - from.x, stop.z - from.z)) / long)) : PARTS));
      show();
    },
    // Drawn once behind the curtain, so that the first time costs no picture.
    warm(on) { line.visible = on; },
    off(dt = 1) { if (!k) return; k = Math.max(0, k - dt * 7); show(); },
    dispose() { line.removeFromParent(); line.geometry.dispose(); line.material.dispose(); },
  };
}
