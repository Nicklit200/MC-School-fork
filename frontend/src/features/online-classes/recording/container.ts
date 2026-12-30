/**
 * MediaRecorder writes a live stream. While it passes by, this module reads how long the video is
 * and where its pictures start, without changing a byte: the length is told to the server, and a
 * stream that holds only a header is known to be no recording at all.
 */
export interface Entry { offset: number; time: number; key: boolean; size: number; duration: number }

/** Plain data on purpose: it is stored between parts and survives a page reload. */
export interface ContainerState {
  kind: 'webm' | 'mp4';
  /** Bytes seen so far. */
  length: number;
  /** Bytes of the current element that need no reading. */
  skip: number;
  pending: Uint8Array;
  head: Uint8Array;
  /** Where the header ends and media begins; 0 until known. */
  mediaStart: number;
  entries: Entry[];
  /** WebM: milliseconds. MP4: units of the video track. */
  end: number;
  timescale: number;
  videoTrack: number;
  /** WebM: position right after the Segment header. */
  segmentStart: number;
  /** Something unexpected: the file stays as the browser made it. */
  broken: boolean;
  defaults: Record<string, { duration: number; flags: number }>;
}

export function newContainer(mimeType: string): ContainerState {
  return { kind: mimeType.startsWith('video/mp4') ? 'mp4' : 'webm', length: 0, skip: 0, pending: new Uint8Array(0),
    head: new Uint8Array(0), mediaStart: 0, entries: [], end: 0, timescale: 0, videoTrack: 0, segmentStart: 0, broken: false, defaults: {} };
}

export function join(...parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { result.set(part, at); at += part.length; }
  return result;
}

const HEAD_LIMIT = 1024 * 1024;

export function feed(state: ContainerState, chunk: Uint8Array): void {
  if (state.broken) { state.length += chunk.length; return; }
  if (!state.mediaStart) {
    state.head = join(state.head, chunk);
    if (state.head.length > HEAD_LIMIT) state.broken = true;
  }
  // Position of the first byte of `data` in the file.
  let base = state.length - state.pending.length;
  const data = state.pending.length ? join(state.pending, chunk) : chunk;
  state.length += chunk.length;
  let at = 0;
  while (at < data.length && !state.broken) {
    if (state.skip) {
      const step = Math.min(state.skip, data.length - at);
      state.skip -= step; at += step;
      continue;
    }
    const used = state.kind === 'webm' ? webm(state, data, at, base + at) : mp4(state, data, at, base + at);
    if (used < 0) break;
    at += used;
  }
  base += at;
  state.pending = state.broken ? new Uint8Array(0) : data.slice(at);
  if (state.pending.length > 4 * HEAD_LIMIT) state.broken = true;
  if (state.mediaStart) state.head = state.head.length > state.mediaStart ? state.head.slice(0, state.mediaStart) : state.head;
}

/** Length of the recording in seconds, as far as the stream says. */
export function seconds(state: ContainerState): number {
  return state.kind === 'webm' ? state.end / 1000 : state.timescale ? state.end / state.timescale : 0;
}

// --- WebM ------------------------------------------------------------------

const SEGMENT = 0x18538067, CLUSTER = 0x1f43b675,
  TIMECODE = 0xe7, SIMPLE = 0xa3, GROUP = 0xa0, BLOCK = 0xa1;

/** An EBML number: its value and byte length. `unknown` marks a live element without a size. */
function vint(data: Uint8Array, at: number, keepMarker: boolean): { value: number; bytes: number; unknown: boolean } | null {
  if (at >= data.length) return null;
  const first = data[at];
  const bytes = Math.clz32(first) - 23;
  if (first === 0 || bytes > 8) return { value: -1, bytes: 0, unknown: false };
  if (at + bytes > data.length) return null;
  let value = keepMarker ? first : first & (0xff >> bytes);
  let ones = (first & (0xff >> bytes)) === 0xff >> bytes;
  for (let index = 1; index < bytes; index++) { value = value * 256 + data[at + index]; ones &&= data[at + index] === 0xff; }
  return { value, bytes, unknown: ones };
}
const uint = (data: Uint8Array, at: number, bytes: number) => {
  let value = 0;
  for (let index = 0; index < bytes; index++) value = value * 256 + data[at + index];
  return value;
};

