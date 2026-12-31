// The hero for the game: sculpted pieces in, light meshes and two painted sheets out. From the folder frontend:
//   node sever/tools/people/people.js                       everything (some minutes on two cores), then sever/people.bin .json .webp _n.webp
//   node sever/tools/people/people.js quick=1               half as large and few looks: some seconds
//   node sever/tools/people/people.js only=jacket-sleeve    paints these anew, the others as they were painted the last time
// More: threads=2, out=folder, files=body.js,/a/full/path.js, keep=folder for what is painted, q=82 and qn=80 (webp), most=1 (how large).
// Pieces come from body.js (skin, clothes, shoes), head.js and gear.js: each exports PIECES. A piece:
//   id, for ("always", "body:jacket", "hair:0&head:none" or several of them), grid [columns, rows] or { u, v }, size [wide, high] in the sheet,
//   ring (closed around), sides (also mirrored), at(u, v, o) in metres, bones(u, v, p), shade(S, p, n, u, v), tint ("skin", "hair").
//   Also: sharp (corners of the light mesh are not softened), with (what he wears while it is painted), reach (how far its darkness goes).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { cpus } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { paint } from "./bake.js";
import { RIM, SHEET, collect, places, write } from "./mill.js";

if (!isMainThread) {
  const all = await collect(workerData.files), { out } = places(all, SHEET, workerData.most);
  parentPort.on("message", (i) => { const t = Date.now(); try { const r = paint(all[i], out[i], all, workerData); parentPort.postMessage([i, r, Date.now() - t]); } catch (e) { parentPort.postMessage([i, null, e.stack]); } });
  parentPort.postMessage(null);
} else {
  const o = { quick: 0, threads: Math.min(2, cpus().length), files: "body.js,head.js,gear.js", out: fileURLToPath(new URL("../../", import.meta.url)), keep: "/tmp/people", q: 82, qn: 80, most: 1, ...Object.fromEntries(process.argv.slice(2).map((a) => a.split("=")).map(([k, v]) => [k, v === "" || isNaN(v) ? v : +v])) };
  if (o.quick) { o.most *= 0.5; o.looks = 1; o.rays = 7; }
  const start = Date.now(), all = await collect(o.files), { out: where, s, used } = places(all, SHEET, o.most), only = o.only && String(o.only).split(","), size = (i) => where[i].w * where[i].h;
  mkdirSync(o.keep, { recursive: true });
  const file = (i) => o.keep + "/" + all[i].id + "." + where[i].w + "x" + where[i].h + (o.quick ? "q" : ""), wanted = (p) => only.some((k) => p.id === k || (k.endsWith("*") && p.id.startsWith(k.slice(0, -1)))), todo = all.map((_, i) => i).filter((i) => !only || wanted(all[i]) || !existsSync(file(i))).sort((a, b) => size(b) - size(a));
  console.log(all.length + " pieces, painted at " + s.toFixed(2) + " of what they wish, " + (used * 100).toFixed(0) + "% of the sheet; to do: " + todo.length);
  await Promise.all(Array.from({ length: Math.min(o.threads, todo.length) }, () => new Promise((done, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: o }), next = () => { const i = todo.shift(); if (i === undefined) w.terminate().then(done); else w.postMessage(i); };
    w.on("error", bad);
    w.on("message", (q) => {
      if (q) { const [i, r, ms] = q; if (!r) return bad(new Error(all[i].id + ": " + ms)); writeFileSync(file(i), Buffer.concat([Buffer.from(r.color.buffer), Buffer.from(r.fine.buffer)])); if (ms > 4000 || only) console.log(all[i].id, r.w + "x" + r.h, "a point is " + r.size.map((v) => (v * 1000).toFixed(1)).join(" x ") + " mm,", (ms / 1000).toFixed(1) + " s"); }
      next();
    });
  })));
  // The empty places take a quiet colour: that costs nothing in the file.
  const sheets = [Buffer.alloc(SHEET * SHEET * 3, 96), Buffer.alloc(SHEET * SHEET * 3, 128)];
  all.forEach((p, i) => { const b = readFileSync(file(i)), r = where[i], X = r.w + RIM * 2, Y = r.h + RIM * 2; for (let k = 0; k < 2; k++) for (let y = 0; y < Y; y++) b.copy(sheets[k], ((r.y + y) * SHEET + r.x) * 3, (k * Y + y) * X * 3, (k * Y + y + 1) * X * 3); });
  sheets.forEach((b, k) => writeFileSync(o.keep + "/sheet" + k + ".rgb", b));
  execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nn,keep,out,q,qn=int(sys.argv[1]),sys.argv[2],sys.argv[3],int(sys.argv[4]),int(sys.argv[5])\nfor k,name,ql in ((0,'people.webp',q),(1,'people_n.webp',qn)):\n    Image.frombytes('RGB',(n,n),open(f'{keep}/sheet{k}.rgb','rb').read()).save(f'{out}/{name}',quality=ql,method=6,use_sharp_yuv=True)", String(SHEET), o.keep, o.out, String(o.q), String(o.qn)], { stdio: "inherit" });
  const { bin, json } = write(all, where);
  writeFileSync(o.out + "/people.bin", bin);
  writeFileSync(o.out + "/people.json", JSON.stringify(json).replace(/\{"id"/g, '\n{"id"') + "\n");
  const kb = (f) => Math.round(readFileSync(o.out + "/" + f).length / 1024) + " KB", faces = json.pieces.reduce((a, p) => a + (p.m / 3) * (p.sides ? 2 : 1), 0);
  console.log("people.bin " + kb("people.bin") + ", people.webp " + kb("people.webp") + ", people_n.webp " + kb("people_n.webp") + ", " + faces + " triangles of all pieces, " + ((Date.now() - start) / 1000).toFixed(0) + " s");
}
