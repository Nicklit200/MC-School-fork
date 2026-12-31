// A quick picture of pieces while one works on them, painted by the tracer straight from at() and shade(), without mill and sheets:
//   node sever/tools/people/look.js body.js,head.js wear=body:jacket,legs:jeans,feet:boots view=0.2,0.5 size=300 spp=12 out=/tmp/x.png
// wear: what he has on (the rest is none, hands:bare, hair:0, beard:0). only=jacket-torso,neck: just these pieces. view: turned down and
// around, in radians. at=0,1.3,0 zoom=3: closer to a place. lady=1: on her. pose=walk|crouch|blow|stand: moved by pose() of models.js.
// fine: how many triangles (1: 6 per column of the light mesh). threads: 2.
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import * as T from "three";
import { Stage, develop, render } from "../tracer.js";
import { JOINTS, normalOf } from "./form.js";

export const png = (w, h, rgba) => {
  const raw = Buffer.alloc((w * 4 + 1) * h), part = (name, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(name, 4, "latin1"); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; }, head = Buffer.alloc(13);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(raw)), part("IEND", Buffer.alloc(0))]);
};
// ---------- what is worn: "slot:value", several with & between them all have to be true ----------
export const DRESS = { body: "none", legs: "none", feet: "none", head: "none", back: "none", hands: "bare", hair: "0", beard: "0", sex: "man" };
// "man" and "lady" alone are short for sex:man and sex:lady.
export const when = (piece) => [piece.for].flat().map((f) => f.split(/[&+]/).map((q) => (q === "man" || q === "lady" ? "sex:" + q : q)).join("&"));
export const worn = (piece, on) => when(piece).some((f) => f === "always" || f.split("&").every((q) => { const [k, v] = q.split(":"); return String(on[k]) === v; }));

// ---------- his joints, moved by the pose() of the game itself ----------
let POSE = null;
export function rig() {
  const joint = (parent, a, b = [0, 0, 0]) => { const g = new T.Object3D(); g.position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); parent?.add(g); return g; }, J = JOINTS;
  const g = new T.Object3D(), hips = joint(g, J.hips), torso = joint(hips, [0, 0, 0]), head = joint(torso, J.head, J.torso), arms = [], legs = [];
  for (const i of [-1, 1]) {
    const m = ([x, y, z]) => [x * i, y, z], up = joint(torso, m(J.up), J.torso), low = joint(up, m(J.low), m(J.up)), hand = joint(low, m(J.hand), m(J.low));
    arms.push({ up, low, hand });
    const thigh = joint(hips, m(J.thigh), J.hips), shin = joint(thigh, m(J.shin), m(J.thigh));
    legs.push({ up: thigh, low: shin });
  }
  return { g, hips, torso, head, arms, legs };
}
export const POSES = { rest: null, stand: {}, walk: { phase: 1.2, move: 1 }, step: { phase: 2.6, move: 1 }, crouch: { crouch: 1 }, blow: { act: 0.3 }, hit: { act: 0.56 }, aim: { aim: 1 } };
// Gives for every joint the way from the rest pose to where it is now: f(name, side) with side 1 for x > 0.
export function posed(name) {
  const o = typeof name === "string" ? POSES[name] : name, r = rig(), rest = {}, all = (q) => ({ hips: q.hips, torso: q.torso, head: q.head, up1: q.arms[1].up, low1: q.arms[1].low, hand1: q.arms[1].hand, up0: q.arms[0].up, low0: q.arms[0].low, hand0: q.arms[0].hand, thigh1: q.legs[1].up, shin1: q.legs[1].low, thigh0: q.legs[0].up, shin0: q.legs[0].low });
  r.g.updateMatrixWorld(true);
  for (const [k, b] of Object.entries(all(r))) rest[k] = b.matrixWorld.clone().invert();
  if (typeof o === "function") o(r);
  else if (o) {
    POSE ??= (() => { const s = readFileSync(new URL("../../models.js", import.meta.url), "utf8"), a = s.indexOf("export function pose("); return new Function(s.slice(a + 7, s.indexOf("\n}\n", a) + 2) + "; return pose;")(); })();
    POSE(r, o);
  }
  r.g.updateMatrixWorld(true);
  const now = {};
  for (const [k, b] of Object.entries(all(r))) now[k] = b.matrixWorld.clone().multiply(rest[k]);
  return (k, side) => now[k] || now[k + (side > 0 ? 1 : 0)];
}
const v3 = new T.Vector3(), sum = new T.Vector3();
export function moved(p, bones, side, joints) {
  sum.set(0, 0, 0);
  for (const [k, w] of bones) sum.addScaledVector(v3.fromArray(p).applyMatrix4(joints(k, side)), w);
  return [sum.x, sum.y, sum.z];
}
// The columns and rows of the light mesh as numbers from 0 to 1.
export const lines = (g) => { const f = (q) => (Array.isArray(q) ? q : Array.from({ length: q + 1 }, (_, i) => i / q)); return Array.isArray(g) ? [f(g[0]), f(g[1])] : [f(g.u), f(g.v)]; };

