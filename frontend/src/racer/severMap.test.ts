import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The machine of the checks is a slow one: a long game in a test may take its time.
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 })

// The map one sees when leaving: first its rules and its cards, then the landscape as numbers, then how it is moved with a finger,
// at last all of it in the real game. Only the renderer is made of paper.
vi.hoisted(() => {
  const blank = (...a: number[]) => { const [w, h] = a.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) } }
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k === 'getImageData' || k === 'createImageData' ? blank : /Gradient|Pattern/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true },
  })) as never
  HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
  Element.prototype.setPointerCapture = () => {}
  Object.assign(globalThis, { Path2D: class {} })
  window.requestAnimationFrame = (f) => { Object.assign(globalThis, { frame: f }); return 0 }
  window.matchMedia ||= (() => ({ matches: false, addEventListener() {} })) as never
})
const drawn = { n: 0 }
// The pictures for the woods stay away: they take a graphics card.
vi.mock('../../sever/batch.js', async (load) => ({ ...(await load<Record<string, any>>()), loadArt: async () => {} }))
vi.mock('three', async (load) => {
  const real = await load<Record<string, any>>()
  class WebGLRenderer {
    domElement = document.createElement('canvas'); shadowMap = {}; info = { render: {}, memory: {}, programs: [] }
    getPixelRatio() { return 1 }
    setPixelRatio() {} setSize() {} setViewport() {} setScissor() {} setScissorTest() {} setClearColor() {} clear() {} render() { drawn.n++ }
  }
  class TextureLoader {
    constructor(private manager: any) {}
    load(url: string) { this.manager.itemStart(url); setTimeout(() => this.manager.itemEnd(url)); return new real.Texture() }
  }
  return { ...real, WebGLRenderer, TextureLoader }
})

let R: any, A: any, G: any, D: any, M: any, L: any, V: any, dice: any, inv: any
beforeAll(async () => {
  // One after the other: the paper renderer has to be there before the first of them asks for it.
  // @ts-ignore: plain JS game modules
  R = await import('../../sever/roads.js'); D = await import('../../sever/data.js'); inv = await import('../../sever/inventory.js'); dice = await import('../../sever/dice.js')
  // @ts-ignore: plain JS game modules
  A = await import('../../sever/atlas.js'); G = await import('../../sever/grom.js'); L = await import('../../sever/mapland.js')
  // @ts-ignore: plain JS game modules
  V = await import('../../sever/mapview.js'); M = await import('../../sever/mapcard.js')
}, 60000)

