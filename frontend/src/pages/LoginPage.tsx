import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ApiRequestError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useProductMode } from '../product/productMode';
import { homePathForRole } from '../auth/roleRoutes';
import { useI18n } from '../i18n/I18nContext';
import { LanguageToggle } from '../components/LanguageToggle';
import '../login-page.css';

export function LoginPage() {
  const { user, login } = useAuth();
  // The service for independent teachers has no name yet: its sign-in page shows no school brand.
  const unnamed = useProductMode() === 'STUNDO';
  const { language, t } = useI18n();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<'wrong' | 'wait' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await login(identifier, password);
      navigate(homePathForRole(loggedIn.role), { replace: true });
    } catch (failure) {
      setError(failure instanceof ApiRequestError && failure.status === 429 ? 'wait' : 'wrong');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-decor-dots login-decor-dots--top" />
      <div className="login-decor-dots login-decor-dots--bottom" />

      {!unnamed && <>
      <div className="login-brand" aria-label="MindCrafti School">
        <div className="login-brand__mark">M</div>
        <div className="login-brand__name"><span>MindCrafti</span> School</div>
      </div>
      </>}

      <form className="login-card" onSubmit={onSubmit}>
        <h1 className="login-card__title">{language === 'DE' ? 'Anmeldung' : language === 'UK' ? 'Вхід' : 'Вход'}</h1>
        <p className="login-card__subtitle">
          {language === 'DE'
            ? 'Melde dich an, um in der Schule weiterzuarbeiten.'
            : language === 'UK' ? 'Увійдіть, щоб продовжити роботу в системі' : 'Войдите, чтобы продолжить работу в системе'}
        </p>

        {error && <div className="banner banner--error" role="alert">{error === 'wrong' ? t('login.error')
          : language === 'DE' ? 'Zu viele Fehlversuche. Bitte in 15 Minuten erneut versuchen.' : language === 'UK' ? 'Забагато невдалих спроб. Спробуйте через 15 хвилин.' : 'Слишком много неудачных попыток. Попробуйте через 15 минут.'}</div>}

        <label className="field login-field">
          <span className="field__label">{language === 'DE' ? 'Login oder E-Mail' : language === 'UK' ? 'Логін або email' : 'Логин или email'}</span>
          <input
            className="input"
            type="text"
            value={identifier}
            autoComplete="username"
            placeholder={language === 'DE' ? 'z. B. Mark124' : language === 'UK' ? 'наприклад Марк124' : 'например Марк124'}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />
        </label>

        <label className="field login-field">
          <span className="field__label">{t('common.password')}</span>
          <div className="login-password-wrap">
            <input
              className="input"
              type={showPassword ? 'text' : 'password'}
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="login-password-toggle"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword
                ? (language === 'DE' ? 'Passwort verbergen' : language === 'UK' ? 'Приховати пароль' : 'Скрыть пароль')
                : (language === 'DE' ? 'Passwort anzeigen' : language === 'UK' ? 'Показати пароль' : 'Показать пароль')}
            >
              {showPassword ? '◉' : '◎'}
            </button>
          </div>
        </label>

        <button className="login-submit" type="submit" disabled={submitting}>
          {submitting
            ? (language === 'DE' ? 'Anmeldung…' : language === 'UK' ? 'Входимо…' : 'Входим…')
            : t('login.submit')}
        </button>

        {unnamed && <div className="login-activate-link">
          <Link to="/register">{language === 'DE' ? 'Noch kein Konto? Registrieren' : language === 'UK' ? 'Немає акаунта? Зареєструватися' : 'Нет аккаунта? Зарегистрироваться'}</Link>
        </div>}

        <div className="login-activate-link">
          <Link to="/activate">{t('activate.title')}</Link>
        </div>

        <div className="login-language-switch">
          <LanguageToggle />
        </div>
      </form>
    </div>
  );
}
