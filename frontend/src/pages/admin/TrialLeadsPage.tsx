import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { trialLeadsApi, type TrialLead, type TrialLeadStatus } from '../../api/trialLeads';
import '../../trial-leads.css';
import { WhatsappAttemptsPanel } from './WhatsappAttemptsPanel';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

function statusLabels(uk = false): Record<TrialLeadStatus, string> {
  return {
  NEW: (uk ? 'Залишив телефон' : 'Оставил телефон'),
  GRADE_SELECTED: (uk ? 'Відповів: клас' : 'Ответил: класс'),
  SCHOOL_SELECTED: (uk ? 'Відповів: школа' : 'Ответил: школа'),
  SUBJECT_SELECTED: (uk ? 'Відповів: предмет' : 'Ответил: предмет'),
  GOAL_SELECTED: (uk ? 'Відповів: завдання' : 'Ответил: задача'),
  PRIORITY_SELECTED: (uk ? 'Відповів: що важливо' : 'Ответил: что важно'),
  FORM_COMPLETED: (uk ? 'Анкету заповнено' : 'Анкета заполнена'),
  TEACHER_SELECTED: (uk ? 'Вибрано викладача' : 'Выбран преподаватель'),
  CALENDAR_OPENED: (uk ? 'Відкрив календар' : 'Открыл календарь'),
  BOOKED: (uk ? 'Заброньовано' : 'Забронирован'),
  CONTACTED: (uk ? 'Лід (контакт відбувся)' : 'Лид (контакт состоялся)'),
  QUALIFIED_LEAD: (uk ? 'Кваліфікований лід (запис на пробний)' : 'Квалифицированный лид (запись на пробный)'),
  CONTRACT: 'Контракт',
  NO_RESPONSE: (uk ? 'Не відповіли' : 'Не ответили'),
  DECLINED: (uk ? 'Відмова' : 'Отказ'),
  };
}

const STATUS_OPTIONS = Object.keys(statusLabels()) as TrialLeadStatus[];
const AUTO_REFRESH_MS = 10_000;

