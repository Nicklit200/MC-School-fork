// Tools and clubs he makes out of wood and stone, wherever he is: see kits.js. The first number goes along the handle, the second
// down to him; the finished drawing is also what he holds in his hand.
const ASH = 0xc99a62, PALE = 0xe6c190, BARK = 0x8a6a4c, STONE = 0xc4ccd0, KEEN = 0xd5dde0, ROPE = 0xd2b277;

export const KIT = {
  // ---------------------------------------------------------------- a stick, a stone, a rope, and an edge
  axe: {
    where: "hand", scale: 440, at: [6, -14], show: "roll", held: true, left: "stone",
    parts: [
      {
        id: "haft", name: "Рукоять", at: [-122, 128, -3], from: [-0.05, 0], sound: "wood",
        // A branch with its bark still on: the plane takes that off, and pale wood comes out.
        draw(o) {
          o.lathe("wood", PALE, [[0, -0.13], [0.022, -0.128], [0.028, -0.1], [0.022, -0.04], [0.021, 0.2], [0.023, 0.46], [0.026, 0.64], [0.024, 0.7], [0, 0.704]], 0, { seg: 14 });
          for (let i = 0; i < 4; i++) o.own("bark" + i, [-0.02 + i * 0.17, 0, 0]).lathe("bark", BARK, [[0.024, -0.1 + i * 0.17], [0.031, -0.09 + i * 0.17], [0.034, -0.02 + i * 0.17], [0.031, 0.06 + i * 0.17], [0.026, 0.07 + i * 0.17]], 0, { seg: 12 });
        },
        then: { do: "rub", text: "Обстругайте ветку", tool: "plane", path: [[-0.02, 0], [0.54, 0]], times: 4, show(u, c) { for (let i = 0; i < 4; i++) { const v = Math.max(0, Math.min(1, (u - i * 0.22) / 0.26)); c.hide(c.own("bark" + i), v >= 1); if (v > 0 && v < 1) c.chip(-0.02 + i * 0.17, 0.03, 1, 0xe6c190); } } },
      },
      {
        id: "head", name: "Камень", at: [236, 92, 12], from: [0, 0.12], sound: "stone",
        // A flat stone, split on one side: dull before he grinds it.
        draw(o) {
          o.slab("rock", STONE, [[0.545, -0.075, 0.02], [0.665, -0.08, 0.02], [0.69, 0.02, 0.02], [0.72, 0.13, 0.02], [0.66, 0.192, 0.03], [0.58, 0.2, 0.03], [0.5, 0.17, 0.03], [0.52, 0.05, 0.02]], 0.07, { bevel: 0.018, steps: 3 });
          o.own("keen", [0.61, 0.17, 0]).slab("shiny", KEEN, [[0.5, 0.166, 0.01], [0.512, 0.14, 0.01], [0.6, 0.158, 0.02], [0.708, 0.112, 0.01], [0.722, 0.136, 0.01], [0.664, 0.204, 0.03], [0.58, 0.214, 0.03]], 0.05, { bevel: 0.02, steps: 3, worn: 1 });
        },
        then: { do: "wind", text: "Примотайте камень", path: [[0.56, 0], [0.65, 0]], r: [0.034, 0.044], turns: 3, hex: ROPE, thick: 0.021 },
      },
    ],
    last: { do: "rub", text: "Наточите камень", tool: "stone", on: "head", path: [[0.53, 0.17], [0.7, 0.15]], times: 4, show(u, c) { c.grow(c.own("keen"), 0.6 + 0.4 * u); c.hide(c.own("keen"), u < 0.05); if (u > 0 && u < 1 && Math.random() < 0.3) c.sparks(0.62, 0.18, 2); } },
  },
};
