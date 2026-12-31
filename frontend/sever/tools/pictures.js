// Paints the second sheet of pictures, things.webp: small parts, materials, food and tools. No browser and nothing from outside is needed:
// the forms are in smallthings.js, stuff.js and gear.js, what they are made of in surfaces.js, the light in tracer.js. From the folder frontend:
//   node sever/tools/pictures.js                                 all of them, then the sheet (20 to 25 minutes on three cores)
//   node sever/tools/pictures.js size=160 spp=12 plug,jet        a quick look at two of them: /tmp/things/plug.png, no new sheet
//   node sever/tools/pictures.js pack=1 plug,jet                 paints these two anew and puts them into the sheet of today
//        (the whole sheet is saved again each time, which costs the others a little sharpness: for the last one better paint all)
//   node sever/tools/pictures.js again=1                         only develops what lies in the folder once more, brighter or darker
// size: how large one is painted, spp: how many looks for every point, cell: how large it is in the sheet, out: the folder for the single ones.
// The order in the sheet is PICTURES in data.js, a new name goes to its end. Python with Pillow and numpy puts them together, see pack.py.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Stage, develop, render } from "./tracer.js";
import { PARTS } from "./smallthings.js";
import { STUFF } from "./stuff.js";
import { GEAR } from "./gear.js";
import { PICTURES } from "../data.js";

export const ALL = { ...PARTS, ...STUFF, ...GEAR };
const png = (w, h, rgba) => {
  const raw = Buffer.alloc((w * 4 + 1) * h), part = (name, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(name, 4, "latin1"); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; }, head = Buffer.alloc(13);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(raw)), part("IEND", Buffer.alloc(0))]);
};
// What gives light has a soft halo, also where nothing else is.
function shine(rgba, size, halo) {
  const n = size * size, glow = [0, 1, 2].map(() => new Float32Array(n)), r = Math.max(2, Math.round(size * halo));
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) glow[c][i] = Math.max(0, rgba[i * 4 + c] - 2.2) * rgba[i * 4 + 3];
  for (const g of glow) for (let pass = 0; pass < 3; pass++) for (const [step, line] of [[1, size], [size, 1]]) { const t = Float32Array.from(g); for (let j = 0; j < size; j++) { let sum = 0; for (let i = -r; i < size + r; i++) { if (i + r < size) sum += t[j * line + (i + r) * step]; if (i - r - 1 >= 0) sum -= t[j * line + (i - r - 1) * step]; if (i >= 0 && i < size) g[j * line + i * step] = sum / (2 * r + 1); } } }
  for (let i = 0; i < n; i++) { const a = rgba[i * 4 + 3], add = Math.min(1, Math.max(glow[0][i], glow[1][i], glow[2][i]) * 1.1), b = a + (1 - a) * add * 0.8; if (b > 0) for (let c = 0; c < 3; c++) rgba[i * 4 + c] = (rgba[i * 4 + c] * a + glow[c][i] * 0.9) / b; rgba[i * 4 + 3] = b; }
}
// The light of every picture is kept beside it: again=1 only develops it once more, brighter or darker, without painting it.
function one(k, { size, spp, out, again }) {
  const { draw, turn = [0.5, -0.6, 0], fill = 0.93, far = 6.5, expose = 1, halo = 0, ...rest } = ALL[k], file = out + "/" + k;
  let light, n = 0;
  if (again && existsSync(file + ".light")) light = new Float32Array(new Uint8Array(readFileSync(file + ".light")).buffer);
  else {
    const stage = new Stage();
    draw(stage);
    const q = stage.finish(turn, fill, far);
    n = q.n; light = render(q, { size, spp, far, ...rest });
    writeFileSync(file + ".light", Buffer.from(light.buffer));
  }
  size = Math.sqrt(light.length / 4);
  if (halo) shine(light, size, halo);
  writeFileSync(file + ".png", png(size, size, develop(light, expose)));
  return n;
}
if (!isMainThread) {
  parentPort.on("message", (k) => { const t = Date.now(); try { const n = one(k, workerData); parentPort.postMessage([k, n, Date.now() - t]); } catch (e) { parentPort.postMessage([k, 0, 0, e.stack]); } });
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), o = { size: 320, spp: 56, threads: 3, out: "/tmp/things", cell: 160, ...Object.fromEntries(args.filter((a) => a.includes("=")).map((a) => a.split("=")).map(([k, v]) => [k, isNaN(v) ? v : +v])) }, names = args.find((a) => !a.includes("=")), list = names ? names.split(",") : Object.keys(ALL).filter((k) => PICTURES.includes(k));
  mkdirSync(o.out, { recursive: true });
  const todo = [...list], work = () => new Promise((done) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: o }), next = () => { const k = todo.shift(); if (k) w.postMessage(k); else w.terminate().then(done); }; w.on("message", ([k, n, ms, bad]) => { console.log(k, bad || n + " triangles, " + (ms / 1000).toFixed(1) + " s"); next(); }); next(); });
  await Promise.all(Array.from({ length: Math.min(o.threads, list.length) }, work));
  if (!names || o.pack) execFileSync("python3", [fileURLToPath(new URL("./pack.py", import.meta.url)), o.out, String(o.cell), PICTURES.join(","), list.join(",")], { stdio: "inherit" });
}
