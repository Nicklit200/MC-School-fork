import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ApiRequestError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { homePathForRole } from '../auth/roleRoutes';
import { useI18n } from '../i18n/I18nContext';
import { LanguageToggle } from '../components/LanguageToggle';
import { PLATFORM_NAME } from './ForTeachersPage';
import '../login-page.css';

/** Stundo: a teacher creates their own account and starts the free month. */
export default function RegisterPage() {
  const { user, register } = useAuth();
  const { language } = useI18n();
  const navigate = useNavigate();
  const tr = (ru: string, de: string, uk: string) => (language === 'DE' ? de : language === 'UK' ? uk : ru);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) return <Navigate to={homePathForRole(user.role)} replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      setError(tr('Пароль должен быть не короче 8 символов.', 'Das Passwort braucht mindestens 8 Zeichen.', 'Пароль має бути не коротший за 8 символів.'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await register(fullName.trim(), email.trim(), password, language);
      navigate(homePathForRole(created.role), { replace: true });
    } catch (failure) {
      const status = failure instanceof ApiRequestError ? failure.status : 0;
      setError(status === 409
        ? tr('Аккаунт с таким email уже есть. Войдите в него.', 'Mit dieser E-Mail gibt es schon ein Konto. Bitte melden Sie sich an.', 'Акаунт із таким email уже є. Увійдіть у нього.')
        : status === 429
          ? tr('Слишком много регистраций с этого адреса. Попробуйте позже.', 'Zu viele Registrierungen von dieser Adresse. Bitte später erneut versuchen.', 'Забагато реєстрацій з цієї адреси. Спробуйте пізніше.')
          : status === 400
            ? tr('Проверьте имя, email и пароль.', 'Bitte Name, E-Mail und Passwort prüfen.', 'Перевірте ім\'я, email і пароль.')
            : tr('Не получилось создать аккаунт. Попробуйте ещё раз.', 'Das Konto konnte nicht angelegt werden. Bitte erneut versuchen.', 'Не вдалося створити акаунт. Спробуйте ще раз.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-decor-dots login-decor-dots--top" />
      <div className="login-decor-dots login-decor-dots--bottom" />

      <div className="login-brand" aria-label={PLATFORM_NAME}>
        <div className="login-brand__mark">S</div>
        <div className="login-brand__name"><span>{PLATFORM_NAME}</span></div>
      </div>

      <form className="login-card" onSubmit={onSubmit}>
        <h1 className="login-card__title">{tr('Регистрация', 'Registrierung', 'Реєстрація')}</h1>
        <p className="login-card__subtitle">
          {tr('Первый месяц бесплатно. Карта не нужна.', 'Der erste Monat ist kostenlos. Keine Karte nötig.', 'Перший місяць безкоштовно. Картка не потрібна.')}
        </p>

        {error && <div className="banner banner--error" role="alert">{error}</div>}

        <label className="field login-field">
          <span className="field__label">{tr('Имя и фамилия', 'Vor- und Nachname', 'Ім\'я та прізвище')}</span>
          <input className="input" value={fullName} onChange={e => setFullName(e.target.value)} required maxLength={100} autoComplete="name" />
        </label>
        <label className="field login-field">
          <span className="field__label">Email</span>
          <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={255} autoComplete="email" />
        </label>
        <label className="field login-field">
          <span className="field__label">{tr('Пароль (от 8 символов)', 'Passwort (mindestens 8 Zeichen)', 'Пароль (від 8 символів)')}</span>
          <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" />
        </label>

        <button className="login-submit" type="submit" disabled={submitting}>
          {submitting ? tr('Создаём аккаунт…', 'Konto wird angelegt…', 'Створюємо акаунт…') : tr('Начать бесплатно', 'Kostenlos starten', 'Почати безкоштовно')}
        </button>

        <div className="login-activate-link">
          <Link to="/login">{tr('Уже есть аккаунт? Войти', 'Schon ein Konto? Anmelden', 'Вже є акаунт? Увійти')}</Link>
        </div>

        <div className="login-language-switch">
          <LanguageToggle />
        </div>
      </form>
    </div>
  );
}
