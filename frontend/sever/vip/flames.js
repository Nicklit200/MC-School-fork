// What is seen of the campfire besides its flames: the spit with the meat, and finished pieces on a flat stone.
import * as T from "three";
import { Kit, ball, box, cyl } from "./models.js";

const P = Math.PI, RAW = new T.Color(0xc8504a), BROWN = new T.Color(0x84481e), HIGH = 1.02, MANY = 4;
// Meat on the bone. The fire is so close that its light would burn it out, so the piece brings its own light and shade,
// and its colour comes from the material: that turns from red to brown.
function piece(parent) {
  const g = new T.Group(), flesh = new Kit().add("glow", ball, 0xffffff, [0, -0.02, 0], [0.27, 0.36, 0.25]).add("glow", ball, 0xb4aca4, [0, -0.09, 0], [0.285, 0.27, 0.265]).add("glow", ball, 0xffe2cc, [0.02, 0.06, 0.07], [0.15, 0.16, 0.14]).mesh(g).children[0];
  new Kit().add("glow", cyl, 0xe6dcc6, [0, 0.21, 0], [0.055, 0.16, 0.055]).add("glow", ball, 0xf2ead8, [-0.025, 0.29, 0], [0.075, 0.07, 0.07]).add("glow", ball, 0xf2ead8, [0.025, 0.29, 0], [0.075, 0.07, 0.07]).mesh(g);
  flesh.material = new T.MeshBasicMaterial({ vertexColors: true });
  parent.add(g);
  return { g, skin: flesh.material };
}
export function createSpit(turn) {
  const g = new T.Group(), k = new Kit();
  // Across the picture, so that every piece can be seen.
  g.rotation.y = turn;
  // Two forked sticks carry the spit.
  for (const x of [-0.86, 0.86]) {
    k.add("bark", cyl, 0xb98a68, [x, HIGH / 2, 0], [0.09, HIGH, 0.09]);
    for (const i of [-1, 1]) k.add("bark", cyl, 0xb98a68, [x, HIGH + 0.03, i * 0.055], [0.05, 0.2, 0.05], [i * 0.5, 0, 0]);
  }
  const frame = k.mesh(g), rod = new T.Group();
  new Kit().add("wood", cyl, 0xd8b88c, [0, 0, 0], [0.055, 2.05, 0.055], [0, 0, P / 2]).add("wood", box, 0xd8b88c, [1.02, -0.09, 0], [0.04, 0.2, 0.04]).mesh(rod);
  rod.position.y = HIGH;
  g.add(rod);
  const raw = Array.from({ length: MANY }, () => piece(rod));
  // The stone beside the fire, where finished pieces wait for him.
  const stone = new T.Group(), done = [];
  new Kit().add("rock", cyl, 0xd8d2d0, [0, 0.07, 0], [0.62, 0.12, 0.5]).mesh(stone);
  stone.position.set(0.5, 0, 0.9);
  for (let i = 0; i < 3; i++) { const p = piece(stone); p.g.position.set([-0.14, 0.15, 0.01][i], i > 1 ? 0.33 : 0.2, [0.03, 0, 0.02][i]); p.g.rotation.set(0, i * 0.9, [1.25, -1.3, 1.15][i]); p.skin.color.copy(BROWN); done.push(p); }
  g.add(stone);
  // It moves from one picture of the yard to the next, so it stays when that is thrown away.
  g.traverse((m) => { m.userData.shared = true; });
  return {
    g,
    // hang: pieces over the flames, part: how far the first one is, wait: finished pieces.
    show(hang, part, wait, dt) {
      frame.visible = rod.visible = hang > 0;
      stone.visible = wait > 0;
      rod.rotation.x += dt * 0.9;
      const n = Math.min(MANY, hang);
      raw.forEach((p, i) => { p.g.visible = i < n; p.g.position.x = (i - (n - 1) / 2) * 0.34; p.g.rotation.x = i * 1.3; p.skin.color.lerpColors(RAW, BROWN, i ? 0 : part); });
      done.forEach((p, i) => { p.g.visible = i < wait; });
    },
  };
}
