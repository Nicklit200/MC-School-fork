// The clothes of his five sets at the table: see kits.js. Nothing is drawn here. What he sews is the very thing he will wear: its pieces are
// taken from his own model (people3d.js) by their names, laid flat on the cloth, and each of them lies folded small beside it until it is its
// turn: then it springs open where it belongs. Here stands which pieces make a part, how the thing lies, and what his hand does to it.
import { sewn } from "../people3d.js";
import "../loomsound.js";

const { abs, cos, exp, max, min, sin, PI: P } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, u) => a + (b - a) * u, soft = (u) => u * u * (3 - 2 * u);

// ---------- how a thing lies ----------
// From a place on him, [to his left, up, forward], to one on the paper, [away from the eye, along, down]. Flat: pressed down by the table.
// front: on its back, back: on its face, along: trousers with the waist to the left, pair: two shoes on their sides, head: a little turned.
const YAW = -0.42, TIP = 0.24, turned = ([x, y, z]) => { const a = x * cos(YAW) + z * sin(YAW), c = z * cos(YAW) - x * sin(YAW); return [a, y * cos(TIP) - c * sin(TIP), c * cos(TIP) + y * sin(TIP)]; };
const LIES = {
  front: { arms: 0.34, at: ([x, y, z], f = 0.42) => [-z * f, x, 1.17 - y] },
  back: { arms: 0.34, at: ([x, y, z], f = 0.42) => [z * f, -x, 1.17 - y] },
  along: { at: ([x, y, z], f = 0.45) => [-z * f, 0.54 - y, -x] },
  pair: { at: ([x, y, z], f = 0.8, h = 0.16) => (x > 0 ? [-(x - 0.095) * f, -z - 0.175, h - y] : [(x + 0.095) * f, z + 0.175, h - y]) },
  head: { at: (p, f = 0.7) => { const [a, b, c] = turned([p[0], p[1] - 1.655, p[2]]); return [-c * f, a, -b]; } },
};

// ---------- where the folded parts wait ----------
// Around the middle of the picture, in points: [across, down, how wide and how high it may be at most]. The page lies at the upper left, the cross
// at the upper right.
const SPOTS = [[-243, -8, 128, 104], [-243, 114, 128, 112], [229, -106, 98, 88], [244, 2, 126, 104], [244, 116, 126, 108], [-76, 154, 112, 52], [76, 154, 112, 52]];
// What stands high over the table looks larger than it is, and two thin strips want to lie close together: fold says how much smaller still they lie.
// For so many parts these of them.
const TAKEN = { 1: [3], 2: [0, 3], 3: [0, 3, 1], 4: [0, 3, 1, 4], 5: [0, 3, 1, 4, 2], 6: [0, 3, 1, 4, 2, 5], 7: [0, 3, 1, 4, 2, 5, 6] };
const LEAN = [3, -4, -3, 4, 2, -2, 3];

// ---------- one part ----------
// Where his pictures are not there a board of the same size lies on the table. size: [along from, to, down from, to] of a part.
const kept = new Map();
function piece(k, q, i) {
  const key = k + "/" + i, old = kept.get(key);
  if (old) return old;
  const how = LIES[q.lies], [, , want] = q.parts[i], l = sewn(k, { keep: (id) => want.test(id), arms: how.arms });
  if (!l?.pos.length) return null;
  const pos = [], nor = [], box = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (let v = 0; v < l.pos.length; v += 3) {
    const a = l.pos.slice(v, v + 3), b = how.at(a), c = how.at(a.map((w, j) => w + l.nor[v + j] * 0.01)), n = [0, 1, 2].map((j) => c[j] - b[j]), d = Math.hypot(...n) || 1;
    pos.push(...b); nor.push(...n.map((w) => w / d));
    for (let j = 0; j < 3; j++) { box[j * 2] = min(box[j * 2], b[j]); box[j * 2 + 1] = max(box[j * 2 + 1], b[j]); }
  }
  const o = { pos, nor, at: l.at, box };
  kept.set(key, o);
  return o;
}
// Once his pictures are others everything is cut anew.
export const forget = () => kept.clear();
// How large each of them is: for the tests, and for the sizes written down below.
export const boxOf = (k, i) => piece(k, OUTFITS[k], i)?.box;

