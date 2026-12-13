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

/** One picture of an app's first screen for the visual self-check. Null when no picture could be made. */
export async function captureAppPicture(source: AppSource, width = 760): Promise<string | null> {
  const canvas = await capture(source, source.initialState, width);
  if (!canvas || !canvas.width || !canvas.height) return null;
  // The host redraws the pixels on a white sheet, so the upload is a plain JPEG of bounded size.
  const sheet = document.createElement('canvas');
  sheet.width = canvas.width; sheet.height = canvas.height;
  const context = sheet.getContext('2d');
  if (!context) return null;
  context.fillStyle = '#ffffff'; context.fillRect(0, 0, sheet.width, sheet.height);
  context.drawImage(canvas, 0, 0);
  const url = sheet.toDataURL('image/jpeg', 0.85);
  return url.length < 1_500_000 ? url : null;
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
  const caption = (snapshot?.title || 'Kolyn').slice(0, 90) + ' · интерактивное приложение, снимок / interaktive App, Momentaufnahme';
  context.fillText(caption, x + bar * 0.4, y + bar / 2, width - bar * 0.8);
  const image = snapshot?.image, innerHeight = height - bar;
  if (image && image.width > 0 && image.height > 0) {
    const scale = Math.min(width / image.width, innerHeight / image.height);
    const w = image.width * scale, h = image.height * scale;
    context.drawImage(image, x + (width - w) / 2, y + bar + (innerHeight - h) / 2, w, h);
  } else {
    context.fillStyle = '#586579'; context.textAlign = 'center';
    context.font = `${Math.round(Math.max(14, bar * 0.5))}px system-ui, Arial, sans-serif`;
    context.fillText('Снимок недоступен. Приложение сохранено в уроке.', x + width / 2, y + bar + innerHeight / 2 - bar * 0.4, width - 24);
    context.fillText('Momentaufnahme nicht verfügbar. Die App bleibt im Unterricht gespeichert.', x + width / 2, y + bar + innerHeight / 2 + bar * 0.4, width - 24);
  }
  context.restore();
  context.strokeStyle = '#c9d3df'; context.lineWidth = 1.5; context.stroke();
  context.restore();
}
