// The pictures of the bicycle's parts for the tray, the shelves and the windows: the same drawings he later puts on it.
import * as T from "three";
import { MORE } from "./models.js";
import { BIKE } from "./rigbike.js";
import { MOTO } from "./rigmoto.js";
import { grom } from "./riggrom.js";
import { Shop, forged } from "./rigkit.js";

const P = Math.PI, of = (k) => BIKE.pieces.find((q) => q.k === k);
// turn: how it stands to the one who looks at it, lean: how far it is tipped towards him.
const show = (turn, lean, ...draw) => () => ({ mesh(at) { const g = new T.Group(), m = new T.Group(), b = new Shop(); for (const f of draw) f(b); b.mesh(m); m.rotation.set(lean, turn, 0, "XYZ"); g.add(m); at?.add(g); return g; } });
const metal = (turn, lean, ...bits) => () => ({ mesh(at) { const g = new T.Group(), m = new T.Group(); for (const q of bits) { const h = forged(q.low || q.batch); h.position.set(...(q.at || [0, 0, 0])); m.add(h); } m.rotation.set(lean, turn, 0, "XYZ"); g.add(m); at?.add(g); return g; } });
// The nodes of motorcycle and car, as they are called in nodes.js: "node-moto-carb". From where one knows them best.
const POSE = { moto: { frame: [P / 2 - 0.35, 0.1], block: [0.5, 0.3], carb: [0.9, 0.3], tyre: [P / 2 - 0.75, 0.14], gastank: [P / 2 - 0.6, 0.3], battery: [P / 2 - 0.7, 0.24], drive: [P / 2 - 0.3, 0.16], seat: [P / 2 + 0.6, 0.3] }, grom: { bigwheel: [P / 2 - 0.75, 0.24], v8: [0.6, 0.34], carb: [0.6, 0.5], radiator: [0.5, 0.2], gearbox: [P / 2 - 0.4, 0.24], pump: [0.4, 0.34], battery: [0.5, 0.5] } };
for (const [k, list] of [["moto", MOTO.nodes], ["grom", grom({ s: null }).nodes]]) for (const q of list) MORE["node-" + k + "-" + q.id] = metal(...POSE[k][q.id], ...(k === "moto" && q.id === "carb" ? [{ batch: q.bits[0].batch }] : q.bits));
Object.assign(MORE, {
  frame: metal(P / 2 - 0.35, 0.1, ...MOTO.nodes[0].bits),
  bikeframe: show(P / 2 - 0.3, 0.12, of("bikeframe").draw), wheel: show(P / 2 - 0.5, 0.1, of("wheel").draw), bikebar: show(0.42, 0.34, of("bikebar").draw), bikeseat: show(P / 2 + 0.55, 0.3, of("bikeseat").draw),
  // Seen from the front and above, one up and one down: only like this are they pedals to everybody.
  pedals: show(0.42, 0.62, ...of("pedals").halves), carrier: show(P / 2 + 0.7, 0.3, of("carrier").draw),
});
