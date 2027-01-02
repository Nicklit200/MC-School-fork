// Everything soft that a car leaves in the air: dust and water from its wheels, smoke, steam, fire out of its pipes, and the light around its
// lamps. However much of it there is, it is one draw call, and none as long as there is nothing. Who throws it: outcar.js.
import * as T from "three";

const { min, max, random, PI: P } = Math, HUE = new T.Color(), NONE = {}, LAMPS = 14;
// most: so many at once, the oldest one makes room for the next.
export function createPlume({ most = 150 } = {}) {
  const room = most + LAMPS, g = new T.InstancedBufferGeometry(), spot = new Float32Array(room * 4), hue = new Float32Array(room * 4), way = new Float32Array(room * 2), put = (name, a, n) => { const b = new T.InstancedBufferAttribute(a, n); b.setUsage(T.DynamicDrawUsage); g.setAttribute(name, b); return b; };
  g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const buffers = [put("spot", spot, 4), put("hue", hue, 4), put("way", way, 2)];
  g.instanceCount = 0;
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    // spot: where it is and how large, hue: its colour and how thick it is, way: how far it is turned, and how much it shines by itself, from 0, smoke, to 1, fire.
    vertexShader: `attribute vec4 spot, hue; attribute vec2 way; varying vec2 vU; varying vec4 vHue; varying vec2 vWay;
      void main() { vU = position.xy; vHue = hue; vWay = way; vec4 p = viewMatrix * vec4(spot.xyz, 1.); p.xy += position.xy * spot.w; gl_Position = projectionMatrix * p; }`,
    // A round cloud with lumps at its edge, lighter above than below. Light has no lumps.
    fragmentShader: `varying vec2 vU; varying vec4 vHue; varying vec2 vWay;
      void main() {
        float d = length(vU), a = atan(vU.y, vU.x) + vWay.x, lumps = (sin(a * 3. + vWay.x * 7.) * .6 + sin(a * 5. - vWay.x * 3.) * .4) * .13 * (1. - vWay.y);
        float k = smoothstep(1., .12 + .2 * (1. - vWay.y), d + lumps + .1 * (1. - vWay.y));
        if (k < .004) discard;
        k *= mix(1., k, vWay.y) * vHue.a;
        vec4 c = linearToOutputTexel(vec4(vHue.rgb * mix(.86 + .26 * vU.y * d, 1., vWay.y), 1.));
        gl_FragColor = vec4(c.rgb * k, k * (1. - vWay.y));
      }`,
  });
  const mesh = new T.Mesh(g, m), list = Array.from({ length: most }, () => ({ t: 1, long: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, grow: 0, r: 0, g: 0, b: 0, a: 0, glow: 0, lift: 0, drag: 0, turn: 0, spin: 0 }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 4;
  let next = 0, n = 0;
  const draw = (x, y, z, size, r, g1, b, a, turn, glow) => { const i = n * 4; spot[i] = x; spot[i + 1] = y; spot[i + 2] = z; spot[i + 3] = size; hue[i] = r; hue[i + 1] = g1; hue[i + 2] = b; hue[i + 3] = a; way[n * 2] = turn; way[n * 2 + 1] = glow; n++; };
  return {
    mesh,
    // size, grow: half as wide as it is, and how much that gets every second. a: how thick, long: so many seconds, glow: 1 it is fire. lift: how it is pulled up,
    // or down, drag: how soon the air holds it up.
    add(x, y, z, vx, vy, vz, size, grow, hex, a = 0.4, long = 0.8, { glow = 0, lift = 0, drag = 2.2 } = NONE) {
      const q = list[next];
      next = (next + 1) % most;
      HUE.setHex(hex);
      q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.size = size; q.grow = grow; q.r = HUE.r; q.g = HUE.g; q.b = HUE.b; q.a = a; q.t = 0; q.long = long; q.glow = glow; q.lift = lift; q.drag = drag; q.turn = random() * P * 2; q.spin = random() - 0.5;
    },
    // A light that is there in this picture only: whoever wants to keep it says so for every one of them, after move().
    shine(x, y, z, size, hex, a) { if (n < room && a > 0.01) { HUE.setHex(hex); draw(x, y, z, size, HUE.r, HUE.g, HUE.b, a, 0, 1); } },
    move(dt) {
      n = 0;
      for (const q of list) {
        if (q.t >= q.long || (q.t += dt) >= q.long) continue;
        const calm = Math.exp(-q.drag * dt), u = q.t / q.long;
        q.vx *= calm; q.vz *= calm; q.vy = q.vy * calm + q.lift * dt;
        q.x += q.vx * dt; q.y = max(q.size * 0.3, q.y + q.vy * dt); q.z += q.vz * dt; q.size += q.grow * dt; q.grow *= calm; q.turn += q.spin * dt;
        // Most of it is there at once, and then it gets thinner and thinner.
        draw(q.x, q.y, q.z, q.size, q.r, q.g, q.b, q.a * min(1, u * 8) * (1 - u) ** (q.glow ? 1 : 1.5), q.turn, q.glow);
      }
    },
    // What has been said since move() goes to the picture.
    done() { g.instanceCount = n; mesh.visible = n > 0; if (n) for (const b of buffers) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; } },
    clear() { g.dispose(); m.dispose(); },
  };
}
