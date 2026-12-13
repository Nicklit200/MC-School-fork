/**
 * Contract between the school application (trusted) and a generated app (untrusted).
 *
 * Everything that arrives from the sandbox is parsed here before any other code sees it.
 * The same limits are enforced again by the server for anything that is stored or synchronised.
 */
export const PROTOCOL = 1;
export const LOGICAL_WIDTH = 800;
export const LIMITS = { stateChars: 6000, string: 500, nodes: 600, depth: 6, fields: 40, messagesPerSecond: 40,
  errorsPerSession: 10, snapshotChars: 8_000_000, snapshotSide: 4096 } as const;

export type AppState = Record<string, unknown>;
export interface StateField { key: string; type: 'number' | 'boolean' | 'string' | 'json'; min: number; max: number; maxLength: number }
export interface AppSource {
  versionId: string; runtimeVersion: string; sha256: string;
  title: string; instructions: string; language: 'ru' | 'de' | 'en';
  html: string; css: string; js: string; libraries: string[];
  initialState: AppState; stateSchema: StateField[]; aspectRatio: number; requiredSelectors?: string[];
}
export interface AppResult { correct: boolean; score: number | null; maxScore: number | null; detail: string }
export interface InspectReport { missing: string[]; elements: number; controls: number; textLength: number; width: number; height: number; scrollHeight: number }

export type RunnerMessage =
  | { type: 'hello' } | { type: 'ready' } | { type: 'heartbeat' }
  | { type: 'boot-error'; stage: 'STATE' | 'SYNTAX' | 'LIBRARY' | 'RUNTIME'; message: string; line: number }
  | { type: 'state'; state: AppState }
  | { type: 'result'; result: AppResult }
  | { type: 'error'; message: string; line: number }
  | { type: 'inspect'; id: string; report: InspectReport }
  | { type: 'snapshot'; id: string; dataUrl?: string; error?: string };

const plain = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
const text = (value: unknown, max: number) => typeof value === 'string' ? value.slice(0, max) : '';
const count = (value: unknown, max: number) => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.round(value))) : 0;

function boundedJson(value: unknown, depth: number, counter: { n: number }): boolean {
  if (++counter.n > LIMITS.nodes || depth > LIMITS.depth) return false;
  if (value === null || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'string') return value.length <= LIMITS.string;
  if (Array.isArray(value)) return value.every(item => boundedJson(item, depth + 1, counter));
  if (plain(value)) return Object.keys(value).every(key => key.length <= 60 && boundedJson(value[key], depth + 1, counter));
  return false;
}

export function parseSchema(value: unknown): StateField[] | null {
  if (!Array.isArray(value) || value.length > LIMITS.fields) return null;
  const fields: StateField[] = [], seen = new Set<string>();
  for (const item of value) {
    if (!plain(item) || typeof item.key !== 'string' || !/^(?!(?:constructor|prototype|toString|valueOf|hasOwnProperty|isPrototypeOf|toLocaleString|propertyIsEnumerable)$)[A-Za-z][A-Za-z0-9_]{0,39}$/.test(item.key) || seen.has(item.key)
      || !['number', 'boolean', 'string', 'json'].includes(item.type as string)) return null;
    seen.add(item.key);
    const number = (candidate: unknown, fallback: number) => typeof candidate === 'number' && Number.isFinite(candidate) ? candidate : fallback;
    fields.push({ key: item.key, type: item.type as StateField['type'], min: number(item.min, -1e9), max: number(item.max, 1e9),
      maxLength: Math.min(LIMITS.string, Math.max(0, number(item.maxLength, LIMITS.string))) });
  }
  return fields;
}

/**
 * A state is accepted only when it has exactly the declared keys with the declared types and bounds.
 * Nothing is repaired here: a value that does not conform is refused, exactly as the server refuses it.
 */
export function parseState(schema: StateField[], value: unknown): AppState | null {
  if (!plain(value)) return null;
  const keys = Object.keys(value);
  if (keys.length !== schema.length) return null;
  const next: AppState = {};
  for (const field of schema) {
    if (!Object.prototype.hasOwnProperty.call(value, field.key)) return null;
    const item = value[field.key];
    if (field.type === 'number') { if (typeof item !== 'number' || !Number.isFinite(item) || item < field.min || item > field.max) return null; }
    else if (field.type === 'boolean') { if (typeof item !== 'boolean') return null; }
    else if (field.type === 'string') { if (typeof item !== 'string' || item.length > field.maxLength) return null; }
    else if (item === undefined) return null;
    next[field.key] = item;
  }
  if (!boundedJson(next, 0, { n: 0 })) return null;
  let serialized: string;
  try { serialized = JSON.stringify(next); } catch { return null; }
  if (serialized.length > LIMITS.stateChars) return null;
  return JSON.parse(serialized) as AppState; // A detached copy: no getters, no shared references.
}

