import { type LocalTrackPublication, type Room, RoomEvent, Track } from 'livekit-client';
import { HELP_SCREEN_NAME } from './sharedScreens';

/**
 * Photos of the lesson page instead of a screen capture.
 *
 * Tablets and phones have no getDisplayMedia, so the site draws its own page
 * into a canvas about once a second and publishes that canvas as the pupil's
 * screen. While the pupil touches the page, the ink and the finger are painted
 * on top many times a second, so writing looks like video. Only the lesson room is drawn: nothing outside this page can be seen.
 */
export const PHOTO_PAUSE_MS = 1000;
/** The iPad is not left photographing itself when both sides forget about it. */
export const PHOTO_LIMIT_MS = 10 * 60_000;
const LONGEST_SIDE = 1600;
/** After the finger or pencil lifts, the page gets a moment to react first. */
const SETTLE_MS = 200;
/** How often ink and finger are repainted while the pupil touches the page. */
const LIVE_MS = 100;
/** Islands that lie over the board: live ink must not be painted across them. */
const ISLANDS = '.online-class-room__topbar > *, .online-class-room__controls > *, .online-class-room__drawer, '
  + '.online-class-room__videos-drawer .camera-card, .online-class-room__notebook-settings, .board-toolbar, .whiteboard__zoom';
/** Elements that talk about the photos do not belong in them. */
export const PHOTO_IGNORE_ATTRIBUTE = 'data-no-page-photo';

export function supportsPagePhotos(): boolean {
  return typeof HTMLCanvasElement !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
}

async function photograph(element: HTMLElement): Promise<HTMLCanvasElement> {
  // Loaded only when a teacher asks for help with a tablet.
  const { default: html2canvas } = await import('html2canvas-pro');
  const { width, height } = element.getBoundingClientRect();
  return html2canvas(element, {
    logging: false,
    scale: Math.min(1.5, LONGEST_SIDE / Math.max(width, height, 1)),
    ignoreElements: node => node.hasAttribute(PHOTO_IGNORE_ATTRIBUTE),
  });
}

/**
 * Starts sharing and resolves with a function that stops it. `onEnded` is
 * called once when it ends for any reason, including a lost connection.
 */
export async function startPagePhotos(room: Room, element: HTMLElement, onEnded: () => void,
  takePhoto: (element: HTMLElement) => Promise<HTMLCanvasElement> = photograph): Promise<() => void> {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  let base: HTMLCanvasElement | undefined;
  let boards: { canvas: HTMLCanvasElement; box: DOMRect }[] = [];
  let islands: DOMRect[] = [];
  let finger: { x: number; y: number } | null = null;
  const visible = (node: Element) => node.getClientRects().length > 0;
  /** The last photo with the current ink and the finger on top. */
  const paintLive = () => {
    if (!base) return;
    const room = element.getBoundingClientRect();
    const scale = base.width / Math.max(1, room.width);
    context.drawImage(base, 0, 0);
    for (const { canvas: board, box } of boards) {
      const now = board.getBoundingClientRect();
      // A page that moved no longer matches the photo; the next photo shows it.
      if (!board.width || !board.height || Math.abs(now.x - box.x) > 1 || Math.abs(now.y - box.y) > 1
        || Math.abs(now.width - box.width) > 1) continue;
      context.drawImage(board, (box.x - room.x) * scale, (box.y - room.y) * scale, box.width * scale, box.height * scale);
    }
    for (const box of islands) {
      const x = Math.max(0, (box.x - room.x) * scale), y = Math.max(0, (box.y - room.y) * scale);
      const width = Math.min(base.width - x, box.width * scale), height = Math.min(base.height - y, box.height * scale);
      if (width > 0 && height > 0) context.drawImage(base, x, y, width, height, x, y, width, height);
    }
    if (finger) {
      context.beginPath();
      context.arc((finger.x - room.x) * scale, (finger.y - room.y) * scale, 14 * scale, 0, Math.PI * 2);
      context.fillStyle = 'rgba(0,113,227,.35)';
      context.fill();
    }
  };
  const draw = async () => {
    const nextBoards = [...element.querySelectorAll('canvas')].filter(visible)
      .map(board => ({ canvas: board, box: board.getBoundingClientRect() }));
    const nextIslands = [...element.querySelectorAll(ISLANDS)].filter(visible).map(node => node.getBoundingClientRect());
    const photo = await takePhoto(element);
    base = photo;
    boards = nextBoards;
    islands = nextIslands;
    // Turning the tablet changes the shape of the picture.
    if (canvas.width !== photo.width || canvas.height !== photo.height) {
      canvas.width = photo.width;
      canvas.height = photo.height;
    }
    context.drawImage(photo, 0, 0);
  };

  await draw();
  const track = canvas.captureStream(10).getVideoTracks()[0];
  let publication: LocalTrackPublication | undefined;
  let ended = false;
  let touching = false;
  let failures = 0;
  let timer: number | undefined;

  const schedule = (delay: number) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void tick(), delay);
  };
  let drawing = false;
  const tick = async () => {
    // Never compete with a stroke or a tap: the photo waits until it is over.
    if (ended || drawing || touching) return;
    drawing = true;
    const started = Date.now();
    try {
      await draw();
      failures = 0;
    } catch {
      failures += 1;
    }
    drawing = false;
    if (ended) return;
    if (failures >= 3) { stop(); return; }
    if (touching) return;
    // A slow tablet gets longer pauses, so photos never take most of its time.
    schedule(Math.max(PHOTO_PAUSE_MS, (Date.now() - started) * 4));
  };
  let live: number | undefined;
  const point = (event: Event) => {
    const { clientX: x, clientY: y } = event as PointerEvent;
    if (touching && Number.isFinite(x) && Number.isFinite(y)) finger = { x, y };
  };
  const down = (event: Event) => {
    touching = true;
    point(event);
    window.clearInterval(live);
    live = window.setInterval(paintLive, LIVE_MS);
  };
  const up = () => {
    touching = false;
    finger = null;
    window.clearInterval(live);
    // The teacher should see soon what a tap did.
    if (!drawing) schedule(SETTLE_MS);
  };
  const unpublished = (gone: LocalTrackPublication) => { if (gone === publication) stop(); };
  const limit = window.setTimeout(() => stop(), PHOTO_LIMIT_MS);

  function stop() {
    if (ended) return;
    ended = true;
    window.clearTimeout(timer);
    window.clearTimeout(limit);
    window.clearInterval(live);
    window.removeEventListener('pointerdown', down, true);
    window.removeEventListener('pointermove', point, true);
    window.removeEventListener('pointerup', up, true);
    window.removeEventListener('pointercancel', up, true);
    room.off(RoomEvent.LocalTrackUnpublished, unpublished);
    room.off(RoomEvent.Disconnected, stop);
    void room.localParticipant.unpublishTrack(track).catch(() => undefined);
    track.stop();
    onEnded();
  }

  try {
    publication = await room.localParticipant.publishTrack(track, {
      source: Track.Source.ScreenShare,
      name: HELP_SCREEN_NAME,
      simulcast: false,
      videoEncoding: { maxBitrate: 1_500_000, maxFramerate: 10 },
    });
  } catch (error) {
    ended = true;
    window.clearTimeout(limit);
    track.stop();
    throw error;
  }
  window.addEventListener('pointerdown', down, true);
  window.addEventListener('pointermove', point, true);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', up, true);
  room.on(RoomEvent.LocalTrackUnpublished, unpublished);
  room.on(RoomEvent.Disconnected, stop);
  // A canvas sends a frame only when it is painted: paint again right after joining.
  schedule(SETTLE_MS);
  return stop;
}
