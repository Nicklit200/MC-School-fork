/**
 * Notebook-style inertia for the scrolling document: after a finger flick the
 * pages keep gliding and slow down smoothly, as in GoodNotes or iOS scroll
 * views. Pure and time-injected so it can be tested without a touch device.
 */

export interface ScrollSample { time: number; left: number; top: number }
export interface Velocity { x: number; y: number }

/** Only the end of a gesture decides the flick, older movement is ignored. */
export const VELOCITY_WINDOW_MS = 100;
/** Slower releases simply stop, so a careful placement does not drift. */
export const MIN_FLICK_SPEED = 0.25;
/** Glide ends once it is too slow to see. */
export const STOP_SPEED = 0.02;
/** Exponential decay time constant, close to iOS normal deceleration. */
export const DECAY_MS = 325;
/** A wild flick must not throw the reader across the whole document. */
export const MAX_SPEED = 6;

export class ScrollVelocityTracker {
  private samples: ScrollSample[] = [];

  reset(): void { this.samples = []; }

  add(sample: ScrollSample): void {
    this.samples.push(sample);
    const oldest = sample.time - VELOCITY_WINDOW_MS * 2;
    while (this.samples.length > 2 && this.samples[0].time < oldest) this.samples.shift();
  }

  /** Scroll speed in CSS px per ms at release time, or zero when the finger had paused. */
  velocity(now: number): Velocity {
    const recent = this.samples.filter(sample => now - sample.time <= VELOCITY_WINDOW_MS);
    if (recent.length < 2) return { x: 0, y: 0 };
    const first = recent[0], last = recent[recent.length - 1];
    const elapsed = last.time - first.time;
    if (elapsed <= 0) return { x: 0, y: 0 };
    const clamp = (value: number) => Math.max(-MAX_SPEED, Math.min(MAX_SPEED, value));
    return { x: clamp((last.left - first.left) / elapsed), y: clamp((last.top - first.top) / elapsed) };
  }
}

export function isFlick(velocity: Velocity): boolean {
  return Math.hypot(velocity.x, velocity.y) >= MIN_FLICK_SPEED;
}

/** Advance the glide by `elapsed` ms: distance travelled and the slower velocity. */
export function glide(velocity: Velocity, elapsed: number): { dx: number; dy: number; velocity: Velocity; done: boolean } {
  const decay = Math.exp(-Math.max(0, elapsed) / DECAY_MS);
  // Integral of v * exp(-t / tau) over the step.
  const travel = DECAY_MS * (1 - decay);
  const next = { x: velocity.x * decay, y: velocity.y * decay };
  return { dx: velocity.x * travel, dy: velocity.y * travel, velocity: next, done: Math.hypot(next.x, next.y) < STOP_SPEED };
}

/** After a pinch, a zoom this close to fit settles back to fit, like GoodNotes. */
export const FIT_SNAP_ZOOM = 1.08;
export function shouldSnapToFit(zoom: number): boolean {
  return zoom > 1 && zoom < FIT_SNAP_ZOOM;
}
