// Which room is built how: for every part of the estate and every level of it one script, nothing but data. rounds: what he
// does one after the other, each with a line of at most 48 letters and with the chores it is made of, see chores.js, layers.js and
// labours.js. sun: where it stands in the beginning and at the end: [degrees from the south, height, ...], 90 is the east. roof:
// after this round the roof is on. end: where he turns around at the end. Places are told as [x, z, turn] on the plan of the
// house, see plot.js: a quarter turn looks east.
const P = Math.PI, E = P / 2, W = -E, N = P;

export const SCRIPTS = {
  // ---------- the house ----------
  house: [
    // Light falls through the hole in the roof until the last board is on it; a door that shuts; the first fire at home.
    { sun: [-24, 26, 10, 7], end: { at: [0.3, -7.2] }, rounds: [
      { say: "Заделайте крышу", do: [["series", { what: "plank", on: [-0.62, -5.55, N, 3.22], tilt: 57, back: "sky", out: 0.106, grid: [1, 7, 1.7, 0.17], at: [0, -0.5], done: 1, own: 2, fix: { by: "nail", at: [[-0.3, 0]] }, view: { eye: 2.05, far: 0.62 }, wide: { eye: 1.9, far: 0.9 }, shaft: true, ground: 0.1 }]] },
      { say: "Навесьте дверь", do: [["leaf", { door: [0.5, -4], from2: N }]] },
      { say: "Поставьте стол", do: [["place", { item: "table", from: [0.3, 0.7] }]] },
      { say: "Разожгите очаг", do: [["kindle", { item: "fireplace", at: [0, 0.16, -0.05], eye: 1.15, big: 1.25, power: 18 }]] },
    ] },
    // Beams on the veranda, boards under his feet, a bench in the sun, a picture on its nail.
    { sun: [-58, 20, -30, 7], end: { at: [0.5, -7.4] }, rounds: [
      { say: "Поднимите балку", do: [["hoist", { on: [-1.6, -1.82, 0, 0], at: [0, 2.36, 0], size: [3, 0.19], hex: 0x8a5c3a, low: 1.7, far: 1.5, rope: 0.24, fix: { by: "nail", at: [[-0.3, 2.36, 0.1]], say: "Закрепите балку" } }]] },
      { say: "Прибейте доску", do: [["series", { what: "plank", on: [2.6, -2.9, 0, 0.12], tilt: -90, back: "joists", grid: [1, 9, 1.9, 0.19], at: [0, -0.7], done: 2, own: 2, fix: { by: "nail", at: [[0.28, 0]] }, pile: [1.5, 0.3, 0.2] }]] },
      { say: "Поставьте скамью", do: [["place", { item: "bench", from: [0.2, 0.7] }]] },
      { say: "Повесьте картину", do: [["hang", { item: "picture", via: [0.5, 1.7, -4] }]] },
    ] },
    // Stairs to the upper floor, a great pane, and a chandelier that goes up and shines.
    { sun: [-14, 16, 8, 6], room: { stairs: false }, end: { at: [0.2, -6.9] }, rounds: [
      { say: "Уложите ступень", do: [["series", { what: "tread", on: [4.36, -4.5, W, 0.1], thick: 0, ry: E, size: [1.02, 0.05], thick2: 0.27, places: Array.from({ length: 14 }, (_, i) => [-(i + 0.5) * 0.236, 0.19 * (i + 1) - 0.03, 0]), back: null, done: 3, own: 2, fix: { by: "nail", at: [[0.02, 0]], out: 0.4, top: true, say: "Прибейте ступень" }, from: [0.06, -0.12, 0.42], view: { far: 1.2, eye: 1.6 }, stringers: true }]] },
      { say: "Вставьте стекло", do: [["pane", { on: [2.72, -4, N], size: [1.2, 1.5], at: [0, 1.22, 0.03], hex: 0x33393d }]] },
      { say: "Поднимите люстру", do: [["hoist", { on: [-1.2, -7.4, 0, 0.1], what: "chandelier", at: [0, 2.05, 0], size: [0.9, 0.3], low: 1.2, reel: 0.42, span: 0.02, far: 1.35, rope: 0.52, glow: { power: 16, far: 9 } }]] },
    ] },
  ],
  // ---------- the workshop ----------
  workshop: [
    // A beam on its posts, a roof over them, the bench, and its top planed smooth.
    { sun: [28, 24, 2, 8], roof: 0, end: { at: [-6.9, -6], way: 1 }, rounds: [
      { say: "Поднимите балку", do: [["hoist", { on: [-6.9, -4.12, N, 0], at: [0, 2.2, 0], size: [3.4, 0.17], hex: 0xc89a68, low: 1.5, rope: 0.24, fix: { by: "nail", at: [[-0.3, 2.2, 0.09]], say: "Прибейте балку" } }]] },
      { say: "Поставьте верстак", do: [["place", { item: "workbench", from: [0.3, 0.8] }]] },
      { say: "Обстругайте доску", do: [["plane", { item: "workbench", on: [-6.9, -8.1, 0], at: [-0.1, 0.99, 0.12] }]] },
      { say: "Повесьте фонарь", do: [["fit", { what: "lantern", on: [-5.6, -4.2, N, 0], thick: 0, at: [0, 2.02, 0.02], from: [0.06, -0.4, 0.4], hold: "one", glow: { power: 13, far: 8 }, then: { swing: 0.3 }, view: { eye: 1.65 } }]] },
    ] },
    // The room of the gunsmith: boards on the wall, his bench, the vice, weapons on hooks, light.
    { sun: [8, 13, -14, 7], end: { at: [-6.9, -6.4], way: 1 }, rounds: [
      { say: "Прибейте доску", do: [["boards", { on: [-9.12, -8.4, 0], w: 1.6, rows: 14, done: 6, own: 2, pile: [1.2, 1.5, 1.2] }]] },
      { say: "Поставьте верстак", do: [["place", { item: "gunbench", from: [-0.3, 0.8], wall: [1.1, -0.36] }]] },
      { say: "Затяните тиски", do: [["vise", { item: "gunbench" }]] },
      { say: "Развесьте оружие", do: [["hooks", { on: [-7, -9.55, E], list: ["pistol", "rifle", "shotgun"], own: 2 }]] },
      { say: "Зажгите лампу", do: [["cord", { lamp: [-7.4, -6.2], turn: 0 }]] },
    ] },
    // Slabs under his feet, the rack for the weapons, the dummy with its armour, a second lamp.
    { sun: [14, 15, -10, 7], end: { at: [-6.8, -6.3], way: -1 }, rounds: [
      { say: "Уложите плиту", do: [["series", { what: "slab", on: [-7.4, -5.9, 0], tilt: -90, grid: [4, 4, 0.5, 0.5], at: [0, -0.7], done: 5, own: 2, fix: { by: "knock", at: [[0.05, 0]], say: "Подбейте плиту" } }]] },
      { say: "Поставьте стойку", do: [["place", { item: "gunrack", from: [0.3, 0.8], high: 0.72 }]] },
      { say: "Поставьте манекен", do: [["place", { item: "dummy", yaw: W, from: [0.35, 0.7], half: 0.24, high: 1.1 }]] },
      { say: "Зажгите лампу", do: [["cord", { lamp: [-5.5, -9.6], turn: 0 }]] },
    ] },
    // Pipes for the smoke with bolts in them, a wheel that spins, the target, and the current.
    { sun: [6, 14, -12, 6], end: { at: [-6.8, -6.3], way: 1 }, rounds: [
      { say: "Соедините трубу", do: [["series", { what: "duct", on: [-9, -8.4, 0], size: [0.3, 0.56], places: [[-0.75, 2.02, 0.2, E], [-0.19, 2.02, 0.2, E], [0.37, 2.02, 0.2, E], [0.6, 1.62, 0.2, 0, 0.3, 0.5], [0.6, 1.12, 0.2, 0, 0.3, 0.5]], done: 1, own: 1, fix: { by: "bolt", at: [[0, 0.29]], say: "Затяните болт" }, view: { eye: 1.75, far: 0.95 } }]] },
      { say: "Наденьте маховик", do: [["fit", { what: "wheel", on: [-4, -7.4, W], at: [0, 1.3, 0.16], size: [0.56, 0.56], fix: { by: "bolt", at: [[0, 1.3, 0.21]], say: "Закрепите маховик" }, then: { spin: -4 } }]] },
      { say: "Повесьте мишень", do: [["hang", { item: "target" }]] },
      { say: "Включите цех", do: [["lever", { on: [-7, -9.3, E], at: [0, 1.42], then: { lamps: [[-7.4, -6.2], [-5.5, -9.6]], sound: "hand-hum", look: [-6.6, 1.7, -6], stay: 1.4 } }]] },
    ] },
    // Stone for the forge, its fire, and four blows on the glowing iron.
    { sun: [10, 12, -16, 5], end: { at: [-8.2, -5.4], way: 1 }, rounds: [
      { do: [["series", { what: "stone", on: [-9.14, -8.4, 0], grid: [4, 6, 0.4, 0.25], odd: true, at: [0, 0.26], done: 8, own: 2, pile: null }]] },
      { say: "Разожгите горн", do: [["kindle", { item: "smithy", at: [1.5, 1.02, -3.6], eye: 1.55, big: 1.3, power: 20, far2: 8 }]] },
      { say: "Куйте железо", do: [["anvil", { item: "smithy", at: [0, 0.892, 0.02] }]] },
    ] },
  ],
  // ---------- the carpentry ----------
  carpentry: [
    // A log is sawn, the table is set up, and the round blade is put on it.
    { sun: [76, 18, 100, 8], end: { at: [-12.2, 3.4], way: -1 }, rounds: [
      { say: "Отпилите бревно", do: [["saw", { on: [-13.9, 1.9, E, 0.06], log: true, stay: false }]] },
      { say: "Поставьте станок", do: [["place", { item: "sawtable", from: [0.3, 0.8], parts: "saw" }]] },
      { say: "Вставьте пилу", do: [["part", { item: "sawtable", what: "sawblade", at: [0, 0.84, 0], on: "top", step: 1, far: 0.95, from: [0.12, 0.12, 0.42], look: 0.92, spin: true, sound: "hand-tight" }]] },
    ] },
    // Upright boards, a plank under the plane, a chair, light.
    { sun: [84, 15, 106, 6], end: { at: [-12.8, 4.9], way: 1 }, rounds: [
      { say: "Прибейте доску", do: [["series", { what: "plank", on: [-15.05, 2.6, 0], size: [0.2, 2.3], places: Array.from({ length: 9 }, (_, i) => [-0.8 + i * 0.2, 1.26]), done: 3, own: 2, heads: [0], fix: { by: "nail", at: [[0, 0.25]] }, hold: "sides", from: [0.06, -0.14, 0.34], view: { eye: 1.6 } }]] },
      { say: "Обстругайте доску", do: [["plane", { on: [-11.9, 4.4, 0, 0.1], at: [0, 0.86, 0], long: 1.2, stand: true, times: 1 }]] },
      { say: "Развесьте инструмент", do: [["hang", { item: "toolwall", far: 1.35 }]] },
      { say: "Зажгите лампу", do: [["cord", { lamp: [-13.2, 5], turn: E }]] },
    ] },
    // A log goes up on its rope, six blades are screwed in, and the frame begins to saw.
    { sun: [82, 14, 104, 5], end: { at: [-12.4, 4.2], way: -1 }, rounds: [
      { say: "Поднимите бревно", do: [["hoist", { on: [-13.2, 4.9, N, 0.1], what: "log", at: [0.1, 1.25, 0.2], size: [2, 0.52], low: 0.95, far: 1.6, rope: 0.34, into: { item: "sawmill", child: -2, to: [-1.2, 0.64, 0] } }]] },
      { say: "Наденьте пилу", do: [["fit", { what: "blade", item: "sawmill", at: [0.3, 1.3, 0.72], size: [0.6, 0.6], fix: { by: "bolt", at: [[0.3, 1.3, 0.76]], say: "Затяните гайку" }, view: { far: 0.95 } }]] },
      { say: "Включите пилораму", do: [["lever", { on: [-10, 3.1, W], at: [0, 1.42], then: { machine: "sawmill", beat: "handsaw", lamps: [[-13.2, 5]], look: [-13.8, 0.9, 5.9], stay: 2.4 } }]] },
    ] },
  ],
  // ---------- the smeltery ----------
  smeltery: [
    // The furnace in its niche: bricks with mortar, a hood of copper, the iron door, the first fire.
    { sun: [82, 15, 104, 6], end: { at: [-11.9, -1.9], turn: 330 }, rounds: [
      { do: [["oven", { row: 3 }]] },
      { say: "Наденьте колпак", do: [["part", { item: "furnace", what: "hood", at: [0, 1.29, -0.12], on: "top", step: 1, far: 1.7, from: [0.12, -0.22, 0.66], look: 1.2, mid: 0.22 }]] },
      { say: "Навесьте дверцу", do: [["part", { item: "furnace", what: "ovendoor", at: [0.446, 0.34, 0.555], mid: 0.33, step: 2, far: 1, look: 0.64, bolts: [[0.39, 0.865, 0.6]], swing: -1.9 }]] },
      { say: "Разожгите огонь", do: [["kindle", { item: "furnace", at: [0, 0.53, 0.26], half: true }]] },
      { say: "Качните мехи", do: [["bellows", { item: "furnace", at: [-1.035, 0.695, 0] }]] },
    ] },
    // A wall of brick, the pipe on its chain, the sand for the moulds, and the great fire.
    { sun: [108, 13, 88, 6], end: { at: [-12, -2.2], turn: 340 }, rounds: [
      { do: [["series", { what: "brick", on: [-15.25, 0, N], grid: [6, 12, 0.26, 0.09], odd: true, at: [0, 0.3], done: 40, own: 2 }]] },
      { say: "Поднимите колпак", do: [["hoist", { on: [-14.5, -2.2, E, 0.1], what: "hood", wide: 0.884, at: [0, 1.95, 0], size: [1, 0.5], low: 1.5, span: 0.3, reel: 0.95, far: 1.5, rope: 0.62, chain: true, sound: "hand-sheet", into: { item: "furnace", to: [0, 1.84, -0.12], step: 1, oven: [1.7, 1.75, 1.35] } }]] },
      { say: "Поставьте форму", do: [["place", { item: "mould", from: [0.3, 0.7], high: 0.3, look2: 0.3 }]] },
      { say: "Разожгите печь", do: [["kindle", { item: "furnace", at: [0, 0.5, 0.3], eye: 1.25, big: 1.25, power: 18, far2: 9, late: true, hearth: [[1.7, 1.75, 1.35], 0.37, 0.42, 1.06] }]] },
    ] },
    // The ladle goes up on its chain, the crane is bolted, and the metal runs.
    { sun: [106, 12, 84, 5], end: { at: [-11.8, -2], turn: 340 }, rounds: [
      { say: "Поднимите ковш", do: [["hoist", { on: [-11.9, -1.95, E, 0.1], what: "ladle", at: [0, 1.62, 0], size: [0.6, 0.84], low: 1.25, span: 0.26, far: 1.5, rope: 0.5, chain: true, sound: "hand-tight", into: { item: "smeltery", child: -4, to: [-0.25, 1.42, -0.18] } }]] },
      { say: "Закрепите кран", do: [["fit", { what: "bracket", item: "smeltery", at: [-1.5, 1.5, -0.98], size: [0.3, 0.3], from: [0.1, -0.3, 0.4], fix: { by: "bolt", at: [[-1.57, 1.57, -0.95], [-1.43, 1.43, -0.95]] }, view: { far: 0.8 } }]] },
      { say: "Разожгите печь", do: [["kindle", { item: "smeltery", at: [0, 0.34, -1.4], side: 1.15, far: 1.25, eye: 1.5, big: 1.7, power: 20, far2: 10, dim: 0.62 }]] },
      { say: "Пустите металл", do: [["lever", { on: [-10, -0.28, W], at: [0, 1.42], then: { machine: "smeltery", sound: "smelt", look: [-13.2, 0.7, -2.4], stay: 2.4 } }]] },
    ] },
  ],
  // ---------- the store ----------
  store: [
    // A shelf on the wall of the hall, and the first jars on it.
    { sun: [-20, 18, -4, 8], end: { at: [-1.4, -8.6], turn: 200 }, rounds: [
      { say: "Приверните полку", do: [["series", { what: "shelfboard", on: [-3.12, -11, 0, 0.1], size: [1.2, 0.032], thick2: 0.26, places: [[0, 0.95, 0.15], [0, 1.32, 0.15], [0, 1.69, 0.15]], done: 0, own: 1, brackets: true, fix: { by: "screw", top: true, at: [[-0.43, 0], [0.43, 0]], say: "Закрутите шуруп" }, view: { eye: 1.62, far: 0.8 } }]] },
      { say: "Расставьте банки", do: [["series", { what: "jar", on: [-3.12, -11, 0, 0.1], size: [0.13, 0.18], places: [[-0.42, 1.056, 0.15], [-0.22, 1.056, 0.15], [-0.02, 1.056, 0.15], [0.2, 1.056, 0.15], [0.42, 1.056, 0.15], [-0.34, 1.426, 0.15], [-0.1, 1.426, 0.15], [0.16, 1.426, 0.15], [0.4, 1.426, 0.15], [-0.25, 1.796, 0.15], [0.05, 1.796, 0.15], [0.32, 1.796, 0.15]], own: 2, sec: 2.2, view: { eye: 1.5 } }]] },
    ] },
    // Boards under his feet, a rack, boxes on it, light.
    { sun: [96, 14, 80, 6], end: { at: [1.4, -13], way: 1 }, rounds: [
      { say: "Прибейте доску", do: [["series", { what: "plank", on: [1.3, -12.5, 0], tilt: -90, back: "joists", grid: [1, 9, 1.9, 0.19], at: [0, -0.7], done: 2, own: 2, fix: { by: "nail", at: [[0.28, 0]] } }]] },
      { say: "Поставьте стеллаж", do: [["place", { item: "box", from: [0.25, 0.8], high: 1.05 }]] },
      { say: "Уберите ящики", do: [["series", { what: "crate", on: [-1.6, -12.6, E], size: [0.42, 0.34], places: [[-0.5, 0.17, 0.26], [0, 0.17, 0.26], [0.5, 0.17, 0.26], [-0.26, 0.51, 0.26], [0.24, 0.51, 0.26], [0, 0.85, 0.26]], done: 1, own: 2, view: { look: [0, 0.5], eye: 1.5, far: 1.1 } }]] },
      { say: "Зажгите лампу", do: [["cord", { lamp: [1.6, -13], turn: 0 }]] },
    ] },
    // The great beam of the barn, the bolts of its gate, sacks and boxes up to the roof.
    { sun: [92, 15, 74, 6], end: { at: [0.5, -14.2], way: 1 }, rounds: [
      { say: "Поднимите балку", do: [["hoist", { on: [1.2, -13.6, 0, 0.1], at: [0, 2.5, 0], size: [3.4, 0.22], hex: 0x9a6a42, low: 1.9, rope: 0.3, reel: 0.9, fix: { by: "nail", at: [[0.3, 2.42, 0.12]], say: "Закрепите балку", view: { eye: 1.95, far: 0.8 } } }]] },
      { say: "Навесьте засов", do: [["fit", { what: "beam", on: [5, -12.3, W], at: [0, 1.2, 0.08], size: [1.1, 0.11], hex: 0xc89a68, hold: "under", fix: { by: "bolt", at: [[-0.34, 1.2, 0.14], [0.34, 1.2, 0.14]] } }]] },
      { say: "Сложите ящики", do: [["series", { what: "crate", on: [-1.4, -12, 0, 0.1], size: [0.5, 0.4], thick2: 0.4, places: [[-0.6, 0.2, 0], [0, 0.2, 0], [0.6, 0.2, 0], [-0.3, 0.6, 0], [0.3, 0.6, 0], [0, 1.0, 0]], done: 2, own: 2, view: { look: [0, 0.55], eye: 1.55, far: 1.25 } }]] },
      { say: "Зажгите свет", do: [["cord", { lamp: [0.5, -13], turn: 0, also: [[0.5, -15.8]] }]] },
    ] },
    // A second tier on steel, up the ladder, and lamps under the ridge.
    { sun: [90, 16, 72, 6], end: { at: [0.5, -14.2], way: -1 }, rounds: [
      { say: "Закрепите стойку", do: [["fit", { what: "beam", on: [5, -12.4, W], at: [0, 1.3, 0.07], size: [0.14, 1.9], thick2: 0.12, hex: 0x4f7a86, from: [0.1, -0.12, 0.4], sound: "hand-tight", fix: { by: "bolt", at: [[0, 1.62, 0.14], [0, 1.12, 0.14]] }, more: [[-0.9, 1.3, 0.07], [0.9, 1.3, 0.07]] }]] },
      { say: "Поднимитесь выше", do: [["climb", { on: [2.6, -17.3, 0, 0.1], high: 1.3 }]] },
      { say: "Уложите настил", do: [["series", { what: "plank", on: [2.6, -16.7, 0, 1.32], tilt: -90, ground: 1.4, back: "joists", grid: [1, 8, 1.8, 0.19], at: [0, -0.5], done: 2, own: 2, fix: { by: "nail", at: [[0.28, 0]] } }]] },
      { say: "Зажгите свет", do: [["lever", { on: [-4, -13, E], at: [0, 1.42], then: { lamps: [[0.5, -13], [0.5, -15.8]], look: [0.6, 2, -14.5], stay: 1.4 } }]] },
    ] },
  ],
  // ---------- the garage ----------
  garage: [
    // Sheets of iron with screws in them, the bench of the mechanic, a wheel on the wall, a lantern.
    { sun: [34, 20, 12, 8], roof: 0, end: { at: [13.8, -1.4], way: 1 }, rounds: [
      { say: "Приложите лист", do: [["series", { what: "sheet", on: [13.6, -4.5, 0, 0.06], thick: 0.06, size: [0.7, 1.7], places: [[-0.72, 1.0], [0, 1.0], [0.72, 1.0], [1.44, 1.0], [-1.44, 1.0]], done: 1, own: 1, fix: { by: "screw", at: [[-0.25, 0.42], [0.25, 0.42]], say: "Закрутите шуруп" }, from: [0.05, -0.1, 0.4], view: { eye: 1.6, far: 0.9 } }]] },
      { say: "Поставьте верстак", do: [["place", { item: "carbench", from: [0.3, 0.8] }]] },
      { say: "Повесьте колесо", do: [["fit", { what: "wheel", on: [11.16, -1.4, E, 0.06], thick: 0.06, at: [0, 1.4, 0.1], size: [0.56, 0.56], then: { swing: 0.2 } }]] },
      { say: "Повесьте фонарь", do: [["fit", { what: "lantern", on: [15.6, -4.44, 0, 0.06], thick: 0.06, at: [0, 1.9, 0.12], hold: "one", glow: { power: 13, far: 8 }, then: { swing: 0.3 } }]] },
    ] },
    // The leaf of the great gate, tools on their board, the red chest, and light over the pit.
    { sun: [12, 15, -8, 6], end: { at: [14.4, -0.4], way: 1 }, rounds: [
      { say: "Навесьте ворота", do: [["fit", { what: "gateleaf", on: [12.4, 4, N], at: [0.1, 1.2, 0.1], size: [1.1, 2.1], from: [0.15, -0.02, 0.45], heavy: 1, sound: "hand-heavy", fix: { by: "bolt", at: [[-0.36, 1.72, 0.16], [-0.36, 0.86, 0.16]] }, view: { far: 1.15 } }]] },
      { say: "Развесьте ключи", do: [["hooks", { on: [18, 2.6, W], list: ["wrench", "hammer", "saw", "wrench"], own: 2, tools: true, w: 1.4 }]] },
      { say: "Поставьте ящик", do: [["place", { item: "toolchest", from: [0.3, 0.8] }]] },
      { say: "Включите свет", do: [["lever", { on: [11, -3, E], at: [0, 1.42], then: { lamps: [[14.8, -0.8], [14.8, 2.6], [13, -4.7]], sound: "hand-hum", look: [15, 1.6, -0.2], stay: 1.5 } }]] },
    ] },
    // Two blue posts that carry a car, a stripe of fresh paint, the bolt of the sign that begins to glow.
    { sun: [14, 14, -10, 5], end: { at: [14.6, -1.2], way: -1 }, rounds: [
      { say: "Закрепите стойку", do: [["fit", { what: "beam", on: [14.8, 0.4, 0, 0.1], thick: 0, at: [-1.42, 1.25, 0.24], size: [0.24, 1.7], thick2: 0.1, hex: 0x3f86c0, from: [0.1, -0.12, 0.42], sound: "hand-tight", heavy: 1, fix: { by: "bolt", at: [[-1.42, 1.62, 0.3], [-1.42, 1.02, 0.3]] }, view: { far: 0.95 } }]] },
      { say: "Покрасьте полосу", do: [["paint", { on: [16.6, -3.4, 0], at: [-0.35, 1.3], size: [1.5, 0.7], color: "#e0702c", wet: 0xe0702c }]] },
      { say: "Поставьте мотор", do: [["place", { item: "engine", from: [0.3, 0.7], half: 0.26, high: 0.62 }]] },
      { say: "Включите всё", do: [["lever", { on: [11, -3, E], at: [0, 1.42], then: { lamps: [[14.8, -0.8], [14.8, 2.6], [13, -4.7]], sound: "hand-hum", look: [15, 1.7, -1], stay: 1.6 } }]] },
    ] },
  ],
  // ---------- the kitchen ----------
  kitchen: [
    // Tiles over the stove, the board with the sink, pots on their hooks, herbs, light.
    { sun: [-12, 14, 8, 6], end: { at: [7.4, -6.6], way: 1 }, rounds: [
      { do: [["series", { what: "tile", on: [5, -6.4, E], grid: [9, 7, 0.16, 0.16], at: [0, 0.98], done: 22, own: 3, sec: 3 }]] },
      { say: "Поставьте тумбу", do: [["place", { item: "counter", from: [0.3, 0.8] }]] },
      { say: "Повесьте кастрюли", do: [["series", { what: "pot", on: [11, -5.3, W], size: [0.24, 0.2], places: [[-0.6, 1.56, 0.16], [-0.24, 1.56, 0.16], [0.12, 1.56, 0.16], [0.48, 1.56, 0.16]], own: 2, sec: 1.6, rail: 1.84 }]] },
      { say: "Зажгите лампу", do: [["cord", { lamp: [7.6, -6], turn: 0 }]] },
    ] },
    // A string of lights over the terrace, the long table, and the fire under the great pot.
    { sun: [-40, 18, -18, 5], end: { at: [7.9, -0.6], way: -1 }, rounds: [
      { say: "Поставьте буфет", do: [["place", { item: "fridge", from: [0.3, 0.8], high: 1.1 }]] },
      { say: "Поднимите котёл", do: [["hoist", { on: [7.6, -1.9, 0, 0.1], item: "pot", at: [0, 0.02, 0], size: [1, 1], low: 0.55, span: 0.3, reel: 2.4, far: 2.2, rope: 0.42, chain: true, sound: "hand-tight" }]] },
      { say: "Протяните гирлянду", do: [["cable", { on: [8, 0.02, N, 0.1], path: [[-1, 2, 0.05], [-0.5, 1.86, 0.05], [0, 2, 0.05], [0.5, 1.86, 0.05], [1, 2, 0.05]], bulbs: true, hex: 0x2a2624, r: 0.007, sound: "hand-none", view: { eye: 1.65, far: 0.95 } }]] },
      { say: "Разведите огонь", do: [["kindle", { item: "pot", at: [-2.05, 0.3, 0], eye: 1.35, big: 1.1, power: 16 }]] },
    ] },
  ],
  // ---------- behind the kitchen ----------
  farm: [
    // The first bed: dug, sown, watered, and the weeks fly.
    { sun: [-46, 26, -20, 9], end: { at: [9.6, -13.2], turn: 300 }, rounds: [
      { do: [["bed", { field: 0 }]] },
    ] },
    // A fence with wire, the house of the hens, and grain: they come at once.
    { sun: [-50, 24, -22, 8], end: { at: [14.6, -10.8], turn: 300 }, rounds: [
      { say: "Вбейте колышек", do: [["series", { what: "pale", on: [14.2, -10.4, 0, 0], thick: 0, size: [0.09, 1.1], places: [[-1.2, 0.52], [-0.6, 0.52], [0, 0.62], [0.6, 0.62], [1.2, 0.62], [1.8, 0.62]], done: 2, own: 2, fix: { by: "knock", at: [[0, 0]], top: true, tool: "mallet", sink: 0.1, sound: "hand-post", blows: 2 }, back: null, view: { eye: 1.6, far: 0.9 } }]] },
      { say: "Натяните проволоку", do: [["cable", { on: [14.2, -10.33, 0, 0], path: [[-1.2, 0.8, 0.02], [-0.6, 0.82, 0.02], [0, 0.8, 0.02], [0.6, 0.82, 0.02], [1.2, 0.8, 0.02]], hex: 0x9aa6ac, r: 0.005, view: { eye: 1.55, far: 0.95 } }]] },
      { say: "Поставьте курятник", do: [["place", { item: "coop", from: [0.3, 0.8], high: 0.9, far: 1.2 }]] },
      { say: "Насыпьте зерна", do: [["feed", { on: [16.6, -7.3, 0, 0] }]] },
    ] },
    // Glass for the greenhouse, wiped until the sky is in it, a heater, and light for the winter.
    { sun: [-30, 20, -8, 6], end: { at: [9.9, -13.4], turn: 330 }, rounds: [
      { say: "Вставьте стекло", do: [["pane", { on: [8.2, -12.25, 0, 0], thick: 0.09, size: [1.05, 1.25], at: [0, 1.15, 0.03], hex: 0xe8ece4, view: { eye: 1.6 } }]] },
      { say: "Подключите трубу", do: [["fit", { what: "duct", on: [6.35, -14.6, E, 0], thick: 0.12, at: [0, 0.5, 0.12, 0, E], size: [0.16, 0.9], fix: { by: "bolt", at: [[-0.36, 0.5, 0.21], [0.36, 0.5, 0.21]] }, more: [[-0.92, 0.5, 0.12, 0, E], [0.92, 0.5, 0.12, 0, E]], view: { eye: 1.2, far: 0.8 } }]] },
      { say: "Включите свет", do: [["lever", { on: [6.35, -15.8, E, 0], thick: 0.12, at: [0, 1.35], then: { lamps: [[8.3, -15.4], [11.5, -15.4]], sound: "hand-hum", look: [9.8, 0.8, -15.2], stay: 1.6 } }]] },
    ] },
  ],
  // ---------- the fence ----------
  fence: [
    // Pales with the sledge hammer, a rail across them, a lantern.
    { sun: [-34, 20, -14, 7], room: { clear: [[-5, 0.02, 17.6, -0.75, 3, 18.5]] }, end: { at: [-2.6, 20], turn: 300 }, rounds: [
      { say: "Вбейте кол", do: [["series", { what: "pale", on: [-2.8, 18, 0, 0], thick: 0, size: [0.27, 2], places: Array.from({ length: 12 }, (_, i) => [-1.75 + i * 0.29, i < 3 ? 0.86 : 1.02 + (i % 3) * 0.02]), done: 3, own: 2, fix: { by: "knock", at: [[0, 0]], top: true, tool: "sledge", both: true, sink: 0.16, sound: "hand-post", blows: 3, force: 1.4, back: 0.16, swing: 1.05 }, from: [0.1, -0.14, 0.5], view: { eye: 1.75, far: 1.12 } }]] },
      { say: "Прибейте перекладину", do: [["fit", { what: "plank", on: [-2.8, 18.14, 0, 0], thick: 0, at: [0, 1.15, 0.03], size: [2.4, 0.14], hold: "under", grip: 0.8, sound: "hand-board", fix: { by: "nail", at: [[-0.32, 1.15, 0.05], [0.32, 1.15, 0.05]] } }]] },
      { say: "Повесьте фонарь", do: [["fit", { what: "lantern", on: [-0.5, 18.2, 0, 0], thick: 0, at: [-0.05, 1.62, 0.14], hold: "one", glow: { power: 12, far: 7 }, then: { swing: 0.3 } }]] },
    ] },
    // A post of brick, bars of steel between them, a stone cap and a lamp.
    { sun: [-36, 18, -12, 6], room: { clear: [[-5, 0.02, 17.6, -0.75, 3, 18.5]] }, end: { at: [-2.6, 20], turn: 300 }, rounds: [
      { do: [["series", { what: "brick", on: [-2.8, 18, 0, 0], thick: 0.02, grid: [2, 16, 0.24, 0.1], odd: true, at: [0, 0.08], thick2: 0.4, out: 0, d: 0.4, done: 24, own: 2, back: null, view: { eye: 1.6, far: 0.85 } }]] },
      { say: "Вставьте прутья", do: [["series", { what: "bar", on: [-1.55, 18, 0, 0], thick: 0, size: [0.045, 1.5], places: Array.from({ length: 9 }, (_, i) => [-0.92 + i * 0.23, 1.0]), done: 2, own: 2, rails: true, view: { eye: 1.6, far: 0.95 } }]] },
      { say: "Поставьте фонарь", do: [["fit", { what: "streetlamp", on: [-2.8, 18, 0, 0], thick: 0, at: [0, 1.96, 0], hop: "up", from: [0.1, -0.25, 0.5], glow: { power: 13, far: 8 }, fix: { by: "bolt", at: [[0, 1.79, 0.1]] }, view: { eye: 1.75, far: 0.9 } }]] },
    ] },
    // Stone upon stone, the lantern on the wall, and his flag on the tower.
    { sun: [-38, 17, -14, 5], room: { clear: [[-5, 0.02, 17.4, -0.75, 3, 18.6]] }, end: { at: [-2.6, 20.2], turn: 300 }, rounds: [
      { do: [["series", { what: "stone", on: [-2.8, 18, 0, 0], thick: 0.1, grid: [6, 7, 0.44, 0.26], odd: true, at: [0, 0.14], thick2: 0.34, done: 20, own: 2, back: null, view: { eye: 1.6, far: 0.95 } }]] },
      { say: "Поставьте фонарь", do: [["fit", { what: "streetlamp", on: [-0.5, 18, 0, 0], thick: 0, at: [0, 2.64, 0], hop: "up", from: [0.1, -0.4, 0.5], glow: { power: 14, far: 8 }, view: { eye: 2, far: 0.95 } }]] },
      { say: "Поднимите флаг", do: [["flag", { on: [9.3, 17.7, 0, 1.2], high: 2.7, ground: 0 }]] },
    ] },
  ],
  // ---------- on the roof ----------
  mast: [
    // Up the ladder, the horn, its bolts, the cable, and it howls once over the wood.
    { sun: [-70, 18, -48, 6], end: { at: [3.2, -6.1, 0], roof: true, turn: 340 }, rounds: [
      { say: "Поднимитесь на крышу", do: [["climb", { roof: true, high: 2.2 }]] },
      { say: "Поставьте рупор", do: [["fit", { roof: [3.2, -7.5], what: "horn", at: [0, 0.82, 0.1], size: [0.5, 0.5], sound: "hand-sheet", fix: { by: "bolt", at: [[-0.07, 0.9, 0.0], [0.07, 0.74, 0.0]] } }]] },
      { say: "Подключите провод", do: [["cable", { roof: [3.2, -7.5], path: [[0.05, 0.6, 0.06], [0.1, 0.3, 0.1], [-0.1, 0.05, 0.2], [-0.5, 0.06, 0.28], [-0.9, 0.12, 0.22]] }]] },
      { say: "Дайте сигнал", do: [["lever", { roof: [2.3, -7.5], at: [0, 0.55], then: { sound: "alarm", stay: 2.2, late: 0.1 } }]] },
    ] },
    // Piece by piece the mast grows into the sky, the dish looks to the south, and somebody answers.
    { sun: [-64, 17, -44, 5], end: { at: [1.6, -6.1, 0], roof: true, turn: 340 }, rounds: [
      { say: "Поставьте секцию", do: [["series", { roof: [1.6, -7.5], what: "antenna", size: [0.4, 1.5], places: [[0, 0.72, 0], [0, 2.22, 0], [0, 3.72, 0]], back: null, done: 0, own: 1, fix: { by: "bolt", at: [[-0.12, -0.5], [0.12, -0.5]] }, from: [0.1, -0.05, 0.6], view: { eye: 1.5, far: 1.2 }, wide: { eye: 1.5, far: 2 }, sec: 2.2 }]] },
      { say: "Закрепите тарелку", do: [["fit", { roof: [1.6, -7.5], what: "dish", at: [0.05, 1.15, 0.24], size: [0.8, 0.8], sound: "hand-sheet", fix: { by: "bolt", at: [[0.05, 1.15, 0.3]] } }]] },
      { say: "Протяните провод", do: [["cable", { roof: [1.6, -7.5], path: [[0.05, 0.9, 0.18], [0.12, 0.5, 0.2], [0.0, 0.1, 0.24], [0.45, 0.06, 0.3], [0.9, 0.1, 0.24]] }]] },
      { say: "Включите станцию", do: [["lever", { roof: [2.5, -7.5], at: [0, 0.55], then: { sound: "desk-beep", stay: 1.8 } }]] },
    ] },
  ],
  // ---------- the mine ----------
  mine: [
    // Props under the beam, a rail with its spikes, a lamp over the shaft, and the wheel turns.
    { sun: [72, 20, 96, 7], end: { at: [-13, 13.4], turn: 330 }, rounds: [
      { say: "Поставьте крепь", do: [["fit", { what: "beam", on: [-15.4, 13.4, E, 0], thick: 0, at: [0.95, 0.95, 0.1], size: [0.17, 1.9], hex: 0xc89a68, thick2: 0.17, from: [0.12, -0.06, 0.45], heavy: 1, sound: "hand-heavy", fix: { by: "knock", at: [[0.95, 1.7, 0.19]], tool: "sledge", both: true, sound: "hand-post", force: 1.3, blows: 3, say: "Забейте крепь" }, view: { far: 1.1 } }]] },
      { say: "Уложите шпалу", do: [["series", { what: "sleeper", on: [-13.2, 13.4, E, 0], tilt: -90, size: [0.95, 0.15], places: [[0, 0.55], [0, 0.2], [0, -0.15], [0, -0.5]], back: null, done: 1, own: 1, fix: { by: "nail", at: [[0.3, 0]], say: "Забейте костыль" }, view: { eye: 1.35, far: 0.7 } }]] },
      { say: "Повесьте лампу", do: [["fit", { what: "lantern", on: [-15.4, 13.4, E, 0], thick: 0, at: [-0.72, 1.6, 0.3], hold: "one", glow: { power: 14, far: 8 }, then: { swing: 0.3 } }]] },
      { say: "Запустите подъёмник", do: [["lever", { on: [-15.4, 13.4, E, 0], thick: 0, at: [1.1, 1.25, 0.2], then: { sound: "winch", stay: 1.8, look: [-15.6, 1.7, 13.4] } }]] },
    ] },
  ],
};
void W;
