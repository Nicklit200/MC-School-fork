// The people of the game: cages in, light meshes and one sheet of soft colours out. From the folder frontend:
//   node sever/tools/people/low.js                     everything, then sever/people.bin, people.json and people.webp
//   node sever/tools/people/low.js quick=1             a sheet of a quarter: a few seconds
// More: out=folder, threads=3, q=94 (webp: less, and colours run over the rim into the neighbour), files=man.js,wear1.js,... What a cage is: cage.js. The people: man.js.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { RIM, SHEET, paint, places, write } from "./cage.js";

const collect = async (files) => (await Promise.all(files.split(",").filter((f) => existsSync(new URL("./" + f, import.meta.url))).map((f) => import("./" + f)))).flatMap((m) => m.PIECES);
// What is worn together with this piece while it is painted: the rest of the same part of him, so that a piece that lies open somewhere is
// not dark from something he wears another time.
const with_ = (all, p) => all.filter((o) => o === p || (p.with || []).some((k) => o.id === k || (k.endsWith("*") && o.id.startsWith(k.slice(0, -1)))));

if (!isMainThread) {
  const all = await collect(workerData.files), { out } = places(all);
  parentPort.on("message", (i) => { try { parentPort.postMessage([i, paint(all[i], out[i], with_(all, all[i]))]); } catch (e) { parentPort.postMessage([i, null, e.stack]); } });
  parentPort.postMessage(null);
} else {
  const o = { threads: 3, files: "man.js,wear1.js,wear2.js,wear3.js", out: fileURLToPath(new URL("../../", import.meta.url)), q: 94, ...Object.fromEntries(process.argv.slice(2).map((v) => { const i = v.indexOf("="); return [v.slice(0, i), v.slice(i + 1)]; })) }, start = Date.now(), all = await collect(o.files), { out: where, s } = places(all), sheet = Buffer.alloc(SHEET * SHEET * 3, 90), todo = all.map((_, i) => i).sort((a, b) => where[b].w * where[b].h - where[a].w * where[a].h);
  await Promise.all(Array.from({ length: +o.threads }, () => new Promise((done, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { files: o.files } }), next = () => { const i = todo.shift(); if (i === undefined) w.terminate().then(done); else w.postMessage(i); };
    w.on("error", bad);
    w.on("message", (m) => {
      if (m) { const [i, b, e] = m, r = where[i], X = r.w + RIM * 2, Y = r.h + RIM * 2; if (!b) return bad(new Error(all[i].id + ": " + e)); for (let y = 0; y < Y; y++) Buffer.from(b.buffer, y * X * 3, X * 3).copy(sheet, ((r.y + y) * SHEET + r.x) * 3); }
      next();
    });
  })));
  writeFileSync(o.out + "/people.rgb", sheet);
  execFileSync("python3", ["-c", "import sys,os\nfrom PIL import Image\nn,d,q=int(sys.argv[1]),sys.argv[2],int(sys.argv[3])\nImage.frombytes('RGB',(n,n),open(d+'/people.rgb','rb').read()).save(d+'/people.webp',quality=q,method=6)\nos.remove(d+'/people.rgb')", String(SHEET), o.out, String(o.q)]);
  const { bin, json } = write(all, where), kb = (f) => Math.round(readFileSync(o.out + "/" + f).length / 1024) + " KB";
  writeFileSync(o.out + "/people.bin", bin);
  writeFileSync(o.out + "/people.json", JSON.stringify(json).replace(/\{"id"/g, '\n{"id"') + "\n");
  console.log(all.length + " pieces at " + s.toFixed(2) + ", people.bin " + kb("people.bin") + ", people.webp " + kb("people.webp") + ", " + json.pieces.reduce((a, p) => a + (p.m / 3) * (p.sides ? 2 : 1), 0) + " triangles of all pieces, " + ((Date.now() - start) / 1000).toFixed(1) + " s");
}
