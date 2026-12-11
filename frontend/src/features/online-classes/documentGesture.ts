import { distance, midpoint, type Point } from './boardView';

export interface DocumentGesture {
  /** Incremental span ratio; the document controller applies its own zoom limits. */
  scale: number;
  /** Previous midpoint in viewport client CSS pixels at the component boundary. */
  anchor: Point;
  /** Current midpoint minus previous midpoint, in the same CSS pixels. */
  pan: Point;
}

/** Shared by pointer and native iPad input; local input yields a local anchor. */
export function documentPinch(previous: [Point, Point], current: [Point, Point]): DocumentGesture {
  const before = midpoint(...previous), after = midpoint(...current);
  const previousSpan = distance(...previous), currentSpan = distance(...current);
  const scale = previousSpan > 0 && currentSpan > 0 ? currentSpan / previousSpan : 1;
  return { scale: Number.isFinite(scale) && scale > 0 ? scale : 1,
    anchor: before, pan: { x: after.x - before.x, y: after.y - before.y } };
}

/**
 * Pilot switch for the forgiving recogniser below. A lesson room turns it on
 * for the pilot boards only, so the released board keeps its behaviour.
 */
let adaptivePinch = false;
export function setAdaptivePinch(enabled: boolean): void { adaptivePinch = enabled; }

/** A swipe keeps its original zoom despite finger-span jitter. Pointer Events
 * update one finger at a time, so neither intent is chosen from that first
 * incomplete snapshot. Native Touch Events can supply a coherent pair. */
export class TwoFingerNavigation {
  private initial: [Point, Point] | null = null;
  private previous: [Point, Point] | null = null;
  private intent: 'pending' | 'pan' | 'pinch' = 'pending';
  /** Updates seen while still undecided: a finger held still never "moves". */
  private undecided = 0;
  /** Finger distance when a swipe was chosen, to notice a later pinch. */
  private panSpan = 0;

  reset(): void {
    this.initial = this.previous = null;
    this.intent = 'pending';
    this.undecided = 0;
  }

  begin(points: [Point, Point]): void {
    this.initial = this.previous = points.map(point => ({ ...point })) as [Point, Point];
    this.intent = 'pending';
    this.undecided = 0;
  }

  update(points: [Point, Point], coherent = false): DocumentGesture {
    if (!this.initial || !this.previous) this.begin(points);
    const initial = this.initial!, previous = this.previous!;
    const gesture = documentPinch(previous, points);
    const previousIntent = this.intent;
    const adaptive = adaptivePinch;
    if (this.intent === 'pending') this.undecided++;
    // One finger may rest while the other spreads. After a few packets a clear
    // change of finger distance is enough, without waiting for both to move.
    const anchored = adaptive && this.undecided >= 3
      && Math.abs(distance(...points) - distance(...initial)) >= 16;
    if (this.intent === 'pending' && (coherent || anchored || initial.every((point, index) => distance(point, points[index]) >= 2))) {
      const initialSpan = distance(...initial), spanChange = Math.abs(distance(...points) - initialSpan);
      const translation = distance(midpoint(...initial), midpoint(...points));
      // Fingers moving apart or together, along the line between them, are a
      // pinch however wide they started. Pointer Events report one finger at a
      // time, so the midpoint seems to move by half a step: never call that a pan.
      const moved = initial.map((point, index) => ({ x: points[index].x - point.x, y: points[index].y - point.y }));
      const opposite = moved[0].x * moved[1].x + moved[0].y * moved[1].y < 0;
      if (spanChange >= 12 && (opposite
        || (spanChange >= Math.max(12, initialSpan * .06) && spanChange > translation * 1.5))) this.intent = 'pinch';
      // A hand that drifts while it starts to pinch is not a swipe yet.
      else if (translation >= 4 && !opposite && (!adaptive || translation > spanChange)) this.intent = 'pan';
      if (this.intent === 'pan') this.panSpan = distance(...points);
    } else if (adaptive && this.intent === 'pan') {
      // A swipe used to refuse zoom until both fingers lifted, so a pinch that
      // began with a small drift did nothing. A clear spread or squeeze takes
      // over; ordinary wobble of two scrolling fingers stays below this.
      const span = distance(...points);
      if (Math.abs(span - this.panSpan) >= Math.max(32, this.panSpan * .18)) this.intent = 'pinch';
    }
    this.previous = points.map(point => ({ ...point })) as [Point, Point];
    if (this.intent === 'pending') return { scale: 1, anchor: midpoint(...initial), pan: { x: 0, y: 0 } };
    // Release the small initial dead zone as one coherent movement, keeping
    // zoom anchored correctly even when pending translation hit a scroll edge.
    const result = previousIntent === 'pending' ? documentPinch(initial, points) : gesture;
    if (this.intent === 'pan') result.scale = 1;
    return result;
  }
}