function webm(state: ContainerState, data: Uint8Array, at: number, position: number): number {
  const id = vint(data, at, true);
  if (!id) return -1;
  if (!id.bytes) { state.broken = true; return -1; }
  const size = vint(data, at + id.bytes, false);
  if (!size) return -1;
  const header = id.bytes + size.bytes;
  if (id.value === SEGMENT) { state.segmentStart = position + header; return header; }
  if (id.value === CLUSTER) {
    if (!state.mediaStart) state.mediaStart = position;
    state.entries.push({ offset: position, time: -1, key: false, size: 0, duration: 0 });
    return header;
  }
  if (size.unknown || !size.bytes) { state.broken = true; return -1; }
  const cluster = state.entries[state.entries.length - 1];
  if (id.value === GROUP) return header;
  if (id.value === TIMECODE && cluster) {
    if (at + header + size.value > data.length) return -1;
    cluster.time = uint(data, at + header, size.value);
    return header + size.value;
  }
  if ((id.value === SIMPLE || id.value === BLOCK) && cluster) {
    if (at + header + 12 > data.length && at + header + size.value > data.length) return -1;
    const track = vint(data, at + header, false);
    if (!track) return -1;
    const after = at + header + track.bytes;
    const relative = (data[after] << 8 | data[after + 1]) << 16 >> 16;
    state.end = Math.max(state.end, cluster.time + relative);
    if (!state.videoTrack && state.head.length) state.videoTrack = webmVideoTrack(state.head);
    if (track.value === state.videoTrack && id.value === SIMPLE && data[after + 2] & 0x80) cluster.key = true;
    state.skip = size.value;
    return header;
  }
  state.skip = size.value;
  return header;
}

/** Children of the element whose payload is data[from..to). */
function* children(data: Uint8Array, from: number, to: number) {
  let at = from;
  while (at < to) {
    const id = vint(data, at, true), size = id && vint(data, at + id.bytes, false);
    if (!id?.bytes || !size?.bytes) return;
    const start = at + id.bytes + size.bytes;
    const end = size.unknown ? to : start + size.value;
    yield { id: id.value, at, start, end };
    at = end;
  }
}

function webmVideoTrack(head: Uint8Array): number {
  for (const top of children(head, 0, head.length)) {
    if (top.id !== SEGMENT) continue;
    for (const part of children(head, top.start, head.length)) {
      if (part.id !== 0x1654ae6b) continue;
      for (const track of children(head, part.start, part.end)) {
        let number = 0, type = 0;
        for (const field of children(head, track.start, track.end)) {
          if (field.id === 0xd7) number = uint(head, field.start, field.end - field.start);
          if (field.id === 0x83) type = uint(head, field.start, field.end - field.start);
        }
        if (type === 1) return number;
      }
    }
  }
  return 0;
}

// --- MP4 (fragmented) --------------------------------------------------------

const type = (data: Uint8Array, at: number) => String.fromCharCode(data[at], data[at + 1], data[at + 2], data[at + 3]);
interface Box { type: string; at: number; start: number; end: number }
function* boxes(data: Uint8Array, from: number, to: number): Generator<Box> {
  for (let at = from; at + 8 <= to;) {
    let size = uint(data, at, 4), start = at + 8;
    if (size === 1) { size = uint(data, at + 8, 8); start = at + 16; }
    if (size < 8) return;
    yield { type: type(data, at + 4), at, start, end: at + size };
    at += size;
  }
}
const child = (data: Uint8Array, box: Box | undefined, name: string) => box && [...boxes(data, box.start, box.end)].find(item => item.type === name);

