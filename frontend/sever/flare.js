// What he sees of the backpack he has lost: the backpack itself, or the bundle with his things, and the signal flare that burns next to it, stuck
// into the ground: a white point in a red glow, sparks, and a column of red smoke that leans with the wind. The same in the fog beside the
// road, see fogpack.js, and in a place, see backpack.js. Where it stands and what is in it: fallen.js.
import * as T from "three";

const P = Math.PI, { sin, cos } = Math, RED = 0xff2a1c;
const both = (draw) => { draw(-1); draw(1); };

// ---------- what stands there ----------
// As large as they are, they stand on the ground and look along +z. Drawn into a Batch, so the yard and the road have them in their own materials.
const PACKS = {
  // Old canvas, one pocket, a blanket on top.
  pack(b) {
    b.soft("canvas", 0x77804e, 0, 0, 0, 0.46, 0.5, 0.28, 0.1, -0.1).soft("canvas", 0x858e58, 0, 0.4, 0.03, 0.48, 0.17, 0.32, 0.07, 0.1).soft("canvas", 0x5f683f, 0, 0.05, 0.17, 0.32, 0.25, 0.12, 0.05);
    both((s) => b.box("*plain", 0x40291a, s * 0.12, 0.05, 0.165, 0.036, 0.46, 0.14).box("*metal", 0xc8b070, s * 0.12, 0.33, 0.235, 0.05, 0.035, 0.012));
    b.cyl("canvas", 0xa04434, 0, 0.63, -0.02, 0.085, 0.54, 10, 0.085, 0, 0, P / 2);
    both((s) => b.ring("*plain", 0x40291a, s * 0.16, 0.63, -0.02, 0.088, 0.013, 0, P / 2, 0, 12, 5));
    b.ring("*plain", 0x40291a, 0, 0.56, -0.15, 0.06, 0.014, 0.2, 0, 0, 12, 5);
  },
  // Sand coloured and round, leather at its sides.
  bigpack(b) {
    b.soft("canvas", 0xc2b384, 0, 0, 0, 0.54, 0.62, 0.34, 0.14, -0.08).soft("canvas", 0xcfc194, 0, 0.5, 0.03, 0.56, 0.2, 0.38, 0.09, 0.1).soft("canvas", 0x767a4c, 0, 0.05, 0.21, 0.36, 0.28, 0.12, 0.05);
    both((s) => b.soft("*plain", 0x6a452d, s * 0.29, 0.08, 0.02, 0.13, 0.3, 0.22, 0.05).box("*plain", 0x3c2a1c, s * 0.14, 0.08, 0.2, 0.042, 0.56, 0.16).box("*metal", 0xc8b070, s * 0.14, 0.38, 0.283, 0.056, 0.04, 0.012));
    b.cyl("canvas", 0xa83c2c, 0, 0.79, -0.02, 0.105, 0.68, 12, 0.105, 0, 0, P / 2);
    both((s) => b.ring("*plain", 0x3c2a1c, s * 0.2, 0.79, -0.02, 0.108, 0.015, 0, P / 2, 0, 12, 5));
  },
  // Tall, in the colours of the army, pouches all around and a mat under it.
  armypack(b) {
    b.cyl("canvas", 0x56664f, 0, 0.1, 0.02, 0.1, 0.62, 12, 0.1, 0, 0, P / 2).soft("canvas", 0x5c6747, 0, 0.16, 0, 0.56, 0.72, 0.34, 0.09, -0.06).soft("canvas", 0x69744f, 0, 0.78, 0.03, 0.58, 0.18, 0.38, 0.08, 0.08);
    b.soft("canvas", 0x4b563a, 0, 0.22, 0.21, 0.38, 0.28, 0.13, 0.05).soft("canvas", 0x535e40, 0, 0.55, 0.19, 0.34, 0.16, 0.1, 0.04);
    both((s) => b.soft("canvas", 0x4b563a, s * 0.33, 0.2, 0, 0.14, 0.4, 0.26, 0.05).box("*plain", 0x23281f, s * 0.14, 0.2, 0.2, 0.045, 0.72, 0.15).box("*plain", 0x14181a, s * 0.14, 0.52, 0.28, 0.06, 0.045, 0.014));
    for (const [x, y, z, w] of [[-0.16, 0.66, 0.15, 0.13], [0.12, 0.42, 0.15, 0.1], [0.19, 0.74, 0.14, 0.12]]) b.soft("canvas", 0x39422c, x, y, z, w, w * 0.6, 0.06, 0.02);
  },
};
// Without a backpack: a cloth with all of it in it, its corners tied together.
function bundle(b) {
  b.soft("fabric", 0xb9a071, 0, 0, 0, 0.5, 0.34, 0.44, 0.16).soft("fabric", 0xc6ad7c, 0.02, 0.2, 0.01, 0.34, 0.2, 0.3, 0.09);
  for (const x of [-0.13, 0, 0.13]) b.soft("fabric", 0x8f4a38, x, 0.012, 0, 0.03, 0.335, 0.448, 0.012);
  b.cyl("fabric", 0xb9a071, 0, 0.36, 0.01, 0.055, 0.07, 9, 0.045).ball("fabric", 0xa88f62, 0, 0.44, 0.01, 0.062, 0.05, 0.062, 9, 6);
  for (const [a, l] of [[0.5, 0.2], [2.4, 0.17], [3.9, 0.19], [5.5, 0.16]]) b.rod("fabric", a > 3 ? 0xc6ad7c : 0xb39a6c, 0, 0.44, 0.01, cos(a) * l, 0.5 + l * 0.2, 0.01 + sin(a) * l, 0.03, 6, 0.012);
}
// k: which backpack, or null: the bundle.
export const drawPack = (b, k) => (k ? PACKS[k] || PACKS.pack : bundle)(b);
// How high its strap is, where he grabs it.
export const STRAP = { pack: 0.6, bigpack: 0.74, armypack: 0.96, null: 0.46 };
// The flare: a red tube of paper on a spike, its end burnt black. burnt: as far as it has gone when it is out.
export const LEAN = [0.2, -0.14], TALL = 0.46;
export function drawFlare(b, burnt = false) {
  const at = (h) => [LEAN[0] * h, h, LEAN[1] * h], top = burnt ? 0.3 : TALL;
  b.rod("*metal", 0x9aa2a4, ...at(-0.02), ...at(0.1), 0.012, 6).rod("*plain", 0xc62a22, ...at(0.09), ...at(top - 0.05), 0.03, 10).rod("*plain", 0xf0e8d8, ...at(0.16), ...at(0.22), 0.0315, 10).rod("*plain", 0x1a1412, ...at(top - 0.055), ...at(top), 0.031, 10, 0.026);
}
// Where it burns.
export const TIP = [LEAN[0] * TALL, TALL + 0.02, LEAN[1] * TALL];