describe('Sever plants', () => {
  it('stand still until somebody touches them', async () => {
    // @ts-ignore: plain JS game modules
    const { U } = await import('../../sever/batch.js'), { readFileSync } = await import('node:fs')
    // Nothing shakes them from the start: a vector of three has a one at its end by itself, and that shook every plant for ever.
    expect(U.stir.value.map((v: any) => [v.x, v.y, v.z, v.w])).toEqual(Array(7).fill([0, 0, 0, 0]))
    // And no wind goes through them. The one line that still asks for the time is the one for a plant that is being shaken.
    const lines = readFileSync('sever/batch.js', 'utf8').split('\n').filter((l) => /transformed\.\w+ [+-]=.*wind/.test(l))
    expect(lines.length).toBe(1)
    expect(lines[0]).toContain('* k')
    for (const f of ['world', 'places']) expect(readFileSync('sever/' + f + '.js', 'utf8'), f).not.toMatch(/position\.y \* \.\d+ \* sin\(wind/)
  })
})

const BAD = /undefined|NaN|\bnull\b|\[object|[—–]|Infinity/
const clear = (s: any, ...ids: string[]) => { for (const id of ids) { const all = R.ROADS[id].groups.flatMap(R.foesOf); s.roads[id] = { v: 2, of: all.length, been: true, dead: all } } return s }
const own = (s: any, ...list: string[]) => {
  for (const k of list) if (k === 'grom') s.grom = { ...s.grom, hp: 100, tank: 0, kit: {}, paint: 0, on: Object.fromEntries(G.PARTS.map((v: string) => [v, true])) }
    else s.built.push({ t: k, x: 3, z: 6, rot: 0, store: Array(15).fill(null) })
  return s
}
const game = (o: any = {}) => { const s = inv.fresh(); Object.assign(s, { roads: {}, built: [], signs: [], ...o }); s.cast ||= {}; return s }
// The card alone, with a journey like that of the game.
function desk(s: any, where: [number, string?], extra: any = {}) {
  const at: any[] = [where[0], where[1] ?? null], g = { icon: () => '', journey: (i: number) => R.trip(s, s.zone, i), ...extra }
  const chart = M.createChart({ g, s, at: () => at, art: (k: string) => '<i class="art" title="' + k + '"></i>', btn: (op: string, label: string, cls = '', off = false) => '<button data-op="' + op + '" class="' + cls + '"' + (off ? ' disabled' : '') + '>' + label + '</button>' })
  const show = (html: string) => { const e = document.createElement('div'); e.innerHTML = html; return e }, say = (e: Element | null) => (e?.textContent || '').replace(/\s+/g, ' ').trim()
  const card = (place = at[0], spot = at[1]) => { at[0] = place; at[1] = spot; const e = show(chart.card()); return { e, text: say(e), name: say(e.querySelector('h1')), why: say(e.querySelector('.why')), road: say(e.querySelector('.road')), button: e.querySelector('footer button.gold') as HTMLButtonElement | null, say: (q: string) => say(e.querySelector(q)) } }
  return { chart, card, view: () => show(chart.view()), at }
}

describe('Sever map: what it says', () => {
  it('in the beginning only the woods around the house are open, and every other pin shows what he needs', () => {
    const s = game(), { view, card } = desk(s, [1, 'pine1']), pins = [...view().querySelectorAll<HTMLElement>('.pin')], of = (q: string) => pins.filter((e) => e.matches(q)).map((e) => e.dataset.pin)
    expect(pins).toHaveLength(A.PINS.length)
    expect(of(':not(.shut)')).toEqual(['0', '1:pine1', '1:pine2', '1:pine3'])
    expect([of('.me'), of('.on')]).toEqual([['0'], ['1:pine1']])
    const c = card()
    expect([c.name, c.button?.dataset.op, c.button?.textContent, c.button?.disabled]).toEqual(['Северный бор', 'go', 'Собраться', false])
    // How hard it is, what it is called, what lies there, how far the road is cleared: nothing else.
    expect([c.road, c.text]).toEqual(['Дорога зачищена на 0%', 'ЛегкоСеверный борСоснаБерёзаВалуныЯгодыЧасти велосипедаДорога зачищена на 0%Собраться'])
    // What he meets there again and again has a picture and its word, and no number. The parts of a bicycle as long as he looks for them.
    const things = (e: Element) => [...e.querySelectorAll('.common li')].map((q) => [(q.querySelector('.art') as HTMLElement | null)?.title || '', q.textContent])
    expect(things(c.e)).toEqual([['log', 'Сосна'], ['birchlog', 'Берёза'], ['stone', 'Валуны'], ['berry', 'Ягоды'], ['', 'Части велосипеда']])
    expect(things(desk(own(game(), 'bike'), [1, 'pine1']).card().e)).toHaveLength(4)
    for (let i = 1; i < D.ZONES.length; i++) for (const [k, word] of things(desk(own(game(), 'bike'), [i]).card().e)) { expect(D.ITEMS[k!], String(k)).toBeTruthy(); expect(word, String(k)).toMatch(/^[А-ЯЁ][а-яё]{2,10}$/) }
  })

  it('lays the way from him to there over the land, in the order he goes it', () => {
    const near = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]), at = (key: string) => A.PINS.find((p: any) => p.key === key).at
    const ways = (from: string, to: string) => M.wayTo(from, to) as number[][][]
    expect(ways('0', '0')).toEqual([])
    expect(ways('0', '1:pine1')).toEqual([A.WAYS[0].path])
    expect(ways('1:pine1', '0')).toEqual([[...A.WAYS[0].path].reverse()])
    // From wood to wood he goes past his house, from there to a place behind another one through that one.
    expect(ways('1:pine1', '1:pine2')).toHaveLength(2)
    expect(ways('0', '8')).toHaveLength(2)
    expect(ways('4', '8')).toHaveLength(1)
    for (const p of A.PINS) for (const q of A.PINS) {
      if (p === q) continue
      const l = ways(p.key, q.key)
      expect(l.length, p.key + ' ' + q.key).toBeGreaterThan(0)
      expect(near(l[0][0], at(p.key)), p.key + ' ' + q.key).toBeLessThan(11)
      expect(near(l.at(-1)!.at(-1)!, at(q.key)), p.key + ' ' + q.key).toBeLessThan(11)
    }
  })

  it('names the road that has to be free first in one line, and leads him there', () => {
    const s = game(), { card } = desk(s, [2, 'mine2'])
    let c = card()
    expect([c.name, c.why, c.road, c.button?.dataset.op, c.button?.textContent, c.text]).toEqual(['Старый рудник', 'Сначала дорога до бора: 0%', '', 'place:1:pine1', 'Сосновый бор', 'СреднеСтарый рудникЖелезоМедьУгольВалуныЧасти велосипедаСначала дорога до бора: 0%Сосновый бор'])
    s.roads.bor.dead = R.ROADS.bor.groups.flatMap(R.foesOf).slice(0, 6)
    expect(card().why).toBe('Сначала дорога до бора: 38%')
    clear(s, 'bor')
    c = card()
    expect([c.button?.textContent, c.road, c.why]).toEqual(['Собраться', 'Дорога зачищена на 0%', ''])
    // Behind two of them it is the first one he can do something about.
    const far = own(game(), 'bike'), deep = desk(far, [10]).card()
    expect([deep.why, deep.button?.dataset.op]).toEqual(['Сначала дорога до бора: 0%', 'place:1:pine1'])
    // A place that was open once, and the dead are back on the road before it: he comes out where that one ends.
    const open = own(game({ roads: { depot: { v: 2, dead: [], open: true } } }), 'bike'), d = desk(open, [3]).card()
    expect([d.why, d.button?.dataset.op]).toEqual(['Сначала дорога до бора: 0%', 'place:1:pine1'])
  })

  it('says for every place far out what he needs in one line, and nothing of how he gets it', () => {
    const s = game(), { card } = desk(s, [3])
    let c = card()
    expect([c.why, c.text, c.e.querySelectorAll('button').length]).toEqual(['Нужен велосипед', 'СложноГрузовое депоПроводаПрокладкиСвечиСоснаНужен велосипед', 0])
    c = card(4)
    expect([c.name, c.why, c.button, c.text]).toEqual(['Тихая ферма', 'Нужен мотоцикл', null, 'СреднеТихая фермаДубКукурузаЯблокиРезинаНужен мотоцикл'])
    c = card(8)
    expect([c.name, c.why, c.button]).toEqual(['Торговый город', 'Нужен «Гром»', null])
    // Out in the wood on foot, and his bicycle stands at home.
    own(clear(s, 'bor'), 'bike').zone = 1
    c = card(3)
    expect([c.why, c.button?.dataset.op]).toEqual(['Велосипед ждёт дома', 'place:0'])
  })

  it('asks nobody to sit down first, and offers his feet to nobody who has a bicycle', () => {
    const s = own(clear(game({ riding: '' }), 'bor'), 'bike', 'moto'), { card, view } = desk(s, [3])
    s.chest[0] = { k: 'fuel', n: 3 }
    for (const riding of ['', 'bike', 'moto']) for (const [place, spot] of [[1, 'pine1'], [2, 'mine1'], [3], [9, 'oak1']] as [number, string?][]) { s.riding = riding; const c = card(place, spot ?? null as never); expect([c.button?.dataset.op, c.why], riding + place).toEqual(['go', '']); expect(c.text).not.toMatch(/пешком|[Сс]ядьте|метр|\d ?м\b|около/i) }
    expect(view().querySelectorAll('.pin u')).toHaveLength(0)
    expect([view().querySelectorAll('.ring').length, view().textContent]).toEqual([A.RINGS.length - 1, expect.not.stringMatching(/пешком/)])
    expect(desk(game(), [1, 'pine1']).view().querySelectorAll('.ring')).toHaveLength(A.RINGS.length)
  })

  it('knows a free road, the way home, and a place where he is already', () => {
    const s = clear(game(), 'bor', 'quarry'), { card, view } = desk(s, [1, 'pine2'])
    let c = card()
    expect([c.name, c.road, c.button?.textContent, c.e.querySelector('.fields')]).toEqual(['Западный бор', 'Дорога свободна', 'Собраться', null])
    Object.assign(s, { zone: 1, wild: { spot: 'pine2' } })
    c = card(0, null)
    expect([c.name, c.button?.textContent, c.button?.disabled]).toEqual(['Старый дом', 'Домой', false])
    expect(view().querySelector<HTMLElement>('.pin.me')?.dataset.pin).toBe('1:pine2')
    c = card(1, 'pine2')
    expect([c.road, c.button?.textContent]).toEqual(['', 'Остаться здесь'])
    // Another wood of the same kind is another place.
    c = card(1, 'pine3')
    expect([c.road, c.button?.textContent, c.button?.dataset.op]).toEqual(['Дорога свободна', 'Перейти', 'go'])
    // Where somebody still waits on the road he has to pass his own door first.
    s.roads.bor.dead = s.roads.bor.dead.slice(0, 12)
    c = card()
    expect([c.road, c.button?.textContent, c.button?.dataset.op]).toEqual(['Дорога зачищена на 75%', 'Домой', 'place:0'])
    c = card(0, null)
    expect([c.button?.textContent, c.text]).toEqual(['Собраться', 'Старый домДорога зачищена на 75%Собраться'])
  })

  it('leads home with somebody at his side, or behind the mechanic, and nowhere else', () => {
    const s = own(clear(game({ zone: 3 }), 'bor'), 'bike'), mate = (i: number) => (i !== s.zone ? { road: null, back: false, stop: i, free: 1, [i ? 'wait' : 'guide']: 'Егор' } : R.trip(s, s.zone, i))
    Object.assign(s, { follow: { k: 'carpenter', hp: 100, left: 0, met: 1, go: 1, x: 0, z: 0 } }).cycle.out = true
    let { card } = desk(s, [1, 'pine1'], { journey: mate }), c = card()
    expect([c.why, c.button?.disabled]).toEqual(['Сначала домой вдвоём', true])
    c = card(0, null)
    expect([c.road, c.button?.disabled, c.button?.textContent]).toEqual(['Дорога свободна', false, 'Домой'])
    // From one wood into the next one does not work with him either.
    Object.assign(s, { zone: 1, wild: { spot: 'pine1' } })
    c = card(1, 'pine2')
    expect([c.why, c.button?.disabled]).toEqual(['Сначала домой вдвоём', true])
    ;({ card } = desk(s, [0], { journey: () => ({ road: null, back: false, stop: 0, free: 1, tow: 'Михалыч' }) }))
    expect(card().road).toBe('Дорога свободна')
    // During an attack he stays.
    Object.assign(s, { zone: 0, wave: 1 })
    expect(desk(s, [1, 'pine1']).card().button?.disabled).toBe(true)
  })

  it('tells what has been announced in one line, its sign on the map says for how long, and takes the words of the one who writes it', () => {
    const s = clear(game({ signs: [{ spot: 'pine2', kind: 'plane', left: 2, told: true }, { spot: 'oak1', kind: 'train', left: 1, told: true }, { spot: 'pine1', kind: 'camp', left: 0 }, { spot: 'pine3', kind: 'den', left: 3, told: false }, { spot: 'nowhere', kind: 'camp', left: 2 }, null] }), 'bor')
    const { card, view, chart } = desk(s, [1, 'pine2'], { events: { plane: { name: 'Борт', hint: 'Над лесом чёрный дым' } } })
    expect(card().say('.told')).toBe('Над лесом чёрный дым')
    expect([...view().querySelectorAll<HTMLElement>('.news')].map((e) => [e.dataset.op, e.textContent])).toEqual([['place:1:pine2', 'ещё 2 вылазки'], ['place:9:oak1', 'последняя вылазка']])
    expect(card(1, 'pine1').say('.told')).toBe('')
    expect(chart.state().signs).toEqual([{ spot: 'pine2', kind: 'plane' }, { spot: 'oak1', kind: 'train' }])
    // Something new nobody has drawn yet, and games that know nothing of all this.
    s.signs = [{ spot: 'pine2', kind: 'ufo', left: 22 }]
    expect([card(1, 'pine2').say('.told'), view().querySelectorAll('.news')]).toEqual(['Там что-то случилось', expect.objectContaining({ length: 1 })])
    for (const v of [undefined, null, {}, 'x', 7]) { s.signs = v; expect(view().querySelectorAll('.news')).toHaveLength(0) }
  })

  it('has something to say for every place from every place, whatever he owns, and never a hole in the text', () => {
    const worlds = [game(), clear(game(), 'bor'), own(clear(game(), 'bor', 'quarry'), 'bike'), own(clear(game(), ...R.RUNS.map((r: any) => r.id)), 'bike', 'moto', 'grom'), own(game(), 'moto')]
    for (const s of worlds) for (const [zone] of D.ZONES.entries()) for (const riding of [undefined, '', 'bike', 'moto', 'grom']) {
      s.zone = zone
      if (riding === undefined) delete s.riding; else s.riding = riding
      s.wild = zone % 2 ? { spot: A.spotsOf(zone)[0]?.id } : undefined
      const { chart, at } = desk(s, [zone])
      for (const p of A.PINS) {
        at[0] = p.zone; at[1] = p.spot
        const html = chart.card(), words = html.replace(/<path[^>]*>/g, '')
        if (!/<h1>[^<]{4,}<\/h1>/.test(html) || BAD.test(words) || html.split('class="gold').length > 2) throw new Error('from ' + zone + ' to ' + p.zone + ' on ' + riding + ': ' + words)
      }
      const html = chart.view().replace(/<path[^>]*>/g, '')
      expect([html.match(BAD), html.match(/class="pin [^"]*\bme\b/g)?.length]).toEqual([null, 1])
    }
  })
})

