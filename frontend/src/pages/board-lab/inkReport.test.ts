import { describe, expect, it } from 'vitest';
import type { InkMeterSnapshot, StrokeResult } from './inkMeter';
import { NO_DATA, REPORT_HEADER, hudTiles, probeReport, shortUserAgent } from './inkReport';

const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

const stroke: StrokeResult = {
  tool: 'pen', device: 'pen', family: 'touch', ms: 840, raw: 59.6, pointer: 60.2, coalesced: 238.4, rawUpdate: null, touch: 59.6,
  offered: 160, accepted: 155, acceptedRate: 58.3, dropped: 5 / 160, fps: 59.94, maxFrameGap: 33.4,
  latencyMedian: 12.34, latencyP95: 25.2, latencyCount: 48, latencyLost: 0, penUp: 18.2, points: 142, cancelled: false,
  canvasMegapixels: 4.118,
};

const empty: InkMeterSnapshot = {
  strokes: 0, drawing: false, last: null, session: null, refreshHz: null, penUpLast: null, penUpWorst: null,
  canvases: { count: 0, megapixels: 0, megabytes: 0, hidden: 0, hiddenMegapixels: 0 },
  capabilities: { coalesced: false, predicted: false, rawUpdate: false, dpr: 2, screen: [820, 1180], userAgent: IPAD, maxTouchPoints: 5 },
  clock: null, drawProbe: 'request', layers: 0,
};

const full: InkMeterSnapshot = {
  ...empty, strokes: 37, last: stroke, refreshHz: 59.9, penUpLast: 18.2, penUpWorst: 120.4,
  canvases: { count: 10, megapixels: 3.24, megabytes: 12.96, hidden: 8, hiddenMegapixels: 1.3 },
  capabilities: { ...empty.capabilities, coalesced: true, predicted: true },
  clock: 'event', layers: 8,
  session: {
    strokes: 35, raw: 60, coalesced: 240, acceptedRate: 58, dropped: 0.03, fps: 60, maxFrameGap: 17.1, maxFrameGapWorst: 51,
    latencyMedian: 12.9, latencyP95: 26, penUp: 17, penUpWorst: 120.4, points: 88, canvasMegapixels: 4.118,
  },
};

const text = (snapshot: InkMeterSnapshot) => Object.fromEntries(hudTiles(snapshot).map(tile => [tile.key, `${tile.value} | ${tile.note}`]));

describe('instrument tiles', () => {
  it('say "нет данных" until a line is drawn, and still show the device facts', () => {
    const tiles = text(empty);
    for (const key of ['device', 'raw', 'accepted', 'fps', 'latency', 'penUp', 'points']) expect(tiles[key]).toContain(NO_DATA);
    expect(tiles.latency).toContain('плюс до 1 кадра экрана, его из браузера не измерить');
    expect(tiles.canvases).toBe('0 шт., 0,0 Мп | около 0 МБ');
    expect(tiles.browser).toBe('Safari 17.4, iPad (iPadOS 17.4) | сжатые точки: нет, прогноз точек: нет, rawupdate: нет, экран 820×1180, DPR 2');
  });

  it('show the last line in plain words', () => {
    expect(text(full)).toEqual({
      device: 'Перо (Apple Pencil, стилус) | события touch, перо',
      raw: '60 | pointer 60, со сжатыми 238',
      accepted: '58 в секунду | отброшено 3,1 % (5 из 160)',
      fps: '60 | экран 60 Гц, самый долгий кадр 33 мс',
      latency: '12 мс | 95 %: 25 мс, плюс до 1 кадра экрана, его из браузера не измерить',
      penUp: '18 мс | худшая за сеанс 120 мс',
      points: '142 | линий за сеанс: 37',
      canvases: '10 шт., 3,2 Мп | около 13 МБ, скрытых 8: 1,3 Мп',
      browser: 'Safari 17.4, iPad (iPadOS 17.4) | сжатые точки: да, прогноз точек: да, rawupdate: нет, экран 820×1180, DPR 2',
    });
    expect(hudTiles(full).map(tile => tile.label)).toEqual([
      'Чем писали', 'Точек от пера в секунду', 'Принято доской', 'Кадров в секунду', 'Задержка: касание до линии',
      'Пауза после отрыва пера', 'Точек в линии', 'Холсты', 'Браузер',
    ]);
  });

  it('explain a tap and a cancelled line', () => {
    const tap = text({ ...full, last: { ...stroke, ms: 40, raw: null, pointer: null, coalesced: null, touch: null, acceptedRate: null, fps: null, cancelled: true, points: 0 } });
    expect(tap.raw).toBe(`${NO_DATA} | линия слишком короткая`);
    expect(tap.device).toContain('линия отменена');
    expect(tap.fps.startsWith(NO_DATA)).toBe(true);
  });
});

