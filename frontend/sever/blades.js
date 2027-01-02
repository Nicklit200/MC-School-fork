// What he strikes with, drawn as his guns are: each in a file of its own, in the parts from which he puts it together at the table, and here all of it in one piece as he carries it. Who asks: tool() in
// heldtools.js, and so item() in models.js. In his hand and on his back it is one thing to draw, see gunmetal.js. Whatever is farther away than FAR is a second drawing with few corners.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hewer } from "./bladeforge.js";
import { weld } from "./gunforge.js";
import { gunmetal } from "./gunmetal.js";
import { AXE } from "./bladeaxe.js";
import { ARMYKNIFE, KNIFE } from "./bladeknife.js";
import { MACHETE, SABRE } from "./blademachete.js";
import { BAT, NAILBAT } from "./bladebat.js";
import { CROWBAR, WRENCH } from "./bladecrowbar.js";
import { PICK, SLEDGE, TITANPICK } from "./bladesledge.js";
import { FORK, SPEAR } from "./bladespear.js";
import { CHAINSAW, CUTTER } from "./bladesaw.js";

export const BLADES = { axe: AXE, knife: KNIFE, armyknife: ARMYKNIFE, machete: MACHETE, bat: BAT, nailbat: NAILBAT, crowbar: CROWBAR, wrench: WRENCH, sledge: SLEDGE, pick: PICK, titanpick: TITANPICK, spear: SPEAR, sabre: SABRE, fork: FORK, chainsaw: CHAINSAW, cutter: CUTTER };
export const isBlade = (k) => Object.hasOwn(BLADES, k);
// In the yard the camera stands seventeen metres away from him, and where it comes nearest, in a moment with his companion, still ten: see moment.js. So nobody has to wait there for the fine one.
const FAR = 9.5;
// A few lists of pieces and nothing else: what the brush needs of a Kit.
const sheet = () => ({ parts: {} });
function drawn(k, ids, far) {
  const kit = sheet(), own = (name) => hewer(name[0] === "_" ? sheet() : kit, own, false, undefined, far);
  for (const id of ids) BLADES[k][id](hewer(kit, own, false, undefined, far));
  return kit.parts.arms ? weld(mergeGeometries(kit.parts.arms)) : new T.BufferGeometry();
}
// At the table: every word there is for cloth, stone and light, and for steel, wood and cord those from here. t: the brush of gunparts.js for the same piece.
const WORDS = ["slab", "bar", "rod", "lathe", "bore", "pin", "screw", "ball", "bolt", "seam", "stamp", "rail", "coil", "web", "both", "haft", "strip", "cord", "cable", "spike", "billet", "ground", "knap", "onto"];
export const hewn = (t, k, own, top, bent) => { const o = hewer(k, own, top, bent); for (const w of WORDS) t[w] = (...a) => { o[w](...a); return t; }; return t; };
// Each of them takes its time once and is only copied from then on.
const forged = new Map();
export function shapeOf(k, far = false) { const key = k + (far ? "/far" : ""); if (!forged.has(key)) forged.set(key, drawn(k, Object.keys(BLADES[k]), far)); return forged.get(key); }
function hung(g) { const m = new T.Mesh(g, gunmetal()); m.castShadow = m.receiveShadow = true; return m; }
// As item() gives them: mesh(where) hangs a new one there. Far away it is the second drawing, and the first one is not even made before somebody comes so near that he sees it: in the yard nobody does, it takes
// its time, and sixteen of them would make him wait at the beginning. fine(): makes it now.
const NOTHING = (() => { const g = new T.BufferGeometry(); for (const [name, n] of [["position", 3], ["normal", 3], ["uv", 2], ["color", 3]]) g.setAttribute(name, new T.BufferAttribute(new Float32Array(3 * n), n)); g.setAttribute("skin", new T.BufferAttribute(new Uint8Array(12), 4, true)); g.setIndex([0, 1, 2]); return g; })();
export const blade = (k) => ({
  mesh(at) {
    const g = new T.LOD(), near = hung(NOTHING.clone());
    let made = false;
    g.addLevel(near, 0); g.addLevel(hung(shapeOf(k, true).clone()), FAR);
    g.fine = () => { if (!made) { made = true; near.geometry.dispose(); near.geometry = shapeOf(k).clone(); } return near; };
    g.update = function (camera) { T.LOD.prototype.update.call(this, camera); if (near.visible) g.fine(); };
    at?.add(g);
    return g;
  },
});
// For the small pictures the drawing for far away is enough, a cell is as large as it is in the yard. Only barbed wire would be missed.
const FINE = ["nailbat"];
export const portrait = (k) => ({ mesh(at) { const m = hung(shapeOf(k, !FINE.includes(k)).clone()); at?.add(m); return m; } });
// One part of it by itself.
export const piece = (k, id, far = false) => ({ mesh(at) { const m = hung(drawn(k, [id], far)); at?.add(m); return m; } });
