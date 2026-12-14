import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { type PdfDoc, widthBucket } from './pdfDocument';
import { usePdf, usePdfPage } from './usePdf';

function fakeDoc(pageCount = 3): PdfDoc & { destroy: ReturnType<typeof vi.fn> } {
  return {
    pageCount,
    renderPage: vi.fn(async (index: number) => ({
      canvas: { tag: `page-${index}` } as unknown as HTMLCanvasElement,
      aspect: 0.7,
    })),
    destroy: vi.fn(),
  };
}

describe('widthBucket', () => {
  it('rounds up so small resizes share a render', () => {
    expect(widthBucket(790)).toBe(800);
    expect(widthBucket(801)).toBe(1000);
    expect(widthBucket(10)).toBe(200);
  });
});

describe('usePdf', () => {
  it('stays idle without a key', () => {
    const { result } = renderHook(() => usePdf(null, vi.fn()));
    expect(result.current.status).toBe('idle');
  });

  it('loads and exposes the document', async () => {
    const doc = fakeDoc();
    const { result } = renderHook(() =>
      usePdf('k1', async () => new ArrayBuffer(8), async () => doc),
    );
    await waitFor(() => expect(result.current.status).toBe('ready'));
  });

  it('reports an error when the file cannot be fetched or parsed', async () => {
    const { result } = renderHook(() =>
      usePdf('k1', async () => { throw new Error('403'); }, async () => fakeDoc()),
    );
    await waitFor(() => expect(result.current.status).toBe('error'));
  });

  it('releases the document on unmount, and one that finishes late', async () => {
    const early = fakeDoc();
    const { result, unmount } = renderHook(() =>
      usePdf('k1', async () => new ArrayBuffer(8), async () => early),
    );
    await waitFor(() => expect(result.current.status).toBe('ready'));
    unmount();
    expect(early.destroy).toHaveBeenCalled();

    const late = fakeDoc();
    let resolveOpen: (doc: PdfDoc) => void = () => {};
    const slow = renderHook(() =>
      usePdf('k2', async () => new ArrayBuffer(8), () => new Promise<PdfDoc>((resolve) => { resolveOpen = resolve; })),
    );
    // Let the fetch resolve so opening has started, then leave before it finishes.
    await act(async () => {
      await Promise.resolve();
    });
    slow.unmount();
    await act(async () => {
      resolveOpen(late);
    });
    expect(late.destroy).toHaveBeenCalled();
  });

  it('never returns the previous private PDF on the first render of a changed key', async () => {
    const alice = fakeDoc(), bob = fakeDoc();
    const seen: Array<{ key: string; doc?: PdfDoc }> = [];
    let release!: (bytes: ArrayBuffer) => void;
    const { result, rerender } = renderHook(({ key }) => {
      const pdf = usePdf(key, () => key === 'alice' ? Promise.resolve(new ArrayBuffer(8)) : new Promise<ArrayBuffer>(resolve => { release = resolve; }),
        async () => key === 'alice' ? alice : bob);
      seen.push({ key, doc: pdf.status === 'ready' ? pdf.doc : undefined });
      return pdf;
    }, { initialProps: { key: 'alice' } });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    seen.length = 0;
    rerender({ key: 'bob' });
    expect(seen.every(value => value.key !== 'bob' || value.doc !== alice)).toBe(true);
    expect(result.current.status).toBe('loading');
    await act(async () => { release(new ArrayBuffer(16)); });
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', doc: bob }));
  });

  it('uses the original source callbacks for a late download and releases its stale PDF', async () => {
    const alice = fakeDoc(), bob = fakeDoc();
    const openAlice = vi.fn(async () => alice), openBob = vi.fn(async () => bob);
    let release!: (bytes: ArrayBuffer) => void;
    const { result, rerender } = renderHook(({ key }) => usePdf(key,
      () => key === 'alice' ? new Promise<ArrayBuffer>(resolve => { release = resolve; }) : Promise.resolve(new ArrayBuffer(16)),
      key === 'alice' ? openAlice : openBob), { initialProps: { key: 'alice' } });
    rerender({ key: 'bob' });
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', doc: bob }));
    await act(async () => { release(new ArrayBuffer(8)); });
    expect(openAlice).toHaveBeenCalledOnce(); expect(openBob).toHaveBeenCalledOnce();
    expect(alice.destroy).toHaveBeenCalledOnce();
    expect(result.current).toMatchObject({ status: 'ready', doc: bob });
  });
});

describe('usePdfPage', () => {
  it('renders the requested page', async () => {
    const doc = fakeDoc();
    const { result } = renderHook(() => usePdfPage(doc, 1, 800));
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(doc.renderPage).toHaveBeenCalledWith(1, 800);
  });

  it('reuses one texture while a pinch changes the width inside the same 200px bucket', async () => {
    const doc = fakeDoc();
    const { result, rerender } = renderHook(({ width }) => usePdfPage(doc, 0, width),
      { initialProps: { width: 720 } });
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(doc.renderPage).toHaveBeenCalledExactlyOnceWith(0, 800);
    rerender({ width: 760 });
    rerender({ width: 790 });
    expect(doc.renderPage).toHaveBeenCalledTimes(1);
    rerender({ width: 810 });
    await waitFor(() => expect(doc.renderPage).toHaveBeenCalledTimes(2));
    expect(doc.renderPage).toHaveBeenLastCalledWith(0, 1000);
  });

  it('never shows the previous page while the next one renders', async () => {
    const doc = fakeDoc();
    const { result, rerender } = renderHook(({ index }) => usePdfPage(doc, index, 800), {
      initialProps: { index: 0 },
    });
    await waitFor(() => expect(result.current).not.toBeNull());
    rerender({ index: 2 });
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).not.toBeNull());
  });

  it('retries a transient page render failure without navigating away', async () => {
    const doc = fakeDoc();
    vi.mocked(doc.renderPage).mockRejectedValueOnce(new Error('temporary raster failure'));
    const failed = vi.fn();
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => usePdfPage(doc, 0, 800, false, 0, failed));
    try {
      await act(async () => {});
      expect(result.current).toBeNull();
      await act(async () => { await vi.advanceTimersByTimeAsync(500); });
      expect(doc.renderPage).toHaveBeenCalledTimes(2);
      expect(result.current).not.toBeNull();
      expect(failed).not.toHaveBeenCalled();
    } finally { unmount(); vi.useRealTimers(); }
  });

  it('reports persistent rendering failures and allows manual retry', async () => {
    const doc = fakeDoc();
    const renderer = vi.mocked(doc.renderPage);
    renderer.mockRejectedValueOnce(new Error('first')).mockRejectedValueOnce(new Error('second')).mockRejectedValueOnce(new Error('third'));
    const failed = vi.fn();
    vi.useFakeTimers();
    const { result, rerender, unmount } = renderHook(({ retry }) => usePdfPage(doc, 0, 800, false, retry, failed),
      { initialProps: { retry: 0 } });
    try {
      await act(async () => {});
      await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
      expect(failed).toHaveBeenCalledOnce();
      expect(result.current).toBeNull();
      rerender({ retry: 1 });
      await act(async () => {});
      expect(result.current).not.toBeNull();
    } finally { unmount(); vi.useRealTimers(); }
  });

  it('does nothing for a page past the end or a zero width', () => {
    const doc = fakeDoc(2);
    renderHook(() => usePdfPage(doc, 5, 800));
    renderHook(() => usePdfPage(doc, 0, 0));
    expect(doc.renderPage).not.toHaveBeenCalled();
  });
});