// It springs open: beyond its size and back.
const spring = (u) => (u >= 1 ? 1 : 1 - exp(-u * 6) * cos(u * 13) * (1 - u));
function make(k, q) {
  const many = q.parts.length, spots = TAKEN[many];
  return {
    where: "bench", scale: q.scale, at: q.at || [0, 0], show: q.show || "sway", left: q.left,
    parts: q.parts.map(([id, name, , sound, size, then], i) => {
      const [x, y, w, h] = SPOTS[spots[i]], wide = size[1] - size[0], high = size[3] - size[2], u = min(1, w / (wide * q.scale), h / (high * q.scale)) * (q.fold?.[id] || 1), mid = [(size[0] + size[1]) / 2, (size[2] + size[3]) / 2];
      return {
        id, name, at: [x, y, LEAN[i]], from: [0, i % 2 ? -0.07 : 0.07], sound, ...(then ? { then } : {}),
        draw(o) {
          const g = piece(k, q, i), c = g ? [(g.box[2] + g.box[3]) / 2, (g.box[4] + g.box[5]) / 2, (g.box[0] + g.box[1]) / 2] : [...mid, -0.02 * (i + 1)], full = o.own("+all", c), small = o.own("_small", c);
          if (g) { full.garb(g.pos, g.nor, g.at); small.garb(g.pos.map((v, j) => c[(j + 2) % 3] + (v - c[(j + 2) % 3]) * u), g.nor, g.at); return; }
          const board = (t, s) => t.slab("plain", [0x6a6f50, 0x7d8b93, 0x8a5e3c, 0x5b97c2, 0xb79f5e, 0x62565a, 0x9aa7ae][i], [[-wide, -high], [wide, -high], [wide, high], [-wide, high]].map(([a, b]) => [c[0] + (a * s) / 2, c[1] + (b * s) / 2]), 0.016, { x: c[2] });
          board(full, 1); board(small, u);
        },
        act: { sec: 0.34, show(v, c) { const g = c.own("+all"); if (g) g.scale.setScalar(mix(u, 1, spring(v))); } },
      };
    }),
    last: q.last,
  };
}

// ---------- what his hand does ----------
// A curve on the paper from place to place, smoothly.
const curve = (pts, n = 5) => pts.slice(0, -1).flatMap((p, i) => { const a = pts[max(0, i - 1)], c = pts[i + 1], d = pts[min(pts.length - 1, i + 2)]; return Array.from({ length: n }, (_, j) => { const t = j / n, f = (v) => 0.5 * (2 * p[v] + (c[v] - a[v]) * t + (2 * a[v] - 5 * p[v] + 4 * c[v] - d[v]) * t * t + (3 * p[v] - a[v] - 3 * c[v] + d[v]) * t ** 3); return [f(0), f(1)]; }); }).concat([pts.at(-1)]);
// All that lies there gives way where he strikes and where he pulls.
const thump = (c, u, n = 1) => { if (c.live && u >= 1) { c.quake(0.5 * n); c.hop?.(0.5 * n); } };
// Something begins to glow, brighter and brighter, and breathes a little.
const lit = (c, names, hex, u) => { for (const [name, a, b, wide] of names) c.fire(name, a, b, wide, u * (0.85 + 0.15 * sin(u * 30)), hex); };

