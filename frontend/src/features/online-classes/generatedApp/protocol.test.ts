import { describe, expect, it } from 'vitest';
import { LIMITS, canonical, parseRunnerMessage, parseSchema, parseSource, parseState, rebaseState, sameState, type StateField } from './protocol';

const schema: StateField[] = [
  { key: 'n', type: 'number', min: 4, max: 64, maxLength: 0 }, { key: 'open', type: 'boolean', min: 0, max: 0, maxLength: 0 },
  { key: 'label', type: 'string', min: 0, max: 0, maxLength: 10 }, { key: 'picked', type: 'json', min: 0, max: 0, maxLength: 0 },
];
const good = { n: 8, open: false, label: 'a', picked: [1, 2] };

describe('generated app state', () => {
  it('accepts exactly the declared keys, types and bounds', () => {
    expect(parseState(schema, good)).toEqual(good);
    expect(parseState(schema, { ...good, n: 3 })).toBeNull();
    expect(parseState(schema, { ...good, n: '8' })).toBeNull();
    expect(parseState(schema, { ...good, n: NaN })).toBeNull();
    expect(parseState(schema, { ...good, label: 'x'.repeat(11) })).toBeNull();
    expect(parseState(schema, { ...good, html: '<script>' })).toBeNull();
    expect(parseState(schema, { n: 8, open: false, label: 'a' })).toBeNull();
    expect(parseState(schema, [good])).toBeNull();
    expect(parseState(schema, null)).toBeNull();
  });
  it('bounds size, depth and node count of free-form values', () => {
    expect(parseState(schema, { ...good, picked: 'x'.repeat(LIMITS.string + 1) })).toBeNull();
    expect(parseState(schema, { ...good, picked: Array.from({ length: LIMITS.nodes + 1 }, (_, i) => i) })).toBeNull();
    let deep: unknown = 1; for (let i = 0; i < LIMITS.depth + 2; i++) deep = [deep];
    expect(parseState(schema, { ...good, picked: deep })).toBeNull();
    expect(parseState(schema, { ...good, picked: Array.from({ length: 20 }, () => 'y'.repeat(400)) })).toBeNull(); // over total size
  });
  it('returns a detached plain copy and never follows prototype tricks', () => {
    const hostile = JSON.parse('{"n":8,"open":false,"label":"a","picked":{"__proto__":{"polluted":true}}}');
    const parsed = parseState(schema, hostile)!;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(parsed).not.toBe(hostile);
    class Tricky { n = 8; open = false; label = 'a'; picked = []; }
    expect(parseState(schema, new Tricky())).toBeNull();
    const getter = Object.defineProperty({ open: false, label: 'a', picked: [] } as Record<string, unknown>, 'n', { enumerable: true, get: () => 8 });
    expect(parseState(schema, getter)).toEqual({ n: 8, open: false, label: 'a', picked: [] });
  });
  it('compares states regardless of key order', () => {
    expect(sameState({ a: 1, b: { c: [1, 2], d: 2 } }, { b: { d: 2, c: [1, 2] }, a: 1 })).toBe(true);
    expect(sameState({ a: 1 }, { a: 2 })).toBe(false);
    expect(canonical({ b: 1, a: [true, null] })).toBe('{"a":[true,null],"b":1}');
  });
  it('rebases concurrent edits key by key and refuses a merge that breaks the schema', () => {
    const base = good, local = { ...good, n: 16 }, remote = { ...good, open: true, label: 'b' };
    expect(rebaseState(schema, base, local, remote)).toEqual({ n: 16, open: true, label: 'b', picked: [1, 2] });
    expect(rebaseState(schema, base, { ...good, n: 16 }, { ...good, n: 32 })).toEqual({ ...good, n: 16 }); // own change of the same key wins locally
    expect(rebaseState(schema, base, { ...good, n: 999 }, remote)).toBeNull();
  });
});

