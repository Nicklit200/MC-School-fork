/**
 * Runs one generated app in an isolated frame and speaks the port protocol with it.
 *
 * Isolation comes from the browser, not from this file: the iframe has sandbox="allow-scripts" only
 * (never allow-same-origin), so its document has an opaque origin, and the runtime is served with a
 * Content Security Policy that blocks every network request. This class adds: a private MessageChannel
 * per instance, schema validation of everything received, rate limiting, a watchdog and kill switches.
 */
import { LIMITS, LOGICAL_WIDTH, PROTOCOL, parseRunnerMessage, sameState,
  type AppResult, type AppSource, type AppState, type InspectReport } from './protocol';

export type SandboxStatus = 'loading' | 'ready' | 'failed' | 'frozen';
export interface SandboxFailure { code: string; detail: string }
export interface SandboxCallbacks {
  onStatus?(status: SandboxStatus, failure?: SandboxFailure): void;
  /** A user-driven state change inside the app. Already validated against the schema. */
  onState?(state: AppState): void;
  onResult?(result: AppResult): void;
  onRuntimeError?(message: string, line: number): void;
}

const configured = (import.meta.env?.VITE_KOLYN_RUNTIME_ORIGIN as string | undefined)?.replace(/\/+$/, '') ?? '';
/** Same host by default. A dedicated origin can be configured without code changes. */
export const runtimeUrl = (version: string) => `${configured}/kolyn-runtime/v${/^[0-9]{1,3}$/.test(version) ? version : '1'}/runner.html`;

const FEATURES = ['accelerometer', 'autoplay', 'camera', 'clipboard-read', 'clipboard-write',
  'display-capture', 'encrypted-media', 'fullscreen', 'geolocation', 'gyroscope', 'hid', 'magnetometer', 'microphone', 'midi',
  'payment', 'picture-in-picture', 'publickey-credentials-get', 'screen-wake-lock', 'serial', 'usb', 'xr-spatial-tracking'];
const BOOT_TIMEOUT_MS = 20_000, FROZEN_AFTER_MS = 6_000;

export class SandboxSession {
  readonly iframe: HTMLIFrameElement;
  private port: MessagePort | null = null;
  private status: SandboxStatus = 'loading';
  private loads = 0;
  private lastBeat = 0;
  private bootTimer = 0;
  private watchdog = 0;
  private windowStart = 0;
  private windowCount = 0;
  private errors = 0;
  private state: AppState;
  private readonly pending = new Map<string, { resolve(value: never): void; reject(error: Error): void; timer: number }>();
  private destroyed = false;

