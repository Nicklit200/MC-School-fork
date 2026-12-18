import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { trialInvitationsApi, type TrialGuestInvitation } from '../api/trialInvitations';
import { setSessionAccessToken } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { PrejoinPanel, type PrejoinChoice } from '../features/online-classes/PrejoinPanel';
import { useI18n } from '../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export function TrialGuestJoinPage() {
  const uk = useIsUkrainian();
  const { token = '' } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [info, setInfo] = useState<TrialGuestInvitation | null>(null);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [waitingRequested, setWaitingRequested] = useState(false);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [mediaChoice, setMediaChoice] = useState<PrejoinChoice | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    trialInvitationsApi.info(token)
      .then(value => { if (active) setInfo(value); })
      .catch(() => { if (active) setError((uk ? 'Посилання недійсне або строк його дії минув. Попросіть вчителя надіслати нове.' : 'Ссылка недействительна или срок её действия истёк. Попросите преподавателя отправить новую.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    if (!waitingRequested) return;
    const timer = window.setInterval(() => {
      void trialInvitationsApi.info(token).then(setInfo).catch(() => {
        setError((uk ? 'Запрошення більше не діє. Зв’яжіться з вчителем.' : 'Приглашение больше не действует. Свяжитесь с преподавателем.'));
        setWaitingRequested(false);
      });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [waitingRequested, token]);

  // A returning guest already gave the grade on the first visit.
  const needsGrade = !info?.claimed;
  const ready = name.trim().length >= 2 && (!needsGrade || grade !== '');

  useEffect(() => {
    if (waitingRequested && info?.canJoin && ready && !busy && mediaChoice) {
      setWaitingRequested(false);
      void enterClass(mediaChoice);
    }
  }, [waitingRequested, info?.canJoin]);

  async function enterClass(choice: PrejoinChoice) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const joined = await trialInvitationsApi.join(token, name.trim(), grade ? Number(grade) : undefined);
      // Scope to this tab: never replace the teacher/parent login in localStorage.
      setSessionAccessToken(joined.auth.accessToken);
      // Lets the lesson send the guest back here if the short classroom access runs out.
      sessionStorage.setItem('mc.trial.joinPath', window.location.pathname);
      setUser(joined.auth.user);
      navigate('/online-classes/' + encodeURIComponent(joined.classId), { replace: true, state: { trialMedia: choice, trialClassId: joined.classId } });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '';
      setError(/same name/i.test(message)
        ? (uk ? 'Введи те саме ім’я, що й під час першого входу на цей урок.' : 'Введи то же имя, что и при первом входе на этот урок.')
        : /no longer accept/i.test(message)
          ? (uk ? 'Ця кімната більше не приймає гостей. Попроси вчителя надіслати нове посилання.' : 'Эта комната больше не принимает гостей. Попроси преподавателя отправить новую ссылку.')
          : (uk ? 'Не вдалося увійти. Спробуй ще раз або зв’яжися з вчителем.' : 'Не удалось войти. Попробуй ещё раз или свяжись с преподавателем.'));
      setPreviewVersion(value => value + 1);
    } finally { setBusy(false); }
  }

  async function submit(choice: PrejoinChoice) {
    if (busy || !ready) return;
    setMediaChoice(choice);
    if (!info?.canJoin) {
      setWaitingRequested(true);
      return;
    }
    await enterClass(choice);
  }

  return <main style={{ minHeight: '100vh', background: '#fff8f1', display: 'grid', placeItems: 'center', padding: 20 }}>
    <section className="panel stack" style={{ width: 'min(850px, 100%)', padding: 28 }}>
      <div style={{ fontWeight: 900, fontSize: 22, color: '#f36b21' }}>MINDCRAFTI SCHOOL</div>
      <h1 style={{ marginBottom: 0 }}>{uk ? 'Пробний урок математики' : 'Пробный урок математики'}</h1>
      {loading ? <p role="status">{uk ? 'Перевіряємо запрошення...' : 'Проверяем приглашение...'}</p> : info && <>
        <p>Урок: {new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Europe/Berlin' }).format(new Date(info.startsAt))}{uk ? ' (час Німеччини).' : ' (время Германии).'}</p>
        {info.claimed && <p>{uk ? 'Якщо ти вже підключався, введи те саме ім’я, щоб повернутися на урок.' : 'Если ты уже подключался, введи то же имя, чтобы вернуться в урок.'}</p>}
        {!info.canJoin && <p>{uk ? 'Можеш залишити цю сторінку відкритою. Підключення стане доступним за 60 хвилин до початку, навіть якщо вчитель ще не увійшов.' : 'Ты можешь оставить эту страницу открытой. Подключение станет доступно за 60 минут до начала, даже если учитель ещё не вошёл.'}</p>}
        <form onSubmit={event => event.preventDefault()} className="stack">
          <label htmlFor="trial-student-name" style={{ fontWeight: 700 }}>{uk ? 'Як тебе звати?' : 'Как тебя зовут?'}</label>
          <input id="trial-student-name" className="input" autoComplete="given-name"
            placeholder={uk ? 'Твоє ім’я' : 'Твоё имя'} maxLength={80} minLength={2} required value={name}
            onChange={event => setName(event.target.value)} />
          {needsGrade && <>
            <label htmlFor="trial-student-grade" style={{ fontWeight: 700 }}>{uk ? 'У якому ти класі?' : 'В каком ты классе?'}</label>
            <select id="trial-student-grade" className="input" required value={grade}
              onChange={event => setGrade(event.target.value)}>
              <option value="">{uk ? 'Обери клас' : 'Выбери класс'}</option>
              {Array.from({ length: 13 }, (_, index) => index + 1).map(value =>
                <option key={value} value={value}>{value}{uk ? ' клас' : ' класс'}</option>)}
            </select>
          </>}
          {!waitingRequested && <PrejoinPanel key={previewVersion} joinDisabled={busy || !ready}
            onJoin={choice => void submit(choice)} />}
          {busy && <p role="status">{uk ? 'Підключаємо...' : 'Подключаем...'}</p>}
          <p className="muted" style={{ fontSize: 13 }}>{uk ? 'Реєстрація, пошта та пароль не потрібні. Відеокамеру й мікрофон можна увімкнути перед входом.' : 'Регистрация, почта и пароль не нужны. Видеокамеру и микрофон можно включить перед входом.'}</p>
        </form>
        {waitingRequested && <><p role="status">{uk ? 'Ти в кімнаті очікування. Сторінка сама перевірить, коли можна підключитися до уроку.' : 'Ты в комнате ожидания. Страница сама проверит, когда можно подключиться к уроку.'}</p><button className="btn" type="button" onClick={() => { setWaitingRequested(false); setPreviewVersion(value => value + 1); }}>{uk ? 'Перевірити пристрої знову' : 'Проверить устройства снова'}</button></>}
      </>}
      {error && <p role="alert" className="banner banner--error">{error}</p>}
      <Link to="/login" className="muted" style={{ fontSize: 13 }}>{uk ? 'Увійти у звичайний акаунт школи' : 'Войти в обычный аккаунт школы'}</Link>
    </section>
  </main>;
}
