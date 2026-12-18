/**
 * Static pictures of generated apps for the lesson PDF.
 *
 * Each app is started once more in a hidden sandbox with its saved state, read-only, and asked for a
 * raster of what it shows. The sandbox stays fully locked: the picture crosses the boundary as PNG
 * pixels and is redrawn by the host. If anything fails the page gets a labelled placeholder instead.
 */
import type { Shape } from '../annotations';
import { canonical, parseState, type AppSource } from './protocol';
import { SandboxSession, offscreenMount, waitUntilReady } from './sandbox';
import { loadAppSource } from './sourceCache';

function isUkrainian(): boolean {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem('language') === 'UK'; } catch { return false; }
}

export interface AppSnapshot { title: string; image: HTMLCanvasElement | null }
const SETTLE_MS = 900;
const results = new Map<string, AppSnapshot>();
export const snapshotKey = (shape: Shape) => (shape.app?.versionId ?? '') + '|' + canonical(shape.app?.state ?? {});
export const readAppSnapshot = (shape: Shape) => results.get(snapshotKey(shape));
export const clearAppSnapshots = () => results.clear();

async function capture(source: AppSource, state: unknown, width: number): Promise<HTMLCanvasElement | null> {
  const valid = parseState(source.stateSchema, state) ?? source.initialState;
  const mount = offscreenMount(source.aspectRatio);
  const { session, failure } = await waitUntilReady(callbacks => new SandboxSession(mount, source, valid, true, callbacks));
  try {
    if (failure) return null;
    await new Promise(resolve => window.setTimeout(resolve, SETTLE_MS)); // fonts, first frames, 3D scene
    return await session.snapshot(width);
  } catch { return null; }
  finally { session.destroy(); mount.remove(); }
}

/** Only synthetic initial state in a disposable sandbox, no board state or result listeners. */
export async function captureAppPicture(source: AppSource, width = 760): Promise<string | null> {
  const mount = offscreenMount(source.aspectRatio);
  const { session, failure } = await waitUntilReady(callbacks =>
    new SandboxSession(mount, source, source.initialState, false, callbacks));
  try {
    if (failure) return null;
    await new Promise(resolve => window.setTimeout(resolve, SETTLE_MS));
    const frames = [await session.snapshot(width)];
    for (const probe of [0, 0.5, 1] as const) {
      try { frames.push(await session.snapshot(width, probe)); }
      catch { break; } // No slider or interrupted capture: retain the original picture.
    }
    return reviewSheet(frames, width, source.aspectRatio);
  } finally { session.destroy(); mount.remove(); }
}

// A fixed-size sheet keeps even adversarial image dimensions bounded. No app HTML crosses the boundary.
function reviewSheet(frames: HTMLCanvasElement[], width: number, aspect: number): string | null {
  const sheet = document.createElement('canvas');
  const cols = frames.length === 4 ? 2 : 1;
  const height = Math.round(width / aspect);
  const row = height + 32;
  sheet.width = cols * width;
  sheet.height = cols * row;
  const context = sheet.getContext('2d');
  if (!context) return null;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = 'bold 18px sans-serif';
  context.fillStyle = '#172033';
  for (let i = 0; i < cols * cols; i++) {
    const x = (i % cols) * width, y = Math.floor(i / cols) * row;
    context.fillText(['START', 'MIN', 'MID', 'MAX'][i], x + 12, y + 23);
    context.drawImage(frames[i], x, y + 32, width, height);
  }
  for (const quality of [0.9, 0.75, 0.55]) {
    const url = sheet.toDataURL('image/jpeg', quality);
    if (url.startsWith('data:image/jpeg;base64,') && url.length < 1_500_000) return url;
  }
  return cols === 2 ? reviewSheet([frames[0]], width, aspect) : null;
}

/** Prepares pictures for every app among `shapes`. Never throws: export must not fail because of one app. */
export async function prepareAppSnapshots(classId: string, shapes: Shape[], width = 1400): Promise<void> {
  for (const shape of shapes) {
    if (shape.kind !== 'app' || !shape.app) continue;
    const key = snapshotKey(shape);
    if (results.has(key)) continue;
    let entry: AppSnapshot = { title: '', image: null };
    try {
      const source = await loadAppSource(classId, shape.app.versionId);
      entry = { title: source.title, image: await capture(source, shape.app.state, width) };
    } catch { /* placeholder */ }
    results.set(key, entry);
  }
}

/** Draws one app frame onto an export canvas: host caption, then the picture or a placeholder. */
export function drawAppSnapshot(context: CanvasRenderingContext2D, snapshot: AppSnapshot | undefined, x: number, y: number, width: number, height: number) {
  const bar = Math.max(18, Math.min(34, height * 0.07)), radius = 10;
  context.save();
  context.beginPath();
  context.roundRect?.(x, y, width, height, radius);
  if (!context.roundRect) context.rect(x, y, width, height);
  context.fillStyle = '#ffffff'; context.fill();
  context.save(); context.clip();
  context.fillStyle = '#f5f7fa'; context.fillRect(x, y, width, bar);
  context.fillStyle = '#172033'; context.textBaseline = 'middle'; context.textAlign = 'left';
  context.font = `600 ${Math.round(bar * 0.48)}px system-ui, Arial, sans-serif`;
  const caption = (snapshot?.title || 'Kolyn').slice(0, 90) + (isUkrainian()
    ? ' · інтерактивний застосунок, знімок / interaktive App, Momentaufnahme'
    : ' · интерактивное приложение, снимок / interaktive App, Momentaufnahme');
  context.fillText(caption, x + bar * 0.4, y + bar / 2, width - bar * 0.8);
  const image = snapshot?.image, innerHeight = height - bar;
  if (image && image.width > 0 && image.height > 0) {
    const scale = Math.min(width / image.width, innerHeight / image.height);
    const w = image.width * scale, h = image.height * scale;
    context.drawImage(image, x + (width - w) / 2, y + bar + (innerHeight - h) / 2, w, h);
  } else {
    context.fillStyle = '#586579'; context.textAlign = 'center';
    context.font = `${Math.round(Math.max(14, bar * 0.5))}px system-ui, Arial, sans-serif`;
    context.fillText(isUkrainian() ? 'Знімок недоступний. Застосунок збережено в уроці.' : 'Снимок недоступен. Приложение сохранено в уроке.', x + width / 2, y + bar + innerHeight / 2 - bar * 0.4, width - 24);
    context.fillText('Momentaufnahme nicht verfügbar. Die App bleibt im Unterricht gespeichert.', x + width / 2, y + bar + innerHeight / 2 + bar * 0.4, width - 24);
  }
  context.restore();
  context.strokeStyle = '#c9d3df'; context.lineWidth = 1.5; context.stroke();
  context.restore();
}
