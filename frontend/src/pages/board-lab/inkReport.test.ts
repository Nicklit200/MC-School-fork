import { describe, expect, it } from 'vitest';
import type { InkMeterSnapshot, StrokeConditions, StrokeResult } from './inkMeter';
import { NO_DATA, REPORT_HEADER, hudFacts, hudTiles, plural, probeReport, shortUserAgent, toolName } from './inkReport';

const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

const conditions: StrokeConditions = {
  board: 3, seeded: 1000, written: 4, window: [1180, 820], pageWidth: 1152.4, stageScale: 1.5, panel: false, preview: true, inputMode: 'stylus',
};

const stroke: StrokeResult = {
  tool: 'pen', device: 'pen', family: 'touch', replay: false, clock: 'event', ms: 840, raw: 59.6, pointer: 60.2, coalesced: 238.4, rawUpdate: null, touch: 59.6,
  offered: 160, accepted: 155, acceptedRate: 58.3, dropped: 5 / 160, fps: 59.94, maxFrameGap: 33.4,
  latencyMedian: 12.34, latencyP95: 25.2, latencyCount: 48, latencyLost: 0, penUp: 38.2, points: 142, cancelled: false,
  canvasMegapixels: 37.518, conditions,
};

const empty: InkMeterSnapshot = {
  strokes: 0, drawing: false, last: null, session: null, refreshHz: null, penUpLast: null, penUpWorst: null,
  canvases: { count: 0, megapixels: 0, megabytes: 0, totalMegapixels: 0, hidden: 0, hiddenMegapixels: 0, rasters: 0, rasterMegapixels: 0 },
  capabilities: { coalesced: false, predicted: false, rawUpdate: false, dpr: 2, screen: [820, 1180], userAgent: IPAD, maxTouchPoints: 5 },
  clock: null, drawProbe: 'request', layers: 0,
};

const full: InkMeterSnapshot = {
  ...empty, strokes: 37, last: stroke, refreshHz: 59.9, penUpLast: 38.2, penUpWorst: 120.4,
  canvases: { count: 15, megapixels: 24.6, megabytes: 150.07, totalMegapixels: 37.518, hidden: 8, hiddenMegapixels: 1.5, rasters: 4, rasterMegapixels: 11.418 },
  capabilities: { ...empty.capabilities, coalesced: true, predicted: true },
  clock: 'event', layers: 8,
  session: {
    strokes: 5, total: 35, device: 'pen', tool: 'pen', replay: false, conditions,
    raw: 60, coalesced: 240, acceptedRate: 58, dropped: 0.03, fps: 60, maxFrameGap: 17.1, maxFrameGapWorst: 51,
    latencyLines: 5, latencyMedian: 12.9, latencyP95: 26, penUp: 17, penUpWorst: 80.2, points: 88, canvasMegapixels: 37.518,
  },
};

const text = (snapshot: InkMeterSnapshot) => Object.fromEntries(hudTiles(snapshot).map(tile => [tile.key, `${tile.value} | ${tile.note}`]));
const withLast = (change: Partial<StrokeResult>, more: Partial<InkMeterSnapshot> = {}): InkMeterSnapshot => ({ ...full, ...more, last: { ...stroke, ...change } });
const at = new Date('2026-12-09T10:11:12.000Z');
const report = (snapshot: InkMeterSnapshot) => probeReport(snapshot, at, 'touch (iPad)').split('\n');
const json = (snapshot: InkMeterSnapshot) => JSON.parse(report(snapshot).at(-1)!.slice(6));