describe('Sever map: the land', () => {
  const state = (o = {}) => ({ reach: 22.5, town: false, built: [], signs: [], ways: A.WAYS.map(({ road, key }: any) => ({ road, key, how: 'open', rest: [3, 0, 1, 2], at: [0.2, 0.4, 0.6, 0.8] })), ...o })
  const sum = (a: ArrayLike<number>) => { let h = 7; for (let i = 0; i < a.length; i += 97) h = (h * 31 + Math.round(a[i] * 50)) | 0; return h }

  it('is always the same one, costs little, and moves no tree in the yard', () => {
    dice.reseed(123)
    const first = dice.rand()
    dice.reseed(123)
    const a = L.build(state()), next = dice.rand(), b = L.build(state())
    expect(next).toBe(first)
    expect([sum(a.position), sum(a.color), a.corners, a.faces]).toEqual([sum(b.position), sum(b.color), b.corners, b.faces])
    expect(a.faces).toBeGreaterThan(120000)
    expect(a.faces).toBeLessThan(300000)
    // Every number is one, every face has its three corners.
    expect([a.position.every(Number.isFinite), a.index.every((i: number) => i < a.corners), a.index.length]).toEqual([true, true, a.faces * 3])
  }, 30000)

  it('has every place on it, on dry and level ground, and a bridge wherever a road crosses the river', () => {
    const { ground } = L.build(state()), inside = ([x, z]: number[]) => x > L.LAND.x + 25 && x < L.LAND.x + L.LAND.w - 25 && z > L.LAND.z + 25 && z < L.LAND.z + L.LAND.d - 25
    for (const p of A.PINS) { expect(inside(p.at), p.key).toBe(true); expect(ground(p.at[0], p.at[1]), p.key).toBeGreaterThan(-2.1); expect(ground(p.at[0] - 2, p.at[1] + 2), p.key).toBeLessThan(2.5) }
    let wet = 0
    for (const w of A.WAYS) {
      const line = L.curve(w.path, 0.3), end = A.PINS.find((p: any) => p.key === w.key)?.at || [99, 99], over = L.crossings(line)
      expect(Math.hypot(line.at(-1)[0] - end[0], line.at(-1)[1] - end[1]), w.key).toBeLessThan(10)
      for (const [x, z] of line) if (ground(x, z) < 0) { wet++; expect(over.some((b: any) => Math.hypot(b.x - x, b.z - z) < b.long / 2 + 0.2), w.key + ' at ' + x.toFixed(0) + ',' + z.toFixed(0)).toBe(true) }
    }
    expect(wet).toBeGreaterThan(5)
    // All roads begin at his door, or at a place that lies before them.
    for (const w of A.WAYS) { const from = R.ROADS[w.road].from, starts = from ? (A.isWild(from) ? A.spotsOf(from).map((p: any) => p.at) : [A.SITES[from]]) : [[0, 0]]; expect(Math.min(...starts.map(([x, z]: number[]) => Math.hypot(x - w.path[0][0], z - w.path[0][1]))), w.key).toBeLessThan(8) }
  }, 30000)

  it('draws whatever has happened, and whatever he has built', () => {
    const plain = L.build(state()).corners
    for (const kind of ['moto', 'camp', 'plane', 'train', 'convoy', 'trailer', 'den']) for (const spot of ['pine1', 'mine2']) expect(L.build(state({ signs: [{ spot, kind }] })).position.every(Number.isFinite), kind).toBe(true)
    expect(L.build(state({ signs: [{ spot: 'pine1', kind: 'ufo' }, { spot: 'nowhere', kind: 'camp' }] })).corners).toBeLessThan(plain)
    const built = Object.keys(D.BUILDS).map((t, i) => ({ t, x: (i % 7) * 4 - 12, z: ((i / 7) | 0) * 4 - 8, rot: i }))
    expect(L.build(state({ town: true, built: [...built, { t: 'gone' }, { t: 'mine' }] })).position.every(Number.isFinite)).toBe(true)
  }, 60000)
})

