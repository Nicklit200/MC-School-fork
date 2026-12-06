import { describe, expect, it } from 'vitest';
import { ScrollVelocityTracker, glide, isFlick, shouldSnapToFit } from './documentMomentum';

describe('documentMomentum', () => {
  it('measures the release speed from the end of the gesture only', () => {
    const tracker = new ScrollVelocityTracker();
    tracker.add({ time: 0, left: 0, top: 0 });
    tracker.add({ time: 400, left: 0, top: 10 });
    tracker.add({ time: 450, left: 0, top: 60 });
    tracker.add({ time: 500, left: 0, top: 110 });
    expect(tracker.velocity(500).y).toBeCloseTo(1);
  });

  it('does not glide after the finger paused before lifting', () => {
    const tracker = new ScrollVelocityTracker();
    tracker.add({ time: 0, left: 0, top: 0 });
    tracker.add({ time: 50, left: 0, top: 100 });
    expect(isFlick(tracker.velocity(400))).toBe(false);
  });

  it('slows down smoothly and stops', () => {
    let velocity = { x: 0, y: 2 }, travelled = 0, frames = 0, done = false;
    while (!done && frames < 1000) {
      const step = glide(velocity, 16);
      travelled += step.dy; velocity = step.velocity; done = step.done; frames++;
    }
    expect(done).toBe(true);
    expect(travelled).toBeGreaterThan(500);
    expect(travelled).toBeLessThan(2 * 325 + 1);
  });

  it('settles a near-fit zoom back to fit', () => {
    expect(shouldSnapToFit(1.04)).toBe(true);
    expect(shouldSnapToFit(1.3)).toBe(false);
    expect(shouldSnapToFit(1)).toBe(false);
  });
});
