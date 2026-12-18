import { useEffect, useRef, useState } from 'react';
import { kolinApi, type KolinAppInfo, type KolinAppTarget } from '../../../api/kolin';
import type { AppSource, AppState } from './protocol';
import { loadAppSource } from './sourceCache';
import { validateApp } from './validate';
import { captureAppPicture } from './snapshot';
import { GeneratedAppFrame } from './GeneratedAppFrame';
import { GeneratedAppDialog } from './GeneratedAppDialog';
import { useI18n } from '../../../i18n/I18nContext';

const POLL_MS = 2500, FAST_POLL_MS = 700, FAST_POLLS = 40;
/** One sandbox check per version per page session, even if the card is mounted twice. */
const checks = new Map<string, Promise<KolinAppInfo>>();
/** One visual review per version per page session. */
const reviews = new Map<string, Promise<KolinAppInfo | null>>();

function failureText(info: KolinAppInfo, de: boolean, uk = false) {
  const code = info.failureCode ?? '';
  if (code.startsWith('INCOMPLETE')) return de ? 'Die App wurde zu umfangreich. Bitten Sie Kolyn um eine einfachere Version.'
    : uk ? 'Застосунок вийшов надто об’ємним. Попросіть Kolyn зробити простіший варіант.' : 'Приложение получилось слишком объёмным. Попросите Kolyn сделать вариант проще.';
  if (code === 'BUSY') return de ? 'Kolyn erstellt gerade eine andere App. Versuchen Sie es gleich noch einmal.'
    : uk ? 'Kolyn зараз створює інший застосунок. Повторіть запит трохи пізніше.' : 'Kolyn сейчас создаёт другое приложение. Повторите запрос чуть позже.';
  if (code === 'ABANDONED' || code === 'TIMEOUT') return de ? 'Die Erstellung hat zu lange gedauert. Bitte senden Sie die Anfrage erneut.'
    : uk ? 'Створення тривало надто довго. Надішліть запит ще раз.' : 'Создание заняло слишком много времени. Отправьте запрос ещё раз.';
  if (info.status === 'INVALID') return de
    ? 'Die App hat die technische Prüfung auch nach der Korrektur nicht bestanden und wurde nicht freigegeben. Formulieren Sie die Anfrage einfacher oder anders.'
    : uk ? 'Застосунок не пройшов технічну перевірку навіть після виправлення і не допущений до уроку. Спробуйте сформулювати запит простіше або інакше.' : 'Приложение не прошло техническую проверку даже после исправления и не допущено к уроку. Попробуйте сформулировать запрос проще или иначе.';
  return de ? 'Die App konnte nicht erstellt werden. Bitte senden Sie die Anfrage erneut.'
    : uk ? 'Не вдалося створити застосунок. Надішліть запит ще раз.' : 'Не удалось создать приложение. Отправьте запрос ещё раз.';
}
const targetKey = (target: { targetType: string; studentId?: string | null }) => target.targetType === 'group' ? 'group' : 'student:' + target.studentId;

/**
 * Private draft of a generated app in the teacher's Kolyn thread: progress, technical check,
 * interactive preview and the explicit buttons that put it on a board. Nothing here reaches a pupil
 * until the teacher presses one of those buttons.
 */
