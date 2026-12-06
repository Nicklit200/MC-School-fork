import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INPUT_MODE_KEY, PEN_SEEN_KEY, useAutoInputMode } from './useAutoInputMode';

function pointerDown(pointerType: string) {
  const event = new Event('pointerdown') as Event & { pointerType: string };
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  window.dispatchEvent(event);
}

describe('useAutoInputMode', () => {
  beforeEach(() => { localStorage.removeItem(INPUT_MODE_KEY); localStorage.removeItem(PEN_SEEN_KEY); });
  afterEach(() => { localStorage.removeItem(INPUT_MODE_KEY); localStorage.removeItem(PEN_SEEN_KEY); });

  it('lets a touch stylus write until a real pen is seen', () => {
    const { result } = renderHook(() => useAutoInputMode());
    expect(result.current[0]).toBe('finger');
    act(() => pointerDown('touch'));
    expect(result.current[0]).toBe('finger');
  });

  it('switches to stylus mode on the first real pen contact and remembers the device', () => {
    const { result, unmount } = renderHook(() => useAutoInputMode());
    act(() => pointerDown('pen'));
    expect(result.current[0]).toBe('stylus');
    expect(localStorage.getItem(PEN_SEEN_KEY)).toBe('1');
    unmount();
    expect(renderHook(() => useAutoInputMode()).result.current[0]).toBe('stylus');
  });

  it('keeps an explicit choice, even after a pen is seen', () => {
    const { result } = renderHook(() => useAutoInputMode());
    act(() => result.current[1]('finger'));
    act(() => pointerDown('pen'));
    expect(result.current[0]).toBe('finger');
    expect(renderHook(() => useAutoInputMode()).result.current[0]).toBe('finger');
  });
});