  constructor(container: HTMLElement, private readonly source: AppSource, state: AppState,
      private readOnly: boolean, private readonly callbacks: SandboxCallbacks = {}) {
    this.state = state;
    const iframe = document.createElement('iframe');
    // The only sandbox token. allow-same-origin must never be added: it would hand the app this origin.
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.setAttribute('allow', FEATURES.map(feature => `${feature} 'none'`).join('; '));
    iframe.setAttribute('referrerpolicy', 'no-referrer');
    iframe.setAttribute('title', source.title || 'Kolyn');
    iframe.setAttribute('scrolling', 'no');
    iframe.className = 'generated-app__frame';
    iframe.width = String(LOGICAL_WIDTH);
    iframe.height = String(Math.round(LOGICAL_WIDTH / source.aspectRatio));
    // The mount decides the layout size (800 px wide on a board, narrower inside a chat message).
    if (container.style.width && container.style.height) { iframe.style.width = '100%'; iframe.style.height = '100%'; }
    iframe.addEventListener('load', this.onLoad);
    iframe.src = runtimeUrl(source.runtimeVersion);
    this.iframe = iframe;
    container.appendChild(iframe);
    this.bootTimer = window.setTimeout(() => this.fail('BOOT_TIMEOUT', 'The app did not start in time'), BOOT_TIMEOUT_MS);
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private onVisibility = () => { this.lastBeat = performance.now(); };

  private onLoad = () => {
    if (this.destroyed) return;
    // The runtime document loads exactly once. A second load means the app navigated its frame: kill it.
    if (++this.loads > 1) { this.fail('NAVIGATION', 'The app tried to leave its page'); return; }
    const target = this.iframe.contentWindow;
    if (!target) { this.fail('BOOT_TIMEOUT', 'No frame window'); return; }
    const channel = new MessageChannel();
    this.port = channel.port1;
    this.port.onmessage = this.onMessage;
    // An opaque origin cannot be named, so '*' is required. The port is the capability, and it is
    // delivered to whatever document is in OUR sandboxed frame; nothing secret is ever sent over it.
    target.postMessage({ type: 'mc-kolyn-connect', protocol: PROTOCOL }, '*', [channel.port2]);
  };

  private allow(): boolean {
    const now = performance.now();
    if (now - this.windowStart > 1000) { this.windowStart = now; this.windowCount = 0; }
    return ++this.windowCount <= LIMITS.messagesPerSecond;
  }

  private onMessage = (event: MessageEvent) => {
    if (this.destroyed || this.status === 'failed') return;
    const message = parseRunnerMessage(this.source.stateSchema, event.data);
    if (!message) return;
    if (message.type === 'heartbeat') { this.lastBeat = performance.now(); if (this.status === 'frozen') this.setStatus('ready'); return; }
    if (!this.allow()) return; // Flooding is dropped, never queued.
    switch (message.type) {
      case 'hello':
        if (this.status !== 'loading') return;
        this.port?.postMessage({ type: 'init', protocol: PROTOCOL, readOnly: this.readOnly, language: this.source.language,
          source: { html: this.source.html, css: this.source.css, js: this.source.js, libraries: this.source.libraries },
          schema: this.source.stateSchema, initialState: this.source.initialState, state: this.state });
        return;
      case 'ready':
        if (this.status !== 'loading') return;
        window.clearTimeout(this.bootTimer);
        this.lastBeat = performance.now();
        this.watchdog = window.setInterval(() => {
          if (document.visibilityState !== 'visible' || this.status !== 'ready') return;
          if (performance.now() - this.lastBeat > FROZEN_AFTER_MS) this.setStatus('frozen', { code: 'FROZEN', detail: 'The app stopped responding' });
        }, 1000);
        this.setStatus('ready');
        return;
      case 'boot-error':
        this.fail('BOOT_' + message.stage, message.line ? `${message.message} (line ${message.line})` : message.message);
        return;
      case 'state':
        if (this.readOnly || this.status === 'loading' || sameState(message.state, this.state)) return;
        this.state = message.state;
        this.callbacks.onState?.(message.state);
        return;
      case 'result': if (!this.readOnly) this.callbacks.onResult?.(message.result); return;
      case 'error': if (this.errors++ < LIMITS.errorsPerSession) this.callbacks.onRuntimeError?.(message.message, message.line); return;
      case 'inspect': this.settle(message.id, message.report); return;
      case 'snapshot': this.settle(message.id, message.dataUrl ?? null, message.error); return;
    }
  };

  private settle(id: string, value: unknown, error?: string) {
    const entry = this.pending.get(id);
    if (!entry) return;
    this.pending.delete(id);
    window.clearTimeout(entry.timer);
    if (value == null) entry.reject(new Error(error || 'failed')); else entry.resolve(value as never);
  }
  private ask<T>(message: Record<string, unknown>, timeoutMs: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (this.status !== 'ready' || !this.port) { reject(new Error('not ready')); return; }
      const id = crypto.randomUUID();
      const timer = window.setTimeout(() => { this.pending.delete(id); reject(new Error('timeout')); }, timeoutMs);
      this.pending.set(id, { resolve: resolve as (value: never) => void, reject, timer });
      this.port.postMessage({ ...message, id });
    });
  }

  private setStatus(status: SandboxStatus, failure?: SandboxFailure) {
    if (this.status === status) return;
    this.status = status;
    this.callbacks.onStatus?.(status, failure);
  }
  private fail(code: string, detail: string) {
    if (this.destroyed || this.status === 'failed') return;
    this.teardown();
    this.setStatus('failed', { code, detail: detail.slice(0, 300) });
  }
  private teardown() {
    window.clearTimeout(this.bootTimer);
    window.clearInterval(this.watchdog);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.iframe.removeEventListener('load', this.onLoad);
    for (const entry of this.pending.values()) { window.clearTimeout(entry.timer); entry.reject(new Error('closed')); }
    this.pending.clear();
    if (this.port) { this.port.onmessage = null; this.port.close(); this.port = null; }
    this.iframe.remove(); // Removing the frame discards its document, timers and workers.
  }

  get currentStatus() { return this.status; }
  get currentState() { return this.state; }

  /** Pushes an authoritative state (from the server or a reset) into the app. */
  setState(state: AppState, reason: 'remote' | 'reset' = 'remote') {
    if (sameState(state, this.state)) return;
    this.state = state;
    if (this.status === 'ready' || this.status === 'frozen') this.port?.postMessage({ type: 'state', state, source: reason });
  }
  setReadOnly(readOnly: boolean) {
    this.readOnly = readOnly;
    this.port?.postMessage({ type: 'readonly', readOnly });
  }
  inspect(selectors: string[]): Promise<InspectReport> { return this.ask<InspectReport>({ type: 'inspect', selectors }, 4000); }

  /**
   * A raster image of what the app shows. The picture is produced by untrusted code, so it is only ever
   * decoded as an image and redrawn here: it can be wrong or misleading, but it cannot carry behaviour.
   */
  async snapshot(width: number, probe?: 0 | 0.5 | 1): Promise<HTMLCanvasElement> {
    const dataUrl = await this.ask<string>({ type: 'snapshot', probe, width: Math.min(LIMITS.snapshotSide, Math.max(200, Math.round(width))) }, 8000);
    const image = new Image();
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('decode')); image.src = dataUrl; });
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth > LIMITS.snapshotSide || image.naturalHeight > LIMITS.snapshotSide) throw new Error('size');
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas');
    context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0);
    return canvas;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.teardown();
  }
}

