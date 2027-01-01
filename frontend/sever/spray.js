// What flies about a ride: dust behind the wheel, water out of a puddle, smoke, and everything hard: clods, splinters, sparks. All that is soft is one
// draw call, all that is hard another one, and none of them as long as nothing happens. Who throws it: behind.js and chaseview.js.
import * as T from "three";
import { U } from "./batch.js";

const { min, max, random } = Math;
const A = new T.Vector3(), B = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), EU = new T.Euler(), HUE = new T.Color();

// ---------- hard ----------
// Small boxes that fall, jump once more and lie still.
export function createBits(scene, most = 54) {
  const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ toneMapped: false }), most), list = Array.from({ length: most }, () => ({ t: 1, long: 0 }));
  let next = 0;
  m.frustumCulled = false; m.count = 0; m.visible = false;
  m.setColorAt(0, HUE.setHex(0xffffff));
  scene.add(m);
  return {
    m,
    // thin: how high it is beside how wide, a spark is a line.
    add(x, y, z, vx, vy, vz, size, hex, long = 0.8, thin = 1) { const p = list[next]; next = (next + 1) % most; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.size = size; p.hex = hex; p.t = 0; p.long = long; p.thin = thin; p.a = random() * 6; p.v = 6 + random() * 9; },
    move(dt) {
      let n = 0;
      for (const p of list) {
        if (p.t >= p.long || (p.t += dt) >= p.long) continue;
        p.vy -= 9.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.03) { p.y = 0.03; p.vy *= -0.3; p.vx *= 0.5; p.vz *= 0.5; }
        const s = p.size * min(1, (p.long - p.t) * 5);
        m.setMatrixAt(n, M.compose(A.set(p.x, p.y, p.z), Q.setFromEuler(EU.set(p.a + p.t * p.v, p.a * 2 + p.t * p.v * 0.7, 0)), B.set(s, s * p.thin, s)));
        m.setColorAt(n++, HUE.setHex(p.hex));
      }
      m.count = n; m.visible = n > 0;
      if (n) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    },
    clear() { m.dispose(); m.geometry.dispose(); m.material.dispose(); },
  };
}

// What flies when somebody hits something high: two colours, how many pieces, how large, and how much longer than wide.
const PIECES = { tree: [0x55683a, 0x6a4a30, 30, 0.07, 3.5], bale: [0xe0c070, 0xb8944a, 34, 0.05, 5], crates: [0xb88c58, 0x7a5a38, 22, 0.06, 6], pallets: [0xb88c58, 0x7a5a38, 22, 0.06, 6], pole: [0x8a6a48, 0x5a4430, 18, 0.05, 6], rock: [0x9a9488, 0x6a645a, 20, 0.09, 1], drum: [0x9a5a34, 0x5a5550, 18, 0.06, 2], box: [0x8a8f92, 0xa86a40, 18, 0.06, 2] };
// o: what was hit, x, z: where. Needles, boards, rust or stone fly, iron gives sparks, and what has leaves shakes them.
export function shatter({ bits, puffs }, o, x, z) {
  const [a, b, many, size, long] = PIECES[o.k] || PIECES.box;
  for (let i = 0; i < many; i++) bits.add(x + (random() - 0.5) * 0.7, 0.5 + random() * 1.4, z, (random() - 0.5) * 6.5, 1.2 + random() * 4, 1.5 - random() * 9, size * (0.5 + random()), i % 2 ? a : b, 1, i % 3 ? long : 1);
  for (let i = 0; i < 7; i++) puffs.add(x + (random() - 0.5) * 0.6, 0.4 + i * 0.22, z + 0.1, (random() - 0.5) * 3.4, 0.5 + random(), -3 - random() * 3, 0.5, 2.6, a, 0.8, 0.6);
  if (["wreck", "box", "drum", "tub"].includes(o.k)) for (let i = 0; i < 14; i++) bits.add(x, 0.8 + random() * 0.6, z, (random() - 0.5) * 6, 1 + random() * 3.4, -(3 + random() * 7), 0.035, random() < 0.5 ? 0xffe0a0 : 0xff9a3a, 0.45, 2.6);
  if (o.k === "tree") U.stir.value[0].set(o.x, -o.z, 3.4, 1.6);
}

// ---------- soft ----------
// Puffs that grow and get pale. soft: the picture of one of them.
export function createPuffs(scene, soft, most = 72) {
  const g = new T.BufferGeometry(), at = new Float32Array(most * 3), hue = new Float32Array(most * 4), size = new Float32Array(most), list = Array.from({ length: most }, () => ({ t: 1, long: 0 }));
  let next = 0;
  for (const [name, a, n] of [["position", at, 3], ["hue", hue, 4], ["size", size, 1]]) g.setAttribute(name, new T.BufferAttribute(a, n).setUsage(T.DynamicDrawUsage));
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { map: { value: soft }, tall: { value: 390 } },
    vertexShader: "attribute vec4 hue; attribute float size; uniform float tall; varying vec4 vH; void main() { vH = hue; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = size * projectionMatrix[1][1] * .5 * tall / max(.3, -p.z); }",
    fragmentShader: "uniform sampler2D map; varying vec4 vH; void main() { float a = texture2D(map, gl_PointCoord).a * vH.a; if (a < .004) discard; gl_FragColor = vec4(vH.rgb, a);\n#include <colorspace_fragment>\n}",
  }), p = new T.Points(g, m);
  p.frustumCulled = false; p.visible = false; p.renderOrder = 3;
  scene.add(p);
  return {
    m: p,
    // size, grow: how wide it is and how much wider it gets every second, rise: how fast it goes up, a: how thick it is, long: so many seconds.
    add(x, y, z, vx, vy, vz, size, grow, hex, a = 0.4, long = 0.8, fall = 0) { const q = list[next]; next = (next + 1) % most; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.size = size; q.grow = grow; q.a = a; q.t = 0; q.long = long; q.fall = fall; HUE.setHex(hex); q.r = HUE.r; q.g = HUE.g; q.b = HUE.b; },
    move(dt) {
      let n = 0;
      const calm = 1 - min(1, dt * 2.2);
      for (const q of list) {
        if (q.t >= q.long || (q.t += dt) >= q.long) continue;
        q.vx *= calm; q.vz *= calm; q.vy = q.vy * (q.fall ? 1 : calm) - q.fall * dt;
        q.x += q.vx * dt; q.y = max(0.04, q.y + q.vy * dt); q.z += q.vz * dt; q.size += q.grow * dt;
        const u = q.t / q.long, i = n * 3, j = n * 4;
        at[i] = q.x; at[i + 1] = q.y; at[i + 2] = q.z; size[n] = q.size;
        hue[j] = q.r; hue[j + 1] = q.g; hue[j + 2] = q.b; hue[j + 3] = q.a * min(1, u * 9) * (1 - u) ** 1.3;
        n++;
      }
      g.setDrawRange(0, n); p.visible = n > 0;
      if (n) g.attributes.position.needsUpdate = g.attributes.hue.needsUpdate = g.attributes.size.needsUpdate = true;
    },
    // How high the picture is, in its own points.
    size(h) { m.uniforms.tall.value = h; },
    clear() { g.dispose(); m.dispose(); },
  };
}
