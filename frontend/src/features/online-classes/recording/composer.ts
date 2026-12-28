import { RoomEvent, Track, type Participant, type RemoteTrack, type Room } from 'livekit-client';

/**
 * Draws the lesson as one picture and mixes its sound: the board on the left, the cameras in a
 * strip on the right. Only what the teacher's lesson page shows is drawn; panels, chat and
 * notifications are not. Nothing is subscribed or muted here, so the call itself never changes.
 */
export const WIDTH = 1280;
export const HEIGHT = 720;
const STRIP = 208;
const GAP = 8;

interface Box { x: number; y: number; width: number; height: number }
export function overlap(a: Box, b: Box): Box | null {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  const width = Math.min(a.x + a.width, b.x + b.width) - x, height = Math.min(a.y + a.height, b.y + b.height) - y;
  return width > 1 && height > 1 ? { x, y, width, height } : null;
}
/** The largest place inside `into` with the shape of `from`. */
export function contain(from: Box, into: Box): Box & { scale: number } {
  const scale = Math.min(into.width / from.width, into.height / from.height);
  const width = from.width * scale, height = from.height * scale;
  return { x: into.x + (into.width - width) / 2, y: into.y + (into.height - height) / 2, width, height, scale };
}

/** The frame rate goes down while drawing takes too much of the device, and slowly up again. */
export function nextFps(fps: number, wanted: number, load: number): number {
  const steps = [wanted, 8, 5].filter((step, index) => index === 0 || step < wanted);
  const at = Math.max(0, steps.indexOf(fps));
  if (load > 0.45) return steps[Math.min(at + 1, steps.length - 1)];
  if (load < 0.12) return steps[Math.max(at - 1, 0)];
  return steps[at];
}

const boxOf = (node: Element): Box => { const { x, y, width, height } = node.getBoundingClientRect(); return { x, y, width, height }; };
const shown = (node: Element) => node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';

type Drawable = HTMLCanvasElement | HTMLVideoElement | HTMLImageElement;
interface Layer { node: Element; source: Drawable | 'page'; clips: Element[] }
const LAYERS = '.whiteboard__stage, canvas, video, .interactive-template svg';

/** Scrolling parents cut off what lies outside them. */
function clipsOf(node: Element, root: Element): Element[] {
  const clips = [root];
  for (let parent = node.parentElement; parent && parent !== root; parent = parent.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(parent);
    if (overflowX !== 'visible' || overflowY !== 'visible') clips.push(parent);
  }
  return clips;
}

interface Camera { video: HTMLVideoElement; trackId: string; release: () => void }

export class LessonComposer {
  readonly stream: MediaStream;
  private readonly canvas = document.createElement('canvas');
  private readonly pen: CanvasRenderingContext2D;
  private readonly audio: AudioContext;
  private readonly output: MediaStreamAudioDestinationNode;
  private readonly sounds = new Map<string, MediaStreamAudioSourceNode>();
  private readonly cameras = new Map<string, Camera>();
  private readonly holder = document.createElement('div');
  private readonly svg = new Map<Element, HTMLImageElement>();
  private readonly worker: Worker;
  private readonly workerUrl: string;
  private layers: Layer[] = [];
  private names: { node: Element; text: string }[] = [];
  private scanned = 0;
  private measured = 0;
  private spent = 0;
  private frames = 0;
  fps: number;