/** Creates an invisible, non-interactive mount for validation and export runs. */
export function offscreenMount(aspectRatio: number): HTMLDivElement {
  const mount = document.createElement('div');
  mount.setAttribute('aria-hidden', 'true');
  mount.inert = true;
  Object.assign(mount.style, { position: 'fixed', left: '0', top: '0', width: LOGICAL_WIDTH + 'px', height: Math.round(LOGICAL_WIDTH / aspectRatio) + 'px',
    opacity: '0', pointerEvents: 'none', zIndex: '-1', overflow: 'hidden' });
  document.body.appendChild(mount);
  return mount;
}

export function waitUntilReady(start: (callbacks: SandboxCallbacks) => SandboxSession, extra: SandboxCallbacks = {}): Promise<{ session: SandboxSession; failure?: SandboxFailure }> {
  return new Promise(resolve => {
    let session: SandboxSession | undefined, done = false, early: SandboxFailure | undefined, earlyStatus: SandboxStatus | undefined;
    const finish = (failure?: SandboxFailure) => { if (!done && session) { done = true; resolve({ session, failure }); } };
    session = start({ ...extra, onStatus: (status, failure) => {
      extra.onStatus?.(status, failure);
      if (!session) { earlyStatus = status; early = failure; return; }
      if (status === 'ready') finish(); else if (status === 'failed') finish(failure ?? { code: 'BOOT_TIMEOUT', detail: '' });
    } });
    if (earlyStatus === 'failed') finish(early ?? { code: 'BOOT_TIMEOUT', detail: '' }); else if (earlyStatus === 'ready') finish();
  });
}
