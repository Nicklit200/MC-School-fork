// The pictures of the bicycle's parts for the tray, the shelves and the windows: the same drawings he later puts on it.
import * as T from "three";
import { MORE } from "./models.js";
import { BIKE } from "./rigbike.js";
import { MOTO } from "./rigmoto.js";
import { Shop, forged } from "./rigkit.js";

const P = Math.PI, of = (k) => BIKE.pieces.find((q) => q.k === k);
// turn: how it stands to the one who looks at it, lean: how far it is tipped towards him.
const show = (turn, lean, ...draw) => () => ({ mesh(at) { const g = new T.Group(), m = new T.Group(), b = new Shop(); for (const f of draw) f(b); b.mesh(m); m.rotation.set(lean, turn, 0, "XYZ"); g.add(m); at?.add(g); return g; } });
const metal = (turn, lean, draw) => () => ({ mesh(at) { const g = new T.Group(), m = forged(draw); m.rotation.set(lean, turn, 0, "XYZ"); g.add(m); at?.add(g); return g; } });
Object.assign(MORE, {
  frame: metal(P / 2 - 0.35, 0.1, MOTO.pieces[0].batch),
  bikeframe: show(P / 2 - 0.3, 0.12, of("bikeframe").draw), wheel: show(P / 2 - 0.5, 0.1, of("wheel").draw), bikebar: show(0.42, 0.34, of("bikebar").draw), bikeseat: show(P / 2 + 0.55, 0.3, of("bikeseat").draw),
  // Seen from the front and above, one up and one down: only like this are they pedals to everybody.
  pedals: show(0.42, 0.62, ...of("pedals").halves), carrier: show(P / 2 + 0.7, 0.3, of("carrier").draw),
});
