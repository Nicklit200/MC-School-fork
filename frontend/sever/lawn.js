// Blades of grass, all of them in one call. Thousands stand in every place, and a few hundred are in the picture: only those around it are handed over, square by square, and anew only when the
// camera has moved on. From where it stands a blade is a few dots wide, so one triangle is a blade.
import * as T from "three";

const CELL = 4, MARGIN = 2.2, MOVE = 1.1;
// wide: at the ground, bow: so far its tip leans over, for a blade one metre high.
export function blade(wide = 0.053, bow = 0.3) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute([-wide / 2, 0, 0, wide / 2, 0, 0, 0, 1, bow], 3));
  g.setAttribute("normal", new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  return g;
}
// All blades of such a lawn in the order in which they were sown, for whoever borrows some of them or takes some away: then changed() has to be told.
export const whole = (m) => m.userData.whole || m;
// The same blades once more in another picture. They are only lent, and go with the lawn they belong to.
export function lend(turf, to, most = Infinity) {
  const { instanceMatrix, instanceColor, count } = whole(turf);
  Object.assign(to, { instanceMatrix, instanceColor, count: Math.min(count, most) });
  if (whole(turf) !== turf) turf.addEventListener("dispose", () => to.dispose());
  return to;
}
// turf: an InstancedMesh with all of them, and its count. From now on it draws only what is near the picture.
export function nearby(turf) {
  if (!turf.count || !turf.instanceColor) return turf;
  const n = turf.count, { instanceMatrix, instanceColor } = turf, at = instanceMatrix.array, tint = instanceColor.array, cells = new Map(), mine = at.slice(0, n * 16), hue = tint.slice(0, n * 3);
  for (let i = 0; i < n; i++) { const k = Math.floor(at[i * 16 + 12] / CELL) + "," + Math.floor(at[i * 16 + 14] / CELL); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
  const squares = [...cells.values()].map((list) => { const mid = new T.Vector3(); for (const i of list) mid.add(new T.Vector3(at[i * 16 + 12], at[i * 16 + 13], at[i * 16 + 14])); return { list: Uint16Array.from(list), ball: new T.Sphere(mid.divideScalar(list.length), CELL * 0.72 + MARGIN) }; });
  Object.assign(turf, { instanceMatrix: new T.InstancedBufferAttribute(mine, 16).setUsage(T.DynamicDrawUsage), instanceColor: new T.InstancedBufferAttribute(hue, 3).setUsage(T.DynamicDrawUsage) });
  const sight = new T.Frustum(), m4 = new T.Matrix4(), was = new T.Vector3(1e9, 0, 0), eye = new T.Vector3(), lens = new T.Matrix4(), turn = new T.Quaternion(), old = new T.Quaternion();
  let next = n;
  turf.userData.whole = { instanceMatrix, instanceColor, count: n, changed: () => void was.setX(1e9) };
  // What is picked out here is drawn from the next picture on: so much more than the picture shows is there that nobody sees it come.
  turf.onBeforeRender = (r, scene, cam) => {
    eye.setFromMatrixPosition(cam.matrixWorld); turn.setFromRotationMatrix(cam.matrixWorld);
    if (eye.distanceTo(was) < MOVE && Math.abs(turn.dot(old)) > 0.99999 && lens.equals(cam.projectionMatrix)) return;
    was.copy(eye); old.copy(turn); lens.copy(cam.projectionMatrix);
    sight.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    next = 0;
    for (const { list, ball } of squares) {
      if (!sight.intersectsSphere(ball)) continue;
      for (const i of list) { for (let k = 0, a = next * 16, b = i * 16; k < 16; k++) mine[a + k] = at[b + k]; for (let k = 0, a = next * 3, b = i * 3; k < 3; k++) hue[a + k] = tint[b + k]; next++; }
    }
    for (const [a, size] of [[turf.instanceMatrix, 16], [turf.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, next * size); a.needsUpdate = true; }
  };
  turf.onAfterRender = () => void (turf.count = next);
  return turf;
}
