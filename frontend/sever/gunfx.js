// What comes out of a gun: a real flash for a moment, an empty casing that jumps and lies there, a magazine that falls, and a breath of smoke at the muzzle
// after the last shot. All of it from a few things that are made once and used again and again, one picture for all flashes.
import * as T from "three";
import { HOLD } from "./gunmoves.js";

const { PI: P, cos, max, min, random, sin } = Math, wob = (n) => (random() - 0.5) * n;

// ---------- the flash ----------
// Four pictures in a row: a star as one sees it from the front, a short tongue, a long one, and a fan full of sparks.
let sheet = null;
function flames() {
  if (sheet) return sheet;
  const c = document.createElement("canvas"), x = c.getContext("2d"), n = 128;
  c.width = n * 4; c.height = n;
  // Fire is soft at its edge and nearly white inside: every tongue is laid down several times, each time a little narrower and hotter.
  const HEAT = [[1, "255,70,16", 0.2], [0.84, "255,104,28", 0.26], [0.68, "255,150,52", 0.34], [0.5, "255,204,112", 0.5], [0.32, "255,244,206", 0.85]];
  x.globalCompositeOperation = "lighter";
  // One tongue: thin where it leaves the barrel, widest after a third, then to a point. a: where it looks, long, wide: in parts of the picture.
  const tongue = (a, long, wide, bent = 0) => {
    x.save(); x.rotate(a);
    for (const [k, hue, much] of HEAT) { const l = n * long * (0.55 + 0.45 * k), w = n * wide * k, y = n * bent * k; x.fillStyle = "rgba(" + hue + "," + much + ")"; x.beginPath(); x.moveTo(0, -w * 0.28); x.bezierCurveTo(l * 0.12, -w * 1.05, l * 0.42, -w * 1.1 + y * 0.4, l, y); x.bezierCurveTo(l * 0.46, w * 1.05 + y * 0.4, l * 0.1, w * 1.1, 0, w * 0.28); x.closePath(); x.fill(); }
    x.restore();
  };
  const cell = (i, draw) => { x.save(); x.beginPath(); x.rect(n * i, 0, n, n); x.clip(); x.translate(n * i + (i ? 1 : n / 2), n / 2); draw(); x.restore(); };
  // The star: long and short rays in turn, none like the other, and a hot middle.
  cell(0, () => {
    [1, 0.56, 0.84, 0.46, 0.94, 0.6, 0.76, 0.5, 0.9, 0.44].forEach((l, i) => tongue((i / 10) * 2 * P + 0.2, 0.47 * l, 0.05));
    const g = x.createRadialGradient(0, 0, 0, 0, 0, n * 0.24); g.addColorStop(0, "rgba(255,240,200,.9)"); g.addColorStop(0.4, "rgba(255,170,70,.4)"); g.addColorStop(1, "rgba(255,90,20,0)"); x.fillStyle = g; x.fillRect(-n / 2, -n / 2, n, n);
  });
  cell(1, () => { tongue(0, 0.8, 0.19); tongue(0.42, 0.42, 0.07, 0.04); tongue(-0.36, 0.46, 0.07, -0.05); });
  cell(2, () => { tongue(0, 0.98, 0.11, 0.02); tongue(0.03, 0.62, 0.15); tongue(0.66, 0.34, 0.05); tongue(-0.7, 0.36, 0.05); });
  cell(3, () => {
    for (const [a, l, w] of [[0, 0.94, 0.13], [0.22, 0.8, 0.1], [-0.25, 0.84, 0.1], [0.46, 0.6, 0.08], [-0.5, 0.56, 0.08], [0.08, 0.5, 0.2]]) tongue(a, l, w, a * 0.08);
    x.fillStyle = "rgba(255,206,120,.95)";
    for (let i = 0; i < 30; i++) { const a = wob(1.25), r = n * (0.35 + random() * 0.6); x.fillRect(cos(a) * r, sin(a) * r * 0.8, 1 + random() * 2, 1.2); }
  });
  sheet = new T.CanvasTexture(c);
  sheet.colorSpace = T.SRGBColorSpace;
  return sheet;
}
// kind: which tongue, long, wide: metres, star: how large it is from the front, more: for two barrels side by side.
const FLASH = {
  pistol: { kind: 1, long: 0.36, wide: 0.34, star: 0.28 }, smg: { kind: 2, long: 0.52, wide: 0.4, star: 0.3 }, minigun: { kind: 2, long: 0.62, wide: 0.5, star: 0.42 },
  rifle: { kind: 2, long: 0.82, wide: 0.5, star: 0.3 }, shotgun: { kind: 3, long: 0.9, wide: 0.86, star: 0.36 }, zipgun: { kind: 3, long: 0.52, wide: 0.6, star: 0.34 },
};
// Two leaves along the barrel, across each other, and the star before the muzzle: one piece. The muzzle is at nought, the barrel looks along y.
const leaves = new Map();
function leaf(k) {
  if (leaves.has(k)) return leaves.get(k);
  const { kind, long, wide, star } = FLASH[k], pos = [], uv = [], idx = [], quad = (pts, i) => { const n = pos.length / 3; pos.push(...pts.flat()); uv.push(i / 4, 0, (i + 1) / 4, 0, (i + 1) / 4, 1, i / 4, 1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }, w = wide / 2, s = star / 2, g = new T.BufferGeometry();
  quad([[-w, 0, 0], [-w, long, 0], [w, long, 0], [w, 0, 0]], kind); quad([[0, 0, -w], [0, long, -w], [0, long, w], [0, 0, w]], kind); quad([[-s, 0.03, -s], [s, 0.03, -s], [s, 0.03, s], [-s, 0.03, s]], 0);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  leaves.set(k, g);
  return g;
}

// at: where all of it is, the yard or the eye itself. floor(x, z): how high the ground is there, without it nothing ever lies. size: how large casings are drawn. puff(x, y, z, hex, wide, long): smoke. order: over what it is drawn, glow: whether the light of it falls on the ground.
// Before his own eyes casings are as thin as they really are, and fly past him to the side: from above they have to be larger to be seen at all.
export function createGunfx(at, { floor = null, size = 1, puff = null, order = 5, glow = true, close = false } = {}) {
  const fire = new T.MeshBasicMaterial({ map: flames(), transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending, side: T.DoubleSide }), lit = Array.from({ length: 3 }, () => { const m = new T.Mesh(leaf("pistol"), fire); m.visible = false; m.frustumCulled = false; m.renderOrder = order; m.userData.life = 0; at.add(m); return m; });
  // The light of it on the ground.
  const shine = glow ? new T.Mesh(new T.CircleGeometry(1, 20).rotateX(-P / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: "varying vec2 v; void main() { v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "uniform float k; varying vec2 v; void main() { float d = max(0., 1. - length(v)); gl_FragColor = vec4(vec3(1., .62, .26) * d * d * k, 1.); }" })) : null;
  if (shine) { shine.visible = false; shine.renderOrder = 1; at.add(shine); }
  // ---------- casings ----------
  const MANY = 18, brass = new T.InstancedMesh(new T.CylinderGeometry(0.5, 0.5, 1, 7), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.55 }), MANY), bits = Array.from({ length: MANY }, () => ({ p: new T.Vector3(), v: new T.Vector3(), q: new T.Quaternion(), w: new T.Vector3(), t: 0, r: 0.01, l: 0.04, lies: false })), m4 = new T.Matrix4(), s3 = new T.Vector3(), spin = new T.Quaternion(), axis = new T.Vector3(), hue = new T.Color(), A = new T.Vector3(), B = new T.Vector3(), Q = new T.Quaternion();
  let next = 0, busy = false, smoke = 0;
  for (let i = 0; i < MANY; i++) { brass.setMatrixAt(i, m4.makeScale(0, 0, 0)); brass.setColorAt(i, hue.setHex(0xffffff)); }
  brass.frustumCulled = false; brass.renderOrder = order; brass.visible = false; at.add(brass);
  // ---------- what falls out of it in one piece ----------
  const fallen = [];
  const local = (v) => (at.isScene ? v : at.worldToLocal(v));
  // Where something on the gun is, and which way it looks. to: into what.
  function place(mesh, a, d, c, to) { mesh.updateWorldMatrix(true, false); return local(mesh.localToWorld(to.set(c, a, d))); }
  function jump(mesh, [a, d], { long = 0.05, thick = 0.014, hex = 0xe0a83e, out = 1.5, up = 2.1, behind = 0.5, side = 0 } = {}) {
    const o = bits[next], i = next;
    next = (next + 1) % MANY;
    if (close) { thick *= 0.62; behind *= 0.3; out += 0.5; }
    place(mesh, a, d, -0.05 + side, o.p); place(mesh, a - behind * 0.5, d - up * 0.3, -0.05 - out * 0.4, o.v).sub(o.p).normalize().multiplyScalar(1.7 + random() * 0.9);
    o.v.y += up * 0.55 * size; o.v.multiplyScalar(size > 1 ? 1 : size * 1.4);
    mesh.getWorldQuaternion(o.q); o.w.set(wob(30), wob(30), wob(30)); o.t = 2.6 + random(); o.lies = false; o.r = thick * size; o.l = long * size;
    brass.setColorAt(i, hue.setHex(hex)); brass.instanceColor.needsUpdate = true; brass.visible = busy = true;
  }
  return {
    // It goes off. mesh: the gun as live() has made it, k: which one. quiet: then there is nothing to see but a breath.
    flash(mesh, k, quiet = false) {
      const live = mesh?.userData.live, f = FLASH[k];
      if (!live) return;
      const { x, y, z } = live.mouth;
      place(mesh, y, z, x, A);
      if (quiet || !f) { if (k !== "crossbow") puff?.(A.x, A.y, A.z, 0xc8ccca, 0.12 * size, 0.35); return; }
      const m = lit.reduce((a, b) => (b.userData.life < a.userData.life ? b : a));
      mesh.getWorldQuaternion(Q); if (!at.isScene) Q.premultiply(at.getWorldQuaternion(spin).invert());
      m.geometry = leaf(k); m.position.copy(A); m.quaternion.copy(Q).multiply(spin.setFromAxisAngle(axis.set(0, 1, 0), random() * P));
      m.scale.set((0.85 + random() * 0.4) * size, (0.8 + random() * 0.45) * size, (0.85 + random() * 0.4) * size); m.userData.life = k === "shotgun" || k === "zipgun" ? 0.075 : 0.045; m.visible = true;
      if (shine && floor) { shine.position.set(A.x, floor(A.x, A.z) + 0.06, A.z); shine.scale.setScalar(k === "shotgun" ? 2.3 : 1.6); shine.material.uniforms.k.value = k === "smg" || k === "minigun" ? 0.3 : 0.48; shine.visible = true; }
      if (k === "zipgun") for (let i = 0; i < 4; i++) puff?.(A.x + wob(0.12), A.y + wob(0.1), A.z + wob(0.12), 0xb9b4a8, 0.3 + random() * 0.2, 0.9); else if (k === "shotgun") for (let i = 0; i < 2; i++) puff?.(A.x + wob(0.1), A.y, A.z + wob(0.1), 0xc9c6bd, 0.3, 0.6);
    },
    // An empty casing. Two red shells for the shotgun: then it is open, and they come out of both barrels.
    brass(mesh, k) { const h = HOLD[k]; if (!h?.port) return; if (k === "minigun") { if (random() < 0.5) return; jump(mesh, h.port, { up: 0.6, out: 1, behind: 0.2 }); } else jump(mesh, h.port, k === "pistol" ? { long: 0.045, thick: 0.014 } : k === "smg" ? { long: 0.055, thick: 0.013, out: 1.9 } : { long: 0.085, thick: 0.015, out: 1.7 }); },
    shells(mesh) { for (const side of [0.02, 0.08]) jump(mesh, [0.12, -0.12], { long: 0.1, thick: 0.03, hex: 0xc8352b, behind: 2.6, out: 0.15, up: 2.4, side }); },
    // The empty magazine falls: the same drawing once more, as long as it lies there.
    drop(part, mesh) {
      if (!part) return;
      const old = fallen.length > 2 ? fallen.shift() : null;
      old?.g.removeFromParent();
      const g = part.clone();
      part.updateWorldMatrix(true, false);
      part.matrixWorld.decompose(g.position, g.quaternion, g.scale);
      if (!at.isScene) { local(g.position); g.quaternion.premultiply(at.getWorldQuaternion(spin).invert()); }
      g.visible = true; g.traverse((o) => { o.userData.shared = true; if (o.isMesh) o.castShadow = false; });
      const box = new T.Box3().setFromObject(part, true), mid = box.getCenter(new T.Vector3()); local(mid);
      // It turns around its own middle.
      const q = { g: new T.Group(), v: new T.Vector3(wob(0.5), -0.6, wob(0.5)), w: new T.Vector3(wob(7), wob(7), wob(7)), t: 3.4, low: 0.03 };
      q.g.position.copy(mid); g.position.sub(mid); q.g.add(g); at.add(q.g); fallen.push(q);
      void mesh;
    },
    // A moment after the last shot it breathes out. on: whether it does.
    breath(mesh, on, dt) {
      if (!on || !puff || (smoke -= dt) > 0) return;
      smoke = 0.075;
      const live = mesh?.userData.live;
      if (live) { place(mesh, live.mouth.y, live.mouth.z, live.mouth.x, A); puff(A.x + wob(0.02), A.y + 0.03, A.z + wob(0.02), 0xd6d8d4, 0.1 + random() * 0.07, 0.55); }
    },
    step(dt) {
      for (const m of lit) if (m.visible) { if ((m.userData.life -= dt) <= 0) m.visible = false; else m.scale.multiplyScalar(0.94); }
      if (shine?.visible) { const u = shine.material.uniforms.k; u.value -= dt * 14; if (u.value <= 0) shine.visible = false; }
      if (busy) {
        busy = false;
        for (let i = 0; i < MANY; i++) {
          const o = bits[i];
          if (o.t <= 0) continue;
          o.t -= dt; busy = true;
          if (!o.lies) {
            o.v.y -= 9.8 * size * dt; o.p.addScaledVector(o.v, dt);
            const w = o.w.length(); if (w > 0.01) o.q.premultiply(spin.setFromAxisAngle(axis.copy(o.w).divideScalar(w), w * dt));
            const low = floor ? floor(o.p.x, o.p.z) + o.r + 0.02 : -1e9;
            if (o.p.y < low) { o.p.y = low; if (Math.abs(o.v.y) < 0.9) { o.lies = true; o.q.setFromUnitVectors(axis.set(0, 1, 0), B.set(o.v.x || 1, 0, o.v.z).normalize()); } else { o.v.y *= -0.34; o.v.x *= 0.55; o.v.z *= 0.55; o.w.multiplyScalar(0.6); } }
            if (!floor && o.p.y < -1.2) o.t = 0;
          }
          const k = o.t <= 0 ? 0 : min(1, o.t * 3);
          brass.setMatrixAt(i, m4.compose(o.p, o.q, s3.set(o.r * 2 * k, o.l * k, o.r * 2 * k)));
        }
        brass.instanceMatrix.needsUpdate = true;
        if (!busy) brass.visible = false;
      }
      for (let i = fallen.length; i--; ) {
        const o = fallen[i], low = floor ? floor(o.g.position.x, o.g.position.z) + o.low : -1e9;
        if ((o.t -= dt) <= 0 || (!floor && o.g.position.y < -1.4)) { o.g.removeFromParent(); fallen.splice(i, 1); continue; }
        if (o.v) { o.v.y -= 9.8 * size * dt; o.g.position.addScaledVector(o.v, dt); const w = o.w.length(); o.g.quaternion.premultiply(spin.setFromAxisAngle(axis.copy(o.w).divideScalar(w || 1), w * dt)); if (o.g.position.y < low) { o.g.position.y = low; if (o.v.y > -1.2) o.v = null; else { o.v.y *= -0.25; o.v.x *= 0.4; o.v.z *= 0.4; o.w.multiplyScalar(0.3); } } }
        o.g.scale.setScalar(min(1, max(0.001, o.t * 3)));
      }
    },
    // Drawn once behind the curtain, so that the first shot costs no picture.
    warm(on) { for (const m of lit) m.visible = on; brass.visible = on || busy; },
    clear() { for (const m of [...lit, shine, brass]) m?.removeFromParent(); for (const o of fallen) o.g.removeFromParent(); fallen.length = 0; fire.dispose(); brass.geometry.dispose(); brass.material.dispose(); brass.dispose(); shine?.geometry.dispose(); shine?.material.dispose(); },
  };
}