describe('instrument tiles', () => {
  it('say "нет данных" until a line is drawn, and still show the canvases', () => {
    const tiles = text(empty);
    for (const key of ['device', 'raw', 'accepted', 'fps', 'latency', 'penUp', 'points']) expect(tiles[key]).toContain(NO_DATA);
    expect(tiles.device).toBe(`${NO_DATA} | проведите линию на доске`);
    expect(tiles.latency).toBe(`${NO_DATA} | до экрана ещё 1-2 кадра`);
    expect(tiles.canvases).toBe('0 Мп, 0 МБ | на экране 0: 0,0 Мп, страниц 0: 0,0 Мп');
    expect(hudFacts(empty)).toBe('Safari 17.4, iPad, экран 820×1180, DPR 2, промежуточные точки: нет, прогноз точек: нет, rawupdate: нет');
  });

  it('show the last line in plain words, every tile one cell wide', () => {
    expect(text(full)).toEqual({
      // "Перо" is the name of the tool on the board's toolbar; what was held is said in the value.
      device: 'Стилус | события touch, инструмент «Перо»',
      raw: '60 в секунду | pointer 60, с промежуточными 238',
      accepted: '58 в секунду | отброшено 3,1 % (5 из 160)',
      fps: '60 | в покое 60, самый долгий кадр 33 мс',
      latency: '12 мс | 95 %: 25 мс, до экрана ещё 1-2 кадра',
      penUp: '38 мс | худшая за сеанс 120 мс',
      points: '142 | линий за сеанс: 37',
      canvases: '38 Мп, 150 МБ | на экране 15: 24,6 Мп, страниц 4: 11,4 Мп, скрытых 8: 1,5 Мп',
    });
    expect(hudTiles(full).map(tile => tile.label)).toEqual([
      'Чем писали', 'Точек ввода', 'Принято доской', 'Кадров в секунду', 'Задержка до линии', 'Пауза после отрыва', 'Точек в линии', 'Холсты',
    ]);
    for (const tile of hudTiles(full)) expect(tile).not.toHaveProperty('wide');
    expect(hudFacts(full)).toBe('Safari 17.4, iPad, экран 820×1180, DPR 2, промежуточные точки: да, прогноз точек: да, rawupdate: нет');
  });

  it.each([
    ['pen', 'pointer', 'pen', 'Стилус | события pointer, инструмент «Перо»'],
    ['mouse', 'pointer', 'pen', 'Мышь | события pointer, инструмент «Перо»'],
    ['touch', 'touch', 'highlighter', 'Палец | события touch, инструмент «Маркер»'],
    ['mouse', 'pointer', 'erase', 'Мышь | события pointer, инструмент «Ластик»'],
    [null, null, 'pen', `${NO_DATA} | тип событий неизвестен, инструмент «Перо»`],
  ] as const)('never leaves it open whether "перо" is the tool or what was held: %s, %s, %s', (device, family, tool, expected) => {
    expect(text(withLast({ device, family, tool })).device).toBe(expected);
  });

  it('explain a tap and a cancelled line', () => {
    const tap = text(withLast({ ms: 40, raw: null, pointer: null, coalesced: null, touch: null, acceptedRate: null, fps: null, cancelled: true, points: 0 }));
    expect(tap.raw).toBe(`${NO_DATA} | линия слишком короткая`);
    expect(tap.device).toBe('Стилус | события touch, инструмент «Перо», отменена');
    expect(tap.fps.startsWith(NO_DATA)).toBe(true);
  });

  it('mark a replayed line, and a latency that is lower than a hand would get', () => {
    const replayed = hudTiles(withLast({ replay: true }));
    expect(replayed.find(tile => tile.key === 'device')!.note).toBe('события touch, инструмент «Перо», повтор');
    expect(replayed.find(tile => tile.key === 'latency')).toMatchObject({ label: 'Задержка: занижена', note: '95 %: 25 мс, повтор записи' });
    for (const clock of ['listener', 'mixed'] as const) {
      expect(hudTiles(withLast({ clock })).find(tile => tile.key === 'latency')).toMatchObject({ label: 'Задержка: занижена', note: '95 %: 25 мс, часы страницы' });
    }
    expect(hudTiles(full).find(tile => tile.key === 'latency')!.label).toBe('Задержка до линии');
  });

  it('show how many samples waited more than a second for a frame', () => {
    expect(text(withLast({ latencyMedian: 20, latencyP95: 1612, latencyCount: 20, latencyLost: 4 })).latency)
      .toBe('20 мс | 95 %: 1612 мс, дольше 1 с: 4 из 20, до экрана ещё 1-2 кадра');
  });

  it('say that a pause of one frame is no pause, and take the pause from the line the other tiles show', () => {
    // 59.9 frames a second: one frame is 16.7 ms, and a lift always costs about one.
    expect(text(withLast({ penUp: 17.2 })).penUp).toBe('17 мс | один кадр, паузы нет, худшая за сеанс 120 мс');
    expect(text(withLast({ penUp: 38.2 })).penUp).toBe('38 мс | худшая за сеанс 120 мс');
    // The line shown is still closing or was cancelled: not the pause of the line before it.
    expect(text(withLast({ penUp: null }, { penUpLast: 55 })).penUp).toBe(`${NO_DATA} | худшая за сеанс 120 мс`);
    expect(text(withLast({ penUp: 17.2 }, { refreshHz: null })).penUp).toBe('17 мс | худшая за сеанс 120 мс');
  });

  it('call the idle frame rate what it is, not the rate of the screen', () => {
    expect(text(full).fps).toBe('60 | в покое 60, самый долгий кадр 33 мс');
    for (const tile of hudTiles(full)) expect(`${tile.label} ${tile.value} ${tile.note}`).not.toMatch(/Гц|экран \d/);
  });

  it('count the page images with the canvases, and leave hidden ones out while they hold nothing', () => {
    const none = { ...full, canvases: { ...full.canvases, hidden: 8, hiddenMegapixels: 0 } };
    expect(text(none).canvases).toBe('38 Мп, 150 МБ | на экране 15: 24,6 Мп, страниц 4: 11,4 Мп');
  });
});

