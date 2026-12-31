// Which room is built how: for every part of the estate and every level of it one script, nothing but data. rounds: what he
// does one after the other, each with a line of at most 48 letters and with the chores it is made of, see chores.js. sun: where
// it stands in the beginning and at the end: [degrees from the south, height, ...]. Places are told as [x, z, turn] on the plan
// of the house, see plot.js: a quarter turn looks east.
const P = Math.PI, E = P / 2, W = -E, N = P;

export const SCRIPTS = {
  workshop: [
    null,
    // The room of the gunsmith: boards on the wall, his bench, the vice, weapons on hooks, light.
    { sun: [8, 13, -14, 7], end: { at: [-6.9, -6.4], way: 1 }, rounds: [
      { say: "Прибейте доску", do: [["boards", { on: [-9.12, -8.4, 0], w: 1.6, rows: 14, done: 6, own: 2, pile: [1.2, 1.5, 1.2] }]] },
      { say: "Поставьте верстак", do: [["place", { item: "gunbench", from: [-0.3, 0.8], wall: [1.1, -0.36] }]] },
      { say: "Затяните тиски", do: [["vise", { item: "gunbench" }]] },
      { say: "Развесьте оружие", do: [["hooks", { on: [-7, -9.55, E], list: ["pistol", "rifle", "shotgun"], own: 2 }]] },
      { say: "Зажгите лампу", do: [["cord", { lamp: 1, turn: 0 }]] },
    ] },
  ],
  smeltery: [
    // The furnace in its niche: bricks with mortar, a hood of copper, the iron front, the first fire, and the bellows.
    { sun: [82, 15, 104, 6], end: { at: [-11.9, -1.9], turn: 330 }, rounds: [
      { do: [["oven", { row: 3 }]] },
      { say: "Наденьте колпак", do: [["part", { item: "furnace", what: "hood", at: [0, 1.29, -0.12], on: "top", step: 1, far: 1.7, from: [0.12, -0.22, 0.66], look: 1.2, mid: 0.22 }]] },
      { say: "Навесьте дверцу", do: [["part", { item: "furnace", what: "ovendoor", at: [0.446, 0.34, 0.555], mid: 0.33, step: 2, far: 1, look: 0.64, bolts: [[0.39, 0.865, 0.6]], swing: -1.9 }]] },
      { say: "Разожгите огонь", do: [["kindle", { item: "furnace", at: [0, 0.53, 0.26], half: true }]] },
      { say: "Качните мехи", do: [["bellows", { item: "furnace", at: [-1.035, 0.695, 0] }]] },
    ] },
  ],
};
void N;