export function KolinAppCard({ classId, versionId, de, superseded = false }: { classId: string; versionId: string; de: boolean; superseded?: boolean }) {
  const { language } = useI18n();
  const uk = !de && language === 'UK';
  const [current, setCurrent] = useState(versionId);
  const [info, setInfo] = useState<KolinAppInfo>();
  const [source, setSource] = useState<AppSource>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [preview, setPreview] = useState(false);
  const [previewState, setPreviewState] = useState<AppState>();
  const [reason, setReason] = useState<'remote' | 'reset'>('remote');
  const [placing, setPlacing] = useState<Record<string, 'pending' | 'failed' | undefined>>({});
  const [dismissed, setDismissed] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // Status polling. Stops as soon as the version is final.
  useEffect(() => {
    let cancelled = false, timer = 0, polls = 0;
    const read = async () => {
      try {
        const next = await kolinApi.appInfo(classId, current);
        if (cancelled) return;
        setLoadFailed(false);
        if (next.latestVersionId && next.latestVersionId !== current) { setCurrent(next.latestVersionId); return; }
        setInfo(next);
        // Short answers are ready within seconds, so the first checks come quickly and then slow down.
        if (next.status === 'GENERATING') timer = window.setTimeout(read, polls++ < FAST_POLLS ? FAST_POLL_MS : POLL_MS);
      } catch { if (!cancelled) { setLoadFailed(true); timer = window.setTimeout(read, POLL_MS * 3); } }
    };
    void read();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [classId, current]);

  // Technical check in the sandbox, once the server has accepted the structure of the source.
  useEffect(() => {
    if (info?.status !== 'PENDING_VALIDATION' || info.versionId !== current) return;
    const key = classId + ':' + current;
    let check = checks.get(key);
    if (!check) {
      check = loadAppSource(classId, current).then(validateApp).then(outcome => kolinApi.appValidation(classId, current, outcome));
      checks.set(key, check);
      check.catch(() => checks.delete(key));
    }
    let cancelled = false;
    check.then(next => { if (cancelled) return; if (next.versionId !== current) setCurrent(next.versionId); else setInfo(next); },
      () => { if (!cancelled) setLoadFailed(true); });
    return () => { cancelled = true; };
  }, [classId, current, info?.status, info?.versionId]);

  useEffect(() => {
    if (info?.status !== 'VALID') return;
    let cancelled = false;
    loadAppSource(classId, info.versionId).then(next => { if (!cancelled) { setSource(next); setPreviewState(next.initialState); } },
      () => { if (!cancelled) setLoadFailed(true); });
    return () => { cancelled = true; };
  }, [classId, info?.status, info?.versionId]);

  // Keep the draft private and hidden until this version has its own verdict. On failure
  // the teacher can inspect it manually. A repair never inherits its parent's verdict.
  const [unavailable, setUnavailable] = useState<string>();
  const pendingReview = !superseded && info?.status === 'VALID' && info.reviewEnabled === true && !info.confirmed
    && unavailable !== current && (info.review == null || info.review === 'RUNNING');
  useEffect(() => {
    if (!pendingReview || !info || info.versionId !== current || source?.versionId !== current) return;
    let cancelled = false, timer = 0;
    const accept = (next: KolinAppInfo | null) => {
      if (cancelled) return;
      if (!next) { setUnavailable(current); return; }
      const id = next.latestVersionId || next.versionId;
      if (id !== current) { setCurrent(id); return; }
      if (next.review === 'RUNNING') {
        timer = window.setTimeout(() => {
          void kolinApi.appInfo(classId, current).then(accept, () => accept(null));
        }, POLL_MS);
      } else {
        setInfo(next);
        if (!next.review) setUnavailable(current);
      }
    };
    const deadline = window.setTimeout(() => {
      cancelled = true;
      window.clearTimeout(timer);
      setUnavailable(current);
    }, 135000);
    if (info.review === 'RUNNING') accept(info);
    else {
      const key = classId + ':' + current;
      let review = reviews.get(key);
      if (!review) {
        review = captureAppPicture(source).then(picture => picture ? kolinApi.appReview(classId, current, picture) : null).catch(() => null);
        reviews.set(key, review);
      }
      void review.then(accept);
    }
    return () => { cancelled = true; window.clearTimeout(timer); window.clearTimeout(deadline); };
  }, [pendingReview, classId, current, info, source]);

  const place = async (target: KolinAppTarget) => {
    const key = targetKey(target);
    if (!info || placing[key] === 'pending') return;
    setPlacing(value => ({ ...value, [key]: 'pending' }));
    try {
      const placement = await kolinApi.appPlace(classId, info.versionId, target.targetType === 'group' ? { targetType: 'group' } : { targetType: 'student', studentId: target.studentId });
      if (!alive.current) return;
      setInfo(value => value && { ...value, confirmed: true, placements: [...value.placements.filter(item => targetKey(item) !== key), placement] });
      setPlacing(value => ({ ...value, [key]: undefined }));
      window.dispatchEvent(new Event('mc-workbook-updated'));
    } catch { if (alive.current) setPlacing(value => ({ ...value, [key]: 'failed' })); }
  };

  if (!info || info.versionId !== current) return <div className="kolin-app-card" data-testid="kolin-app-card" data-status="LOADING">
    <p role="status">{loadFailed ? de ? 'Status konnte nicht geladen werden. Neuer Versuch…' : uk ? 'Не вдалося отримати статус. Повторюємо…' : 'Не удалось получить статус. Повторяем…' : de ? 'Wird geladen…' : uk ? 'Завантажуємо…' : 'Загружаем…'}</p></div>;
  const working = info.status === 'GENERATING' || info.status === 'PENDING_VALIDATION';
  const repairing = info.requestKind === 'REPAIR';
  const placed = new Set(info.placements.map(targetKey));
  // A light scene is usable right inside the message. Only the newest one keeps a live frame.
  const inline = info.engine === 'scene' && !superseded;
  return <div className="kolin-app-card" data-testid="kolin-app-card" data-status={info.status} data-version-id={info.versionId}>
    <div className="kolin-app-card__head">
      <strong>{info.title || (de ? 'Interaktive App' : uk ? 'Інтерактивний застосунок' : 'Интерактивное приложение')}</strong>
      {info.goal && <span>{info.goal}</span>}
    </div>
    {working && <p role="status">{info.status === 'PENDING_VALIDATION'
      ? de ? 'Technische Prüfung in der geschützten Umgebung…' : uk ? 'Перевіряємо запуск у захищеному середовищі…' : 'Проверяем запуск в защищённой среде…'
      : repairing ? de ? `Kolyn korrigiert einen Fehler (Versuch ${info.repairAttempt} von ${info.maxRepairs})…` : uk ? `Kolyn виправляє помилку (спроба ${info.repairAttempt} з ${info.maxRepairs})…` : `Kolyn исправляет ошибку (попытка ${info.repairAttempt} из ${info.maxRepairs})…`
      : de ? 'Kolyn schreibt die App. Das dauert meist unter einer Minute, bei 3D und Simulationen länger. Sie können weiterarbeiten.' : uk ? 'Kolyn пише застосунок. Зазвичай це менше хвилини, для 3D і симуляцій довше. Можна продовжувати урок.' : 'Kolyn пишет приложение. Обычно это меньше минуты, для 3D и симуляций дольше. Можно продолжать урок.'}</p>}
    {(info.status === 'FAILED' || info.status === 'INVALID') && <p className="kolin-app-card__error" role="alert">{failureText(info, de, uk)}</p>}
    {pendingReview && <p role="status" data-testid="kolin-app-reviewing">{de
      ? 'Kolyn prüft Mathematik, Lesbarkeit und Verständlichkeit. Sie können weiterarbeiten.'
      : uk ? 'Kolyn перевіряє математику, читабельність і зрозумілість пояснення. Можна продовжувати урок.' : 'Kolyn проверяет математику, читаемость и понятность объяснения. Можно продолжать урок.'}</p>}
    {info.status === 'VALID' && !pendingReview && <>
      {(info.review === 'ERROR' || unavailable === current) && <p role="alert">{de
        ? 'Bildprüfung nicht abgeschlossen. Bitte prüfen Sie den Entwurf selbst.'
        : uk ? 'Звірку не завершено. Перевірте графіку вручну перед додаванням.' : 'Сверка не завершена. Проверьте графику вручную перед добавлением.'}</p>}
      {info.description && <p>{info.description}</p>}
      {info.teacherNote && <p>{info.teacherNote}</p>}
      {inline && source && previewState && !preview && <div className="kolin-app-card__inline" data-testid="kolin-app-inline"
        style={{ aspectRatio: source.aspectRatio, minHeight: Math.min(860, 360 + source.stateSchema.length * 52) }}>
        <GeneratedAppFrame source={source} state={previewState} fluid stateReason={reason} de={de} onState={next => { setReason('remote'); setPreviewState(next); }} />
      </div>}
      <p>{inline ? de ? 'Private Vorschau: nur Sie sehen sie. Bitte prüfen Sie Inhalt und Mathematik, bevor Sie sie hinzufügen.'
          : uk ? 'Приватний попередній перегляд: його бачите лише ви. Перевірте зміст і математику перед додаванням.' : 'Приватный предпросмотр: его видите только вы. Проверьте содержание и математику перед добавлением.'
        : de ? 'Technisch geprüft. Bitte prüfen Sie Inhalt und Mathematik selbst, bevor Sie die App hinzufügen.'
        : uk ? 'Технічно перевірено. Зміст і математику, будь ласка, перевірте самі перед додаванням.' : 'Технически проверено. Содержание и математику, пожалуйста, проверьте сами перед добавлением.'}</p>
      {!dismissed && <div className="kolin-app-card__actions">
        <button type="button" className="is-primary" disabled={!source} onClick={() => setPreview(true)}>{inline ? de ? 'Vollbild' : uk ? 'На весь екран' : 'На весь экран' : de ? 'Vorschau öffnen' : uk ? 'Відкрити попередній перегляд' : 'Открыть предпросмотр'}</button>
        {info.targets.map(target => { const key = targetKey(target), done = placed.has(key); return <button key={key} type="button"
          disabled={done || placing[key] === 'pending'} onClick={() => void place(target)}>
          {done ? de ? 'Hinzugefügt ✓' : uk ? 'Додано ✓' : 'Добавлено ✓' : placing[key] === 'pending' ? de ? 'Wird hinzugefügt…' : uk ? 'Додаємо…' : 'Добавляем…'
            : target.targetType === 'group' ? de ? 'Zur gemeinsamen Tafel' : uk ? 'На спільну дошку' : 'На общую доску'
            : de ? `Für ${target.studentName}` : uk ? `Учневі: ${target.studentName}` : `Ученику: ${target.studentName}`}</button>; })}
        {!info.placements.length && <button type="button" onClick={() => setDismissed(true)}>{de ? 'Nicht hinzufügen' : uk ? 'Не додавати' : 'Не добавлять'}</button>}
      </div>}
      {info.review === 'WRONG' && <p>{de ? 'Kolyn hat beim Vergleich eine Abweichung bemerkt. Bitte prüfen Sie diese Version besonders genau.' : uk ? 'Під час звірки Kolyn помітив розбіжність із запитом. Перевірте цю версію особливо уважно.' : 'При сверке Kolyn заметил расхождение с запросом. Проверьте эту версию особенно внимательно.'}</p>}
      {dismissed && <p>{de ? 'Nicht hinzugefügt. ' : uk ? 'Не додано. ' : 'Не добавлено. '}<button type="button" onClick={() => setDismissed(false)}>{de ? 'Doch anzeigen' : uk ? 'Повернути кнопки' : 'Вернуть кнопки'}</button></p>}
      {Object.values(placing).includes('failed') && <p className="kolin-app-card__error" role="alert">{de
        ? 'Hinzufügen nicht bestätigt. Drücken Sie die Taste erneut, das ist sicher.' : uk ? 'Додавання не підтверджено. Натисніть кнопку ще раз, це безпечно.' : 'Добавление не подтверждено. Нажмите кнопку ещё раз, это безопасно.'}</p>}
      {info.usage && info.usage.requests > 0 && <p className="kolin-app-card__usage" data-testid="kolin-app-usage">{(() => {
        const usage = info.usage, n = (value: number) => value.toLocaleString(de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU');
        const cost = usage.costUsd == null ? (de ? ' · Kosten unbekannt' : uk ? ' · вартість невідома' : ' · стоимость неизвестна') : ` · ≈ $${Number(usage.costUsd).toFixed(4)}`;
        return de ? `Modellanfragen: ${usage.requests} · Eingabe ${n(usage.inputTokens)} Token (aus Cache ${n(usage.cachedInputTokens)}) · Ausgabe ${n(usage.outputTokens)} (davon Reasoning ${n(usage.reasoningTokens ?? 0)}) · ${(usage.durationMs / 1000).toFixed(1)} s${cost}`
          : uk ? `Запитів до моделі: ${usage.requests} · вхід ${n(usage.inputTokens)} токенів (з кешу ${n(usage.cachedInputTokens)}) · вихід ${n(usage.outputTokens)} (з них на міркування ${n(usage.reasoningTokens ?? 0)}) · ${(usage.durationMs / 1000).toFixed(1)} с${cost}` : `Запросов к модели: ${usage.requests} · вход ${n(usage.inputTokens)} токенов (из кэша ${n(usage.cachedInputTokens)}) · выход ${n(usage.outputTokens)} (из них на рассуждение ${n(usage.reasoningTokens ?? 0)}) · ${(usage.durationMs / 1000).toFixed(1)} с${cost}`;
      })()}</p>}
      {superseded && <p>{de ? 'Es gibt eine neuere Version weiter unten.' : uk ? 'Нижче є новіша версія.' : 'Ниже есть более новая версия.'}</p>}
      <p>{de ? 'Änderungen: Schreiben oder sagen Sie Kolyn einfach, was anders sein soll.' : uk ? 'Щоб змінити застосунок, просто напишіть або скажіть Kolyn, що змінити.' : 'Чтобы изменить приложение, просто напишите или скажите Kolyn, что поменять.'}</p>
    </>}
    {preview && source && previewState && <GeneratedAppDialog title={source.title} de={de} onClose={() => setPreview(false)}
      hint={de ? 'Private Vorschau. Die Schüler sehen sie nicht.' : uk ? 'Приватний попередній перегляд. Учні його не бачать.' : 'Приватный предпросмотр. Ученики его не видят.'}
      actions={<button type="button" onClick={() => { setReason('reset'); setPreviewState({ ...source.initialState }); }}>{de ? 'Zurücksetzen' : uk ? 'Скинути' : 'Сбросить'}</button>}>
      <GeneratedAppFrame source={source} state={previewState} fluid={inline || source.libraries.includes('kit')} stateReason={reason} de={de} onState={next => { setReason('remote'); setPreviewState(next); }} />
    </GeneratedAppDialog>}
  </div>;
}