describe('Sever map: under a finger', () => {
  let view: any, root: HTMLElement, size: [number, number], gone: string[], s: any, chart: any, calm = true
  // Without a screen nothing has a width: a name is as wide as its letters.
  const wide = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.matches?.('.pin, .news') ? 34 + (this.querySelector('span')?.textContent?.length || 0) * 6.8 : 60 })
  const places = () => Object.fromEntries([...root.querySelectorAll<HTMLElement>('[data-pin]')].map((e) => { const [x, y] = e.style.transform.match(/-?[\d.]+(?=px)/g)!.map(Number); return [e.dataset.pin!, { x, y, w: e.classList.contains('bare') ? 24 : e.offsetWidth }] }))
  const show = (html: string) => { root.innerHTML = '<div class="window">' + html + '</div>'; view.open(root, '1:pine1') }
  const steps = (n = 40, dt = 1 / 30) => { for (let i = 0; i < n; i++) view.frame(dt) }
  const touch = (type: string, id: number, x: number, y: number, t = 0) => { const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }); Object.defineProperties(e, { pointerId: { value: id }, pointerType: { value: 'touch' }, isPrimary: { value: id === 1 }, timeStamp: { value: t } }); (root.querySelector('.atlas') as HTMLElement).dispatchEvent(e) }

  beforeEach(() => {
    s = own(clear(game(), 'bor', 'quarry'), 'bike')
    size = [734, 373]
    gone = []
    calm = true
    root = document.createElement('div')
    document.body.append(root)
    chart = desk(s, [1, 'pine1']).chart
    view = V.createMapView({ renderer: { setClearColor() {}, render() {} }, soil: null, chart, size: () => size, calm: () => calm })
  })
  afterEach(() => { view.close(); root.remove() })

  it('begins with his house and everything around it, no name on another one, and room for a finger around each', () => {
    for (const at of [[734, 373], [844, 390], [667, 375], [1280, 592]] as [number, number][]) {
      size = at
      show(chart.view())
      steps(3)
      const seen = Object.entries(places()).filter(([, p]) => p.x > 0 && p.x < at[0] && p.y > 0 && p.y < at[1])
      expect(seen.map(([k]) => k), at.join()).toEqual(expect.arrayContaining(['0', '1:pine1', '1:pine2', '1:pine3', '2:mine1', '2:mine2']))
      for (const [a, p] of seen) for (const [b, q] of seen) if (a < b) {
        expect(Math.hypot(p.x - q.x, p.y - q.y), a + ' ' + b).toBeGreaterThan(44)
        expect(Math.abs(p.x - q.x) > (p.w + q.w) / 2 || Math.abs(p.y - q.y) > 25, a + ' on ' + b).toBe(true)
      }
      view.close()
    }
  })

  it('opens at every place with that place in the picture and what he is after as well, from higher up when that is far away', () => {
    const px: Record<string, number> = {}
    for (const p of A.PINS) for (const goal of ['0', p.key === '1:pine1' ? '3' : '1:pine1', '8']) {
      Object.assign(s, { zone: p.zone, wild: { spot: p.spot } })
      root.innerHTML = '<div class="window">' + desk(s, [p.zone, p.spot]).chart.view() + '</div>'
      const own = V.createMapView({ renderer: { setClearColor() {}, render() {} }, soil: null, chart: desk(s, [p.zone, p.spot]).chart, size: () => size, calm: () => true })
      Object.defineProperties(root.querySelector('.plan') as HTMLElement, { offsetLeft: { value: 500 }, offsetWidth: { value: 226 } })
      own.open(root, goal)
      for (let i = 0; i < 40; i++) own.frame(1 / 30)
      const at = places(), me = at[p.key], q = at[goal], ends = Math.abs(p.at[0] - A.PINS.find((v: any) => v.key === goal).at[0]) > 80
      expect([me.x > 20, me.x < 500 - 20, me.y > 12, me.y < size[1] - 8, root.querySelector('.pin.me')?.getAttribute('data-pin')], p.key + ' to ' + goal).toEqual([true, true, true, true, p.key])
      // Nothing of its name lies under the card, only from one end of the land to the other there is no room for two whole names.
      expect([q.x > 20, q.x + (ends ? 20 : q.w / 2) < 500, q.y > 12, q.y < size[1] - 8], p.key + ' after ' + goal + ' ' + [q.x, q.y].map(Math.round)).toEqual([true, true, true, true])
      px[p.key + ' ' + goal] = own.eye.px
      own.close()
    }
    // Whoever goes to the wood beside his house sees the yard as near as always.
    expect(px['0 1:pine1']).toBe(px['0 0'])
    expect(px['0 8']).toBeLessThan(px['0 0'])
  }, 60000)

  it('shows all of it with one tap, and comes back to where he is with the next', () => {
    show(chart.view())
    const near = view.eye.px
    view.overview()
    steps(3)
    for (const [k, p] of Object.entries(places())) expect([p.x > 10, p.x < size[0] - 10, p.y > 8, p.y < size[1] - 8], k).toEqual([true, true, true, true])
    const all = Object.entries(places())
    for (const [a, p] of all) for (const [b, q] of all) if (a < b) expect(Math.hypot(p.x - q.x, p.y - q.y), a + ' ' + b).toBeGreaterThan(40)
    expect([view.eye.px < near / 2, root.querySelector('.whole')!.classList.contains('on')]).toEqual([true, true])
    view.overview()
    steps(3)
    expect([view.eye.px, root.querySelector('.whole')!.classList.contains('on')]).toEqual([near, false])
  })

  it('follows one finger, glides on, and comes back when it is pulled over the edge', () => {
    show(chart.view())
    steps(3)
    calm = false
    const from = view.eye, was = places()['0']
    touch('pointerdown', 1, 300, 200)
    // A finger that trembles moves nothing.
    touch('pointermove', 1, 303, 202, 10)
    expect(view.eye).toEqual(from)
    for (let i = 1; i <= 10; i++) touch('pointermove', 1, 300 - i * 10, 200, 10 + i * 12)
    steps(1)
    // The land sticks to the finger.
    expect(Math.abs(was.x - places()['0'].x - 100)).toBeLessThan(8)
    touch('pointerup', 1, 200, 200, 135)
    const let1 = view.eye.x
    steps(30)
    expect(view.eye.x).toBeGreaterThan(let1 + 1)
    // Far over the edge, again and again: it gets harder, and then it is back.
    for (let n = 0; n < 12; n++) { touch('pointerdown', 1, 700, 200, 0); for (let i = 1; i <= 6; i++) touch('pointermove', 1, 700 - i * 100, 200, i * 16); touch('pointerup', 1, 100, 200, 400) }
    const beyond = view.eye.x
    steps(200)
    expect([beyond > view.eye.x, view.eye.x < 90, view.busy]).toEqual([true, true, false])
  })

  it('comes closer under two fingers, and a tap on the land means the nearest place', () => {
    show(chart.view())
    steps(3)
    const px = view.eye.px
    touch('pointerdown', 1, 250, 180); touch('pointerdown', 2, 350, 180)
    for (let i = 1; i <= 8; i++) { touch('pointermove', 1, 250 - i * 8, 180, i * 16); touch('pointermove', 2, 350 + i * 8, 180, i * 16) }
    expect(view.eye.px).toBeGreaterThan(px * 1.4)
    touch('pointerup', 1, 186, 180, 300); touch('pointerup', 2, 414, 180, 300)
    view.overview(); view.overview()
    steps(3)
    const p = places()['2:mine2']
    touch('pointerdown', 1, p.x + 4, p.y - 40); touch('pointerup', 1, p.x + 4, p.y - 40, 60)
    expect(view.under()).toBe('2:mine2')
    const q = places()['0'], w = places()['1:pine2']
    touch('pointerdown', 1, (q.x + w.x) / 2, w.y + 70); touch('pointerup', 1, (q.x + w.x) / 2, w.y + 70, 60)
    expect(view.under()).toBeNull()
  })

  it('listens to the keys and to the wheel, but only as long as it is open', () => {
    show(chart.view())
    steps(3)
    const from = view.eye, press = (code: string) => window.dispatchEvent(new KeyboardEvent('keydown', { code }))
    press('ArrowRight'); press('KeyS')
    steps(30)
    expect([view.eye.x > from.x + 1, view.eye.z > from.z + 1]).toEqual([true, true])
    press('Minus')
    expect(view.eye.px).toBeLessThan(from.px)
    root.querySelector('.atlas')!.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, clientX: 300, clientY: 150, cancelable: true }))
    expect(view.eye.px).toBeGreaterThan(from.px * 0.95)
    view.close()
    expect(() => press('ArrowRight')).not.toThrow()
  })

  it('brings every place into what the card leaves free', () => {
    show(chart.view())
    const plan = root.querySelector('.plan') as HTMLElement
    Object.defineProperties(plan, { offsetLeft: { value: 500 }, offsetWidth: { value: 226 } })
    view.redraw()
    for (const { key } of A.PINS) { view.show(key); steps(3); const p = places()[key]; expect([p.x - p.w / 2 > 0, p.x + p.w / 2 < 500, p.y > 10, p.y < 365], key + ' ' + Math.round(p.x) + ',' + Math.round(p.y)).toEqual([true, true, true, true]) }
  })

  it('leaves nothing behind when it closes, and draws only when something moves', async () => {
    // @ts-ignore: no types for it
    const T: any = await import('three'), kinds: [string, any][] = [['geometry', T.BufferGeometry], ['material', T.Material], ['texture', T.Texture]], made: Record<string, number> = {}
    for (const [k, F] of kinds) { const real = F.prototype.dispose; made[k] = 0; vi.spyOn(F.prototype, 'dispose').mockImplementation(function (this: any) { gone.push(k); return real.call(this) }) }
    let n = 0
    view = V.createMapView({ renderer: { setClearColor() {}, render() { n++ } }, soil: null, chart, size: () => size, calm: () => calm })
    for (let i = 0; i < 20; i++) { show(chart.view()); steps(4); view.close() }
    expect([gone.filter((k) => k === 'geometry').length, gone.filter((k) => k === 'texture').length, view.stage]).toEqual([20, 20, null])
    show(chart.view())
    steps(5)
    n = 0
    steps(60)
    expect(n).toBe(0)
    view.look(5, 5)
    steps(5)
    expect(n).toBe(1)
    vi.restoreAllMocks()
    wide.mockImplementation(() => 90)
  }, 60000)
})

