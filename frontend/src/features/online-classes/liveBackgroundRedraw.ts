/** Upper bound for repainting a live background when the browser cannot tell us about new video frames. */
export const LIVE_BACKGROUND_FALLBACK_FPS = 30;
/** If a playing video reports no frame for this long, stop waiting for frame callbacks and use the timer. */
export const LIVE_BACKGROUND_FRAME_CALLBACK_TIMEOUT_MS = 600;

type FrameCallbackVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

function isVideo(source: CanvasImageSource): source is FrameCallbackVideo {
  return typeof HTMLVideoElement !== 'undefined' && source instanceof HTMLVideoElement;
}

/**
 * Repaints a live board background only when it can have changed.
 *
 * A phone camera sends about 20-24 frames per second, but an animation loop
 * repaints on every display refresh: 60 or even 120 times per second on an
 * iPad. That wasted work is what made the notebook camera stutter. For a video
 * we repaint once per decoded frame (requestVideoFrameCallback). If the browser
 * has no such callback, or does not deliver it for a hidden helper video, we
 * fall back to a timer capped at LIVE_BACKGROUND_FALLBACK_FPS.
 */
export function scheduleLiveBackgroundRedraw(source: CanvasImageSource, redraw: () => void, win: Window = window): () => void {
  let stopped = false;
  let frameHandle: number | null = null;
  let timerHandle: number | null = null;
  let lastRedraw = -Infinity;
  const interval = 1000 / LIVE_BACKGROUND_FALLBACK_FPS;
  const video = isVideo(source) ? source : null;

  const paint = (time: number) => {
    lastRedraw = time;
    redraw();
  };

  const startTimer = () => {
    if (timerHandle !== null || stopped) return;
    const tick = (time: number) => {
      if (stopped) return;
      // Leave one millisecond of slack so a 60 Hz display does not skip every other 30 fps frame.
      if (time - lastRedraw >= interval - 1) paint(time);
      timerHandle = win.requestAnimationFrame(tick);
    };
    timerHandle = win.requestAnimationFrame(tick);
  };

  if (video && typeof video.requestVideoFrameCallback === 'function') {
    let delivered = false;
    const onFrame = () => {
      if (stopped) return;
      delivered = true;
      paint(win.performance?.now?.() ?? Date.now());
      frameHandle = video.requestVideoFrameCallback!(onFrame);
    };
    frameHandle = video.requestVideoFrameCallback(onFrame);
    // Watchdog: some browsers only deliver frame callbacks for videos that are
    // actually composited. Our source video is a hidden helper element.
    const startedAt = win.performance?.now?.() ?? Date.now();
    const watch = (time: number) => {
      if (stopped || delivered) { timerHandle = null; return; }
      const playing = video.readyState >= 2 && !video.paused;
      if (playing && time - startedAt >= LIVE_BACKGROUND_FRAME_CALLBACK_TIMEOUT_MS) {
        if (frameHandle !== null) video.cancelVideoFrameCallback?.(frameHandle);
        frameHandle = null;
        timerHandle = null;
        startTimer();
        return;
      }
      timerHandle = win.requestAnimationFrame(watch);
    };
    timerHandle = win.requestAnimationFrame(watch);
  } else {
    startTimer();
  }

  // Show the current frame right away instead of waiting for the next one.
  redraw();

  return () => {
    stopped = true;
    if (frameHandle !== null && video) video.cancelVideoFrameCallback?.(frameHandle);
    if (timerHandle !== null) win.cancelAnimationFrame(timerHandle);
    frameHandle = null;
    timerHandle = null;
  };
}