export const sameState = (a: AppState, b: AppState) => canonical(a) === canonical(b);
/** Key-order independent text of a JSON value. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (plain(value)) return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  return JSON.stringify(value) ?? 'null';
}

export function parseSource(value: unknown): AppSource | null {
  if (!plain(value)) return null;
  const schema = parseSchema(value.stateSchema);
  if (!schema || typeof value.versionId !== 'string' || !/^[0-9a-f-]{36}$/i.test(value.versionId)
    || typeof value.html !== 'string' || typeof value.css !== 'string' || typeof value.js !== 'string'
    || value.html.length + value.css.length + value.js.length > 220_000) return null;
  const initialState = parseState(schema, value.initialState);
  if (!initialState) return null;
  const libraries = Array.isArray(value.libraries) ? value.libraries.filter((name): name is string => name === 'three' || name === 'katex' || name === 'scene' || name === 'kit') : [];
  const aspect = typeof value.aspectRatio === 'number' && Number.isFinite(value.aspectRatio) ? Math.min(2.4, Math.max(0.6, value.aspectRatio)) : 1.3;
  return { versionId: value.versionId, runtimeVersion: text(value.runtimeVersion, 8) || '1', sha256: text(value.sha256, 64),
    title: text(value.title, 200), instructions: text(value.instructions, 1000),
    language: value.language === 'de' || value.language === 'en' ? value.language : 'ru',
    html: value.html, css: value.css, js: value.js, libraries: [...new Set(libraries)], initialState, stateSchema: schema, aspectRatio: aspect,
    ...(Array.isArray(value.requiredSelectors) ? { requiredSelectors: value.requiredSelectors.filter((item): item is string => typeof item === 'string' && item.length <= 80).slice(0, 12) } : {}) };
}

/** Parses one message from the sandbox port. Unknown or malformed messages yield null and are counted by the caller. */
export function parseRunnerMessage(schema: StateField[], data: unknown): RunnerMessage | null {
  if (!plain(data) || typeof data.type !== 'string') return null;
  switch (data.type) {
    case 'hello': case 'ready': return data.protocol === PROTOCOL ? { type: data.type } : null;
    case 'heartbeat': return { type: 'heartbeat' };
    case 'boot-error': return ['STATE', 'SYNTAX', 'LIBRARY', 'RUNTIME'].includes(data.stage as string)
      ? { type: 'boot-error', stage: data.stage as 'STATE', message: text(data.message, 300), line: count(data.line, 1e6) } : null;
    case 'state': { const state = parseState(schema, data.state); return state ? { type: 'state', state } : null; }
    case 'result': {
      if (!plain(data.result)) return null;
      const score = (item: unknown) => typeof item === 'number' && Number.isFinite(item) && item >= 0 && item <= 1000 ? item : null;
      return { type: 'result', result: { correct: data.result.correct === true, score: score(data.result.score), maxScore: score(data.result.maxScore), detail: text(data.result.detail, 200) } };
    }
    case 'error': return { type: 'error', message: text(data.message, 300), line: count(data.line, 1e6) };
    case 'inspect': return typeof data.id === 'string' && data.id.length <= 40 ? { type: 'inspect', id: data.id, report: {
      missing: Array.isArray(data.missing) ? data.missing.slice(0, 12).map(item => text(item, 80)) : [],
      elements: count(data.elements, 1e6), controls: count(data.controls, 1e6), textLength: count(data.textLength, 1e7),
      width: count(data.width, 1e5), height: count(data.height, 1e5), scrollHeight: count(data.scrollHeight, 1e6) } } : null;
    case 'snapshot': {
      if (typeof data.id !== 'string' || data.id.length > 40) return null;
      if (typeof data.dataUrl === 'string') return data.dataUrl.length <= LIMITS.snapshotChars && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data.dataUrl)
        ? { type: 'snapshot', id: data.id, dataUrl: data.dataUrl } : { type: 'snapshot', id: data.id, error: 'INVALID' };
      return { type: 'snapshot', id: data.id, error: text(data.error, 60) || 'ERROR' };
    }
    default: return null;
  }
}

/**
 * Merges concurrent edits: keys this client changed since `base` win, every other key follows `remote`.
 * Returns null when the merged state would not conform (the caller then adopts `remote`).
 */
export function rebaseState(schema: StateField[], base: AppState, local: AppState, remote: AppState): AppState | null {
  const merged: AppState = { ...remote };
  for (const field of schema) if (canonical(local[field.key]) !== canonical(base[field.key])) merged[field.key] = local[field.key];
  return parseState(schema, merged);
}
