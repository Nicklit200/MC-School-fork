import type { Capabilities, InkMeterSnapshot, StrokeResult } from './inkMeter';

export const NO_DATA = 'нет данных';
export const REPORT_HEADER = 'MC board probe v1';
/** JavaScript sees the canvas being painted, not the panel showing it. */
const SCREEN_NOTE = 'плюс до 1 кадра экрана, его из браузера не измерить';

const DEVICE: Record<string, string> = { pen: 'Перо (Apple Pencil, стилус)', touch: 'Палец', mouse: 'Мышь' };
const TOOL: Record<string, string> = { pen: 'перо', highlighter: 'маркер', erase: 'ластик' };

export interface HudTile {
  key: string;
  label: string;
  value: string;
  note: string;
  wide?: boolean;
}

function number(value: number | null | undefined, digits = 0): string {
  return value === null || value === undefined || !Number.isFinite(value) ? NO_DATA : value.toFixed(digits).replace('.', ',');
}
function milliseconds(value: number | null | undefined): string {
  return value === null || value === undefined ? NO_DATA : `${number(value, value < 10 ? 1 : 0)} мс`;
}
function percent(share: number | null): string {
  return share === null ? NO_DATA : `${number(share * 100, share > 0 && share < 0.1 ? 1 : 0)} %`;
}
const yesNo = (value: boolean) => value ? 'да' : 'нет';

/** "Safari 17.4, iPad" instead of a full user agent line. */
export function shortUserAgent(userAgent: string, maxTouchPoints = 0): string {
  const version = (pattern: RegExp) => pattern.exec(userAgent)?.[1] ?? null;
  const iosVersion = /(?:iPad|iPhone|iPod).*? OS (\d+)[_.](\d+)/.exec(userAgent);
  const tablet = /iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  const system = tablet ? `iPad${iosVersion ? ` (iPadOS ${iosVersion[1]}.${iosVersion[2]})` : ''}`
    : /iPhone|iPod/.test(userAgent) ? `iPhone${iosVersion ? ` (iOS ${iosVersion[1]}.${iosVersion[2]})` : ''}`
    : /Android/.test(userAgent) ? 'Android' : /Windows/.test(userAgent) ? 'Windows'
    : /Macintosh|Mac OS X/.test(userAgent) ? 'Mac' : /CrOS/.test(userAgent) ? 'ChromeOS' : /Linux/.test(userAgent) ? 'Linux' : '';
  const edge = version(/(?:Edg|EdgiOS|EdgA)\/(\d+)/), chrome = version(/(?:CriOS|Chrome)\/(\d+)/);
  const firefox = version(/(?:FxiOS|Firefox)\/(\d+)/), safari = version(/Version\/(\d+(?:\.\d+)?).*Safari/);
  const browser = edge ? `Edge ${edge}` : chrome ? `Chrome ${chrome}` : firefox ? `Firefox ${firefox}`
    : safari ? `Safari ${safari}` : /AppleWebKit/.test(userAgent) && (tablet || /iPhone|iPod/.test(userAgent)) ? 'Приложение (WebView)'
    : 'Браузер';
  return system ? `${browser}, ${system}` : browser;
}

function deviceText(stroke: StrokeResult | null): string {
  return stroke?.device ? DEVICE[stroke.device] : NO_DATA;
}
function familyText(stroke: StrokeResult): string {
  return stroke.family ? `события ${stroke.family}` : 'тип событий неизвестен';
}
function rawNote(stroke: StrokeResult): string {
  const parts: string[] = [];
  if (stroke.family === 'touch' && stroke.pointer !== null) parts.push(`pointer ${number(stroke.pointer)}`);
  if (stroke.coalesced !== null) parts.push(`со сжатыми ${number(stroke.coalesced)}`);
  if (stroke.rawUpdate !== null) parts.push(`rawupdate ${number(stroke.rawUpdate)}`);
  return parts.join(', ');
}
function canvasText(snapshot: InkMeterSnapshot): { value: string; note: string } {
  const { count, megapixels, megabytes, hidden, hiddenMegapixels } = snapshot.canvases;
  return {
    value: `${count} шт., ${number(megapixels, 1)} Мп`,
    // Konva sizes its hit canvases to nothing while a layer does not listen.
    note: `около ${number(megabytes)} МБ${hiddenMegapixels >= 0.05 ? `, скрытых ${hidden}: ${number(hiddenMegapixels, 1)} Мп` : ''}`,
  };
}
function capabilityText(capabilities: Capabilities): string {
  return `сжатые точки: ${yesNo(capabilities.coalesced)}, прогноз точек: ${yesNo(capabilities.predicted)}, rawupdate: ${yesNo(capabilities.rawUpdate)}`;
}
function screenText(capabilities: Capabilities): string {
  return `${capabilities.screen[0]}×${capabilities.screen[1]}, DPR ${number(capabilities.dpr, capabilities.dpr % 1 ? 2 : 0)}`;
}

