import { describe, expect, it } from 'vitest';
import { packetLossDelta } from './ClassroomMediaGuard';

describe('classroom packet-loss diagnostics', () => {
  it('reports the interval rather than lifetime counters', () => {
    expect(packetLossDelta({ lost: 10, received: 100 }, { lost: 15, received: 145 })).toEqual({ lost: 5, received: 45 });
  });
  it('ignores a new or reset counter and negligible loss', () => {
    expect(packetLossDelta(undefined, { lost: 99, received: 50 })).toBeNull();
    expect(packetLossDelta({ lost: 10, received: 100 }, { lost: 2, received: 10 })).toBeNull();
    expect(packetLossDelta({ lost: 10, received: 100 }, { lost: 11, received: 200 })).toBeNull();
  });
});