export function TrialLeadsPage() {
  const uk = useIsUkrainian();
  const STATUS_LABELS = statusLabels(uk);
  const [leads, setLeads] = useState<TrialLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  async function load({ silent = false }: { silent?: boolean } = {}) {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      setLeads(await trialLeadsApi.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : (uk ? 'Не вдалося завантажити заявки' : 'Не удалось загрузить заявки'));
    } finally {
      if (silent) setRefreshing(false);
      else setLoading(false);
    }
  }

  useEffect(() => {
    void load();

    const refresh = () => {
      if (document.visibilityState === 'visible') void load({ silent: true });
    };

    const intervalId = window.setInterval(refresh, AUTO_REFRESH_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    const onFocus = () => refresh();

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const summary = useMemo(() => ({
    total: leads.length,
    inProgress: leads.filter((lead) => !['NO_RESPONSE', 'CONTRACT', 'DECLINED'].includes(lead.status)).length,
    noResponse: leads.filter((lead) => lead.status === 'NO_RESPONSE').length,
    calendar: leads.filter((lead) => lead.status === 'CALENDAR_OPENED').length,
    booked: leads.filter((lead) => lead.status === 'BOOKED').length,
    contracts: leads.filter((lead) => lead.status === 'CONTRACT').length,
  }), [leads]);

  async function changeStatus(lead: TrialLead, status: TrialLeadStatus) {
    if (lead.status === status) return;
    setSavingId(lead.id);
    setError('');
    try {
      await trialLeadsApi.setStatus(lead.id, status);
      setLeads((current) => current.map((item) => item.id === lead.id ? { ...item, status } : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : (uk ? 'Не вдалося змінити статус' : 'Не удалось изменить статус'));
    } finally {
      setSavingId('');
    }
  }

  async function deleteLead(lead: TrialLead) {
    const confirmed = window.confirm(uk ? `Видалити заявку ${lead.phone}?\n\nЦю дію не можна скасувати.` : `Удалить заявку ${lead.phone}?\n\nЭто действие нельзя отменить.`);
    if (!confirmed) return;

    setDeletingId(lead.id);
    setError('');
    try {
      await trialLeadsApi.delete(lead.id);
      setLeads((current) => current.filter((item) => item.id !== lead.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : (uk ? 'Не вдалося видалити заявку' : 'Не удалось удалить заявку'));
    } finally {
      setDeletingId('');
    }
  }

  return (
    <div className="trial-leads-page">
      <div className="trial-leads-heading">
        <div>
          <p className="trial-leads-eyebrow">{uk ? 'Продажі' : (uk ? 'Продажі' : 'Продажи')}</p>
          <h1>{uk ? 'Заявки на пробний урок' : (uk ? 'Заявки на пробний урок' : 'Заявки на пробный урок')}</h1>
          <p>{uk ? 'Заявки та переходи у WhatsApp. Непідтверджені переходи не входять до числа лідів.' : (uk ? 'Заявки та переходи у WhatsApp. Непідтверджені переходи не входять до числа лідів.' : 'Заявки и переходы в WhatsApp. Неподтверждённые переходы не входят в число лидов.')}</p>
        </div>
        <div className="trial-lead-actions">
          <Link className="btn btn--secondary" to="/admin/site-visits">{uk ? 'Спроби відвідувачів' : (uk ? 'Спроби відвідувачів' : 'Попытки посетителей')}</Link>
          <Link className="btn btn--secondary" to="/admin/settings">{uk ? 'Сповіщення' : (uk ? 'Сповіщення' : 'Уведомления')}</Link>
          <button type="button" className="btn" onClick={() => void load({ silent: true })} disabled={loading || refreshing}>{refreshing ? (uk ? 'Оновлюємо…' : 'Обновляем…') : (uk ? 'Оновити' : 'Обновить')}</button>
        </div>
      </div>

      <div className="trial-leads-summary">
        <div><span>{uk ? 'Усього заявок' : (uk ? 'Усього заявок' : 'Всего заявок')}</span><strong>{summary.total}</strong></div>
        <div><span>{uk ? 'У процесі' : (uk ? 'У процесі' : 'В процессе')}</span><strong>{summary.inProgress}</strong></div>
        <div><span>{uk ? 'Не відповіли' : (uk ? 'Не відповіли' : 'Не ответили')}</span><strong>{summary.noResponse}</strong></div>
        <div><span>{uk ? 'Відкрили календар' : (uk ? 'Відкрили календар' : 'Открыли календарь')}</span><strong>{summary.calendar}</strong></div>
        <div><span>{uk ? 'Заброньовано' : (uk ? 'Заброньовано' : 'Забронировано')}</span><strong>{summary.booked}</strong></div>
        <div><span>{uk ? 'Контракти' : (uk ? 'Контракти' : 'Контракты')}</span><strong>{summary.contracts}</strong></div>
      </div>

      <WhatsappAttemptsPanel onSaved={() => void load({ silent: true })} />

      {error && <div className="trial-leads-error">{error}</div>}
      {loading && <div className="trial-leads-empty">{uk ? 'Завантажуємо заявки…' : (uk ? 'Завантажуємо заявки…' : 'Загружаем заявки…')}</div>}
      {!loading && leads.length === 0 && <div className="trial-leads-empty">{uk ? 'Поки немає заявок.' : (uk ? 'Поки немає заявок.' : 'Пока нет заявок.')}</div>}

      {!loading && leads.length > 0 && <div className="trial-leads-list">
        {leads.map((lead) => {
          const whatsapp = `https://wa.me/${lead.phone.replace(/\D/g, '')}`;
          const busy = savingId === lead.id || deletingId === lead.id;
          return <article className="trial-lead-card" key={lead.id}>
            <div className="trial-lead-card__top">
              <div>
                <a className="trial-lead-phone" href={whatsapp} target="_blank" rel="noreferrer">{lead.phone}</a>
                <span className={`trial-lead-status trial-lead-status--${lead.status.toLowerCase()}`}>{STATUS_LABELS[lead.status]}</span>
              </div>
              <time>{formatDate(lead.createdAt, uk)}</time>
            </div>

            <div className="trial-lead-details">
              <Detail label={uk ? 'Клас' : (uk ? 'Клас' : 'Класс')} value={lead.grade} />
              <Detail label="Школа" value={lead.schoolType} />
              <Detail label="Предмет" value={lead.subject} />
              <Detail label={uk ? 'Викладач' : (uk ? 'Викладач' : 'Преподаватель')} value={lead.teacherName} />
              <Detail label={uk ? 'Головне завдання' : (uk ? 'Головне завдання' : 'Главная задача')} value={lead.goal} wide />
              <Detail label={uk ? 'Що важливо' : (uk ? 'Що важливо' : 'Что важно')} value={lead.priority} wide />
              <Detail label={uk ? 'Джерело' : (uk ? 'Джерело' : 'Источник')} value={lead.source || (uk ? 'Джерело не передано' : 'Источник не передан')} wide />
            </div>

            <div className="trial-lead-meta" aria-label={uk ? 'Надсилання подій у Meta' : (uk ? 'Надсилання подій у Meta' : 'Отправка событий в Meta')}>
              <MetaDelivery label={uk ? 'Запис на пробний, Schedule' : (uk ? 'Запис на пробний, Schedule' : 'Запись на пробный, Schedule')} sentAt={lead.metaScheduleSentAt} uk={uk} />
              <MetaDelivery label={uk ? 'Кваліфікований лід, QualifiedLead' : (uk ? 'Кваліфікований лід, QualifiedLead' : 'Квалифицированный лид, QualifiedLead')} sentAt={lead.metaQualifiedLeadSentAt} uk={uk} />
              <MetaDelivery label="Контракт, ConvertedLead" sentAt={lead.metaPurchaseSentAt} uk={uk} />
            </div>

            <div className="trial-lead-actions">
              <a className="btn btn--primary" href={whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>
              <select
                value={lead.status}
                disabled={busy}
                onChange={(event) => void changeStatus(lead, event.target.value as TrialLeadStatus)}
                aria-label={`Статус заявки ${lead.phone}`}
              >
                {STATUS_OPTIONS.map((status) => <option value={status} key={status}>{STATUS_LABELS[status]}</option>)}
              </select>
              <button
                type="button"
                className="btn trial-lead-delete"
                disabled={busy}
                onClick={() => void deleteLead(lead)}
              >
                {deletingId === lead.id ? (uk ? 'Видаляємо…' : 'Удаляем…') : (uk ? 'Видалити' : 'Удалить')}
              </button>
            </div>
          </article>;
        })}
      </div>}
    </div>
  );
}

function Detail({ label, value, wide = false }: { label: string; value?: string | null; wide?: boolean }) {
  return <div className={wide ? 'trial-lead-detail trial-lead-detail--wide' : 'trial-lead-detail'}>
    <span>{label}</span>
    <strong>{value || '—'}</strong>
  </div>;
}

function MetaDelivery({ label, sentAt, uk }: { label: string; sentAt?: string | null; uk: boolean }) {
  return <div>
    <span>{label}</span>
    {sentAt
      ? <time dateTime={sentAt}>{uk ? 'Надіслано' : 'Отправлено'} {formatDate(sentAt, uk)}</time>
      : <span>{uk ? 'Надсилання не підтверджено' : (uk ? 'Надсилання не підтверджено' : 'Отправка не подтверждена')}</span>}
  </div>;
}

function formatDate(value: string, uk = false) {
  return new Intl.DateTimeFormat(uk ? 'uk-UA' : 'ru-RU', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}
