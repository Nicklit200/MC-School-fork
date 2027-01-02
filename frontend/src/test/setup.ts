import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';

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

// The survival game rolls dice all the time. In its tests they fall the same way every time, test by test: what fails once fails again and can
// be looked at, and nobody waits for the checks twice because of bad luck. What depends on chance is tried there with many seeds of its own.
const file = (globalThis as { __vitest_worker__?: { filepath?: string } }).__vitest_worker__?.filepath ?? '';
if (/[\\/]racer[\\/]sever/.test(file)) {
  let r = 1;
  const roll = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const seed = (text: string) => {
    r = 7;
    for (const c of text) r = ((r * 31 + c.charCodeAt(0)) % 2147483646) + 1;
    for (let i = 0; i < 5; i++) roll();
  };
  seed(file.replace(/^.*[\\/]/, ''));
  Math.random = roll;
  // A file full of long sums never looks at its post between two tests, and after a minute the runner takes the worker for dead. So it does
  // that before every test. The clock of a test may be a false one, so it is asked for at the very beginning.
  const breathe = setImmediate;
  beforeEach(async ({ task }) => {
    await new Promise((done) => breathe(done));
    seed(`${task.suite?.name ?? ''} ${task.name}`);
  });
}
