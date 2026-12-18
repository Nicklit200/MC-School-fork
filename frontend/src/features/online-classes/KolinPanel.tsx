import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import type { KolinContext, KolinTranscriptContext } from '../../api/kolin';
import type { KolinFailureCode, useKolinChat } from './useKolinChat';
import { KolinWorksheetCard } from './KolinWorksheetCard';
import { KolinAppCard } from './generatedApp/KolinAppCard';
import { KolinReviewCard } from './KolinReviewCard';
import { KolinRichText } from './KolinRichText';
import { SavedPageAnalysis } from './SavedPageAnalysis';
import type { PrivateKolinDictation, DictationError } from './usePrivateKolinDictation';
import './kolin-panel.css';

function lessonTime(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function failureMessage(code: KolinFailureCode | null, de: boolean, uk = false) {
  switch (code) {
    case 'KOLIN_REVIEW_TOO_LARGE': return de
      ? 'Das Heft ist zu groß für eine Prüfung. Bitten Sie Kolyn, die aktuell geöffnete Seite zu prüfen.'
      : uk ? 'Зошит завеликий для однієї перевірки. Попросіть Kolyn перевірити поточну відкриту сторінку.' : 'Тетрадь слишком большая для одной проверки. Попросите Kolyn проверить текущую открытую страницу.';
    case 'KOLIN_REVIEW_UNAVAILABLE': return de
      ? 'Die aktuelle Seite ist nicht verfügbar oder wurde geändert. Bitten Sie den Schüler, seine persönliche Tafel zu öffnen, und versuchen Sie es erneut.'
      : uk ? 'Поточна сторінка недоступна або змінилася. Попросіть учня відкрити особисту дошку та повторіть запит для свіжого знімка.' : 'Текущая страница недоступна или изменилась. Попросите ученика открыть личную доску и повторите запрос для свежего снимка.';
    case 'KOLIN_BUSY': return de
      ? 'Kolyn bereitet die Antwort noch vor. Versuchen Sie es in ein paar Sekunden erneut.'
      : uk ? 'Kolyn ще готує відповідь. Повторіть за кілька секунд.' : 'Kolyn ещё готовит ответ. Повторите через несколько секунд.';
    case 'KOLIN_TASK_INVALID': return de
      ? 'Die Aufgaben konnten nicht überprüft werden. Bitte senden Sie die Anfrage erneut.'
      : uk ? 'Не вдалося перевірити завдання. Повторіть запит.' : 'Не удалось проверить задания. Повторите запрос.';
    case 'KOLIN_GENERATION_FAILED': return de
      ? 'Kolyn konnte die Antwort nicht fertigstellen. Bitte senden Sie die Anfrage erneut.'
      : uk ? 'Kolyn не зміг завершити відповідь. Повторіть запит.' : 'Kolyn не смог завершить ответ. Повторите запрос.';
    default: return de
      ? 'Die Antwort konnte nicht geladen werden. Bitte erneut versuchen.'
      : uk ? 'Не вдалося отримати відповідь. Повторіть надсилання.' : 'Не удалось получить ответ. Повторите отправку.';
  }
}

function TranscriptContextNote({ context, de, uk = false }: { context: KolinTranscriptContext; de: boolean; uk?: boolean }) {
  const range = context.fromMs !== null && context.toMs !== null
    ? `${lessonTime(context.fromMs)}-${lessonTime(context.toMs)}`
    : context.toMs !== null ? `${de ? 'bis' : 'до'} ${lessonTime(context.toMs)}` : null;
  const date = context.latestSegmentAt ? new Date(context.latestSegmentAt) : null;
  const locale = de ? 'de-DE' : uk ? 'uk-UA' : 'ru-RU';
  return <footer className="kolin-panel__transcript-context" aria-label={de ? 'Transkript-Kontext' : uk ? 'Контекст розшифровки' : 'Контекст расшифровки'}
    data-transcript-state={context.state}>
    <span>{context.state === 'included'
      ? `${de ? 'Transkript' : uk ? 'Розшифровка' : 'Расшифровка'}: ${context.segmentCount} ${de ? 'Beiträge' : uk ? 'реплік' : 'реплик'}${range ? `, ${range} ${de ? 'im Unterricht' : uk ? 'уроку' : 'урока'}` : ''}.${context.truncated ? de ? ' Ausschnitt.' : ' Фрагмент.' : ''}`
      : context.state === 'empty'
        ? de ? 'Transkript: noch keine gespeicherten Beiträge.' : uk ? 'Розшифровка: збережених реплік поки немає.' : 'Расшифровка: сохранённых реплик пока нет.'
        : de ? 'Transkript konnte nicht geladen werden. Antwort ohne Transkript.' : uk ? 'Розшифровку не вдалося прочитати. Відповідь без неї.' : 'Расшифровку не удалось прочитать. Ответ без неё.'}</span>
    {context.state === 'included' && <span>{date
      ? <>{de ? 'Letzter gespeicherter Beitrag: ' : uk ? 'Остання збережена репліка: ' : 'Последняя сохранённая реплика: '}
        <time dateTime={context.latestSegmentAt!} title={date.toLocaleString(locale)}>{date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</time>.</>
      : de ? 'Zeit des letzten Beitrags unbekannt.' : uk ? 'Час останньої репліки невідомий.' : 'Время последней реплики неизвестно.'}</span>}
    {!context.transcriptionActive && <span>{de ? 'Transkription war bei der Anfrage nicht aktiv.' : uk ? 'На момент запиту розшифровка була неактивна.' : 'На момент запроса расшифровка была неактивна.'}</span>}
  </footer>;
}

function voiceError(error: DictationError, de: boolean, uk = false) {
  switch (error) {
    case 'unsupported': return de ? 'Sprachaufnahme wird in diesem Browser nicht unterstützt.' : uk ? 'Браузер не підтримує запис голосу.' : 'Браузер не поддерживает запись голоса.';
    case 'busy': return de ? 'Das Mikrofon wird gerade eingerichtet. Bitte erneut versuchen.' : uk ? 'Мікрофон зараз налаштовується. Повторіть спробу.' : 'Микрофон сейчас настраивается. Повторите попытку.';
    case 'sharing': return de ? 'Beenden Sie zuerst die Bildschirmfreigabe.' : uk ? 'Спершу зупиніть демонстрацію екрана.' : 'Сначала остановите демонстрацию экрана.';
    case 'privacy': return de ? 'Private Aufnahme abgebrochen: Die Audio-Isolation konnte nicht bestätigt werden.' : uk ? 'Приватний запис скасовано: не вдалося підтвердити ізоляцію звуку.' : 'Приватная запись отменена: не удалось подтвердить изоляцию звука.';
    case 'capture': return de ? 'Aufnahme fehlgeschlagen. Prüfen Sie die Mikrofonberechtigung.' : uk ? 'Не вдалося записати голос. Перевірте доступ до мікрофона.' : 'Не удалось записать голос. Проверьте доступ к микрофону.';
    case 'recognition': return de ? 'Spracherkennung fehlgeschlagen. Bitte erneut versuchen.' : uk ? 'Не вдалося розпізнати мовлення. Повторіть спробу.' : 'Не удалось распознать речь. Повторите попытку.';
    case 'restore': return de ? 'Prüfen Sie das Unterrichtsmikrofon und schalten Sie es bei Bedarf manuell ein.' : uk ? 'Перевірте мікрофон уроку та за потреби увімкніть його вручну.' : 'Проверьте микрофон урока и при необходимости включите его вручную.';
  }
}

export function KolinPanel({ chat, context, currentStudentName, allStudentsOverview = false, automaticPageAnalysisEnabled = false, dictation }: {
  chat: ReturnType<typeof useKolinChat>;
  dictation?: PrivateKolinDictation;
  context: KolinContext;
  currentStudentName?: string;
  allStudentsOverview?: boolean;
  automaticPageAnalysisEnabled?: boolean;
}) {
  const { language } = useI18n();
  const de = language === 'DE';
  const uk = language === 'UK';
  const log = useRef<HTMLOListElement>(null);
  const nearBottom = useRef(true);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (chat.open && nearBottom.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [chat.messages.length, chat.pending, chat.open]);
  useEffect(() => { if (chat.open) input.current?.focus(); }, [chat.open]);
  const send = () => { if (!dictation?.busy) void chat.send(context); };

  return <aside id="kolin-panel" className="answers-panel kolin-panel" aria-label="Kolyn AI">
    <header className="answers-panel__heading">
      <div><strong className="kolin-panel__title">Kolyn AI</strong>
        <p className="kolin-panel__subtitle">{de ? 'KI-Assistent für Lehrkräfte' : uk ? 'AI-помічник учителя' : 'AI-помощник преподавателя'}</p>
        <p className="kolin-panel__view-context" aria-live="polite">{de ? 'Ansicht: ' : uk ? 'Зараз відкрито: ' : 'Сейчас открыто: '}
          {allStudentsOverview ? de ? 'Alle Schüler' : uk ? 'Усі учні' : 'Все ученики'
            : context.targetType === 'student' ? currentStudentName || (de ? 'Schüler' : uk ? 'Учень' : 'Ученик')
            : de ? 'Gemeinsame Tafel' : uk ? 'Спільна дошка' : 'Общая доска'}
          {context.currentWorkbookPage ? ` · ${de ? 'Seite' : uk ? 'стор.' : 'стр.'} ${context.currentWorkbookPage}` : ''}
        </p></div>
      <button type="button" className="answers-panel__close" onClick={() => { dictation?.cancel(); chat.close(); }}
        aria-label={de ? 'Kolyn schließen' : uk ? 'Закрити Kolyn' : 'Закрыть Kolyn'}>×</button>
    </header>
    <SavedPageAnalysis classId={chat.classId} studentId={context.studentId} pageNumber={context.currentWorkbookPage} de={de} enabled={automaticPageAnalysisEnabled} />
    <ol ref={log} className="kolin-panel__messages" role="log" aria-label={de ? 'Chat mit Kolyn' : uk ? 'Листування з Kolyn' : 'Переписка с Kolyn'}
      onScroll={() => { const element = log.current; if (element) nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80; }}>
      {!chat.messages.length && <li className="kolin-panel__welcome">{de
        ? 'Ich bin Kolyn. Ich helfe beim Erklären, beim Besprechen von Lösungen und beim Vorbereiten von Aufgaben.'
        : uk ? 'Я Kolyn. Допоможу пояснити тему, розібрати розв\'язок і підготувати завдання.' : 'Я Kolyn. Помогу объяснить тему, разобрать решение и подготовить задания.'}
        <p>{automaticPageAnalysisEnabled
          ? de ? 'Ich nutze gespeicherte Seitenanalysen und das Transkript. Noch nicht geprüfte Seiten kennzeichne ich.'
            : uk ? 'Використовую збережені перевірки аркушів і розшифровку уроку. Неперевірені аркуші позначаю окремо.' : 'Использую сохранённые проверки листов и расшифровку урока. Непроверенные листы отмечаю отдельно.'
          : de ? 'Bei Ihrer Frage nutze ich das gespeicherte Transkript dieses Unterrichts. Ich gebe keine automatischen Hinweise.'
            : uk ? 'Коли ви ставите запитання, я використовую збережену розшифровку цього уроку. Автоматичних підказок немає.' : 'Когда вы задаёте вопрос, я использую сохранённую расшифровку этого урока. Автоматических подсказок нет.'}</p>
        <p>{de ? 'Zum Beispiel: Prüfe Melissas Aufgaben 7 und 8. Ich suche auf ihren gespeicherten Heftseiten.'
          : uk ? 'Наприклад: «Перевір завдання 7 і 8 у Мелісси». Знайду їх на збережених сторінках її зошита.' : 'Например: «Проверь задания 7 и 8 у Мелиссы». Найду их на сохранённых страницах её тетради.'}</p></li>}
      {chat.messages.map((message, index) => <li key={message.id} className={`kolin-panel__message kolin-panel__message--${message.role}`}
        data-role={message.role} data-message-type={message.type}>
        <span className="kolin-panel__speaker">{message.role === 'assistant' ? 'Kolyn' : de ? 'Sie' : uk ? 'Ви' : 'Вы'}</span>
        {message.text && (message.role === 'assistant' ? <KolinRichText text={message.text} /> : <p>{message.text}</p>)}
        {message.role === 'assistant' && message.boardContext && <KolinReviewCard context={message.boardContext} preview={message.boardPreview} pages={message.boardPreviews} de={de} />}
        {message.role === 'assistant' && (message.materials ?? (message.worksheet ? [message.worksheet] : [])).map(worksheet =>
          <KolinWorksheetCard key={worksheet.id} classId={chat.classId} worksheet={worksheet}
            appendStatus={message.materials ? message.materialAppendStatus?.[worksheet.id] : message.appendStatus} de={de}
            onAdd={() => void chat.appendWorksheet(worksheet.id)} />)}
        {message.role === 'assistant' && message.app && <KolinAppCard classId={chat.classId} versionId={message.app.versionId} de={de}
          superseded={chat.messages.slice(index + 1).some(later => later.app)} />}
        {message.role === 'assistant' && message.transcriptContext && <TranscriptContextNote context={message.transcriptContext} de={de} uk={uk} />}
      </li>)}
      {/* Shown where the teacher is looking while speaking; the live status below stays the one announced. */}
      {dictation?.phase === 'recording' && <li className="kolin-panel__private-note" aria-hidden="true">
        <strong>{de ? 'Private Aufnahme' : uk ? 'Триває приватний запис' : 'Идёт приватная запись'}</strong>
        <span>{de ? 'Die Schüler hören nicht, was Sie jetzt sagen.' : uk ? 'Учні не чують, що ви зараз говорите.' : 'Ученики не слышат, что вы сейчас говорите.'}</span>
      </li>}
    </ol>
    {chat.pending && <p className="kolin-panel__status" role="status">{de ? 'Kolyn denkt nach…' : uk ? 'Kolyn думає…' : 'Kolyn думает…'}</p>}
    {chat.availability === 'checking' && <p className="kolin-panel__status" role="status">{de ? 'Kolyn wird verbunden…' : uk ? 'Підключаємо Kolyn…' : 'Подключаем Kolyn…'}</p>}
    {chat.availability === 'unconfigured' && <p className="kolin-panel__status" role="status">{de ? 'Kolyn ist noch nicht verfügbar.' : uk ? 'Kolyn поки недоступний.' : 'Kolyn пока недоступен.'}</p>}
    {chat.error && <div className="kolin-panel__error" role="alert">
      <p>{failureMessage(chat.failureCode, de, uk)}</p>
      <button type="button" onClick={() => void chat.retry()} disabled={chat.pending || chat.availability === 'checking'}>
        {de ? 'Erneut senden' : uk ? 'Повторити надсилання' : 'Повторить отправку'}
      </button>
    </div>}
    <form className="kolin-panel__form" onSubmit={event => { event.preventDefault(); send(); }}>
      <div className="kolin-panel__field">
        <textarea ref={input} value={chat.draft} onChange={event => chat.setDraft(event.target.value)} rows={2} maxLength={2000}
          aria-label={de ? 'An Kolyn schreiben…' : uk ? 'Напишіть Kolyn…' : 'Напишите Kolyn…'} placeholder={de ? 'An Kolyn schreiben…' : uk ? 'Напишіть Kolyn…' : 'Напишите Kolyn…'}
          disabled={chat.pending || dictation?.busy} onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); }
            event.stopPropagation();
          }} />
        {dictation && <div className="kolin-panel__voice-controls">
          <button type="button" className={'kolin-panel__voice' + (dictation.phase === 'recording' ? ' is-recording' : '')}
            disabled={chat.pending || chat.availability !== 'ready' || (dictation.busy && dictation.phase !== 'recording')}
            aria-pressed={dictation.phase === 'recording'}
            onClick={() => { if (dictation.phase === 'recording') dictation.stop(); else void dictation.start(); }}>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              {dictation.phase === 'recording' ? <rect x="7" y="7" width="10" height="10" rx="1" fill="currentColor" /> : <>
                <rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6" />
              </>}
            </svg>
            <span className="kolin-panel__voice-label">{dictation.phase === 'recording' ? (de ? 'Aufnahme stoppen' : uk ? 'Зупинити запис' : 'Остановить запись') : (de ? 'Privat diktieren' : uk ? 'Голосове введення' : 'Голосовой ввод')}</span>
          </button>
          {dictation.busy && <button type="button" onClick={dictation.cancel}>{de ? 'Abbrechen' : uk ? 'Скасувати' : 'Отменить'}</button>}
        </div>}
      </div>
      {dictation && <>
        {dictation.busy && <p className="kolin-panel__voice-status" role="status" data-phase={dictation.phase}>
          {dictation.phase === 'isolating' ? (de ? 'Unterrichtsaudio wird getrennt. Noch nicht sprechen.' : uk ? 'Вимикаємо звук уроку. Поки не говоріть.' : 'Отключаем звук урока. Пока не говорите.')
            : dictation.phase === 'recording' ? (de ? 'Private Aufnahme. Schüler hören Sie nicht.' : uk ? 'Приватний запис. Учні вас не чують.' : 'Приватная запись. Ученики вас не слышат.')
            : dictation.phase === 'restoring' ? (de ? 'Unterrichtsmikrofon wird wiederhergestellt…' : uk ? 'Відновлюємо мікрофон уроку…' : 'Восстанавливаем микрофон урока…')
            : (de ? 'Spracherkennung läuft…' : uk ? 'Розпізнаємо голос…' : 'Распознаём голос…')}
        </p>}
        {dictation.error && <p className="kolin-panel__error" role="alert">{voiceError(dictation.error, de, uk)}</p>}
      </>}
      <button type="submit" disabled={chat.pending || dictation?.busy || chat.availability !== 'ready' || !chat.draft.trim()}>{de ? 'Senden' : uk ? 'Надіслати' : 'Отправить'}</button>
    </form>
  </aside>;
}
