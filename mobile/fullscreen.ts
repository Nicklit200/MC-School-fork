/** The school site may ask for the whole screen (the racing game); nothing else is granted. */
export function parseFullscreenMessage(url: string, data: string, origin: string): boolean | null {
  if (typeof url !== 'string' || !(url === origin || url.startsWith(origin + '/'))) return null;
  if (typeof data !== 'string' || data.length > 128) return null;
  try {
    const message = JSON.parse(data);
    return message?.type === 'mindcrafti:fullscreen' && typeof message.on === 'boolean' ? message.on : null;
  } catch {
    return null;
  }
}

export type Box = { x: number; y: number; width: number; height: number };

/** Offsets that stretch a view from the safe area out to the edges of the screen. */
export function edgeOffsets(screen: Box | null, safe: Box | null) {
  if (!screen || !safe) return { top: 0, left: 0, right: 0, bottom: 0 };
  const out = (distance: number) => 0 - Math.max(0, distance);
  return {
    top: out(safe.y),
    left: out(safe.x),
    right: out(screen.width - safe.x - safe.width),
    bottom: out(screen.height - safe.y - safe.height),
  };
}
