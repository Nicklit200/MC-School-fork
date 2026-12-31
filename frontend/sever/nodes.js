// Motorcycle and car are not built from one lucky find: each of them has nodes, and every node takes many small parts. He brings a
// handful of them home from every outing, and each time it gets a little further. Only names and numbers, so that everybody can read them:
// what is on already and how it is put on, see rig.js.
export const NODES = {
  moto: [
    { id: "frame", name: "Рама", need: { ingot: 6, steel: 2, bolts: 6, bearing: 2 } },
    { id: "block", name: "Двигатель", need: { piston: 2, valve: 4, gasket: 8, plug: 2, cog: 3, bolts: 6 } },
    { id: "carb", name: "Карбюратор", need: { gasket: 4, jet: 3, float: 1, hose: 1, filter: 1 } },
    { id: "tyre", name: "Колёса", need: { spoke: 20, rubber: 6, bearing: 2 } },
    { id: "gastank", name: "Бак", need: { steel: 3, gasket: 3, hose: 1, valve: 1 } },
    { id: "battery", name: "Электрика", need: { battery: 1, wire: 10, bulb: 2, fuse: 2 } },
    { id: "drive", name: "Привод и тормоза", need: { belt: 1, cog: 2, lever: 2, gasket: 5, bearing: 2 } },
    { id: "seat", name: "Седло и сумки", need: { hide: 4, cloth: 4, spring: 2, bolts: 4 } },
  ],
  grom: [
    { id: "bigwheel", name: "Колёса", need: { rubber: 24, bearing: 8, bolts: 16, ingot: 8 } },
    { id: "v8", name: "Двигатель V8", need: { piston: 8, valve: 16, gasket: 16, plug: 8, cog: 4, bolts: 16, steel: 4 } },
    { id: "carb", name: "Карбюратор", need: { gasket: 8, jet: 6, float: 2, hose: 2, filter: 2 } },
    { id: "radiator", name: "Радиатор", need: { copperbar: 6, hose: 4, gasket: 6, belt: 1, bolts: 6 } },
    { id: "gearbox", name: "Коробка передач", need: { cog: 12, bearing: 6, gasket: 6, lever: 1, bolts: 10 } },
    { id: "pump", name: "Топливный насос", need: { hose: 3, valve: 3, gasket: 4, motor: 1 } },
    { id: "battery", name: "Электрика", need: { battery: 1, wire: 20, bulb: 6, fuse: 6 } },
  ],
};
// The small parts that are found for nothing else.
export const SMALL = ["gasket", "rubber", "spoke", "wire", "bulb", "fuse", "lever", "hose", "bearing", "belt", "filter", "plug", "jet", "float", "valve", "cog", "piston"];
export const nodesOf = (k) => NODES[k] || [];
// All of it in one sum: { thing: how many }.
export const total = (k) => nodesOf(k).reduce((sum, { need }) => { for (const [p, n] of Object.entries(need)) sum[p] = (sum[p] || 0) + n; return sum; }, {});
// Where a thing goes: [{ kind, id, name, n }], for its page.
export const usesOf = (part) => Object.entries(NODES).flatMap(([kind, list]) => list.filter((v) => v.need[part]).map(({ id, name, need }) => ({ kind, id, name, n: need[part] })));