// ---------- the picture ----------
export async function pieces(files) {
  const out = [];
  for (const f of files.split(",")) { const m = await import(f.startsWith("/") ? pathToFileURL(f) : new URL("./" + f, import.meta.url)); out.push(...m.PIECES); }
  return out;
}
function draw(list, o) {
  const s = new Stage(), joints = o.pose && o.pose !== "rest" ? posed(o.pose) : null, q = { lady: +o.lady || 0 };
  for (const p of list) for (const side of p.sides ? [1, -1] : [1]) {
    const [gu, gv] = lines(p.grid), k = 6 * o.fine, nu = Math.round((gu.length - 1) * k), nv = Math.round((gv.length - 1) * k), pos = new Float32Array((nu + 1) * (nv + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array((nu + 1) * (nv + 1) * 2), idx = [], at = (u, v) => p.at(p.ring ? u - Math.floor(u) : Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v)), q);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, n = j * (nu + 1) + i, e = p.round ? Math.min(0.998, Math.max(0.002, v)) : v;
      let a = at(u, v), m = normalOf(at, u, e, q, 0.0015).slice();
      if (joints) { const b = p.bones(u, v, a), w = side > 0 ? 1 : -1, S = p.sides ? side : a[0] >= 0 ? 1 : -1, t = [a[0] + m[0] * 0.01, a[1] + m[1] * 0.01, a[2] + m[2] * 0.01]; a[0] *= w; t[0] *= w; a = moved(a, b, S, joints); const c = moved(t, b, S, joints), l = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]); m = [(c[0] - a[0]) / l, (c[1] - a[1]) / l, (c[2] - a[2]) / l]; } else if (side < 0) { a[0] = -a[0]; m[0] = -m[0]; }
      pos.set(a, n * 3); nor.set(m, n * 3); uv.set([u, v], n * 2);
      if (i < nu && j < nv) idx.push(n, n + 1, n + nu + 2, n, n + nu + 2, n + nu + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    s.add({ shade(S, u, v) {
      const a = at(u, v), n = normalOf(at, u, Math.min(0.998, Math.max(0.002, v)), q, 0.0015);
      S.deep = S.dirt; S.worn = S.wear; S.high = 0; S.pt = 0.0015;
      p.shade(S, a, n, u, v);
      if (p.tint) { const c = p.tint === "skin" ? [0.72, 0.43, 0.29] : [0.05, 0.03, 0.02]; S.r *= c[0] * 1.25; S.g *= c[1] * 1.25; S.b *= c[2] * 1.25; }
      // The tracer asks for the relief along x, y and z of the thing: here it lies in u and v, so it is measured first. What a material
      // only paints as relief (S.high) is asked at two places beside this one.
      if (!S.bump) S.amp = 0;
      const G0 = [0, 0, 0];
      if (S.first) {
        const du = 0.002, dv = 0.002, beside = (a2, b2) => { const Q = { ...S, high: 0 }, q2 = at(a2, b2); p.shade(Q, q2, n, a2, b2); return [q2, Q.high]; }, h0 = S.high, sv = v > 0.99 ? -1 : 1, [pu, hu] = beside(Math.min(p.ring ? 2 : 1, u + du) % (p.ring ? 1 : 2), v), [pv, hv] = beside(u, v + dv * sv);
        for (const [q2, h2] of [[pu, hu], [pv, hv]]) { const x = q2[0] - a[0], y = q2[1] - a[1], z = q2[2] - a[2], l2 = x * x + y * y + z * z; if (l2 > 1e-10) { const g = (h2 - h0) / l2; G0[0] += x * g; G0[1] += y * g; G0[2] += z * g; } }
      }
      if (S.amp || G0[0] || G0[1] || G0[2]) { const h = S.amp ? S.bump : () => 0, d = 0.0012, [x, y, z] = a, h0 = h(x, y, z, u, v), G = [(((h(x + d, y, z, u, v) - h0) / d) * S.amp + G0[0]) * side, ((h(x, y + d, z, u, v) - h0) / d) * S.amp + G0[1], ((h(x, y, z + d, u, v) - h0) / d) * S.amp + G0[2]]; S.amp = 1; S.bump = (i, j, k2) => G[0] * i + G[1] * j + G[2] * k2; }
    } }, g, [0, 0, 0], 1, [0, 0, 0], { uv: [1, 1] });
  }
  const [a, b] = String(o.view).split(",").map(Number), f = s.finish([a, b, 0], 0.95, 9);
  if (o.zoom) {
    // Closer to one place of his: everything is moved and enlarged once more.
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(a, b, 0, "XYZ")), c = new T.Vector3(...String(o.at || "0,1,0").split(",").map(Number)).applyMatrix4(m), all = new T.Vector3(), k0 = f.scale;
    // Where the middle went: found again from the first corner that was put down.
    const g = s.list[0]; all.fromArray(g.pos, 0).applyMatrix4(m);
    const ox = f.pos[0] - all.x * k0, oy = f.pos[1] - all.y * k0, oz = f.pos[2] - all.z * k0, X = c.x * k0 + ox, Y = c.y * k0 + oy, Z = c.z * k0 + oz;
    for (let i = 0; i < f.pos.length; i += 3) { f.pos[i] = (f.pos[i] - X) * o.zoom; f.pos[i + 1] = (f.pos[i + 1] - Y) * o.zoom; f.pos[i + 2] = (f.pos[i + 2] - Z) * o.zoom; }
    f.scale *= o.zoom;
  }
  return f;
}
const options = (args) => ({ size: 300, spp: 12, view: "0.12,0.45", out: "/tmp/look.png", fine: 1, threads: 2, expose: 1.15, ...Object.fromEntries(args.filter((a) => a.includes("=")).map((a) => { const i = a.indexOf("="), v = a.slice(i + 1); return [a.slice(0, i), v === "" || isNaN(v) ? v : +v]; })) });
if (!isMainThread && workerData?.look) {
  const { o, files, seed } = workerData, on = { ...DRESS, ...Object.fromEntries(String(o.wear || "").split(",").filter(Boolean).map((q) => q.split(":"))), sex: +o.lady ? "lady" : "man" }, only = o.only && String(o.only).split(","), list = (await pieces(files)).filter((p) => (only ? only.some((k) => p.id === k || (k.endsWith("*") && p.id.startsWith(k.slice(0, -1)))) : worn(p, on))), f = draw(list, o), k = f.scale;
  parentPort.postMessage([render(f, { size: o.size, spp: Math.ceil(o.spp / o.threads), far: 9, dirtAt: 0.07 * k, wearAt: 0.011 * k, seed }), f.n, list.map((p) => p.id)]);
} else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), o = options(args), files = args.find((a) => !a.includes("=")) || "body.js", t = Date.now();
  const all = await Promise.all(Array.from({ length: o.threads }, (_, i) => new Promise((done, bad) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { look: true, o, files, seed: i + 1 } }); w.on("message", done); w.on("error", bad); })));
  const n = o.size * o.size, sum = new Float32Array(n * 4);
  // Where one of them saw something and the other did not, each counts as much as it saw.
  for (let i = 0; i < n; i++) { let a = 0; for (const [q] of all) { const w = q[i * 4 + 3]; a += w; for (let c = 0; c < 3; c++) sum[i * 4 + c] += q[i * 4 + c] * w; } if (a) for (let c = 0; c < 3; c++) sum[i * 4 + c] /= a; sum[i * 4 + 3] = a / all.length; }
  const pic = develop(sum, o.expose);
  // On the dark green of the windows.
  for (let i = 0; i < n; i++) { const a = pic[i * 4 + 3] / 255, B = [34, 48, 44]; for (let c = 0; c < 3; c++) pic[i * 4 + c] = pic[i * 4 + c] * a + B[c] * (1 - a); pic[i * 4 + 3] = 255; }
  writeFileSync(resolve(String(o.out)), png(o.size, o.size, pic));
  console.log(o.out, all[0][1] + " triangles,", all[0][2].length + " pieces,", ((Date.now() - t) / 1000).toFixed(1) + " s");
}