// ---------- fire and smoke ----------
// A rag of smoke: not round, so that a column of them does not look like a string of pearls.
let rag = null, halo = null;
function paint(n, draw) { const c = document.createElement("canvas"); c.width = c.height = n; draw(c.getContext("2d"), n); return new T.CanvasTexture(c); }
function pictures() {
  rag ??= paint(128, (c, n) => {
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * n * 0.27, x = n / 2 + cos(a) * r, y = n / 2 + sin(a) * r, q = n * (0.2 - 0.09 * (i / 26)) * (0.8 + 0.4 * Math.abs(sin(i * 7.3))), g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, "rgba(255,255,255,.3)"); g.addColorStop(0.5, "rgba(255,255,255,.14)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, n, n); }
  });
  halo ??= paint(128, (c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.16, "rgba(255,255,255,.55)"); g.addColorStop(0.45, "rgba(255,255,255,.16)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, n, n); });
}
// Every puff and every spark goes its own way, worked out by the graphics card from the time alone: one drawing for all the smoke, one for the sparks.
const quads = (n) => {
  const g = new T.InstancedBufferGeometry(), luck = new Float32Array(n * 4);
  g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < n; i++) luck.set([i / n, (i * 0.618034) % 1, (i * 0.754877) % 1, (i * 0.569841) % 1], i * 4);
  g.setAttribute("luck", new T.InstancedBufferAttribute(luck, 4));
  g.instanceCount = n;
  return g;
};
const SMOKE = {
  vertexShader: `attribute vec4 luck; uniform float t, high, wide, thin; uniform vec2 wind; varying vec2 vU; varying float vAge, vK, vTop;
    void main() {
      float u = fract(luck.x + t * .17), a = luck.y * 6.283 + u * 1.3, s = sin(a), c = cos(a), q = pow(u, .75);
      vec3 p = vec3(wind.x * u * u + sin(luck.z * 6.3 + t * .5 + u * 5.) * .2 * u, q * high, wind.y * u * u + cos(luck.w * 6.3 + t * .4 + u * 4.) * .2 * u);
      float size = mix(.09, wide * (.75 + .5 * luck.z), pow(u, .8));
      vec4 w = modelViewMatrix * vec4(p, 1.);
      w.xy += mat2(c, s, -s, c) * position.xy * size;
      gl_Position = projectionMatrix * w;
      vU = position.xy * .5 + .5; vAge = u; vTop = dot(vec2(s, c), position.xy) * .5 + .5;
      // Right before his eyes it is thin, or he would run into a red wall.
      vK = smoothstep(0., .05, u) * pow(1. - u, 1.25) * smoothstep(.5, 3., -w.z) * thin;
    }`,
  fragmentShader: `uniform sampler2D map; uniform vec3 hot, body, air; uniform float seen, glow; varying vec2 vU; varying float vAge, vK, vTop;
    void main() {
      float a = texture2D(map, vU).a * vK;
      if (a < .004) discard;
      vec3 c = mix(hot, body, smoothstep(0., .3, vAge)) * (.72 + .5 * vTop) + hot * glow * exp(-vAge * 9.);
      gl_FragColor = vec4(mix(air, c, .25 + .75 * seen), a * mix(.25, 1., seen));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
const SPARKS = {
  vertexShader: `attribute vec4 luck; uniform float t, k; varying float vK; varying vec2 vP;
    void main() {
      float u = fract(luck.x * 3.7 + t * (1.5 + luck.y)), n = floor(luck.x * 3.7 + t * (1.5 + luck.y)), a = (luck.z + n * .381) * 6.283, v = .5 + fract(luck.w + n * .71) * .9;
      vec3 p = vec3(cos(a) * v * .55 * u, v * 1.5 * u - 1.9 * u * u, sin(a) * v * .55 * u), d = vec3(cos(a) * v * .55, v * 1.5 - 3.8 * u, sin(a) * v * .55);
      vec4 w = modelViewMatrix * vec4(p, 1.);
      vec2 e = normalize((modelViewMatrix * vec4(d, 0.)).xy + 1e-4);
      w.xy += (e * position.y * .034 + vec2(-e.y, e.x) * position.x * .009) * (1.2 - u);
      gl_Position = projectionMatrix * w;
      vK = (1. - u * u) * k; vP = position.xy;
    }`,
  fragmentShader: `varying float vK; varying vec2 vP; void main() { gl_FragColor = vec4(mix(vec3(1., .32, .12), vec3(1., .9, .75), vK) * 1.6, vK * (1. - dot(vP, vP) * .5)); #include <colorspace_fragment>
    }`,
};
// size: how wide and how high all of it is, wind: where the smoke leans to. out: it has burnt out, only a little smoke is left. low: on a weak device
// there is less of it. g stands with its foot where the flare is stuck in.
export function createFlare({ size = 1, high = 9, wind = [3.4, -1.2], out = false, low = false } = {}) {
  pictures();
  const g = new T.Group(), own = [], keep = (v) => (own.push(v), v), add = { transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending }, V = (hex) => new T.Color(hex);
  const fume = { t: { value: 0 }, high: { value: out ? 1.5 : high }, wide: { value: (out ? 0.32 : 1.5) * size }, thin: { value: out ? 0.34 : 0.95 }, wind: { value: new T.Vector2(...(out ? [0.3, -0.1] : wind)) }, map: { value: rag }, hot: { value: V(out ? 0xb8a49c : 0xff5a3a) }, body: { value: V(out ? 0x9a918c : 0xc41f1a) }, air: { value: V(0xaebcb4) }, seen: { value: 1 }, glow: { value: out ? 0 : 1 } };
  const mesh = (geo, m, order) => { const q = new T.Mesh(keep(geo), keep(m)); q.frustumCulled = false; q.renderOrder = order; q.position.set(...TIP); g.add(q); return q; };
  const smoke = mesh(quads(out ? 9 : low ? 20 : 30), new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: fume, ...SMOKE }), 4);
  let spray = null, core = null, ball = null, pool = null;
  const fly = { t: { value: 0 }, k: { value: 1 } };
  if (!out) {
    spray = mesh(quads(low ? 12 : 20), new T.ShaderMaterial({ ...add, uniforms: fly, ...SPARKS }), 5);
    const sprite = (hex, s, k) => { const q = new T.Sprite(keep(new T.SpriteMaterial({ map: halo, color: hex, opacity: k, ...add }))); q.scale.setScalar(s); q.position.set(...TIP); q.renderOrder = 5; q.userData = { s, k }; g.add(q); return q; };
    ball = sprite(RED, 2.9 * size, 0.8);
    core = sprite(0xffe6dc, 0.62 * size, 1);
    // What it throws onto the ground around it.
    pool = new T.Mesh(keep(new T.PlaneGeometry(1, 1).rotateX(-P / 2)), keep(new T.MeshBasicMaterial({ map: halo, color: RED, ...add, opacity: 0.5 })));
    pool.position.y = 0.03; pool.scale.setScalar(6.4 * size); pool.renderOrder = 2;
    g.add(pool);
  }
  let clock = Math.random() * 9;
  const flicker = () => 0.82 + 0.1 * sin(clock * 31) + 0.08 * sin(clock * 47.3 + 1);
  return {
    g, out, get flicker() { return flicker(); },
    // seen: how much of it comes through the fog, 1: all of it, glow: the same for its light, which carries farther. far: its distance, where one runs
    // towards it: from far away the light still is a point one cannot overlook.
    move(dt, { seen = 1, glow = 1, far = 0 } = {}) {
      clock += dt;
      fume.t.value = fly.t.value = clock;
      fume.seen.value = seen;
      if (out) return;
      const f = flicker(), near = Math.max(0, 1 - far / 30);
      fume.glow.value = f;
      fly.k.value = seen;
      spray.visible = seen > 0.25;
      ball.material.opacity = ball.userData.k * glow * (0.86 + 0.14 * f); ball.scale.setScalar((ball.userData.s + far * 0.085) * (0.94 + 0.06 * f));
      core.material.opacity = Math.min(1, glow * 1.2); core.scale.setScalar((core.userData.s + far * 0.02) * (0.7 + 0.45 * f));
      pool.material.opacity = 0.62 * seen * f * (0.4 + 0.6 * near);
    },
    air(hex) { fume.air.value.set(hex); },
    clear() { g.removeFromParent(); own.forEach((v) => v.dispose()); },
  };
}
