import type { Capabilities, InkClock, InkMeterSnapshot, SessionStats, StrokeConditions, StrokeResult } from './inkMeter';

export const NO_DATA = 'нет данных';
export const REPORT_HEADER = 'MC board probe v2';
/**
 * JavaScript sees the canvas being painted. Compositing and the display come
 * after that and take a frame or two more, as does the digitiser before the event.
 */
const SCREEN_NOTE = 'до холста; до экрана обычно ещё 1-2 кадра, их из браузера не измерить';
const REPLAY_NOTE = 'повтор записи: без ожидания в очереди ввода, задержка занижена';
const CLOCK_NOTE = 'время события недоступно, задержка занижена';

const DEVICE: Record<string, string> = { pen: 'Стилус', touch: 'Палец', mouse: 'Мышь' };
const DEVICE_DETAIL: Record<string, string> = { pen: 'Стилус (Apple Pencil или другой)', touch: 'Палец', mouse: 'Мышь' };
/** The names the board's own toolbar uses. */
const TOOL: Record<string, string> = { pen: 'Перо', highlighter: 'Маркер', erase: 'Ластик' };
const INPUT_MODE: Record<string, string> = { stylus: 'стилус', finger: 'палец' };
const CLOCK: Record<InkClock, string> = {
  event: 'время события',
  listener: `часы страницы (${CLOCK_NOTE})`,
  mixed: `частично часы страницы (${CLOCK_NOTE})`,
};

export interface HudTile {
  key: string;
  label: string;
  value: string;
  note: string;
}