  constructor(private readonly room: Room, private readonly stage: () => Element | null, private readonly wantedFps: number) {
    this.fps = wantedFps;
    this.canvas.width = WIDTH; this.canvas.height = HEIGHT;
    const pen = this.canvas.getContext('2d', { alpha: false });
    if (!pen || typeof this.canvas.captureStream !== 'function') throw new Error('This browser cannot record');
    this.pen = pen;
    // Videos must be in the page to keep playing in Safari.
    this.holder.setAttribute('aria-hidden', 'true');
    this.holder.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none';
    document.body.append(this.holder);
    this.audio = new AudioContext();
    this.output = this.audio.createMediaStreamDestination();
    // A silent source keeps the sound track running while nobody has a microphone on.
    const silence = this.audio.createGain(), hum = this.audio.createOscillator();
    silence.gain.value = 0;
    hum.connect(silence).connect(this.output); hum.start();
    this.stream = new MediaStream([...this.canvas.captureStream(wantedFps).getVideoTracks(), ...this.output.stream.getAudioTracks()]);
    this.sync();
    for (const event of CHANGES) room.on(event, this.sync);
    window.addEventListener('pointerdown', this.wake, true);
    this.wake();
    this.draw();
    // Timers of the page itself are slowed down in the background, those of a worker are not.
    this.workerUrl = URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),e.data)}'], { type: 'text/javascript' }));
    this.worker = new Worker(this.workerUrl);
    this.worker.onmessage = () => this.tick();
    this.worker.postMessage(1000 / this.fps);
  }

  /** Browsers start sound only after a click. */
  private readonly wake = () => { if (this.audio.state === 'suspended') void this.audio.resume().catch(() => undefined); };

  private people(): Participant[] {
    return [this.room.localParticipant, ...this.room.remoteParticipants.values()];
  }

  /** Matches cameras and microphones to what the room has right now. */
  private readonly sync = () => {
    const sounds = new Set<string>(), cameras = new Set<string>();
    for (const person of this.people()) {
      for (const publication of person.trackPublications.values()) {
        const media = publication.track?.mediaStreamTrack;
        if (!media || media.readyState !== 'live') continue;
        if (publication.kind === Track.Kind.Audio) {
          sounds.add(media.id);
          if (this.sounds.has(media.id)) continue;
          try {
            const source = this.audio.createMediaStreamSource(new MediaStream([media]));
            source.connect(this.output);
            this.sounds.set(media.id, source);
          } catch { /* A microphone that is just changing: the next event brings the new one. */ }
        } else if (publication.source === Track.Source.Camera && !publication.isMuted) {
          cameras.add(person.identity);
          if (this.cameras.get(person.identity)?.trackId === media.id) continue;
          this.cameras.get(person.identity)?.release();
          this.cameras.set(person.identity, this.camera(media, publication.track as RemoteTrack));
        }
      }
    }
    for (const [id, source] of this.sounds) if (!sounds.has(id)) { source.disconnect(); this.sounds.delete(id); }
    for (const [id, camera] of this.cameras) if (!cameras.has(id)) { camera.release(); this.cameras.delete(id); }
  };

  private camera(media: MediaStreamTrack, track: RemoteTrack): Camera {
    const video = document.createElement('video');
    video.muted = true; video.playsInline = true;
    video.srcObject = new MediaStream([media]);
    this.holder.append(video);
    void video.play().catch(() => undefined);
    // Tells LiveKit that a small picture is needed, also while the cameras are folded away.
    const info = { element: video, width: () => STRIP, height: () => STRIP, visible: true, pictureInPicture: false,
      visibilityChangedAt: undefined, observe() {}, stopObserving() {} };
    const remote = track as unknown as { observeElementInfo?: (info: unknown) => void; stopObservingElementInfo?: (info: unknown) => void };
    try { remote.observeElementInfo?.(info); } catch { /* Not an adaptive stream. */ }
    return { video, trackId: media.id, release: () => {
      try { remote.stopObservingElementInfo?.(info); } catch { /* Already gone. */ }
      video.srcObject = null; video.remove();
    } };
  }

  private scan(root: Element) {
    this.layers = [...root.querySelectorAll(LAYERS)].filter(node => shown(node) && !node.closest('.camera-card, .online-class-room__drawer, .online-class-room__notebook-settings'))
      .map(node => ({ node, clips: clipsOf(node, root), source: node instanceof HTMLCanvasElement || node instanceof HTMLVideoElement ? node
        : node instanceof SVGSVGElement ? this.picture(node) : 'page' as const }));
    this.names = [...root.querySelectorAll('.online-class-room__student-tile-header strong')].filter(shown)
      .map(node => ({ node, text: node.textContent?.trim() ?? '' }));
    for (const node of this.svg.keys()) if (!node.isConnected) this.svg.delete(node);
  }

  private picture(node: SVGSVGElement): HTMLImageElement {
    const image = this.svg.get(node) ?? new Image();
    this.svg.set(node, image);
    const { width, height } = node.getBoundingClientRect();
    const copy = node.cloneNode(true) as SVGSVGElement;
    copy.setAttribute('width', String(width)); copy.setAttribute('height', String(height));
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
    if (image.complete && image.src !== url) image.src = url;
    return image;
  }

  private tick() {
    const started = performance.now();
    this.draw();
    this.spent += performance.now() - started;
    this.frames++;
    if (started - this.measured < 5000) return;
    const load = this.frames ? this.spent / this.frames * this.fps / 1000 : 0;
    this.measured = started; this.spent = 0; this.frames = 0;
    this.sync();
    const fps = nextFps(this.fps, this.wantedFps, load);
    if (fps !== this.fps) { this.fps = fps; this.worker.postMessage(1000 / fps); }
  }

  private draw() {
    const { pen } = this, now = performance.now();
    pen.fillStyle = '#eef0f4';
    pen.fillRect(0, 0, WIDTH, HEIGHT);
    const root = this.stage();
    if (root) {
      if (now - this.scanned > 700) { this.scan(root); this.scanned = now; }
      this.drawBoard(boxOf(root));
    }
    this.drawPeople();
  }

  private drawBoard(root: Box) {
    if (root.width < 10 || root.height < 10) return;
    const layers = this.layers.flatMap(layer => {
      const box = boxOf(layer.node);
      let clip: Box | null = box;
      for (const parent of layer.clips) clip = clip && overlap(clip, boxOf(parent));
      return clip ? [{ ...layer, box, clip }] : [];
    });
    if (!layers.length) return;
    // Empty margins around the sheet would only make the formulas smaller.
    const names = this.names.map(name => ({ ...name, box: boxOf(name.node) }));
    const all = [...layers.map(layer => layer.clip), ...names.map(name => name.box)];
    const x = Math.min(...all.map(box => box.x)), y = Math.min(...all.map(box => box.y));
    const view = { x, y, width: Math.max(...all.map(box => box.x + box.width)) - x, height: Math.max(...all.map(box => box.y + box.height)) - y };
    const place = contain(view, { x: GAP, y: GAP, width: WIDTH - STRIP - 3 * GAP, height: HEIGHT - 2 * GAP });
    const at = (box: Box): [number, number, number, number] => [place.x + (box.x - view.x) * place.scale, place.y + (box.y - view.y) * place.scale,
      box.width * place.scale, box.height * place.scale];
    const { pen } = this;
    pen.imageSmoothingQuality = 'high';
    for (const { source, box, clip } of layers) {
      pen.save();
      pen.beginPath(); pen.rect(...at(clip)); pen.clip();
      try {
        if (source === 'page') { pen.fillStyle = '#fff'; pen.fillRect(...at(box)); }
        else if (source instanceof HTMLVideoElement) {
          if (source.videoWidth) {
            const inner = contain({ x: 0, y: 0, width: source.videoWidth, height: source.videoHeight }, box);
            pen.drawImage(source, ...at(inner));
          }
        } else if (source.width && source.height && (!(source instanceof HTMLImageElement) || source.complete && source.naturalWidth)) pen.drawImage(source, ...at(box));
      } catch { /* A picture that is just being replaced. */ }
      pen.restore();
    }
    pen.fillStyle = '#1d1d1f'; pen.textBaseline = 'middle'; pen.textAlign = 'left';
    for (const { text, box } of names) {
      const [left, top, , height] = at(box);
      pen.font = `600 ${Math.max(13, Math.min(22, height * 0.8))}px system-ui, sans-serif`;
      pen.fillText(text, left, top + height / 2);
    }
  }

  private drawPeople() {
    const { pen } = this, people = this.people().slice(0, 8);
    const height = Math.min(156, (HEIGHT - GAP) / people.length - GAP), x = WIDTH - STRIP - GAP;
    people.forEach((person, index) => {
      const y = GAP + index * (height + GAP);
      pen.save();
      pen.beginPath(); pen.rect(x, y, STRIP, height); pen.clip();
      pen.fillStyle = '#2c2c2e'; pen.fillRect(x, y, STRIP, height);
      const name = person.name || '';
      const video = this.cameras.get(person.identity)?.video;
      if (video?.videoWidth) {
        const scale = Math.max(STRIP / video.videoWidth, height / video.videoHeight);
        const w = video.videoWidth * scale, h = video.videoHeight * scale;
        try { pen.drawImage(video, x + (STRIP - w) / 2, y + (height - h) / 2, w, h); } catch { /* Next frame. */ }
      } else {
        pen.fillStyle = '#8e8e93'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
        pen.font = `600 ${height * 0.35}px system-ui, sans-serif`;
        pen.fillText(name.charAt(0).toUpperCase(), x + STRIP / 2, y + height / 2);
      }
      pen.fillStyle = 'rgba(0,0,0,.55)'; pen.fillRect(x, y + height - 22, STRIP, 22);
      pen.fillStyle = '#fff'; pen.textAlign = 'left'; pen.textBaseline = 'middle'; pen.font = '600 13px system-ui, sans-serif';
      pen.fillText(name, x + 8, y + height - 11, STRIP - 16);
      pen.restore();
    });
  }

  close() {
    this.worker.terminate();
    URL.revokeObjectURL(this.workerUrl);
    for (const event of CHANGES) this.room.off(event, this.sync);
    window.removeEventListener('pointerdown', this.wake, true);
    for (const camera of this.cameras.values()) camera.release();
    this.cameras.clear();
    this.stream.getTracks().forEach(track => track.stop());
    this.holder.remove();
    void this.audio.close().catch(() => undefined);
  }
}

const CHANGES = [RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.LocalTrackPublished,
  RoomEvent.LocalTrackUnpublished, RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.Reconnected] as const;
