import { useEffect, useState } from 'react';
import { promptSettingsApi, type SchoolPromptSettings } from '../../api/promptSettings';
import { useI18n } from '../../i18n/I18nContext';

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export function TeacherPromptLibraryPage() {
  const uk = useIsUkrainian();
  const [settings, setSettings] = useState<SchoolPromptSettings | null>(null);
  const [copied, setCopied] = useState<'group' | 'individual' | 'diagnostic' | 'error_correction' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    promptSettingsApi.get()
      .then(setSettings)
      .catch((e) => setError(e instanceof Error ? e.message : (uk ? 'Не вдалося завантажити промти' : 'Не удалось загрузить промты')));
  }, []);

  async function copy(kind: 'group' | 'individual' | 'diagnostic' | 'error_correction', text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
  }

  return (
    <div className="stack" style={{ maxWidth: 980 }}>
      <div>
        <h1 style={{ marginBottom: 8 }}>{uk ? 'Промти школи' : 'Промты школы'}</h1>
        <p className="muted" style={{ marginTop: 0 }}>
          {uk ? 'Використовуйте ці інструкції в робочому чаті ChatGPT. Їх оновлює адміністратор школи.' : 'Используйте эти инструкции в рабочем чате ChatGPT. Их обновляет администратор школы.'}
        </p>
      </div>
      {error && <div className="banner banner--error">{error}</div>}
      {!settings && !error && <div className="panel">{uk ? 'Завантажуємо промти…' : 'Загружаем промты…'}</div>}
      {settings && (
        <>
          <PromptCard
            uk={uk}
            title={uk ? 'Груповий урок' : 'Групповой урок'}
            text={settings.groupLessonPrompt}
            copied={copied === 'group'}
            onCopy={() => void copy('group', settings.groupLessonPrompt)}
          />
          <PromptCard
            uk={uk}
            title={uk ? 'Індивідуальний урок' : 'Индивидуальный урок'}
            text={settings.individualLessonPrompt}
            copied={copied === 'individual'}
            onCopy={() => void copy('individual', settings.individualLessonPrompt)}
          />
          <PromptCard
            uk={uk}
            title={uk ? 'Діагностика' : 'Диагностика'}
            text={settings.diagnosticLessonPrompt}
            copied={copied === 'diagnostic'}
            onCopy={() => void copy('diagnostic', settings.diagnosticLessonPrompt)}
          />
          <PromptCard
            uk={uk}
            title={uk ? 'Робота над помилками' : 'Работа над ошибками'}
            text={settings.errorCorrectionPrompt}
            copied={copied === 'error_correction'}
            onCopy={() => void copy('error_correction', settings.errorCorrectionPrompt)}
          />
        </>
      )}
    </div>
  );
}

function PromptCard({ title, text, copied, onCopy, uk = false }: { title: string; text: string; copied: boolean; onCopy: () => void; uk?: boolean }) {
  return (
    <div className="panel stack">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <button className="btn btn--secondary" type="button" disabled={!text} onClick={onCopy}>
          {copied ? (uk ? 'Скопійовано' : 'Скопировано') : (uk ? 'Скопіювати в чат' : 'Скопировать в чат')}
        </button>
      </div>
      {text ? (
        <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.55, padding: 16, border: '1px solid var(--teacher-border, #e1e5ec)', borderRadius: 12, maxHeight: 420, overflow: 'auto' }}>
          {text}
        </div>
      ) : (
        <div className="muted">{uk ? 'Адміністратор ще не додав цей промт.' : 'Администратор ещё не добавил этот промт.'}</div>
      )}
    </div>
  );
}