/** What the panel shows: the last line, plus the device facts that do not change. */
export function hudTiles(snapshot: InkMeterSnapshot): HudTile[] {
  const stroke = snapshot.last;
  const short = stroke !== null && stroke.raw === null && stroke.acceptedRate === null;
  const refresh = snapshot.refreshHz === null ? '' : `экран ${number(snapshot.refreshHz)} Гц`;
  const canvases = canvasText(snapshot);
  return [
    { key: 'device', label: 'Чем писали', value: deviceText(stroke),
      note: stroke ? `${familyText(stroke)}, ${TOOL[stroke.tool] ?? stroke.tool}${stroke.cancelled ? ', линия отменена' : ''}` : 'проведите линию на доске' },
    { key: 'raw', label: 'Точек от пера в секунду', value: stroke ? number(stroke.raw) : NO_DATA,
      note: !stroke ? '' : short ? 'линия слишком короткая' : rawNote(stroke) },
    { key: 'accepted', label: 'Принято доской', value: stroke && stroke.acceptedRate !== null ? `${number(stroke.acceptedRate)} в секунду` : NO_DATA,
      note: stroke && stroke.dropped !== null ? `отброшено ${percent(stroke.dropped)} (${stroke.offered - stroke.accepted} из ${stroke.offered})` : '' },
    { key: 'fps', label: 'Кадров в секунду', value: stroke ? number(stroke.fps) : NO_DATA,
      note: [refresh, stroke && stroke.maxFrameGap !== null ? `самый долгий кадр ${milliseconds(stroke.maxFrameGap)}` : ''].filter(Boolean).join(', ') },
    { key: 'latency', label: 'Задержка: касание до линии', wide: true,
      value: stroke && stroke.latencyMedian !== null ? milliseconds(stroke.latencyMedian) : NO_DATA,
      note: `${stroke && stroke.latencyP95 !== null ? `95 %: ${milliseconds(stroke.latencyP95)}, ` : ''}${SCREEN_NOTE}` },
    { key: 'penUp', label: 'Пауза после отрыва пера', value: milliseconds(snapshot.penUpLast),
      note: snapshot.penUpWorst === null ? '' : `худшая за сеанс ${milliseconds(snapshot.penUpWorst)}` },
    { key: 'points', label: 'Точек в линии', value: stroke ? String(stroke.points) : NO_DATA,
      note: `линий за сеанс: ${snapshot.strokes}` },
    { key: 'canvases', label: 'Холсты', value: canvases.value, note: canvases.note },
    { key: 'browser', label: 'Браузер', wide: true,
      value: shortUserAgent(snapshot.capabilities.userAgent, snapshot.capabilities.maxTouchPoints),
      note: `${capabilityText(snapshot.capabilities)}, экран ${screenText(snapshot.capabilities)}` },
  ];
}

const round = (value: number | null | undefined, digits = 1) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};

/**
 * The plain-text report the owner pastes back: readable lines first, then the
 * same numbers as one JSON line for whoever reads it with a script.
 */