describe('Sever map in the game', () => {
  let g: any, s: any
  const $ = (q: string) => document.querySelector(q) as HTMLElement, text = (q: string) => ($(q)?.textContent || '').replace(/\s+/g, ' ').trim(), tap = (op: string) => $('[data-op="' + op + '"]').click()
  beforeAll(async () => {
    document.body.innerHTML = readFileSync(resolve(process.cwd(), 'sever/index.html')).toString().replace(/^[\s\S]*<body>/, '').replace(/<script[\s\S]*$/, '')
    // @ts-ignore: plain JS game module
    const game = await import('../../sever/game.js')
    await game.ready
    g = (window as any).sever
    s = g.s
    s.look = { sex: 0, skin: 0, tone: 0, hair: 0, beard: 2, name: 'Робот' }
    if (g.panel.mode) g.panel.close(true)
  }, 60000)
  beforeEach(() => { if (g.panel.mode) g.panel.close(true); Object.assign(s, { zone: 0, roads: {}, signs: [], wild: undefined }) })

  it('opens over the landscape, changes its card with a tap, and is gone with everything when it closes', () => {
    g.panel.open('map', { place: 1 })
    expect([document.body.classList.contains('mapping'), !!(window as any).land.on, text('.plan h1')]).toEqual([true, true, 'Северный бор'])
    const land = $('.atlas')
    tap('place:1:pine2')
    expect([$('.atlas') === land, text('.plan h1'), $('.pin.on').dataset.pin]).toEqual([true, 'Западный бор', '1:pine2'])
    // The old airfield is a place like every other one now: he needs the car for it.
    tap('place:12')
    expect([text('.plan h1'), text('.plan .why')]).toEqual(['Старый аэродром', 'Нужен «Гром»'])
    // Nothing is meant: the card goes away and he sees more of the map.
    ;(window as any).land.look(-30, 45)
    tap('ground')
    expect([$('.plan'), $('.pin.on')]).toEqual([null, null])
    tap('place:0')
    expect(text('.plan h1')).toBe('Старый дом')
    g.panel.close()
    expect([document.body.classList.contains('mapping'), (window as any).land.on, $('.atlas')]).toEqual([false, false, null])
  })

  it('hands the wood he has chosen over to the journey, also after he has packed', async () => {
    g.panel.open('map', { place: 1, spot: 'pine3' })
    tap('go')
    // While he packs the land waits behind the window: he may come back to it.
    expect([g.panel.mode, (window as any).land.on]).toEqual(['packing', true])
    $('#close').click()
    expect([g.panel.mode, text('.plan h1')]).toEqual(['map', 'Южный бор'])
    clear(s, 'bor')
    g.panel.refresh()
    tap('go')
    tap('depart')
    expect([g.panel.mode, (window as any).land.on]).toEqual([null, false])
    for (let i = 0; i < 900 && (s.zone !== 1 || g.paused); i++) await new Promise((r) => setTimeout(r, 10))
    expect([s.zone, s.wild?.spot ?? 'pine3', $('#toast').textContent]).toEqual([1, 'pine3', expect.any(String)])
  }, 30000)

  it('marks where his task leads, wherever that is, but not where he is already', () => {
    const { chart } = desk(game(), [0], { aim: () => 1 }), marks = (html: string) => [...html.matchAll(/data-pin="([^"]+)"[^>]*>(?:(?!<\/button>).)*<b><\/b>/g)].map((m) => m[1])
    expect(marks(chart.view())).toEqual(['1:pine1', '1:pine2', '1:pine3'])
    expect(marks(desk(game({ zone: 1 }), [1], { aim: () => 1 }).chart.view())).toEqual([])
    expect(marks(desk(game({ zone: 1 }), [1], { aim: () => 0 }).chart.view())).toEqual(['0'])
    expect(marks(desk(game(), [0]).chart.view())).toEqual([])
  })

  it('suggests another wood than the last one, or the one where something has happened', () => {
    s.wild = { spot: 'pine1' }
    g.panel.open('map', { place: 1 })
    expect(text('.plan h1')).not.toBe('Северный бор')
    g.panel.close()
    s.signs = [{ spot: 'pine1', kind: 'camp', left: 2, told: true }]
    g.panel.open('map', { place: 1 })
    expect([text('.plan h1'), !!$('.plan .told')]).toEqual(['Северный бор', true])
  })
})

describe('Sever styles of the map', () => {
  it('touch nothing but the map: other windows have words of the same name', () => {
    const css = readFileSync(resolve(process.cwd(), 'sever/map.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), own = /^((#overlay)?\.view-map|\.mapping|\.pins?\b|\.ring\b|\.whole\b|\.news\b|\.plume\b|\.risk\d|\.drag \.ring|\.small \.news|@|from|to|\d)/
    for (const [, head] of css.matchAll(/([^{}]+)\{/g)) for (const one of head.split(/,(?![^(]*\))/)) { expect(one.trim(), one.trim()).toMatch(own); if (one.includes('~')) expect(one, 'the window keeps its name when it closes').toContain(':not([hidden])') }
  })
})
