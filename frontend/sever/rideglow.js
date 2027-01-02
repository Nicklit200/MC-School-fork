// What shines on the motorcycle when he sees himself ride: the light of its lamp on the way before it, and the fire out of its pipes. Each of them is one
// draw call. Where the pipes end is told by motokit.js, when it burns by roads.js. Who uses them: behind.js.
import * as T from "three";

const P = Math.PI, VARY = "varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
const shine = (o) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, ...o });
const mesh = (g, m, order) => Object.assign(new T.Mesh(g, m), { renderOrder: order, frustumCulled: false });
const plain = (pts, uv, idx, more = {}) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pts, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); for (const k in more) g.setAttribute(k, new T.Float32BufferAttribute(more[k], 1)); g.setIndex(idx); return g; };

// Narrow at the lamp, wide and pale where it ends. strong: that of the searchlight.
export function ray(strong) {
  const pts = [], uv = [], idx = [], ROWS = 9, COLS = 4, [near, wide, long] = strong ? [0.9, 7.4, 34] : [0.45, 3.8, 17];
  for (let i = 0; i <= ROWS; i++) for (let j = 0; j <= COLS; j++) { const v = (i / ROWS) ** 1.5, u = (j / COLS) * 2 - 1, k = i * (COLS + 1) + j; pts.push(u * (near + (wide - near) * v), 0, v * long); uv.push(u, v); if (i && j) idx.push(k - COLS - 2, k - 1, k, k - COLS - 2, k, k - COLS - 1); }
  return mesh(plain(pts, uv, idx), shine({
    uniforms: { glow: { value: 1 }, hue: { value: new T.Color(0xffe6bc) } }, vertexShader: VARY,
    fragmentShader: "uniform float glow; uniform vec3 hue; varying vec2 vU; void main() { float e = 1. - vU.x * vU.x; gl_FragColor = vec4(hue * glow * e * e * pow(1. - vU.y, 1.5) * smoothstep(0., .05, vU.y), 1.); }",
  }), 2);
}

// Four tongues, two on each side, out of the pipes beside the bags, and their light on the ground. They begin with a jet and are torn back by the wind.
// lean: how far the motorcycle leans over, the light stays flat on the ground.
const ENDS = [-1, 1].flatMap((s) => [0, 0.115].map((d) => [s * 0.6, 0.49 + d * 0.26, -0.36 - d * 0.7, s * 0.5, 0.71, -0.5]));
export function flames() {
  const pts = [], uv = [], idx = [], who = [], A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
  ENDS.forEach(([x, y, z, a, b, c], n) => {
    for (const turn of [0, P / 2]) {
      A.set(a, b, c).normalize(); B.set(0, 0, 1).cross(A).normalize().applyAxisAngle(A, turn);
      for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { C.set(x, y, z).addScaledVector(A, v * 1.25).addScaledVector(B, u * 0.21); pts.push(C.x, C.y + v * v * 0.12, C.z - v * v * 0.8); uv.push(u, v); who.push(n); }
      const k = pts.length / 3 - 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  });
  for (const s of [-1, 1]) { const k = pts.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pts.push(s * 0.7 + u * 1.5, 0.05, -0.9 + v * 1.9); uv.push(u, v); who.push(9); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const m = mesh(plain(pts, uv, idx, { who }), shine({
    uniforms: { t: { value: 0 }, burn: { value: 0 }, lean: { value: 0 } },
    vertexShader: "attribute float who; uniform float lean; varying vec2 vU; varying float vW; void main() { vU = uv; vW = who; vec3 p = position; if (who > 8.) { float c = cos(lean), s = sin(lean); p.xy = vec2(c * p.x + s * p.y, c * p.y - s * p.x); } gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }",
    fragmentShader: `uniform float t, burn; varying vec2 vU; varying float vW;
      void main() {
        if (vW > 8.) { float d = max(0., 1. - dot(vU, vU)); gl_FragColor = vec4(vec3(1., .42, .12) * d * d * .5 * burn * (.85 + .15 * sin(t * 41.)), 1.); return; }
        float f = t * 34. + vW * 2.1, y = vU.y / (burn * (.82 + .18 * sin(f * .7)) + .001), x = abs(vU.x + .22 * y * sin(y * 7. - f) + .1 * y * sin(y * 15. - f * 1.7)), w = .2 + .72 * sin(min(1., y * 1.15 + .28) * 3.1416) * (1. - y * .4);
        float k = smoothstep(w, w * .2, x) * smoothstep(1., .55, y), core = smoothstep(w * .55, 0., x) * smoothstep(.75, .1, y);
        gl_FragColor = vec4((vec3(1., .3, .06) * k + vec3(.5, .62, .42) * core) * 1.15, 1.);
      }`,
  }), 5);
  m.visible = false;
  return m;
}