function mp4(state: ContainerState, data: Uint8Array, at: number, position: number): number {
  if (at + 16 > data.length) return -1;
  let size = uint(data, at, 4);
  const name = type(data, at + 4);
  if (size === 1) size = uint(data, at + 8, 8);
  if (size < 8) { state.broken = true; return -1; }
  if (name === 'moov' || name === 'moof') {
    if (at + size > data.length) return -1;
    const box = { type: name, at, start: at + 8, end: at + size };
    if (name === 'moov') readMovie(state, data, box); else readFragment(state, data, box, position);
    return size;
  }
  const last = state.entries[state.entries.length - 1];
  if (last) last.size += size;
  else if (name !== 'ftyp' && name !== 'free' && name !== 'skip') state.broken = true;
  state.skip = size;
  return 0;
}

function readMovie(state: ContainerState, data: Uint8Array, movie: Box) {
  const extends_ = child(data, movie, 'mvex');
  for (const track of boxes(data, movie.start, movie.end)) {
    if (track.type !== 'trak') continue;
    const header = child(data, track, 'tkhd'), media = child(data, track, 'mdia');
    const handler = child(data, media, 'hdlr'), time = child(data, media, 'mdhd');
    if (!header || !handler || !time || type(data, handler.start + 8) !== 'vide') continue;
    state.videoTrack = uint(data, header.start + (data[header.start] ? 20 : 12), 4);
    state.timescale = uint(data, time.start + (data[time.start] ? 20 : 12), 4);
  }
  if (!extends_ || !state.videoTrack || !state.timescale) { state.broken = true; return; }
  for (const box of boxes(data, extends_.start, extends_.end)) {
    if (box.type === 'trex') state.defaults[uint(data, box.start + 4, 4)] = { duration: uint(data, box.start + 12, 4), flags: uint(data, box.start + 20, 4) };
  }
}

function readFragment(state: ContainerState, data: Uint8Array, fragment: Box, position: number) {
  if (!state.mediaStart) state.mediaStart = position;
  const entry: Entry = { offset: position, time: -1, key: false, size: fragment.end - fragment.at, duration: 0 };
  state.entries.push(entry);
  for (const track of boxes(data, fragment.start, fragment.end)) {
    if (track.type !== 'traf') continue;
    const header = child(data, track, 'tfhd');
    if (!header) continue;
    const flags = uint(data, header.start + 1, 3), id = uint(data, header.start + 4, 4);
    // An absolute position would no longer fit once the header grows.
    if (flags & 1) { state.broken = true; return; }
    if (id !== state.videoTrack) continue;
    let at = header.start + 8, { duration, flags: sampleFlags } = state.defaults[id] ?? { duration: 0, flags: 0 };
    if (flags & 2) at += 4;
    if (flags & 8) { duration = uint(data, at, 4); at += 4; }
    if (flags & 16) at += 4;
    if (flags & 32) sampleFlags = uint(data, at, 4);
    const time = child(data, track, 'tfdt');
    if (time && entry.time < 0) entry.time = uint(data, time.start + 4, data[time.start] ? 8 : 4);
    let first = true;
    for (const run of boxes(data, track.start, track.end)) {
      if (run.type !== 'trun') continue;
      const runFlags = uint(data, run.start + 1, 3), count = uint(data, run.start + 4, 4);
      let cursor = run.start + 8;
      if (runFlags & 1) cursor += 4;
      let firstFlags = sampleFlags;
      if (runFlags & 4) { firstFlags = uint(data, cursor, 4); cursor += 4; }
      const fields = [0x100, 0x200, 0x400, 0x800].map(flag => runFlags & flag ? 4 : 0);
      const step = fields[0] + fields[1] + fields[2] + fields[3];
      if (first && runFlags & 0x400 && !(runFlags & 4)) firstFlags = uint(data, cursor + fields[0] + fields[1], 4);
      if (first && count) entry.key = !(firstFlags & 0x10000);
      first = false;
      for (let index = 0; index < count; index++, cursor += step) entry.duration += fields[0] ? uint(data, cursor, 4) : duration;
    }
  }
  if (entry.time >= 0) state.end = Math.max(state.end, entry.time + entry.duration);
}