/** Russian plural: 1 точка, 2 точки, 5 точек. */
export function plural(count: number, one: string, few: string, many: string): string {
  const tens = Math.abs(count) % 100, units = tens % 10;
  if (tens > 10 && tens < 20) return many;
  return units === 1 ? one : units >= 2 && units <= 4 ? few : many;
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

/**
 * "Safari 17.4, iPad" instead of a full user agent line. Safari's own version
 * says which iPadOS it is; the system version inside the user agent stopped
 * moving at 18.6, so it is shown only where there is nothing better.
 */
export function shortUserAgent(userAgent: string, maxTouchPoints = 0): string {
  const version = (pattern: RegExp) => pattern.exec(userAgent)?.[1] ?? null;
  const edge = version(/(?:Edg|EdgiOS|EdgA)\/(\d+)/), chrome = version(/(?:CriOS|Chrome)\/(\d+)/);
  const firefox = version(/(?:FxiOS|Firefox)\/(\d+)/), safari = version(/Version\/(\d+(?:\.\d+)?).*Safari/);
  const ios = /(?:iPad|iPhone|iPod).*? OS (\d+)[_.](\d+)/.exec(userAgent);
  const system = (name: string) => {
    if (!ios || safari) return '';
    const frozen = Number(ios[1]) > 18 || (Number(ios[1]) === 18 && Number(ios[2]) >= 6);
    return ` (${name} ${ios[1]}.${ios[2]}${frozen ? ' или новее' : ''})`;
  };
  const tablet = /iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  const device = tablet ? `iPad${system('iPadOS')}`
    : /iPhone|iPod/.test(userAgent) ? `iPhone${system('iOS')}`
    : /Android/.test(userAgent) ? 'Android' : /Windows/.test(userAgent) ? 'Windows'
    : /Macintosh|Mac OS X/.test(userAgent) ? 'Mac' : /CrOS/.test(userAgent) ? 'ChromeOS' : /Linux/.test(userAgent) ? 'Linux' : '';
  const browser = edge ? `Edge ${edge}` : chrome ? `Chrome ${chrome}` : firefox ? `Firefox ${firefox}`
    : safari ? `Safari ${safari}` : /AppleWebKit/.test(userAgent) && (tablet || /iPhone|iPod/.test(userAgent)) ? 'Приложение (WebView)'
    : 'Браузер';
  return device ? `${browser}, ${device}` : browser;
}

/** The tool as the toolbar calls it. */
export function toolName(tool: string): string {
  return TOOL[tool] ?? tool;
}
function toolText(tool: string): string {
  return `инструмент «${toolName(tool)}»`;
}
function familyText(family: string | null): string {
  return family ? `события ${family}` : 'тип событий неизвестен';
}
function rawNote(stroke: StrokeResult): string {
  const parts: string[] = [];
  if (stroke.family === 'touch' && stroke.pointer !== null) parts.push(`pointer ${number(stroke.pointer)}`);
  if (stroke.coalesced !== null) parts.push(`с промежуточными ${number(stroke.coalesced)}`);
  if (stroke.rawUpdate !== null) parts.push(`rawupdate ${number(stroke.rawUpdate)}`);
  return parts.join(', ');
}
function capabilityText(capabilities: Capabilities): string {
  return `промежуточные точки: ${yesNo(capabilities.coalesced)}, прогноз точек: ${yesNo(capabilities.predicted)}, rawupdate: ${yesNo(capabilities.rawUpdate)}`;
}
function screenText(capabilities: Capabilities): string {
  return `${capabilities.screen[0]}×${capabilities.screen[1]}, DPR ${number(capabilities.dpr, capabilities.dpr % 1 ? 2 : 0)}`;
}
/** What makes this latency lower than a hand-written one would be, if anything. */
function latencyCaveat(replay: boolean, clock: InkClock | null): string {
  return replay ? REPLAY_NOTE : clock !== null && clock !== 'event' ? CLOCK_NOTE : '';
}
function lostText(stroke: StrokeResult): string {
  return stroke.latencyLost > 0 ? `без кадра дольше 1 с: ${stroke.latencyLost} из ${stroke.latencyCount}` : '';
}
/** One ordinary frame after the lift is no pause at all. */
function singleFrame(pause: number | null, refreshHz: number | null): boolean {
  return pause !== null && refreshHz !== null && refreshHz > 0 && pause <= 1500 / refreshHz;
}
function conditionsText(conditions: StrokeConditions | null): string {
  if (!conditions) return NO_DATA;
  return [
    `готовых линий на странице ${conditions.seeded}`,
    `написано до этой ${conditions.written}`,
    `окно ${conditions.window[0]}×${conditions.window[1]}`,
    `ширина страницы ${conditions.pageWidth === null ? NO_DATA : `${number(conditions.pageWidth)} px`}`,
    `масштаб слоя ${conditions.stageScale === null ? NO_DATA : number(conditions.stageScale, conditions.stageScale % 1 ? 2 : 0)}`,
    `приборы ${conditions.panel ? 'открыты' : 'закрыты'}`,
    `новая доска: ${yesNo(conditions.preview)}`,
    `режим ввода: ${conditions.inputMode === null ? NO_DATA : INPUT_MODE[conditions.inputMode] ?? conditions.inputMode}`,
    `доска № ${conditions.board}`,
  ].join(', ');
}

/** What the panel shows: the last line. Every tile is one grid cell wide, so a landscape iPad needs one row. */
export function hudTiles(snapshot: InkMeterSnapshot): HudTile[] {
  const stroke = snapshot.last;
  const short = stroke !== null && stroke.raw === null && stroke.acceptedRate === null;
  const lowered = stroke !== null && latencyCaveat(stroke.replay, stroke.clock) !== '';
  const { megabytes, totalMegapixels, count, megapixels, rasters, rasterMegapixels, hidden, hiddenMegapixels } = snapshot.canvases;
  return [
    { key: 'device', label: 'Чем писали', value: stroke?.device ? DEVICE[stroke.device] : NO_DATA,
      note: stroke
        ? [familyText(stroke.family), toolText(stroke.tool), stroke.replay ? 'повтор' : '', stroke.cancelled ? 'отменена' : ''].filter(Boolean).join(', ')
        : 'проведите линию на доске' },
    { key: 'raw', label: 'Точек ввода', value: stroke && stroke.raw !== null ? `${number(stroke.raw)} в секунду` : NO_DATA,
      note: !stroke ? '' : short ? 'линия слишком короткая' : rawNote(stroke) },
    { key: 'accepted', label: 'Принято доской', value: stroke && stroke.acceptedRate !== null ? `${number(stroke.acceptedRate)} в секунду` : NO_DATA,
      note: stroke && stroke.dropped !== null ? `отброшено ${percent(stroke.dropped)} (${stroke.offered - stroke.accepted} из ${stroke.offered})` : '' },
    { key: 'fps', label: 'Кадров в секунду', value: stroke ? number(stroke.fps) : NO_DATA,
      note: [snapshot.refreshHz === null ? '' : `в покое ${number(snapshot.refreshHz)}`,
        stroke && stroke.maxFrameGap !== null ? `самый долгий кадр ${milliseconds(stroke.maxFrameGap)}` : ''].filter(Boolean).join(', ') },
    // A number that is too low says so in its own heading; the note has room only for the reason.
    { key: 'latency', label: lowered ? 'Задержка: занижена' : 'Задержка до линии',
      value: stroke && stroke.latencyMedian !== null ? milliseconds(stroke.latencyMedian) : NO_DATA,
      note: [stroke && stroke.latencyP95 !== null ? `95 %: ${milliseconds(stroke.latencyP95)}` : '',
        stroke && stroke.latencyLost > 0 ? `дольше 1 с: ${stroke.latencyLost} из ${stroke.latencyCount}` : '',
        !lowered ? 'до экрана ещё 1-2 кадра' : stroke?.replay ? 'повтор записи' : 'часы страницы',
      ].filter(Boolean).join(', ') },
    { key: 'penUp', label: 'Пауза после отрыва', value: milliseconds(stroke?.penUp),
      note: [stroke && singleFrame(stroke.penUp, snapshot.refreshHz) ? 'один кадр, паузы нет' : '',
        snapshot.penUpWorst === null ? '' : `худшая за сеанс ${milliseconds(snapshot.penUpWorst)}`].filter(Boolean).join(', ') },
    { key: 'points', label: 'Точек в линии', value: stroke ? String(stroke.points) : NO_DATA,
      note: `линий за сеанс: ${snapshot.strokes}` },
    // Whole megapixels here, so that the value fits its tile; the report has the decimals.
    { key: 'canvases', label: 'Холсты', value: `${number(totalMegapixels)} Мп, ${number(megabytes)} МБ`,
      // Konva sizes its hit canvases to nothing while a layer does not listen.
      note: [`на экране ${count}: ${number(megapixels, 1)} Мп`, `страниц ${rasters}: ${number(rasterMegapixels, 1)} Мп`,
        hiddenMegapixels >= 0.05 ? `скрытых ${hidden}: ${number(hiddenMegapixels, 1)} Мп` : ''].filter(Boolean).join(', ') },
  ];
}

/** The facts about the device that do not change while writing, as one line under the tiles. */
export function hudFacts(snapshot: InkMeterSnapshot): string {
  const { capabilities } = snapshot;
  return `${shortUserAgent(capabilities.userAgent, capabilities.maxTouchPoints)}, экран ${screenText(capabilities)}, ${capabilityText(capabilities)}`;
}

const round = (value: number | null | undefined, digits = 1) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
};

