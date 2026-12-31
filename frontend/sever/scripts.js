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
      { say: "Прибейте доску", do: [["boards", { on: [-9.12, -8.4, 0], w: 1.6, rows: 12, done: 6, own: 2, pile: [1.2, 1.5, 1.2] }]] },
      { say: "Поставьте верстак", do: [["place", { item: "gunbench", from: [-0.3, 0.8], wall: [1.1, -0.36] }]] },
      { say: "Затяните тиски", do: [["vise", { item: "gunbench" }]] },
      { say: "Развесьте оружие", do: [["hooks", { on: [-7, -9.55, E], list: ["pistol", "shotgun", "rifle"], own: 2 }]] },
      { say: "Зажгите лампу", do: [["cord", { lamp: 1, turn: 0 }]] },
    ] },
  ],
};
void N;