// lies: how it lies there, parts: [name for the rules, name for him, which pieces of his model, what it sounds like, its size, what he does to it
// then]. Sizes in metres on the paper.
export const OUTFITS = {
  // ---------------------------------------------------------------- ordinary
  jacket: {
    lies: "front", scale: 392, at: [0, -2], left: "cloth",
    parts: [
      ["body", "Полы", /^jacket-(body|zip|hip|chest|strap)/, "cloth", [-0.207, 0.207, -0.333, 0.34]], ["sleeves", "Рукава", /^jacket-sleeve/, "cloth", [-0.427, 0.427, -0.298, 0.336]], ["ruff", "Воротник", /^jacket-ruff/, "cloth", [-0.13, 0.13, -0.4, -0.288]],
    ],
    last: { do: "sew", text: "Пришейте воротник", on: "ruff", path: curve([[-0.125, -0.3], [-0.07, -0.276], [0, -0.262], [0.07, -0.276], [0.125, -0.3]]), n: 9 },
  },
  jeans: {
    lies: "along", scale: 356, left: "cloth",
    parts: [
      ["legs", "Штанины", /^jeans-legs/, "cloth", [-0.276, 0.456, -0.187, 0.187]], ["seat", "Верх", /^jeans-(seat|back)/, "cloth", [-0.463, -0.276, -0.185, 0.185]], ["belt", "Пояс", /^jeans-(belt|buckle)/, "leather", [-0.454, -0.412, -0.168, 0.168]],
    ],
    last: { do: "hit", text: "Забейте заклёпки", on: "seat", at: [[-0.39, 0.11], [-0.33, 0.145], [-0.39, -0.11]], show: (u, c) => thump(c, u) },
  },
  boots: {
    lies: "pair", scale: 420, at: [0, 0], left: "hide",
    parts: [
      ["upper", "Верх", /^boots-(upper|sock)/, "leather", [-0.379, 0.379, -0.053, 0.134]], ["sole", "Подошвы", /^boots-sole/, "leather", [-0.387, 0.387, 0.129, 0.16]], ["laces", "Шнурки", /^boots-lace/, "rope", [-0.304, 0.304, 0.003, 0.073]],
    ],
    last: { do: "hold", text: "Прижмите подошву", on: "sole", at: [-0.235, 0.12], sec: 0.8, show(u, c) { c.slide(c.own("+all"), 0, 0.022 * (1 - soft(u))); thump(c, u); } },
  },
  // ---------------------------------------------------------------- the scout
  hood: {
    lies: "head", scale: 560, left: "fiber",
    parts: [
      ["cloth", "Капюшон", /^hood-cloth/, "cloth", [-0.134, 0.136, -0.186, 0.204]], ["net", "Сетка", /^hood-net/, "cloth", [-0.095, 0.072, 0.018, 0.2], { do: "sew", text: "Пришейте сетку", path: curve([[-0.088, 0.04], [-0.055, 0.03], [-0.01, 0.036], [0.05, 0.056]]), n: 7, hex: 0x8a9a4e }], ["leaves", "Листья", /^hood-leaves/, "cloth", [-0.185, 0.182, -0.175, 0.014]],
    ],
    last: { do: "rub", text: "Расправьте листья", tool: "hand", path: [[-0.13, -0.1], [0.13, -0.1]], times: 2, show(u, c) { const g = c.own("+all"); if (g) g.scale.setScalar(mix(0.88, 1, soft(u)) + (c.live ? 0.02 * sin(u * 40) * (1 - u) : 0)); } },
  },
  cloak: {
    lies: "front", scale: 382, at: [0, 6], left: "fiber",
    parts: [
      ["shirt", "Рубаха", /^cloak-(shirt|sleeve|belt|toggle)/, "cloth", [-0.419, 0.419, -0.338, 0.328]], ["fall", "Плащ", /^cloak-fall/, "cloth", [-0.234, 0.234, -0.28, 0.485]],
      ["mantle", "Накидка", /^cloak-(mantle|under|cowl|clasp)/, "cloth", [-0.33, 0.33, -0.358, -0.01], { do: "cut", text: "Нарежьте край", tool: "scissors", path: curve([[-0.27, -0.12], [-0.15, -0.085], [0, -0.06], [0.15, -0.085], [0.27, -0.12]]) }], ["leaves", "Листья", /^cloak-leaves/, "cloth", [-0.354, 0.354, -0.236, 0.48]],
    ],
    last: { do: "sew", text: "Пришейте листья", on: "leaves", path: curve([[-0.27, -0.2], [-0.14, -0.17], [0, -0.155], [0.14, -0.17], [0.27, -0.2]]), n: 11, hex: 0xb79f5e },
  },
  softpants: {
    lies: "along", scale: 356, left: "cloth",
    parts: [
      ["legs", "Штанины", /^softpants-(legs|seat|hem)/, "cloth", [-0.463, 0.45, -0.191, 0.191]], ["patches", "Заплаты", /^softpants-(knee|seatpatch|pouch|flap)/, "leather", [-0.409, 0.117, -0.204, 0.204], { do: "sew", text: "Пришейте заплаты", path: [[-0.01, 0.045], [-0.01, 0.148], [0.12, 0.148], [0.12, 0.045]], n: 11, hex: 0xd0a878 }], ["cord", "Верёвка", /^softpants-(cord|belt)/, "rope", [-0.452, -0.106, -0.19, 0.169]],
    ],
    last: { do: "wind", text: "Обмотайте бедро", what: "rope", on: "cord", path: [[-0.16, -0.1], [-0.11, -0.1]], r: [0.1, 0.05], turns: 2, thick: 0.013 },
  },
  wraps: {
    lies: "pair", scale: 404, at: [0, 0], left: "cloth",
    parts: [
      ["upper", "Ботинки", /^wraps-upper/, "leather", [-0.378, 0.378, -0.148, 0.14], { do: "wind", text: "Обмотайте голень", what: "tape", path: [[-0.18, 0.0], [-0.18, -0.12]], r: [0.066, 0.05], turns: 2, hex: 0xbcaa7c, show() {} }], ["sole", "Подошвы", /^wraps-sole/, "leather", [-0.385, 0.385, 0.135, 0.16]], ["bands", "Ленты", /^wraps-(over|knot)/, "cloth", [-0.336, 0.336, -0.131, 0.084]],
    ],
    last: { do: "pull", text: "Затяните узел", tool: "hand", on: "bands", from: [0.17, -0.13], to: [0.06, -0.06], show: (u, c) => thump(c, u) },
  },
  // ---------------------------------------------------------------- the rider
  goggles: {
    lies: "head", scale: 600, at: [0, -6], left: "cloth", fold: { scarf: 0.76 },
    parts: [
      ["scarf", "Шарф", /^goggles-(scarf|ends)/, "cloth", [-0.135, 0.14, 0.02, 0.232]], ["band", "Ремешок", /^goggles-(band|clasp)/, "leather", [-0.113, 0.129, -0.081, 0.031]], ["frame", "Оправа", /^goggles-(frame|bridge)/, "steel", [-0.123, 0.04, -0.035, 0.057]],
      ["glass", "Стёкла", /^goggles-glass/, "steel", [-0.114, 0.022, -0.018, 0.048], { do: "rub", text: "Протрите стёкла", tool: "rag", path: [[-0.105, 0.015], [0.015, 0.02]], times: 2, show(u, c) { if (c.live && c.tool && u > 0.4) c.sparks(...c.tool, 1, 0xfff0c0); } }],
    ],
    last: { do: "pull", text: "Затяните узел", tool: "hand", on: "scarf", from: [0.0, 0.1], to: [-0.11, 0.17], show: (u, c) => thump(c, u) },
  },
  leather: {
    lies: "back", scale: 392, at: [0, -2], left: "hide", fold: { collar: 0.82 },
    parts: [
      ["body", "Полы", /^leather-(body|zip|pocket|belt|buckle)/, "leather", [-0.211, 0.211, -0.335, 0.22]], ["sleeves", "Рукава", /^leather-sleeve/, "leather", [-0.427, 0.427, -0.309, 0.337]], ["collar", "Воротник", /^leather-collar/, "leather", [-0.152, 0.152, -0.382, -0.092]], ["pads", "Щитки", /^leather-plate/, "steel", [-0.372, 0.372, -0.327, 0.144]],
      ["patch", "Нашивка", /^leather-(disc|wolf|eye|rocker)/, "cloth", [-0.093, 0.093, -0.212, 0.028], { do: "sew", text: "Пришейте волка", path: Array.from({ length: 21 }, (_, i) => [0.092 * sin((i / 20) * 2 * P), -0.092 - 0.092 * cos((i / 20) * 2 * P)]), n: 16, hex: 0xe8dcc2 }],
    ],
    last: { do: "hit", text: "Защёлкните кнопки", tool: "hand", on: "pads", at: [[-0.25, -0.22], [0.25, -0.22]], sound: "desk-click", show: (u, c) => thump(c, u) },
  },
  chaps: {
    lies: "along", scale: 356, left: "hide", fold: { stripe: 0.78 },
    parts: [
      ["legs", "Штанины", /^chaps-(legs|seat|hem)/, "leather", [-0.463, 0.45, -0.188, 0.188]], ["knees", "Щитки", /^chaps-(plate-knee|rib)/, "leather", [-0.023, 0.123, -0.148, 0.148], { do: "hit", text: "Забейте заклёпки", at: [[-0.01, 0.1], [0.12, 0.1], [0.055, -0.1]] }], ["stripe", "Лампасы", /^chaps-stripe/, "cloth", [-0.236, 0.11, -0.192, 0.192]], ["belt", "Ремень", /^chaps-(belt|buckle|chain)/, "steel", [-0.452, -0.3, -0.199, 0.169]],
    ],
    last: { do: "pull", text: "Протяните цепь", tool: "hand", on: "belt", from: [-0.41, -0.1], to: [-0.3, -0.17], sound: "desk-chain", show: (u, c) => thump(c, u) },
  },
  highboots: {
    lies: "pair", scale: 372, at: [0, 14], left: "hide",
    parts: [
      ["upper", "Голенища", /^highboots-upper/, "leather", [-0.378, 0.378, -0.246, 0.126]], ["sole", "Подошвы", /^highboots-sole/, "leather", [-0.388, 0.388, 0.119, 0.16], { do: "hit", text: "Забейте гвозди", at: [[-0.33, 0.135], [-0.24, 0.135], [-0.13, 0.135]] }], ["belts", "Ремни", /^highboots-(belt|buckles)/, "leather", [-0.238, 0.238, -0.177, 0.009]], ["guards", "Щитки", /^highboots-plate/, "steel", [-0.258, 0.258, -0.172, -0.036]],
    ],
    last: { do: "hit", text: "Застегните пряжки", tool: "hand", on: "belts", at: [[-0.19, -0.16], [-0.19, -0.08], [-0.19, -0.01]], sound: "desk-click" },
  },
  // ---------------------------------------------------------------- the iron mask
  mask: {
    lies: "head", scale: 560, at: [0, -4], left: "bolts", show: "turn",
    parts: [
      ["plate", "Забрало", /^mask-(plate|fire\d|leather)$/, "steel", [-0.127, 0.132, -0.1, 0.22]], ["teeth", "Решётка", /^mask-(maw|teeth)/, "steel", [-0.112, -0.016, 0.077, 0.149]], ["brow", "Надбровье", /^mask-plate-brow/, "steel", [-0.131, 0.107, -0.107, 0.062], { do: "rub", text: "Зачистите швы", tool: "file", path: [[-0.11, -0.02], [0.08, -0.03]], times: 2, show(u, c) { if (c.live && c.tool) c.sparks(...c.tool, 2, 0xffc060); } }],
      ["dome", "Купол", /^mask-plate-(dome|nape)/, "steel", [-0.125, 0.13, -0.17, 0.098]], ["blade", "Гребень", /^mask-blade/, "steel", [-0.073, 0.077, -0.242, -0.059]], ["bolts", "Заклёпки", /^mask-bolts/, "steel", [-0.136, 0.083, -0.085, 0.165], { do: "hit", text: "Забейте заклёпки", at: [[-0.09, -0.06], [-0.02, -0.075], [0.06, -0.07]], show: (u, c) => { if (c.live) c.sparks(0.02, -0.08, 5, 0xffd890); } }],
    ],
    // Somebody looks out of it, before anybody has put it on.
    last: { do: "hold", text: "Загляните внутрь", tool: "hand", on: "plate", at: [-0.055, 0.03], sec: 1.1, rest: 0.5, show(u, c) { lit(c, [["left", 0.0, 0.034, 0.1], ["right", -0.106, 0.023, 0.1], ["maw", -0.067, 0.113, 0.11]], 0xff7a20, soft(u)); } },
  },
  platevest: {
    lies: "front", scale: 372, at: [0, 2], left: "bolts",
    parts: [
      ["quilt", "Стёганка", /^platevest-(cloth|sleeve|buckle|tongue|strap|plate-back|cog)/, "cloth", [-0.416, 0.416, -0.347, 0.4]], ["front", "Панцирь", /^platevest-(plate-front|collar|plate-skirt|plate-flank)/, "steel", [-0.222, 0.222, -0.39, 0.412], { do: "hit", text: "Забейте заклёпки", at: [[-0.12, -0.2], [0.12, -0.2], [0, 0.06]], show: (u, c) => { if (c.live) c.sparks(0, -0.1, 4, 0xffd890); } }],
      ["guards", "Наручи", /^platevest-(plate-bracer|thong)/, "steel", [-0.425, 0.425, 0.065, 0.278]], ["great", "Наплечник", /^platevest-(plate-low|plate-great|spikes|plate-guard)/, "steel", [0.116, 0.381, -0.416, -0.071]],
      ["sign", "Знак", /^platevest-plate-(sign|bolts)/, "steel", [-0.349, -0.135, -0.352, -0.092], { do: "turn", text: "Прикрутите знак", tool: "spanner", at: [-0.24, -0.22], r: 0.06, turns: 2, show: (u, c) => thump(c, u) }], ["chain", "Цепь", /^platevest-chain/, "steel", [-0.176, 0.116, -0.285, 0.168]],
    ],
    last: { do: "pull", text: "Натяните цепь", tool: "hand", on: "chain", from: [0.0, -0.08], to: [-0.15, 0.13], sound: "desk-chain", show: (u, c) => thump(c, u, 1.4) },
  },
  greaves: {
    lies: "along", scale: 356, left: "bolts",
    parts: [
      ["legs", "Штаны", /^greaves-(legs|seat|hem|belt|buckle)/, "cloth", [-0.463, 0.45, -0.191, 0.191]], ["thighs", "Пластины", /^greaves-plate-thigh/, "steel", [-0.272, -0.01, -0.211, 0.211], { do: "rub", text: "Сгладьте края", tool: "file", path: [[-0.24, 0.1], [-0.03, 0.1]], times: 2, show(u, c) { if (c.live && c.tool) c.sparks(...c.tool, 2, 0xffc060); } }], ["shins", "Голени", /^greaves-plate-shin/, "steel", [0.106, 0.412, -0.182, 0.182]],
      ["knees", "Колени", /^greaves-plate-(knee|spike)/, "steel", [-0.005, 0.143, -0.167, 0.167]], ["straps", "Ремни", /^greaves-(strap|thong)/, "leather", [-0.193, 0.362, -0.194, 0.194]], ["bolts", "Заклёпки", /^greaves-plate-bolts/, "steel", [-0.249, 0.384, -0.189, 0.189], { do: "hit", text: "Забейте заклёпки", at: [[-0.24, 0.17], [-0.06, 0.18], [0.17, 0.15]] }],
    ],
    last: { do: "pull", text: "Затяните ремни", tool: "hand", on: "straps", from: [-0.12, 0.0], to: [0.03, 0.0], show: (u, c) => thump(c, u) },
  },
  ironboots: {
    lies: "pair", scale: 404, left: "hide",
    parts: [
      ["upper", "Ботинки", /^ironboots-upper/, "leather", [-0.383, 0.383, -0.119, 0.116]], ["sole", "Подковы", /^ironboots-sole/, "steel", [-0.392, 0.392, 0.107, 0.16], { do: "hit", text: "Прибейте подковы", at: [[-0.34, 0.125], [-0.23, 0.125], [-0.12, 0.125]], show: (u, c) => { if (c.live) c.sparks(-0.23, 0.12, 5, 0xffd890); } }],
      ["toe", "Носки", /^ironboots-plate-(toe|bolts)/, "steel", [-0.39, 0.39, 0.062, 0.116], { do: "rub", text: "Отполируйте носки", tool: "file", path: [[-0.37, 0.085], [-0.27, 0.085]], times: 2, show(u, c) { if (c.live && c.tool) c.sparks(...c.tool, 2, 0xffc060); } }], ["lames", "Пластины", /^ironboots-plate\d/, "steel", [-0.318, 0.318, -0.01, 0.063]],
    ],
    last: { do: "hit", text: "Забейте заклёпки", on: "lames", at: [[-0.27, 0.05], [-0.25, 0.025], [0.27, 0.05]] },
  },
  // ---------------------------------------------------------------- the special forces
  nvhelmet: {
    lies: "head", scale: 580, at: [0, -10], left: "plastic", show: "turn",
    parts: [
      ["sock", "Маска", /^nvhelmet-(sock|jaw)/, "cloth", [-0.099, 0.097, -0.087, 0.203]], ["shell", "Шлем", /^nvhelmet-(shell|rail)/, "steel", [-0.136, 0.146, -0.186, -0.026]], ["ears", "Наушники", /^nvhelmet-ears/, "steel", [-0.111, 0.12, -0.048, 0.049]], ["pack", "Батарея", /^nvhelmet-pack/, "steel", [0.024, 0.109, -0.126, -0.063]],
      ["mount", "Крепление", /^nvhelmet-mount/, "steel", [-0.145, 0.031, -0.1, 0.011], { do: "turn", text: "Затяните болт", tool: "spanner", at: [-0.06, -0.06], r: 0.05, turns: 2, show: (u, c) => thump(c, u) }], ["tubes", "Окуляры", /^nvhelmet-tube/, "steel", [-0.17, 0.046, -0.015, 0.053]],
      ["lenses", "Линзы", /^nvhelmet-lens/, "steel", [-0.163, 0.041, -0.004, 0.047], { do: "rub", text: "Протрите линзы", tool: "rag", path: [[-0.155, 0.02], [0.035, 0.03]], times: 2 }],
    ],
    last: { do: "hold", text: "Включите прибор", tool: "hand", on: "lenses", at: [-0.06, 0.02], sec: 1, rest: 0.6, sound: "mach-whine", show(u, c) { lit(c, [["one", -0.156, 0.014, 0.07], ["two", -0.102, 0.026, 0.08], ["three", -0.051, 0.032, 0.08], ["four", 0.025, 0.033, 0.07]], 0x40ff80, u < 0.35 ? (Math.floor(u * 40) % 2) * 0.5 : soft(u)); } },
  },
  platecarrier: {
    lies: "front", scale: 384, at: [0, -2], left: "plastic",
    parts: [
      ["shirt", "Рубаха", /^platecarrier-(shirt|sleeve|buckle|plate-elbow)/, "cloth", [-0.416, 0.416, -0.355, 0.318]], ["back", "Спинка", /^platecarrier-(plate-back|water|wolf|bag)/, "steel", [-0.162, 0.162, -0.274, 0.218]], ["plate", "Плита", /^platecarrier-(plate-front|side|strap)/, "steel", [-0.174, 0.174, -0.369, 0.088], { do: "hold", text: "Вложите плиту", tool: "hand", at: [0, -0.16], sec: 0.9, show(u, c) { c.slide(c.own("+all"), 0, 0, -0.03 * (1 - soft(u))); thump(c, u); } }],
      ["mags", "Подсумки", /^platecarrier-mag/, "cloth", [-0.111, 0.111, -0.052, 0.08], { do: "sew", text: "Пришейте подсумки", path: [[-0.11, 0.07], [-0.035, 0.085], [0.035, 0.085], [0.11, 0.07]], n: 10, hex: 0xe8dcc2 }], ["chest", "Нашивка", /^platecarrier-chest/, "cloth", [-0.077, 0.041, -0.199, -0.113]],
      ["radio", "Рация", /^platecarrier-radio/, "steel", [0.077, 0.147, -0.384, -0.115], { do: "turn", text: "Настройте рацию", tool: "hand", at: [0.115, -0.2], r: 0.05, turns: 2, show: (u, c) => { if (c.live) c.fire("lamp", 0.11, -0.2, 0.05, u, 0xffb040); } }],
    ],
    last: { do: "hit", text: "Защёлкните пряжки", tool: "hand", on: "plate", at: [[-0.1, -0.28], [0.1, -0.28], [0, 0.19]], sound: "desk-click", show: (u, c) => thump(c, u) },
  },
  tacpants: {
    lies: "along", scale: 356, left: "cloth",
    parts: [
      ["legs", "Штанины", /^tacpants-(legs|seat|hem)/, "cloth", [-0.463, 0.45, -0.191, 0.191], { do: "cut", text: "Отрежьте лишнее", tool: "scissors", path: [[0.43, -0.17], [0.43, 0.17]] }], ["knees", "Щитки", /^tacpants-(plate-knee|strap)/, "steel", [-0.017, 0.14, -0.172, 0.172]], ["pouches", "Карманы", /^tacpants-(pouch|flap|belt\d)/, "cloth", [-0.172, -0.032, -0.213, 0.213], { do: "sew", text: "Пришейте карманы", path: [[-0.16, 0.178], [-0.04, 0.178]], n: 8, hex: 0xe8dcc2 }], ["belt", "Ремень", /^tacpants-(belt$|buckle)/, "leather", [-0.452, -0.414, -0.169, 0.169]],
    ],
    last: { do: "hit", text: "Защёлкните пряжку", tool: "hand", on: "belt", at: [[-0.435, 0]], sound: "desk-click", show: (u, c) => thump(c, u) },
  },
  assault: {
    lies: "pair", scale: 404, left: "hide",
    parts: [
      ["upper", "Ботинки", /^assault-upper/, "leather", [-0.378, 0.378, -0.113, 0.128]], ["sole", "Подошвы", /^assault-sole/, "leather", [-0.389, 0.389, 0.122, 0.16], { do: "hold", text: "Прижмите подошву", tool: "hand", at: [-0.235, 0.12], sec: 0.8, show(u, c) { c.slide(c.own("+all"), 0, 0.022 * (1 - soft(u))); thump(c, u); } }],
      ["toe", "Накладки", /^assault-(toe|ankle)/, "leather", [-0.383, 0.383, 0.018, 0.128]], ["laces", "Шнурки", /^assault-lace/, "rope", [-0.314, 0.314, -0.075, 0.075], { do: "pull", text: "Затяните шнурки", tool: "hand", from: [-0.2, -0.02], to: [-0.2, -0.12], show: (u, c) => thump(c, u) }],
    ],
    last: { do: "rub", text: "Начистите до блеска", tool: "brush", on: "upper", path: [[-0.34, 0.06], [-0.16, 0.02]], times: 2 },
  },
};

export const KIT = Object.fromEntries(Object.entries(OUTFITS).map(([k, q]) => [k, make(k, q)]));
