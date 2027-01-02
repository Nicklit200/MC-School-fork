// The people of the game: cages in, light meshes and one sheet of soft colours out, for him (people) and for everybody else (crowd). From
// the folder frontend:
//   node sever/tools/people/low.js                     both, then sever/people.bin, people.json, people.webp, crowd.bin and so on
//   node sever/tools/people/low.js only=crowd          the dead and the neighbours
// More: out=folder, threads=3, q=94 (webp: less, and colours run over the rim into the neighbour), files=man.js,wear1.js,... What a cage is: cage.js. The people: man.js.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { RIM, SHEET, paint, places, write } from "./cage.js";

// How large the sheet of each of them is: he has far more to put on than anybody else.
const LARGE = { people: 1280 };
const SETS = { people: "man.js,wear1.js,wear2.js,wear3.js,wear4.js,wear5.js", crowd: "dead.js,dead1.js,dead2.js,dead3.js,plain.js" };
const collect = async (files) => (await Promise.all(files.split(",").filter((f) => existsSync(new URL("./" + f, import.meta.url))).map((f) => import("./" + f)))).flatMap((m) => m.PIECES);
// What is worn together with this piece while it is painted: the rest of the same part of him, so that a piece that lies open somewhere is
// not dark from something he wears another time.
const with_ = (all, p) => all.filter((o) => o === p || (p.with || []).some((k) => o.id === k || (k.endsWith("*") && o.id.startsWith(k.slice(0, -1)))));

if (!isMainThread) {
  const all = await collect(workerData.files), { out } = places(all, workerData.size);
  parentPort.on("message", (i) => { try { parentPort.postMessage([i, paint(all[i], out[i], with_(all, all[i]))]); } catch (e) { parentPort.postMessage([i, null, e.stack]); } });
  parentPort.postMessage(null);
} else {
  const o = { threads: 3, only: "people,crowd", out: fileURLToPath(new URL("../../", import.meta.url)), q: 94, ...Object.fromEntries(process.argv.slice(2).map((v) => { const i = v.indexOf("="); return [v.slice(0, i), v.slice(i + 1)]; })) };
  for (const name of o.only.split(",")) {
    const start = Date.now(), files = o.files || SETS[name], all = await collect(files), size = LARGE[name] || SHEET, { out: where, s } = places(all, size), sheet = Buffer.alloc(size * size * 3, 90), todo = all.map((_, i) => i).sort((a, b) => where[b].w * where[b].h - where[a].w * where[a].h);
    await Promise.all(Array.from({ length: +o.threads }, () => new Promise((done, bad) => {
      const w = new Worker(fileURLToPath(import.meta.url), { workerData: { files, size } }), next = () => { const i = todo.shift(); if (i === undefined) w.terminate().then(done); else w.postMessage(i); };
      w.on("error", bad);
      w.on("message", (m) => {
        if (m) { const [i, b, e] = m, r = where[i], X = r.w + RIM * 2, Y = r.h + RIM * 2; if (!b) return bad(new Error(all[i].id + ": " + e)); for (let y = 0; y < Y; y++) Buffer.from(b.buffer, y * X * 3, X * 3).copy(sheet, ((r.y + y) * size + r.x) * 3); }
        next();
      });
    })));
    const to = o.out + "/" + name;
    writeFileSync(to + ".rgb", sheet);
    execFileSync("python3", ["-c", "import sys,os\nfrom PIL import Image\nn,f,q=int(sys.argv[1]),sys.argv[2],int(sys.argv[3])\nImage.frombytes('RGB',(n,n),open(f+'.rgb','rb').read()).save(f+'.webp',quality=q,method=6)\nos.remove(f+'.rgb')", String(size), to, String(o.q)]);
    const { bin, json } = write(all, where, size), kb = (end) => Math.round(readFileSync(to + end).length / 1024) + " KB";
    writeFileSync(to + ".bin", bin);
    writeFileSync(to + ".json", JSON.stringify(json).replace(/\{"id"/g, '\n{"id"') + "\n");
    console.log(name + ": " + all.length + " pieces at " + s.toFixed(2) + ", bin " + kb(".bin") + ", webp " + kb(".webp") + ", " + json.pieces.reduce((a, p) => a + (p.m / 3) * (p.sides ? 2 : 1), 0) + " triangles of all pieces, " + ((Date.now() - start) / 1000).toFixed(1) + " s");
  }
}