describe('schema and source parsing', () => {
  it('rejects reserved, duplicate and malformed keys', () => {
    expect(parseSchema([{ key: 'n', type: 'number', min: 0, max: 1 }])).toHaveLength(1);
    for (const key of ['__proto__', 'constructor', 'toString', '1a', 'a-b', ''])
      expect(parseSchema([{ key, type: 'number' }]), key).toBeNull();
    expect(parseSchema([{ key: 'a', type: 'number' }, { key: 'a', type: 'number' }])).toBeNull();
    expect(parseSchema([{ key: 'a', type: 'function' }])).toBeNull();
    expect(parseSchema(Array.from({ length: LIMITS.fields + 1 }, (_, i) => ({ key: 'k' + i, type: 'boolean' })))).toBeNull();
  });
  it('accepts a server source and refuses one whose initial state does not match', () => {
    const source = { versionId: '00000000-0000-4000-8000-000000000001', runtimeVersion: '1', sha256: 'a'.repeat(64), title: 'T', instructions: 'I', language: 'de',
      html: '<div></div>', css: '', js: '1', libraries: ['three', 'jquery', 'three'], initialState: { n: 8 }, stateSchema: [{ key: 'n', type: 'number', min: 4, max: 64 }], aspectRatio: 9 };
    const parsed = parseSource(source)!;
    expect(parsed.libraries).toEqual(['three']);
    expect(parsed.aspectRatio).toBe(2.4);
    expect(parsed.language).toBe('de');
    expect(parseSource({ ...source, initialState: { n: 1 } })).toBeNull();
    expect(parseSource({ ...source, versionId: '../x' })).toBeNull();
    expect(parseSource({ ...source, js: 'x'.repeat(230_000) })).toBeNull();
  });
});

describe('messages from the sandbox', () => {
  it('parses known messages and drops everything else', () => {
    expect(parseRunnerMessage(schema, { type: 'hello', protocol: 1 })).toEqual({ type: 'hello' });
    expect(parseRunnerMessage(schema, { type: 'hello', protocol: 2 })).toBeNull();
    expect(parseRunnerMessage(schema, { type: 'state', state: good })).toEqual({ type: 'state', state: good });
    expect(parseRunnerMessage(schema, { type: 'state', state: { ...good, n: 1000 } })).toBeNull();
    expect(parseRunnerMessage(schema, { type: 'state', state: good, source: { js: 'x' } })).toEqual({ type: 'state', state: good });
    for (const junk of [null, 'state', 42, [], { type: 'source', js: 'x' }, { type: 'mc-workbook-updated' }, { type: 'init' }, { type: 'boot-error', stage: 'OTHER' }])
      expect(parseRunnerMessage(schema, junk)).toBeNull();
  });
  it('bounds diagnostic text, results and snapshots', () => {
    const error = parseRunnerMessage(schema, { type: 'error', message: 'e'.repeat(5000), line: -4 });
    expect(error).toEqual({ type: 'error', message: 'e'.repeat(300), line: 0 });
    expect(parseRunnerMessage(schema, { type: 'result', result: { correct: 'yes', score: 1e9, maxScore: 5, detail: 7 } }))
      .toEqual({ type: 'result', result: { correct: false, score: null, maxScore: 5, detail: '' } });
    expect(parseRunnerMessage(schema, { type: 'snapshot', id: 'a', dataUrl: 'data:image/png;base64,AAAA' })).toMatchObject({ dataUrl: 'data:image/png;base64,AAAA' });
    for (const dataUrl of ['data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', 'javascript:alert(1)', 'https://example.com/a.png', 'data:image/png;base64,AA"onerror="x'])
      expect(parseRunnerMessage(schema, { type: 'snapshot', id: 'a', dataUrl })).toEqual({ type: 'snapshot', id: 'a', error: 'INVALID' });
    expect(parseRunnerMessage(schema, { type: 'snapshot', id: 'x'.repeat(41), dataUrl: 'data:image/png;base64,AAAA' })).toBeNull();
  });
});
