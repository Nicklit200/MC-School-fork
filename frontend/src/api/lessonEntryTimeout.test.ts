import { afterEach, expect, it, vi } from 'vitest';
import { onlineClassesApi } from './onlineClasses';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(['get', 'connect'] as const)('releases a stalled lesson %s without replaying it', async operation => {
  vi.useFakeTimers();
  const fetcher = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((_, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('timeout', 'AbortError')));
  }));
  vi.stubGlobal('fetch', fetcher);
  const failed = expect(onlineClassesApi[operation]('class-1')).rejects.toMatchObject({ name: 'AbortError' });
  await vi.advanceTimersByTimeAsync(15000);
  await failed;
  expect(fetcher).toHaveBeenCalledOnce();
});