export function probeReport(snapshot: InkMeterSnapshot, at: Date, backend: string): string {
  const { capabilities, last, session } = snapshot;
  const canvases = canvasText(snapshot);
  const lines = [
    REPORT_HEADER,
    `Дата: ${at.toISOString()}`,
    `Браузер: ${shortUserAgent(capabilities.userAgent, capabilities.maxTouchPoints)}`,
    `Экран: ${screenText(capabilities)}, частота ${snapshot.refreshHz === null ? NO_DATA : `${number(snapshot.refreshHz)} Гц`}`,
    `Возможности: ${capabilityText(capabilities)}`,
    `Ввод доски: ${backend}`,
    `Холсты: ${canvases.value}, ${canvases.note}`,
    `Линий за сеанс: ${snapshot.strokes}`,
  ];
  if (!last) lines.push(`Последняя линия: ${NO_DATA}`);
  else {
    lines.push(
      `Раздел: последняя линия${last.cancelled ? ' (отменена)' : ''}`,
      `Чем писали: ${deviceText(last)}, ${familyText(last)}, инструмент ${TOOL[last.tool] ?? last.tool}`,
      `Длительность линии: ${milliseconds(last.ms)}`,
      `Точек от пера в секунду: ${number(last.raw)}${rawNote(last) ? ` (${rawNote(last)})` : ''}`,
      `Принято доской: ${last.acceptedRate === null ? NO_DATA : `${number(last.acceptedRate)} в секунду`}, отброшено ${percent(last.dropped)} (${last.offered - last.accepted} из ${last.offered})`,
      `Кадров в секунду: ${number(last.fps)}, самый долгий кадр ${milliseconds(last.maxFrameGap)}`,
      `Задержка: касание до линии: медиана ${milliseconds(last.latencyMedian)}, 95 %: ${milliseconds(last.latencyP95)}, замеров ${last.latencyCount} (${SCREEN_NOTE})`,
      `Пауза после отрыва пера: ${milliseconds(last.penUp)}`,
      `Точек в линии: ${last.points}`,
      `Холсты во время линии: ${last.canvasMegapixels === null ? NO_DATA : `${number(last.canvasMegapixels, 1)} Мп`}`,
    );
  }
  if (!session) lines.push(`Медианы за сеанс: ${NO_DATA}`);
  else {
    lines.push(
      `Раздел: медианы за сеанс (линий в расчёте: ${session.strokes}, отменённые не считаются)`,
      `Точек от пера в секунду, медиана: ${number(session.raw)}${session.coalesced === null ? '' : ` (со сжатыми ${number(session.coalesced)})`}`,
      `Принято доской, медиана: ${session.acceptedRate === null ? NO_DATA : `${number(session.acceptedRate)} в секунду`}, отброшено ${percent(session.dropped)}`,
      `Кадров в секунду, медиана: ${number(session.fps)}`,
      `Самый долгий кадр: медиана ${milliseconds(session.maxFrameGap)}, худший ${milliseconds(session.maxFrameGapWorst)}`,
      `Задержка: касание до линии: медиана ${milliseconds(session.latencyMedian)}, 95 %: ${milliseconds(session.latencyP95)} (${SCREEN_NOTE})`,
      `Пауза после отрыва пера: медиана ${milliseconds(session.penUp)}, худшая ${milliseconds(session.penUpWorst)}`,
      `Точек в линии, медиана: ${number(session.points)}`,
      `Холсты во время линий, медиана: ${session.canvasMegapixels === null ? NO_DATA : `${number(session.canvasMegapixels, 1)} Мп`}`,
    );
  }
  const stroke = last && {
    tool: last.tool, device: last.device, family: last.family, ms: round(last.ms), raw: round(last.raw),
    pointer: round(last.pointer), coalesced: round(last.coalesced), rawUpdate: round(last.rawUpdate), touch: round(last.touch),
    offered: last.offered, accepted: last.accepted, acceptedRate: round(last.acceptedRate), dropped: round(last.dropped, 3),
    fps: round(last.fps), maxFrameGap: round(last.maxFrameGap), latencyMedian: round(last.latencyMedian),
    latencyP95: round(last.latencyP95), latencyCount: last.latencyCount, latencyLost: last.latencyLost,
    penUp: round(last.penUp), points: last.points, cancelled: last.cancelled, mp: round(last.canvasMegapixels, 2),
  };
  const json = {
    v: 1, at: at.toISOString(), ua: capabilities.userAgent.slice(0, 200), dpr: capabilities.dpr, screen: capabilities.screen,
    touchPoints: capabilities.maxTouchPoints, hz: round(snapshot.refreshHz),
    caps: { coalesced: capabilities.coalesced, predicted: capabilities.predicted, rawUpdate: capabilities.rawUpdate },
    backend, clock: snapshot.clock, drawProbe: snapshot.drawProbe, layers: snapshot.layers,
    canvases: {
      count: snapshot.canvases.count, mp: round(snapshot.canvases.megapixels, 2), mb: round(snapshot.canvases.megabytes),
      hidden: snapshot.canvases.hidden, hiddenMp: round(snapshot.canvases.hiddenMegapixels, 2),
    },
    strokes: snapshot.strokes, penUpLast: round(snapshot.penUpLast), penUpWorst: round(snapshot.penUpWorst),
    last: stroke,
    session: session && {
      strokes: session.strokes, raw: round(session.raw), coalesced: round(session.coalesced),
      acceptedRate: round(session.acceptedRate), dropped: round(session.dropped, 3), fps: round(session.fps),
      maxFrameGap: round(session.maxFrameGap), maxFrameGapWorst: round(session.maxFrameGapWorst),
      latencyMedian: round(session.latencyMedian), latencyP95: round(session.latencyP95),
      penUp: round(session.penUp), penUpWorst: round(session.penUpWorst), points: round(session.points),
      mp: round(session.canvasMegapixels, 2),
    },
  };
  lines.push(`json: ${JSON.stringify(json)}`);
  return lines.join('\n');
}