describe('probe report', () => {
  it('starts with the version line, then label and value lines, then one JSON line', () => {
    const lines = report(full);
    expect(lines[0]).toBe(REPORT_HEADER);
    expect(lines[0]).toBe('MC board probe v2');
    for (const line of lines.slice(1)) expect(line).toMatch(/^[^:]+: \S/);
    expect(lines.filter(line => line.startsWith('json: '))).toHaveLength(1);
    expect(lines[lines.length - 1].startsWith('json: ')).toBe(true);
    expect(lines).toContain('Браузер: Safari 17.4, iPad');
    expect(lines).toContain('Экран: 820×1180, DPR 2');
    expect(lines).toContain('Кадров в покое: 60 в секунду (не частота экрана: браузер может держать 60 или 30)');
    expect(lines).toContain('Ввод доски: touch (iPad)');
    expect(lines).toContain('Часы замеров: время события');
    expect(lines).toContain('Холсты: всего 37,5 Мп, около 150 МБ; на экране 15 шт., 24,6 Мп; растры страниц 4 шт., 11,4 Мп; скрытых 8 шт., 1,5 Мп');
    expect(lines).toContain('Раздел: последняя линия');
    expect(lines).toContain('Чем писали: Стилус (Apple Pencil или другой), события touch, инструмент «Перо»');
    expect(lines).toContain('Часы линии: время события');
    expect(lines).toContain('Точек ввода в секунду: 60 (pointer 60, с промежуточными 238)');
    expect(lines).toContain('Принято доской: 58 в секунду, отброшено 3,1 % (5 из 160)');
    expect(lines).toContain('Кадров в секунду: 60, самый долгий кадр 33 мс');
    expect(lines).toContain('Задержка: касание до линии: медиана 12 мс, 95 %: 25 мс, замеров 48 (до холста; до экрана обычно ещё 1-2 кадра, их из браузера не измерить)');
    expect(lines).toContain('Пауза после отрыва: 38 мс');
    expect(lines).toContain('Точек в линии: 142');
    expect(lines).toContain('Холсты во время линии: 37,5 Мп');
    expect(lines).toContain('Холсты во время линий, медиана: 37,5 Мп');
  });

  it('says under which conditions the last line was written', () => {
    const line = 'Условия: готовых линий на странице 1000, написано до этой 4, окно 1180×820, ширина страницы 1152 px, масштаб слоя 1,50, '
      + 'приборы закрыты, новая доска: да, режим ввода: стилус, доска № 3';
    expect(report(full).filter(entry => entry === line)).toHaveLength(2);
    expect(json(full).last.cond).toEqual({
      board: 3, seeded: 1000, written: 4, window: [1180, 820], pageWidth: 1152.4, stageScale: 1.5, panel: false, preview: true, inputMode: 'stylus',
    });
    expect(json(full).session.cond).toEqual(json(full).last.cond);
    const unknown = report(withLast({ conditions: { ...conditions, panel: true, preview: false, inputMode: null, pageWidth: null, stageScale: null } }));
    expect(unknown).toContain(`Условия: готовых линий на странице 1000, написано до этой 4, окно 1180×820, ширина страницы ${NO_DATA}, масштаб слоя ${NO_DATA}, `
      + `приборы открыты, новая доска: нет, режим ввода: ${NO_DATA}, доска № 3`);
    expect(report(withLast({ conditions: null }))).toContain(`Условия: ${NO_DATA}`);
  });

  it('takes the medians over lines written the same way only, and says how many those are', () => {
    const lines = report(full);
    expect(lines).toContain('Раздел: линии в тех же условиях, что последняя (в расчёте 5 из 35 за сеанс, отменённые не считаются)');
    expect(lines).toContain('Чем писали: Стилус (Apple Pencil или другой), инструмент «Перо»');
    expect(lines).toContain('Точек ввода в секунду, медиана: 60 (с промежуточными 240)');
    // Medians of the lines' own values: not "95 % of all points of the session".
    expect(lines).toContain('Задержка: касание до линии, по линиям: медиана медиан 13 мс, медиана значений 95 %: 26 мс, линий со временем события 5 из 5 '
      + '(до холста; до экрана обычно ещё 1-2 кадра, их из браузера не измерить)');
    // The worst pause among these lines and the worst of the whole session are two numbers, both named.
    expect(lines).toContain('Пауза после отрыва: медиана 17 мс, худшая в этих условиях 80 мс, худшая за сеанс 120 мс');
    expect(json(full).session).toMatchObject({ strokes: 5, of: 35, device: 'pen', tool: 'pen', replay: false, latencyLines: 5 });
  });

  it('marks a replayed line and keeps its latency apart from a hand-written one', () => {
    const replayed: InkMeterSnapshot = { ...withLast({ replay: true }), session: { ...full.session!, replay: true } };
    const lines = report(replayed);
    expect(lines).toContain('Раздел: последняя линия (повтор записи)');
    expect(lines).toContain('Задержка: касание до линии: медиана 12 мс, 95 %: 25 мс, замеров 48 '
      + '(до холста; до экрана обычно ещё 1-2 кадра, их из браузера не измерить; повтор записи: без ожидания в очереди ввода, задержка занижена)');
    expect(lines).toContain('Чем писали: Стилус (Apple Pencil или другой), инструмент «Перо», повтор записи');
    expect(lines.find(line => line.startsWith('Задержка: касание до линии, по линиям'))).toContain('повтор записи: без ожидания в очереди ввода, задержка занижена');
    expect(json(replayed)).toMatchObject({ last: { replay: true }, session: { replay: true } });
    expect(json(full)).toMatchObject({ last: { replay: false }, session: { replay: false } });
    expect(report(withLast({ cancelled: true }))).toContain('Раздел: последняя линия (отменена)');
  });

  it('says for each line which clock timed it, where a reader of the numbers will see it', () => {
    for (const [clock, words] of [['listener', 'часы страницы'], ['mixed', 'частично часы страницы']] as const) {
      const lines = report(withLast({ clock }, { clock: 'mixed' }));
      expect(lines).toContain(`Часы линии: ${words} (время события недоступно, задержка занижена)`);
      expect(lines).toContain('Часы замеров: частично часы страницы (время события недоступно, задержка занижена)');
      expect(lines.find(line => line.startsWith('Задержка: касание до линии: '))).toContain('; время события недоступно, задержка занижена)');
      expect(json(withLast({ clock }, { clock: 'mixed' }))).toMatchObject({ clock: 'mixed', last: { clock } });
    }
    // Lines on the listener's clock are not in the latency medians; the report says how many were.
    const partly = report({ ...full, session: { ...full.session!, latencyLines: 3 } });
    expect(partly.find(line => line.startsWith('Задержка: касание до линии, по линиям'))).toContain('линий со временем события 3 из 5');
  });

  it('prints the samples that waited more than a second next to the latency they raised', () => {
    const lines = report(withLast({ latencyMedian: 20, latencyP95: 1612, latencyCount: 20, latencyLost: 4 }));
    expect(lines).toContain('Задержка: касание до линии: медиана 20 мс, 95 %: 1612 мс, замеров 20, из них без кадра дольше 1 с: 4 из 20 '
      + '(до холста; до экрана обычно ещё 1-2 кадра, их из браузера не измерить)');
  });

  it('says that a pause of one frame is no pause', () => {
    expect(report(withLast({ penUp: 17.2 }))).toContain('Пауза после отрыва: 17 мс (один кадр, паузы нет)');
    expect(report(full)).toContain('Пауза после отрыва: 38 мс');
  });

  it('carries the same numbers in the JSON line', () => {
    expect(json(full)).toMatchObject({
      v: 2, at: '2026-12-09T10:11:12.000Z', dpr: 2, screen: [820, 1180], hz: 59.9, backend: 'touch (iPad)', clock: 'event', drawProbe: 'request',
      caps: { coalesced: true, predicted: true, rawUpdate: false }, strokes: 37, penUpLast: 38.2, penUpWorst: 120.4,
      canvases: { count: 15, mp: 24.6, mb: 150.1, totalMp: 37.52, hidden: 8, hiddenMp: 1.5, rasters: 4, rasterMp: 11.42 },
      last: { tool: 'pen', device: 'pen', family: 'touch', replay: false, clock: 'event', ms: 840, raw: 59.6, coalesced: 238.4, rawUpdate: null, offered: 160, accepted: 155,
        dropped: 0.031, fps: 59.9, maxFrameGap: 33.4, latencyMedian: 12.3, latencyP95: 25.2, latencyCount: 48, latencyLost: 0, penUp: 38.2, points: 142, mp: 37.52 },
      session: { strokes: 5, of: 35, raw: 60, latencyMedian: 12.9, latencyP95: 26, penUp: 17, penUpWorst: 80.2, points: 88, mp: 37.52 },
    });
    expect(json(full).ua).toBe(IPAD);
  });

  it('is still a complete report with nothing measured, and uses no long dashes', () => {
    const lines = report(empty);
    expect(lines[0]).toBe('MC board probe v2');
    expect(lines).toContain(`Последняя линия: ${NO_DATA}`);
    expect(lines).toContain(`Линии в тех же условиях: ${NO_DATA}`);
    expect(lines).toContain(`Часы замеров: ${NO_DATA}`);
    expect(lines).toContain(`Кадров в покое: ${NO_DATA} (не частота экрана: браузер может держать 60 или 30)`);
    expect(json(empty)).toMatchObject({ last: null, session: null, strokes: 0, hz: null, clock: null });
    const worst = withLast({ replay: true, clock: 'mixed', cancelled: true, latencyLost: 3, penUp: 10, conditions: null });
    for (const snapshot of [empty, full, worst]) {
      for (const sample of [report(snapshot).join('\n'), hudFacts(snapshot), ...hudTiles(snapshot).flatMap(tile => [tile.label, tile.value, tile.note])]) {
        expect(sample).not.toMatch(/[–—]/);
      }
    }
  });
});

