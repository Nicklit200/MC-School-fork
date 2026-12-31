import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';

// Some files play the game for a minute and more without a pause. Between two
// tests the worker has to hear the answers of vitest, otherwise that one gives
// up on it after a minute ("Timeout calling onTaskUpdate") although every test
// has passed. The clock is taken before any test puts a false one in its place.
const pause = globalThis.setImmediate;
afterEach(() => new Promise<void>((done) => { pause(() => done()); }));

// jsdom implements neither matchMedia nor the media-device APIs, both of which
// the class UI queries on mount. Tests that care about device behaviour stub
// these explicitly; this keeps everything else from crashing on import.
if (!window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}
