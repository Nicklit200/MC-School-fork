import { useCallback, useEffect, useState } from 'react';
import type { InputMode } from './inputPolicy';

/**
 * Chooses how fingers behave without asking the child.
 *
 * Many Android styluses (and every passive rubber-tip stylus) reach the
 * browser as touch, not as pen. Until this device has shown a real pen, a
 * single touch therefore writes ('finger'). The first real pen contact
 * (Apple Pencil, S Pen) switches to 'stylus': the pen writes and fingers
 * scroll and zoom, like GoodNotes. An explicit choice in the toolbar always
 * wins and is remembered on the device.
 */
export const INPUT_MODE_KEY = 'mc.board.inputMode';
export const PEN_SEEN_KEY = 'mc.board.penSeen';

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* Private mode keeps the in-memory choice. */ }
}

function manualMode(): InputMode | null {
  const value = read(INPUT_MODE_KEY);
  return value === 'stylus' || value === 'finger' ? value : null;
}

export function loadAutoInputMode(): InputMode {
  return manualMode() ?? (read(PEN_SEEN_KEY) === '1' ? 'stylus' : 'finger');
}

export function useAutoInputMode(): readonly [InputMode, (mode: InputMode) => void] {
  const [mode, setMode] = useState<InputMode>(loadAutoInputMode);

  useEffect(() => {
    if (manualMode() || read(PEN_SEEN_KEY) === '1') return;
    const detect = (event: PointerEvent) => {
      if (event.pointerType !== 'pen') return;
      write(PEN_SEEN_KEY, '1');
      window.removeEventListener('pointerdown', detect, true);
      if (!manualMode()) setMode('stylus');
    };
    window.addEventListener('pointerdown', detect, true);
    return () => window.removeEventListener('pointerdown', detect, true);
  }, []);

  const choose = useCallback((next: InputMode) => {
    write(INPUT_MODE_KEY, next);
    setMode(next);
  }, []);

  return [mode, choose] as const;
}