describe('short browser name', () => {
  it.each([
    // Safari's own version says which iPadOS it is.
    [IPAD, 5, 'Safari 17.4, iPad'],
    // Since Safari 26 the system version inside the user agent stands still at 18.6: it must not be shown as the system.
    ['Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', 5, 'Safari 26.0, iPad'],
    // iPad Safari asking for the desktop site calls itself a Mac.
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 5, 'Safari 18.1, iPad'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', 0, 'Safari 18.1, Mac'],
    // The app has no Safari version, so the system version is all there is.
    ['Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', 5, 'Приложение (WebView), iPad (iPadOS 17.4)'],
    ['Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', 5, 'Приложение (WebView), iPad (iPadOS 18.6 или новее)'],
    ['Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0 Mobile/15E148 Safari/604.1', 5, 'Chrome 126, iPad (iPadOS 18.6 или новее)'],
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

describe('words', () => {
  it('counts in Russian', () => {
    const points = (count: number) => `${count} ${plural(count, 'точка', 'точки', 'точек')}`;
    expect([0, 1, 2, 3, 4, 5, 11, 12, 14, 21, 22, 25, 54, 101, 111, 112, 120000].map(points)).toEqual([
      '0 точек', '1 точка', '2 точки', '3 точки', '4 точки', '5 точек', '11 точек', '12 точек', '14 точек', '21 точка', '22 точки', '25 точек',
      '54 точки', '101 точка', '111 точек', '112 точек', '120000 точек',
    ]);
  });

  it('names a tool as the toolbar does', () => {
    expect(['pen', 'highlighter', 'erase', 'line'].map(toolName)).toEqual(['Перо', 'Маркер', 'Ластик', 'line']);
  });
});