function conditionsJson(conditions: StrokeConditions | null) {
  return conditions && {
    board: conditions.board, seeded: conditions.seeded, written: conditions.written, window: conditions.window,
    pageWidth: round(conditions.pageWidth), stageScale: round(conditions.stageScale, 3),
    panel: conditions.panel, preview: conditions.preview, inputMode: conditions.inputMode,
  };
}

function sessionLines(session: SessionStats, snapshot: InkMeterSnapshot): string[] {
  const caveat = latencyCaveat(session.replay, null);
  return [
    `Раздел: линии в тех же условиях, что последняя (в расчёте ${session.strokes} из ${session.total} за сеанс, отменённые не считаются)`,
    `Чем писали: ${session.device ? DEVICE_DETAIL[session.device] : NO_DATA}, ${toolText(session.tool)}${session.replay ? ', повтор записи' : ''}`,
    `Условия: ${conditionsText(session.conditions)}`,
    `Точек ввода в секунду, медиана: ${number(session.raw)}${session.coalesced === null ? '' : ` (с промежуточными ${number(session.coalesced)})`}`,
    `Принято доской, медиана: ${session.acceptedRate === null ? NO_DATA : `${number(session.acceptedRate)} в секунду`}, отброшено ${percent(session.dropped)}`,
    `Кадров в секунду, медиана: ${number(session.fps)}`,
    `Самый долгий кадр: медиана ${milliseconds(session.maxFrameGap)}, худший ${milliseconds(session.maxFrameGapWorst)}`,
    // Medians of the per-line values, not percentiles over all points of the session.
    `Задержка: касание до линии, по линиям: медиана медиан ${milliseconds(session.latencyMedian)}, медиана значений 95 %: ${milliseconds(session.latencyP95)}, линий со временем события ${session.latencyLines} из ${session.strokes} (${SCREEN_NOTE}${caveat ? `; ${caveat}` : ''})`,
    `Пауза после отрыва: медиана ${milliseconds(session.penUp)}, худшая в этих условиях ${milliseconds(session.penUpWorst)}, худшая за сеанс ${milliseconds(snapshot.penUpWorst)}`,
    `Точек в линии, медиана: ${number(session.points)}`,
    `Холсты во время линий, медиана: ${session.canvasMegapixels === null ? NO_DATA : `${number(session.canvasMegapixels, 1)} Мп`}`,
  ];
}

