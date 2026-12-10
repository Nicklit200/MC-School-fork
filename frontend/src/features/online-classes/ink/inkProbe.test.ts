import { act, fireEvent, render } from '@testing-library/react';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createElement, type ComponentProps, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WhiteboardCanvas } from '../WhiteboardCanvas';
import { inkProbe } from '../boardPreview';
import type { InkProbeSink } from './inkProbe';

vi.mock('konva', () => ({ default: { Animation: class { start() {} stop() {} } } }));
vi.mock('react-konva', async () => {
  const react = await import('react');
  const Node = ({ children }: { children?: ReactNode }) => react.createElement('div', null, children);
  const Held = react.forwardRef<unknown, { children?: ReactNode }>(({ children }, _ref) => react.createElement('div', null, children));
  return { Stage: Held, Layer: Held, Arrow: Node, Circle: Node, Ellipse: Node, Image: Node, Line: Node, Rect: Node, Shape: Node, Text: Node };
});

class SizedObserver {
  constructor(private callback: ResizeObserverCallback) {}
  observe() { this.callback([{ contentRect: { width: 1000, height: 500 } } as ResizeObserverEntry], this as unknown as ResizeObserver); }
  disconnect() {}
}
class TestPointerEvent extends MouseEvent {
  pointerId: number; pointerType: string; pressure: number; width: number; height: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init); this.pointerId = init.pointerId ?? 1; this.pointerType = init.pointerType ?? 'mouse';
    this.pressure = init.pressure ?? 0.5; this.width = init.width ?? 1; this.height = init.height ?? 1;
  }
}

