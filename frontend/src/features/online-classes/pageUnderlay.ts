type DrawSource = {
  on?: (event: string, handler: () => void) => unknown;
  off?: (event: string) => unknown;
};

const EVENT = 'draw.pageUnderlay';

/**
 * Runs `copy` once the layers have stopped drawing for `delayMs`.
 *
 * The copy itself renders the stage (`stage.toCanvas`), and Konva fires each
 * layer's `draw` event for that render too. Those draws are ignored: counting
 * them would schedule the next copy forever, re-rendering the whole page several
 * times a second while nobody writes.
 */
export function afterLayerDraws(layers: DrawSource[], copy: () => void, delayMs: number): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let copying = false;
  const run = () => {
    timer = undefined;
    copying = true;
    try { copy(); } finally { copying = false; }
  };
  const schedule = () => {
    if (copying) return;
    clearTimeout(timer);
    timer = setTimeout(run, delayMs);
  };
  for (const layer of layers) layer.on?.(EVENT, schedule);
  schedule();
  return () => {
    clearTimeout(timer);
    for (const layer of layers) layer.off?.(EVENT);
  };
}