/**
 * The plain-text report the owner pastes back: readable lines first, then the
 * same numbers as one JSON line for whoever reads it with a script.
 */
export function probeReport(snapshot: InkMeterSnapshot, at: Date, backend: string): string {
  const { capabilities, canvases, last, session } = snapshot;
  const lines = [
    REPORT_HEADER,
    `Дата: ${at.toISOString()}`,
    `Браузер: ${shortUserAgent(capabilities.userAgent, capabilities.maxTouchPoints)}`,
    `Экран: ${screenText(capabilities)}`,
    // Not the screen's own rate: Safari may hold animation frames at 60, or at 30 to save power.
    `Кадров в покое: ${snapshot.refreshHz === null ? NO_DATA : `${number(snapshot.refreshHz)} в секунду`} (не частота экрана: браузер может держать 60 или 30)`,
    `Возможности: ${capabilityText(capabilities)}`,
    `Ввод доски: ${backend}`,
    `Часы замеров: ${snapshot.clock === null ? NO_DATA : CLOCK[snapshot.clock]}`,
    `Холсты: всего ${number(canvases.totalMegapixels, 1)} Мп, около ${number(canvases.megabytes)} МБ; на экране ${canvases.count} шт., ${number(canvases.megapixels, 1)} Мп; растры страниц ${canvases.rasters} шт., ${number(canvases.rasterMegapixels, 1)} Мп; скрытых ${canvases.hidden} шт., ${number(canvases.hiddenMegapixels, 1)} Мп`,
    `Линий за сеанс: ${snapshot.strokes}`,
  ];
  if (!last) lines.push(`Последняя линия: ${NO_DATA}`);
  else {
    const caveat = latencyCaveat(last.replay, last.clock);
    const lost = lostText(last);
    lines.push(
      `Раздел: последняя линия${last.replay ? ' (повтор записи)' : ''}${last.cancelled ? ' (отменена)' : ''}`,
      `Чем писали: ${last.device ? DEVICE_DETAIL[last.device] : NO_DATA}, ${familyText(last.family)}, ${toolText(last.tool)}`,
      `Условия: ${conditionsText(last.conditions)}`,
      `Часы линии: ${CLOCK[last.clock]}`,
      `Длительность линии: ${milliseconds(last.ms)}`,
      `Точек ввода в секунду: ${number(last.raw)}${rawNote(last) ? ` (${rawNote(last)})` : ''}`,
      `Принято доской: ${last.acceptedRate === null ? NO_DATA : `${number(last.acceptedRate)} в секунду`}, отброшено ${percent(last.dropped)} (${last.offered - last.accepted} из ${last.offered})`,
      `Кадров в секунду: ${number(last.fps)}, самый долгий кадр ${milliseconds(last.maxFrameGap)}`,
      `Задержка: касание до линии: медиана ${milliseconds(last.latencyMedian)}, 95 %: ${milliseconds(last.latencyP95)}, замеров ${last.latencyCount}${lost ? `, из них ${lost}` : ''} (${SCREEN_NOTE}${caveat ? `; ${caveat}` : ''})`,
      `Пауза после отрыва: ${milliseconds(last.penUp)}${singleFrame(last.penUp, snapshot.refreshHz) ? ' (один кадр, паузы нет)' : ''}`,
      `Точек в линии: ${last.points}`,
      `Холсты во время линии: ${last.canvasMegapixels === null ? NO_DATA : `${number(last.canvasMegapixels, 1)} Мп`}`,
    );
  }
  if (!session) lines.push(`Линии в тех же условиях: ${NO_DATA}`);
  else lines.push(...sessionLines(session, snapshot));
  const stroke = last && {
    tool: last.tool, device: last.device, family: last.family, replay: last.replay, clock: last.clock, ms: round(last.ms), raw: round(last.raw),
    pointer: round(last.pointer), coalesced: round(last.coalesced), rawUpdate: round(last.rawUpdate), touch: round(last.touch),
    offered: last.offered, accepted: last.accepted, acceptedRate: round(last.acceptedRate), dropped: round(last.dropped, 3),
    fps: round(last.fps), maxFrameGap: round(last.maxFrameGap), latencyMedian: round(last.latencyMedian),
    latencyP95: round(last.latencyP95), latencyCount: last.latencyCount, latencyLost: last.latencyLost,
    penUp: round(last.penUp), points: last.points, cancelled: last.cancelled, mp: round(last.canvasMegapixels, 2),
    cond: conditionsJson(last.conditions),
  };
  const json = {
    v: 2, at: at.toISOString(), ua: capabilities.userAgent.slice(0, 200), dpr: capabilities.dpr, screen: capabilities.screen,
    touchPoints: capabilities.maxTouchPoints, hz: round(snapshot.refreshHz),
    caps: { coalesced: capabilities.coalesced, predicted: capabilities.predicted, rawUpdate: capabilities.rawUpdate },
    backend, clock: snapshot.clock, drawProbe: snapshot.drawProbe, layers: snapshot.layers,
    canvases: {
      count: canvases.count, mp: round(canvases.megapixels, 2), mb: round(canvases.megabytes), totalMp: round(canvases.totalMegapixels, 2),
      hidden: canvases.hidden, hiddenMp: round(canvases.hiddenMegapixels, 2),
      rasters: canvases.rasters, rasterMp: round(canvases.rasterMegapixels, 2),
    },
    strokes: snapshot.strokes, penUpLast: round(snapshot.penUpLast), penUpWorst: round(snapshot.penUpWorst),
    last: stroke,
    session: session && {
      strokes: session.strokes, of: session.total, device: session.device, tool: session.tool, replay: session.replay,
      raw: round(session.raw), coalesced: round(session.coalesced),
      acceptedRate: round(session.acceptedRate), dropped: round(session.dropped, 3), fps: round(session.fps),
      maxFrameGap: round(session.maxFrameGap), maxFrameGapWorst: round(session.maxFrameGapWorst),
      latencyLines: session.latencyLines, latencyMedian: round(session.latencyMedian), latencyP95: round(session.latencyP95),
      penUp: round(session.penUp), penUpWorst: round(session.penUpWorst), points: round(session.points),
      mp: round(session.canvasMegapixels, 2), cond: conditionsJson(session.conditions),
    },
  };
  lines.push(`json: ${JSON.stringify(json)}`);
  return lines.join('\n');
}