describe('probe report', () => {
  const at = new Date('2026-12-09T10:11:12.000Z');

  it('starts with the version line, then label and value lines, then one JSON line', () => {
    const lines = probeReport(full, at, 'touch (iPad)').split('\n');
    expect(lines[0]).toBe(REPORT_HEADER);
    expect(lines[0]).toBe('MC board probe v1');
    for (const line of lines.slice(1)) expect(line).toMatch(/^[^:]+: \S/);
    expect(lines.filter(line => line.startsWith('json: '))).toHaveLength(1);
    expect(lines[lines.length - 1].startsWith('json: ')).toBe(true);
    expect(lines).toContain('Раздел: последняя линия');
    expect(lines).toContain('Чем писали: Перо (Apple Pencil, стилус), события touch, инструмент перо');
    expect(lines).toContain('Точек от пера в секунду: 60 (pointer 60, со сжатыми 238)');
    expect(lines).toContain('Принято доской: 58 в секунду, отброшено 3,1 % (5 из 160)');
    expect(lines).toContain('Кадров в секунду: 60, самый долгий кадр 33 мс');
    expect(lines).toContain('Задержка: касание до линии: медиана 12 мс, 95 %: 25 мс, замеров 48 (плюс до 1 кадра экрана, его из браузера не измерить)');
    expect(lines).toContain('Пауза после отрыва пера: 18 мс');
    expect(lines).toContain('Точек в линии: 142');
    expect(lines).toContain('Холсты во время линии: 4,1 Мп');
    expect(lines).toContain('Холсты во время линий, медиана: 4,1 Мп');
    expect(lines).toContain('Раздел: медианы за сеанс (линий в расчёте: 35, отменённые не считаются)');
    expect(lines).toContain('Пауза после отрыва пера: медиана 17 мс, худшая 120 мс');
    expect(lines).toContain('Ввод доски: touch (iPad)');
    expect(lines).toContain('Холсты: 10 шт., 3,2 Мп, около 13 МБ, скрытых 8: 1,3 Мп');
  });

  it('carries the same numbers in the JSON line', () => {
    const report = probeReport(full, at, 'touch (iPad)');
    const json = JSON.parse(report.slice(report.indexOf('json: ') + 6));
    expect(json).toMatchObject({
      v: 1, at: '2026-12-09T10:11:12.000Z', dpr: 2, screen: [820, 1180], hz: 59.9, backend: 'touch (iPad)', clock: 'event', drawProbe: 'request',
      caps: { coalesced: true, predicted: true, rawUpdate: false }, strokes: 37, penUpLast: 18.2, penUpWorst: 120.4,
      canvases: { count: 10, mp: 3.24, mb: 13, hidden: 8, hiddenMp: 1.3 },
      last: { tool: 'pen', device: 'pen', family: 'touch', ms: 840, raw: 59.6, coalesced: 238.4, rawUpdate: null, offered: 160, accepted: 155,
        dropped: 0.031, fps: 59.9, maxFrameGap: 33.4, latencyMedian: 12.3, latencyP95: 25.2, latencyCount: 48, penUp: 18.2, points: 142, mp: 4.12 },
      session: { strokes: 35, raw: 60, latencyMedian: 12.9, latencyP95: 26, penUp: 17, penUpWorst: 120.4, points: 88, mp: 4.12 },
    });
    expect(json.ua).toBe(IPAD);
  });

  it('is still a complete report with nothing measured, and uses no long dashes', () => {
    const report = probeReport(empty, at, 'pointer');
    const lines = report.split('\n');
    expect(lines[0]).toBe('MC board probe v1');
    expect(lines).toContain(`Последняя линия: ${NO_DATA}`);
    expect(lines).toContain(`Медианы за сеанс: ${NO_DATA}`);
    expect(JSON.parse(lines[lines.length - 1].slice(6))).toMatchObject({ last: null, session: null, strokes: 0, hz: null });
    for (const sample of [report, probeReport(full, at, 'pointer'), ...hudTiles(full).flatMap(tile => [tile.label, tile.value, tile.note])]) {
      expect(sample).not.toMatch(/[–—]/);
    }
  });
});

describe('short browser name', () => {
  it.each([
    [IPAD, 5, 'Safari 17.4, iPad (iPadOS 17.4)'],
    // iPad Safari asking for the desktop site calls itself a Mac.
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 5, 'Safari 18.1, iPad'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 0, 'Safari 18.1, Mac'],
    ['Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', 5, 'Приложение (WebView), iPad (iPadOS 17.4)'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36', 0, 'Chrome 126, Windows'],
    ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36', 0, 'Chrome 158, Linux'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0', 0, 'Edge 126, Windows'],
    ['Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36', 5, 'Chrome 126, Android'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0', 0, 'Firefox 128, Linux'],
    ['', 0, 'Браузер'],
  ])('%s', (userAgent, touchPoints, expected) => {
    expect(shortUserAgent(userAgent, touchPoints)).toBe(expected);
  });
});
