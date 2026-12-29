import { describe, expect, it } from 'vitest'
// @ts-expect-error The game is plain JavaScript.
import { KINDS, clean, enemies, ensure, line, lines, parse, reluctant, spareOf, surplus, yesNo } from '../../sever/buddy-mind.js'
// @ts-expect-error The game is plain JavaScript.
import { book, consume, known, lacking, tally } from '../../sever/buddy-plan.js'
// @ts-expect-error The game is plain JavaScript.
import { phrases, wav } from '../../sever/ear.js'

const foe = (kind: string, n = 1) => Array.from({ length: n }, () => ({ kind, hp: 40, spec: { hp: 40, hit: 8 } }))

describe('companion in Sever', () => {
  it.each([
    ['иди за мной', 'follow', null], ['Прикрой меня!', 'guard', null], ['отходи', 'back', null], ['жди здесь', 'wait', null],
    ['атакуй громилу', 'attack', 'heavy'], ['не шуми', 'quiet', null], ['полечи меня', 'heal', null], ['собери ветки', 'gather', 'log'],
    ['собери лут', 'loot', null], ['сходи к колодцу', 'goto', 'well'], ['дай бинт', 'give', 'bandage'], ['сделай себе копьё', 'craft', null],
  ])('understands "%s" without the server', (text, what, target) => {
    expect(parse(text)).toMatchObject({ do: what, what: target, short: true })
  })
  it.each([
    ['нужна кирка', 'pick'], ['мне нужен топор', 'axe'], ['сделай мне копьё', 'spear'], ['найди кирку', 'pick'], ['не хватает верёвки', 'rope'],
    ['нужна бита с гвоздями', 'nailbat'], ['нужен верстак', 'bench'], ['я голодный', 'food'], ['хочу пить', 'water'], ['холодно', 'warm'], ['пожарь мясо', 'roast'],
  ])('hears the wish in "%s"', (text, what) => {
    expect(parse(text)).toMatchObject({ do: 'need', what, short: true })
    expect(known(what)).toBe(true)
  })
  it.each([
    ['возьми рюкзак в ящике', 'pack', 'box'], ['возьми у меня рюкзак', 'pack', 'hero'], ['возьми себе биту', 'bat', null], ['держи бинт', 'bandage', null],
  ])('takes what it is told to in "%s"', (text, what, from) => {
    expect(parse(text)).toMatchObject({ do: 'take', what, from, short: true })
  })
  it('gives the backpack back when told to', () => {
    expect(parse('отдай рюкзак')).toMatchObject({ do: 'give', what: 'pack' })
    expect(parse('дай шапку')).toMatchObject({ do: 'give', what: 'cap' })
  })
  it('keeps what was given to him and carries more with a backpack', () => {
    expect(surplus([{ k: 'rope', n: 3 }], { rope: 2 })).toEqual([{ i: 0, k: 'rope', n: 1 }])
    expect(ensure({ buddy: { gear: { back: { k: 'pack', n: 1 } } } }).bag).toHaveLength(20)
  })
  it('does not take a question for a wish', () => {
    expect(parse('что нужно для кирки')).toBeNull()
    expect(parse('кирка не нужна')).toBeNull()
    expect(parse('нужно дерево')).toMatchObject({ do: 'gather', what: 'log' })
  })
  it('breaks a wish down to what lies around and uses it up', () => {
    expect(lacking({ log: 4, stone: 2, rope: 1 }, { log: 1 })).toEqual({ log: 3, stone: 2, fiber: 3 })
    expect(lacking({ bat: 1, nails: 6 }, { nails: 7 })).toEqual({ log: 5, nails: 1 })
    expect(lacking({ ingot: 3, log: 2, tape: 1 }, {})).toEqual({ ingot: 3, log: 2, tape: 1 })
    const bag = [{ k: 'log', n: 5 }, { k: 'stone', n: 2 }, { k: 'fiber', n: 3 }, null]
    consume({ log: 4, stone: 2, rope: 1 }, bag)
    expect(tally(bag)).toEqual({ log: 1 })
    expect(book().join()).toContain('pick кирка = ')
  })
  it('leaves questions, bans and small talk to the mind', () => {
    expect(parse('как думаешь, нам атаковать?')?.short).toBe(false)
    expect(parse('не ходи за мной')).toBeNull()
    expect(parse('какая сегодня погода')).toBeNull()
  })
  it('hears yes and no', () => {
    expect([yesNo('да, давай'), yesNo('не надо'), yesNo('хорошо'), yesNo('давай лучше сходим в дом вместе')]).toEqual(['yes', 'no', 'yes', null])
  })
  it('refuses only what is dangerous and never leaves the hero', () => {
    const b = { hp: 100, brave: 0.5, weapon: { k: 'spear' } }
    expect(reluctant(b, 'attack', foe('walker'))).toBeNull()
    expect(reluctant(b, 'attack', foe('heavy', 6))).toBe('many')
    expect(reluctant({ ...b, hp: 20 }, 'attack', foe('walker'))).toBe('hurt')
    expect(reluctant({ ...b, weapon: null }, 'attack', foe('heavy'))).toBe('unarmed')
    for (const what of ['guard', 'heal', 'back', 'follow']) expect(reluctant({ ...b, hp: 5 }, what, foe('heavy', 9))).toBeNull()
  })
  it('keeps food and bandages, gives the rest away', () => {
    expect(surplus([{ k: 'bandage', n: 5 }, null, { k: 'log', n: 4 }, { k: 'can', n: 2 }])).toEqual([{ i: 0, k: 'bandage', n: 2 }, { i: 2, k: 'log', n: 4 }])
    expect(spareOf([null, { k: 'bat' }, { k: 'machete' }])).toBe(2)
  })
  it('joins an old save and survives a broken one', () => {
    const old: Record<string, unknown> = {}
    expect(ensure(old)).toMatchObject({ met: false, on: true, name: 'Кай', weapon: null })
    expect(ensure({ buddy: { kind: 'x', weapon: { k: 'gone' }, bag: [{ k: 'gone' }] } })).toMatchObject({ kind: 'calm', weapon: null })
  })
  it('checks what the server answers', () => {
    expect(clean({ say: 'Иду \u2014 жди', action: 'fly', what: '' })).toEqual({ say: 'Иду, жди', do: 'none', what: null, refuse: false })
    expect(clean({ say: 'Нет', action: 'attack', refuse: true }).do).toBe('none')
    expect(clean(null)).toMatchObject({ say: '', do: 'none' })
  })
  it('has a line for every character and no dashes', () => {
    for (const key of lines) for (const kind of Object.keys(KINDS)) expect(line({ kind }, key)).toMatch(/^[^\u2013\u2014]+$/)
    expect([1, 3, 5, 12, 21].map(enemies)).toEqual(['1 враг', '3 врага', '5 врагов', '12 врагов', '21 враг'])
  })
  it('cuts speech out of silence and packs it as sound', async () => {
    const got: number[] = [], feed = phrases(16000, (s: Float32Array) => got.push(s.length), () => {})
    const quiet = new Float32Array(2048).map(() => (Math.random() - 0.5) * 0.002), loud = new Float32Array(2048).map((_, i) => Math.sin(i / 6) * 0.3)
    for (let i = 0; i < 10; i++) feed(quiet)
    for (let i = 0; i < 10; i++) feed(loud)
    for (let i = 0; i < 14; i++) feed(quiet)
    expect(got).toHaveLength(1)
    expect(got[0]).toBeGreaterThan(18000)
    expect(wav(new Float32Array(160), 16000).size).toBe(364)
  })
})