let now = 1000;
beforeEach(() => {
  now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('ResizeObserver', SizedObserver); vi.stubGlobal('PointerEvent', TestPointerEvent);
});
afterEach(() => { inkProbe.sink = null; vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function recordingSink() {
  const calls: string[] = [];
  const sink: InkProbeSink = {
    strokeStart: tool => { calls.push(`start:${tool}`); },
    sample: accepted => { calls.push(accepted ? 'kept' : 'dropped'); },
    strokeEnd: points => { calls.push(`end:${points}`); },
  };
  return { calls, sink };
}

function mount(extra: Partial<ComponentProps<typeof WhiteboardCanvas>> = {}) {
  const onCommit = vi.fn().mockResolvedValue(true);
  const view = render(createElement(WhiteboardCanvas, { shapes: [], tool: 'pen', color: '#111111', strokeWidth: 0.004,
    sourceAspect: 1, onCommit, ...extra }));
  const surface = view.container.querySelector('.whiteboard__surface')!;
  // elapsed is the time since the previous event: the board samples every 16ms.
  const send = (type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number, elapsed = 20) => {
    now += elapsed;
    const init = { pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y, buttons: type === 'move' || type === 'down' ? 1 : 0 };
    if (type === 'down') fireEvent.pointerDown(surface, init);
    else if (type === 'move') fireEvent.pointerMove(surface, init);
    else if (type === 'up') fireEvent.pointerUp(surface, init);
    else fireEvent.pointerCancel(surface, init);
  };
  return { onCommit, send, ...view };
}

describe('ink probe call sites on the board', () => {
  it('reports one line: its start, every sample with whether it was kept, and the kept point count', async () => {
    const { calls, sink } = recordingSink();
    inkProbe.sink = sink;
    const { onCommit, send } = mount();
    await act(async () => {
      send('down', 400, 200);
      send('move', 410, 210);
      send('move', 420, 220, 5); // inside the 16ms sampling interval
      send('move', 410, 210); // not far enough from the last kept point
      send('move', 430, 230);
      send('up', 440, 240, 1); // the release is always sampled
    });
    expect(calls).toEqual(['start:pen', 'kept', 'dropped', 'dropped', 'kept', 'kept', 'end:4']);
    expect(onCommit).toHaveBeenCalledOnce();
    expect(onCommit.mock.calls[0][0].points).toHaveLength(4);
  });

  it('counts a sample that replaces the last point at the 480-point cap as kept', async () => {
    const { calls, sink } = recordingSink();
    inkProbe.sink = sink;
    const { onCommit, send } = mount();
    await act(async () => {
      send('down', 260, 100);
      for (let index = 1; index <= 500; index += 1) send('move', 260 + index * .9, 100 + (index % 7) * 30);
      send('up', 740, 400);
    });
    expect(calls.filter(call => call === 'kept')).toHaveLength(501);
    expect(calls).not.toContain('dropped');
    expect(calls.at(-1)).toBe('end:480');
    expect(onCommit.mock.calls[0][0].points).toHaveLength(480);
  });

  it.each([
    ['highlighter', undefined, 'start:highlighter'],
    ['erase', 'partial', 'start:erase'],
  ] as const)('names the %s line it measures', async (tool, eraserMode, started) => {
    const { calls, sink } = recordingSink();
    inkProbe.sink = sink;
    const { send } = mount({ tool, eraserMode });
    await act(async () => { send('down', 400, 200); send('move', 420, 220); send('up', 440, 240); });
    expect(calls).toEqual([started, 'kept', 'kept', 'end:3']);
  });

  it('reports a cancelled line as ended with no points', async () => {
    const { calls, sink } = recordingSink();
    inkProbe.sink = sink;
    const { onCommit, send } = mount();
    await act(async () => { send('down', 400, 200); send('move', 420, 220); send('cancel', 420, 220); });
    expect(calls).toEqual(['start:pen', 'kept', 'end:0']);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it.each([
    ['line', undefined], ['arrow', undefined], ['rect', undefined], ['ellipse', undefined],
    ['erase', 'stroke'], ['select', undefined], ['laser', undefined], ['pan', undefined],
  ] as const)('stays silent for %s (%s), which draws no line of points', async (tool, eraserMode) => {
    const { calls, sink } = recordingSink();
    inkProbe.sink = sink;
    const { send } = mount({ tool, eraserMode });
    await act(async () => {
      send('down', 400, 200); send('move', 420, 220); send('move', 425, 225, 5); send('up', 440, 240);
      send('down', 400, 200); send('cancel', 400, 200);
    });
    expect(calls).toEqual([]);
  });

  it('draws the same line and throws nothing when no sink is installed', async () => {
    const draw = async () => {
      const board = mount();
      await act(async () => {
        board.send('down', 400, 200); board.send('move', 410, 210); board.send('move', 420, 220, 5);
        board.send('move', 410, 210); board.send('up', 440, 240);
        board.send('down', 400, 200); board.send('cancel', 400, 200);
      });
      board.unmount();
      return board.onCommit.mock.calls.map(([shape]) => shape);
    };
    expect(inkProbe.sink).toBeNull();
    const plain = await draw();
    inkProbe.sink = recordingSink().sink;
    const measured = await draw();
    expect(plain).toHaveLength(1);
    expect(measured).toStrictEqual(plain);
  });
});

describe('ink probe adds nothing to the lesson bundle', () => {
  const source = resolve(process.cwd(), 'src');
  const lessonBoard = join(source, 'features', 'online-classes');
  const sandbox = join(source, 'pages', 'board-lab');
  const within = (folder: string, path: string) => path === folder || path.startsWith(folder + sep);

  /** Every module specifier a file imports, re-exports, requires or loads lazily. */
  const specifiers = (text: string) =>
    [...text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)(['"])([^'"\n]+)\1/g)].map(match => match[2]);
  const filesUnder = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? filesUnder(join(folder, entry.name))
      : /\.(ts|tsx|mts|cts|js|jsx|mjs)$/.test(entry.name) ? [join(folder, entry.name)] : []);

  it('keeps the contract file free of imports and of anything that exists at run time', async () => {
    // A value exported from ink/inkProbe.ts is bundled as a chunk of its own
    // (the board and the sandbox are its only two users), and every lesson
    // would then have to fetch that file before the board opens.
    const text = readFileSync(join(lessonBoard, 'ink', 'inkProbe.ts'), 'utf8');
    expect(specifiers(text)).toEqual([]);
    expect(text).not.toMatch(/^\s*import\b/m);
    expect(text).not.toMatch(/^\s*export\s+(?!interface\b|type\b)/m);
    const module = await vi.importActual<Record<string, unknown>>('./inkProbe');
    expect(Object.keys(module)).toEqual([]);
  });

  it('keeps the hook in a module the lesson room loads anyway, and starts with no sink', async () => {
    const module = await vi.importActual<Record<string, unknown>>('../boardPreview');
    expect(module.inkProbe).toEqual({ sink: null });
    const preview = readFileSync(join(lessonBoard, 'boardPreview.ts'), 'utf8');
    // Only the type comes from the contract file, so nothing of it is left after compiling.
    expect(preview).toMatch(/^import type \{ InkProbeSink \} from '\.\/ink\/inkProbe';$/m);
    expect(specifiers(preview).sort()).toEqual(['./ink/inkProbe', 'react']);
    // The lesson room needed this module before the hook existed.
    expect(specifiers(readFileSync(join(lessonBoard, 'OnlineClassRoom.tsx'), 'utf8'))).toContain('./boardPreview');
  });

  it('keeps the lesson board free of imports from the sandbox page', () => {
    expect(existsSync(sandbox)).toBe(true);
    const files = filesUnder(lessonBoard);
    // The scan must really see the board and really read its imports.
    const canvas = join(lessonBoard, 'WhiteboardCanvas.tsx');
    expect(files).toContain(canvas);
    expect(specifiers(readFileSync(canvas, 'utf8'))).toContain('./boardPreview');
    expect(specifiers(readFileSync(canvas, 'utf8'))).not.toContain('./ink/inkProbe');
    const offenders = files.flatMap(file => specifiers(readFileSync(file, 'utf8'))
      .filter(specifier => /(^|\/)pages\/board-lab(\/|$)/.test(specifier)
        || (specifier.startsWith('.') && within(sandbox, resolve(dirname(file), specifier))))
      .map(specifier => `${relative(source, file)} imports ${specifier}`));
    expect(offenders).toEqual([]);
  });
});
