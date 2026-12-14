import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, AppState, Image, KeyboardAvoidingView, Linking, Platform, Pressable, SafeAreaView,
  ScrollView, StatusBar, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { initialShellColor, parseShellColorMessage, statusBarStyleForColor, schoolThemeBridge } from './shellTheme';
import { boardPath, captureTeacher, readTeacher, resumeBoard, type BoardResume } from './boardResume';
import { nativeFeelScript } from './nativeFeel';

import { isExplicitLogout, isInvalidSession, isTrustedOrigin, MAX_WEB_RETRIES,
  parseHealthMessage, retryRead, webHealthProbe, WEB_READY_TIMEOUT_MS, withDeadline,
  type DiagnosticCode } from './recovery';

const API = 'https://mindcrafti-school-production.up.railway.app/api/v1';
const SCHOOL_ORIGIN = 'https://mc-school-production.up.railway.app';
const SESSION_KEY = 'mindcrafti.mobile.accessToken';
const PUSH_TOKEN_KEY = 'mindcrafti.mobile.pushToken';

type User = { id?: string; fullName?: string; role?: string; preferredLanguage?: string };
type LoginResult = { accessToken: string; user: User };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function App() {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionUnavailable, setSessionUnavailable] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [webLoading, setWebLoading] = useState(true);
  const [{ generation: webGeneration, startPath, resume }, setRenderer] = useState<{
    generation: number; startPath?: string; resume?: BoardResume;
  }>({ generation: 0 });
  const activeBoard = useRef<BoardResume | undefined>(undefined);
  const [onBoard, setOnBoard] = useState(false);
  const webRef = useRef<WebView<Record<never, never>>>(null);
  const generationRef = useRef(0);
  const webAttempts = useRef(0);
  const webDeadline = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRecovery = useRef<DiagnosticCode | null>(null);
  const diagnosticToken = useRef<string | null>(null);
  const diagnosticQueue = useRef(new Set<DiagnosticCode>());
  const lastDiagnostic = useRef(new Map<DiagnosticCode, number>());
  const sendingDiagnostics = useRef(false);
  const checkingRedirect = useRef(false);
  const loggingOut = useRef(false);
  const navigationUrl = useRef('');

  const [working, setWorking] = useState(false);
  const [webError, setWebError] = useState(false);
  const [webShellColor, setWebShellColor] = useState<string | null>(null);
  const [language, setLanguage] = useState<'RU' | 'DE'>('RU');
  const [showPassword, setShowPassword] = useState(false);
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 700;
  const isShortScreen = height < 660;
  const de = language === 'DE';

  async function readSession(token: string): Promise<User | null> {
    return withDeadline(async signal => {
      const response = await fetch(API + '/auth/me', {
        signal, headers: { Authorization: 'Bearer ' + token },
      });
      if (isInvalidSession(response.status)) return null;
      if (!response.ok) throw new Error('Session unavailable');
      const person = await response.json() as User;
      if (!person?.id || !person.role) throw new Error('Incomplete session');
      return person;
    });
  }

  async function flushDiagnostics() {
    const token = diagnosticToken.current;
    if (!token || sendingDiagnostics.current || !diagnosticQueue.current.size) return;
    sendingDiagnostics.current = true;
    try {
      for (const code of [...diagnosticQueue.current]) {
        if (token !== diagnosticToken.current) break;
        const response = await withDeadline(signal => fetch(API + '/mobile-diagnostics', {
          method: 'POST', signal,
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
            version: Constants.expoConfig?.version ?? 'unknown',
          }),
        }), 5000);
        if (!response.ok) break;
        if (token === diagnosticToken.current) diagnosticQueue.current.delete(code);
      }
    } catch { /* Retry when the app returns to the foreground. */ }
    finally { sendingDiagnostics.current = false; }
  }

  function report(code: DiagnosticCode) {
    const now = Date.now();
    if (now - (lastDiagnostic.current.get(code) ?? 0) < 30000) return;
    lastDiagnostic.current.set(code, now);
    diagnosticQueue.current.add(code);
    void flushDiagnostics();
  }

  function restartWeb() {
    if (retryTimer.current !== null) clearTimeout(retryTimer.current);
    retryTimer.current = null;
    pendingRecovery.current = null;
    webAttempts.current = 0;
    webDeadline.current = Date.now() + WEB_READY_TIMEOUT_MS;
    setWebError(false);
    setWebLoading(true);
    generationRef.current += 1;
    setRenderer({ generation: generationRef.current, startPath: activeBoard.current?.path, resume: activeBoard.current });
  }

  function recoverWeb(code: DiagnosticCode, generation: number) {
    if (generation !== generationRef.current || loggingOut.current) return;
    report(code);
    if (AppState.currentState === 'background' || AppState.currentState === 'inactive') {
      pendingRecovery.current = code;
      webDeadline.current = 0;
      return;
    }
    generationRef.current += 1; // Discard events from the broken renderer.
    webDeadline.current = 0;
    if (webAttempts.current >= MAX_WEB_RETRIES) {
      setWebError(true);
      setWebLoading(false);
      return;
    }
    webAttempts.current += 1;
    setWebLoading(true);
    const nextGeneration = generationRef.current;
    retryTimer.current = setTimeout(() => {
      retryTimer.current = null;
      if (nextGeneration !== generationRef.current || loggingOut.current) return;
      webDeadline.current = Date.now() + WEB_READY_TIMEOUT_MS;
      setRenderer({ generation: nextGeneration, startPath: activeBoard.current?.path, resume: activeBoard.current });
    }, webAttempts.current * 800);
  }

  function probeWeb(generation: number) {
    if (generation !== generationRef.current || !webDeadline.current) return;
    if (AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
    if (Date.now() >= webDeadline.current) {
      recoverWeb('WEB_READY_TIMEOUT', generation);
      return;
    }
    webRef.current?.injectJavaScript(webHealthProbe(SCHOOL_ORIGIN, generation));
  }

  useEffect(() => {
    let active = true;
    setLoadingSession(true);
    setSessionUnavailable(false);
    void (async () => {
      try {
        const token = await withDeadline(() => SecureStore.getItemAsync(SESSION_KEY));
        if (!active || !token) return;
        diagnosticToken.current = token;
        const person = await retryRead(() => readSession(token));
        if (!active) return;
        if (!person) {
          diagnosticToken.current = null;
          await SecureStore.deleteItemAsync(SESSION_KEY);
          return;
        }
        setUser(person);
        setAccessToken(token);
        if (person.preferredLanguage === 'DE' || person.preferredLanguage === 'RU') setLanguage(person.preferredLanguage);
        void flushDiagnostics();
      } catch {
        if (active) {
          // Temporary connection failures must never turn into a logout.
          setSessionUnavailable(true);
          report('SESSION_UNAVAILABLE');
        }
      } finally {
        if (active) setLoadingSession(false);
      }
    })();
    return () => { active = false; };
  }, [sessionAttempt]);

  useEffect(() => {
    if (!accessToken || !user || webError) return;
    if (!webDeadline.current) webDeadline.current = Date.now() + WEB_READY_TIMEOUT_MS;
    const timer = setInterval(() => probeWeb(webGeneration), 1000);
    return () => clearInterval(timer);
  }, [accessToken, user?.id, webGeneration, webError]);

  // A long lesson may span a web token renewal.
  useEffect(() => {
    if (!onBoard || user?.role !== 'ADMIN' || webError) return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && activeBoard.current && webGeneration === generationRef.current) {
        webRef.current?.injectJavaScript(captureTeacher(SCHOOL_ORIGIN, webGeneration));
      }
    }, 60000);
    return () => clearInterval(timer);
  }, [onBoard, user?.role, webError, webGeneration]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      void flushDiagnostics();
      if (sessionUnavailable && !loadingSession) {
        setSessionAttempt(value => value + 1);
        return;
      }
      if (!accessToken || !user || loggingOut.current) return;
      if (webError) { restartWeb(); return; }
      if (retryTimer.current !== null) return;
      if (pendingRecovery.current) {
        const code = pendingRecovery.current;
        pendingRecovery.current = null;
        recoverWeb(code, generationRef.current);
        return;
      }
      // Probe without blanking or reloading a healthy screen, including a live lesson.
      webDeadline.current = Date.now() + WEB_READY_TIMEOUT_MS;
    });
    return () => subscription.remove();
  }, [accessToken, user?.id, sessionUnavailable, loadingSession, webError]);

  useEffect(() => () => {
    if (retryTimer.current !== null) clearTimeout(retryTimer.current);
  }, []);

  async function login() {
    if (!loginId.trim() || !password) {
      Alert.alert('Mindcrafti', de ? 'Bitte gib deinen Login und dein Passwort ein.' : 'Введите логин и пароль от школы.');
      return;
    }
    setWorking(true);
    try {
      const data = await withDeadline(async signal => {
        const response = await fetch(API + '/auth/login', {
          method: 'POST', signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: loginId.trim(), password }),
        });
        if (isInvalidSession(response.status)) throw new Error(de ? 'Login oder Passwort ist falsch.' : 'Неверный логин или пароль.');
        if (!response.ok) throw new Error(de ? 'Anmeldung derzeit nicht verfügbar.' : 'Вход временно недоступен.');
        return await response.json() as LoginResult;
      });
      if (!data.accessToken || !data.user) throw new Error(de ? 'Unvollständige Serverantwort.' : 'Неполный ответ сервера.');
      await SecureStore.setItemAsync(SESSION_KEY, data.accessToken);
      diagnosticToken.current = data.accessToken;
      setAccessToken(data.accessToken);
      setUser(data.user);
      if (data.user.preferredLanguage === 'DE' || data.user.preferredLanguage === 'RU') setLanguage(data.user.preferredLanguage);
      setSessionUnavailable(false);
      restartWeb();
      void flushDiagnostics();
      setPassword('');
      setWebError(false);
      setWebShellColor(null);
    } catch (error) {
      Alert.alert(de ? 'Anmeldung fehlgeschlagen' : 'Не удалось войти', (error as Error).name === 'RequestTimeout' || (error as Error).name === 'TypeError' ? (de ? 'Bitte prüfe deine Internetverbindung und versuche es erneut.' : 'Проверьте интернет и попробуйте ещё раз.') : (error as Error).message);
    } finally {
      setWorking(false);
    }
  }

  // Ask iOS for permission after login, not via a permanent native toolbar.
  // iOS displays the system dialog only when permission is undetermined.
  // When the backend endpoint is deployed, register the Expo token silently.
  useEffect(() => {
    if (!accessToken || !user) return;
    let cancelled = false;
    void (async () => {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('mindcrafti', {
            name: 'Mindcrafti',
            importance: Notifications.AndroidImportance.HIGH,
          });
        }
        const previous = await Notifications.getPermissionsAsync();
        const permission = previous.status === 'undetermined'
          ? await Notifications.requestPermissionsAsync()
          : previous;
        if (!permission.granted || cancelled) return;

        const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
        if (!projectId) return;
        const expoToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
        if (!expoToken || cancelled) return;
        const response = await fetch(API + '/mobile-push/devices', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + accessToken,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ token: expoToken, platform: Platform.OS }),
        });
        if (response.ok && !cancelled) {
          await SecureStore.setItemAsync(PUSH_TOKEN_KEY, expoToken);
        }
        // The production API does not yet expose the mobile push endpoint.
        // Do not interrupt the parent dashboard with a technical error.
      } catch {
        // Offline users should still be able to use the school dashboard.
      }
    })();
    return () => { cancelled = true; };
  }, [accessToken, user?.id]);

  async function handleWebLogout() {
    if (loggingOut.current) return;
    loggingOut.current = true;
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY);
      diagnosticToken.current = null;
      diagnosticQueue.current.clear();
      lastDiagnostic.current.clear();
      if (retryTimer.current !== null) clearTimeout(retryTimer.current);
      retryTimer.current = null;
      pendingRecovery.current = null;
      webDeadline.current = 0;
      webAttempts.current = 0;
      generationRef.current += 1;
      activeBoard.current = undefined;
      navigationUrl.current = '';
      setOnBoard(false);
      setRenderer({ generation: generationRef.current });
      setAccessToken(null);
      setUser(null);
      setWebError(false);
      setWebLoading(true);
      setWebShellColor(null);
      setLoginId('');
      setPassword('');
    } catch {
      Alert.alert('Mindcrafti', de ? 'Abmeldung fehlgeschlagen. Bitte erneut versuchen.' : 'Не удалось выйти. Попробуйте ещё раз.');
    } finally { loggingOut.current = false; }
  }

  async function checkLoginRedirect(generation: number) {
    if (!accessToken || checkingRedirect.current || loggingOut.current || generation !== generationRef.current) return;
    checkingRedirect.current = true;
    try {
      const verified = await readSession(accessToken);
      if (generation !== generationRef.current || loggingOut.current) return;
      if (!verified) { await handleWebLogout(); return; }
      recoverWeb('AUTH_REDIRECT', generation);
    } catch {
      if (generation === generationRef.current) recoverWeb('AUTH_REDIRECT', generation);
    } finally { checkingRedirect.current = false; }
  }

  // The existing web app reads accessToken and authUser from origin-scoped localStorage.
  // Run only for the trusted school origin. Never inject credentials into external URLs.
  const bootstrap = useMemo(() => {
    if (!accessToken || !user) return '';
    const tokenJson = JSON.stringify(accessToken);
    const userJson = JSON.stringify(JSON.stringify(user));
    const originJson = JSON.stringify(SCHOOL_ORIGIN);
    return `(function(){
      if (window.location.origin === ${originJson}) {
        try {
          window.localStorage.setItem('accessToken', ${tokenJson});
          window.localStorage.setItem('authUser', ${userJson});
          ${resume ? resumeBoard(resume) : ''}
        } catch (e) {}
      }
    })(); true;` + nativeFeelScript(SCHOOL_ORIGIN);
  }, [accessToken, user, resume]);

  const shellColor = webShellColor ?? initialShellColor(user?.role);
  const shellBarStyle = statusBarStyleForColor(shellColor);
  const webSource = useMemo(() => ({ uri: startPath ? SCHOOL_ORIGIN + startPath + '?mobileBoardResume=1' : SCHOOL_ORIGIN + (
    user?.role === 'PARENT' ? '/parent'
      : user?.role === 'TEACHER' ? '/students'
        : user?.role === 'STUDENT' ? '/today' : '/teachers'
  ) + '?mobileRefresh=20261127-ipad-teacher' }), [user?.role, startPath]);
  const themeScript = useMemo(() => schoolThemeBridge(SCHOOL_ORIGIN), []);

  if (loadingSession || sessionUnavailable) {
    return <SafeAreaView style={styles.center}>
      <Image source={require('./assets/icon.png')} style={styles.loadingLogo} resizeMode="contain" accessibilityLabel="Mindcrafti" />
      <Text style={[styles.brandNamePhone, { marginVertical: 16, color: '#172033', fontWeight: '700' }]}>Mindcrafti</Text>
      {loadingSession ? <>
        <ActivityIndicator color="#ff5b00" />
        <Text style={{ marginTop: 12 }}>{de ? 'Konto wird geöffnet…' : 'Открываем личный кабинет…'}</Text>
      </> : <>
        <Text style={styles.errorText}>{de ? 'Keine Verbindung. Deine Anmeldung bleibt gespeichert.' : 'Нет связи с сервером. Ваш вход сохранён.'}</Text>
        <Pressable style={styles.button} onPress={() => setSessionAttempt(value => value + 1)}>
          <Text style={styles.buttonText}>{de ? 'Erneut versuchen' : 'Повторить'}</Text>
        </Pressable>
      </>}
    </SafeAreaView>;
  }

  if (!accessToken || !user) {
    return <SafeAreaView style={styles.root}>
      <StatusBar barStyle="dark-content" />
      <View pointerEvents="none" style={[styles.decorRing, styles.decorRingTop]} />
      <View pointerEvents="none" style={[styles.decorRing, styles.decorRingBottom]} />
      <View pointerEvents="none" style={[styles.decorDots, styles.decorDotsTop]}>
        {Array.from({ length: 25 }, (_, i) => <View key={i} style={styles.decorDot} />)}
      </View>
      <View pointerEvents="none" style={[styles.decorDots, styles.decorDotsBottom]}>
        {Array.from({ length: 25 }, (_, i) => <View key={i} style={styles.decorDot} />)}
      </View>

      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.loginScroll}
          contentContainerStyle={[styles.loginScreen, isShortScreen && styles.loginScreenShort]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.brand, isTablet ? styles.brandTablet : styles.brandPhone]}>
            <Image source={require('./assets/icon.png')} style={styles.brandLogo} resizeMode="contain" accessibilityLabel="Mindcrafti" />
            <Text style={[styles.brandName, !isTablet && styles.brandNamePhone]}>
              <Text style={styles.brandAccent}>MindCrafti</Text> School
            </Text>
          </View>

          <View style={[styles.loginCard, isTablet ? styles.loginCardTablet : styles.loginCardPhone]}>
            <Text style={[styles.loginTitle, !isTablet && styles.loginTitlePhone]}>{de ? 'Anmeldung' : 'Вход'}</Text>
            <Text style={styles.loginSubtitle}>
              {de ? 'Melde dich an, um in der Schule weiterzuarbeiten.' : 'Войдите, чтобы продолжить работу в системе'}
            </Text>

            <Text style={styles.fieldLabel}>{de ? 'Login oder E-Mail' : 'Логин или email'}</Text>
            <TextInput
              style={styles.input}
              placeholder={de ? 'z. B. Mark124' : 'например Марк124'}
              placeholderTextColor="#8e97a6"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              value={loginId}
              onChangeText={setLoginId}
              returnKeyType="next"
              accessibilityLabel={de ? 'Login oder E-Mail' : 'Логин или email'}
            />

            <Text style={[styles.fieldLabel, styles.passwordLabel]}>{de ? 'Passwort' : 'Пароль'}</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder=""
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                onSubmitEditing={() => { if (!working) void login(); }}
                returnKeyType="done"
                accessibilityLabel={de ? 'Passwort' : 'Пароль'}
              />
              <Pressable
                style={styles.passwordToggle}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? (de ? 'Passwort verbergen' : 'Скрыть пароль') : (de ? 'Passwort anzeigen' : 'Показать пароль')}
                onPress={() => setShowPassword(current => !current)}
              >
                <Text style={styles.passwordToggleText}>{showPassword ? '◉' : '◎'}</Text>
              </Pressable>
            </View>

            <Pressable
              style={({ pressed }) => [styles.loginButton, (pressed || working) && styles.loginButtonPressed]}
              disabled={working}
              onPress={() => { void login(); }}
              accessibilityRole="button"
            >
              {working
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.loginButtonText}>{de ? 'Anmelden' : 'Войти'}</Text>}
            </Pressable>

            <Pressable
              style={styles.activationLink}
              accessibilityRole="link"
              onPress={() => { void Linking.openURL(SCHOOL_ORIGIN + '/activate').catch(() => {}); }}
            >
              <Text style={styles.activationLinkText}>{de ? 'Passwort festlegen' : 'Установите пароль'}</Text>
            </Pressable>

            <View style={styles.languageSwitch}>
              <Pressable
                onPress={() => setLanguage('RU')}
                accessibilityRole="button"
                accessibilityState={{ selected: !de }}
                style={[styles.languageButton, !de && styles.languageButtonActive]}
              >
                <Text style={[styles.languageButtonText, !de && styles.languageButtonTextActive]}>Русский</Text>
              </Pressable>
              <Pressable
                onPress={() => setLanguage('DE')}
                accessibilityRole="button"
                accessibilityState={{ selected: de }}
                style={[styles.languageButton, de && styles.languageButtonActive]}
              >
                <Text style={[styles.languageButtonText, de && styles.languageButtonTextActive]}>Немецкий</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>;
  }

  return <SafeAreaView style={[styles.root, { backgroundColor: shellColor }]}>
    <StatusBar barStyle={shellBarStyle} />
    <View style={[styles.webContainer, { backgroundColor: shellColor }]}>
      {webError ? (
        <View style={[styles.center, { backgroundColor: shellColor }]}>
          <Text style={[styles.errorText, shellBarStyle === 'light-content' && { color: '#f0f3f2' }]}>{de ? 'Das Konto konnte nicht geladen werden. Deine Anmeldung bleibt erhalten.' : 'Не удалось открыть кабинет Mindcrafti. Ваш вход сохранён.'}</Text>
          <Pressable style={styles.button} onPress={restartWeb}>
            <Text style={styles.buttonText}>{de ? 'Erneut versuchen' : 'Повторить'}</Text>
          </Pressable>
        </View>
      ) : (<>
        <WebView<Record<never, never>>
          ref={webRef}
          key={(user.id ?? user.role ?? 'school') + ':' + webGeneration}
          source={webSource}
          style={{ backgroundColor: shellColor }}
          containerStyle={{ backgroundColor: shellColor }}
          // index.html is always revalidated by nginx and /assets are content-hashed,
          // so the HTTP cache is safe and makes later launches open almost instantly.
          cacheEnabled
          bounces={false}
          overScrollMode="never"
          originWhitelist={[SCHOOL_ORIGIN]}
          injectedJavaScriptBeforeContentLoaded={bootstrap}
          injectedJavaScript={themeScript}
          onMessage={event => {
            if (webGeneration !== generationRef.current) return;
            const { url, data } = event.nativeEvent;
            if (isExplicitLogout(url, data, SCHOOL_ORIGIN)) { void handleWebLogout(); return; }
            if (activeBoard.current && user.role === 'ADMIN') {
              const teacher = readTeacher(url, data, SCHOOL_ORIGIN, webGeneration, activeBoard.current.path);
              if (teacher) {
                activeBoard.current = { path: activeBoard.current.path, teacher };
                return;
              }
            }
            const health = parseHealthMessage(url, data, SCHOOL_ORIGIN, webGeneration);
            if (health === 'ready') {
              // Drop the one-shot credential from the bootstrap without changing source.
              if (resume) setRenderer({ generation: webGeneration, startPath });
              webDeadline.current = 0;
              webAttempts.current = 0;
              setWebLoading(false);
              return;
            }
            if (health === 'error') { recoverWeb('WEB_RENDER_ERROR', webGeneration); return; }
            const nextColor = parseShellColorMessage(url, data, SCHOOL_ORIGIN);
            if (nextColor) setWebShellColor(nextColor);
          }}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled={false}
          thirdPartyCookiesEnabled={false}
          // The iPad teacher classroom uses LiveKit getUserMedia inside WKWebView.
          // iOS prompts on first use, then reuses the approved same-host grant.
          mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          allowsBackForwardNavigationGestures={!onBoard}
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          autoManageStatusBarEnabled={false}
          onShouldStartLoadWithRequest={request => {
            if (request.url === 'about:blank') return true;
            if (request.url.startsWith(SCHOOL_ORIGIN + '/') || request.url === SCHOOL_ORIGIN) return true;
            if (/^https:\/\//.test(request.url)) void Linking.openURL(request.url).catch(() => {});
            return false;
          }}
          onNavigationStateChange={nav => {
            if (webGeneration !== generationRef.current) return;
            navigationUrl.current = nav.url;
            if (Platform.OS === 'ios' && isTrustedOrigin(nav.url, SCHOOL_ORIGIN)) {
              const path = boardPath(nav.url, SCHOOL_ORIGIN);
              setOnBoard(Boolean(path));
              if (!path) {
                activeBoard.current = undefined;
              } else {
                if (activeBoard.current?.path !== path) activeBoard.current = { path };
                if (user.role === 'ADMIN') webRef.current?.injectJavaScript(captureTeacher(SCHOOL_ORIGIN, webGeneration));
              }
            }
            if (nav.url === SCHOOL_ORIGIN + '/login' || nav.url.startsWith(SCHOOL_ORIGIN + '/login?')) {
              void checkLoginRedirect(webGeneration);
            }
          }}
          onLoadStart={() => {
            if (webGeneration !== generationRef.current) return;
            webDeadline.current = Date.now() + WEB_READY_TIMEOUT_MS;
            setWebLoading(true);
          }}
          onLoadEnd={() => probeWeb(webGeneration)}
          onError={() => recoverWeb('WEB_NETWORK_ERROR', webGeneration)}
          onHttpError={event => {
            const { url, statusCode } = event.nativeEvent;
            if (statusCode >= 400 && isTrustedOrigin(url, SCHOOL_ORIGIN)
                && (url === webSource.uri || url === navigationUrl.current)) {
              recoverWeb('WEB_HTTP_ERROR', webGeneration);
            }
          }}
          onContentProcessDidTerminate={() => recoverWeb('WEB_PROCESS_TERMINATED', webGeneration)}
          onRenderProcessGone={() => recoverWeb('WEB_PROCESS_TERMINATED', webGeneration)}
        />
        {webLoading && <View pointerEvents="auto" style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: shellColor }]}>
          <Image source={require('./assets/icon.png')} style={styles.loadingLogo} resizeMode="contain" accessibilityLabel="Mindcrafti" />
          <ActivityIndicator color="#ff5b00" style={{ marginTop: 20 }} />
          <Text style={{ marginTop: 12, color: shellBarStyle === 'light-content' ? '#f0f3f2' : '#192538' }}>
            {de ? 'Mindcrafti wird geladen…' : 'Загружаем Mindcrafti…'}
          </Text>
        </View>}
      </>)}
    </View>


  </SafeAreaView>;
}

const styles = StyleSheet.create({
  // Match frontend/src/login-page.css: white/off-white backdrop, orange mark,
  // white outlined card, navy typography and orange primary actions.
  root: { flex: 1, backgroundColor: '#fffaf7' },
  keyboard: { flex: 1 },
  loginScroll: { flex: 1, zIndex: 1 },
  loginScreen: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 30,
  },
  loginScreenShort: { justifyContent: 'flex-start', paddingVertical: 18 },
  decorRing: { position: 'absolute', borderColor: '#ffede3', borderStyle: 'solid' },
  decorRingTop: {
    width: 270, height: 270, borderRadius: 135, borderWidth: 32,
    left: -145, top: -132,
  },
  decorRingBottom: {
    width: 400, height: 240, borderRadius: 190, borderWidth: 1,
    right: -110, bottom: -160, backgroundColor: '#fff2ea',
    transform: [{ rotate: '-18deg' }],
  },
  decorDots: {
    position: 'absolute', width: 66, height: 66,
    flexDirection: 'row', flexWrap: 'wrap', gap: 10, opacity: 0.55,
  },
  decorDotsTop: { top: 8, right: 22 },
  decorDotsBottom: { left: 5, bottom: 20 },
  decorDot: { width: 2, height: 2, borderRadius: 1, backgroundColor: '#ffb487' },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  brandTablet: { marginBottom: 26 },
  brandPhone: { marginBottom: 20 },
  brandLogo: { width: 64, height: 64, borderRadius: 16, backgroundColor: '#fff' },
  loadingLogo: { width: 100, height: 100, borderRadius: 24, backgroundColor: '#fff' },
  brandName: { color: '#172033', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  brandNamePhone: { fontSize: 22 },
  brandAccent: { color: '#ff5b00' },
  loginCard: {
    width: '100%', maxWidth: 665, backgroundColor: '#fff', borderColor: '#ffdcca',
    borderWidth: 1, shadowColor: '#422614', shadowOpacity: 0.08, shadowRadius: 28,
    shadowOffset: { width: 0, height: 15 }, elevation: 3,
  },
  loginCardTablet: { borderRadius: 28, paddingHorizontal: 44, paddingTop: 37, paddingBottom: 33 },
  loginCardPhone: { borderRadius: 23, paddingHorizontal: 24, paddingTop: 32, paddingBottom: 30 },
  loginTitle: { fontSize: 39, lineHeight: 46, fontWeight: '800', color: '#14203a', letterSpacing: -0.8 },
  loginTitlePhone: { fontSize: 35, lineHeight: 41 },
  loginSubtitle: { color: '#6d7890', fontSize: 14, marginTop: 6, marginBottom: 29 },
  fieldLabel: { color: '#2d3951', fontSize: 15, marginBottom: 8, fontWeight: '500' },
  passwordLabel: { marginTop: 16 },
  input: {
    height: 53, borderWidth: 1, borderColor: '#d6dce7', borderRadius: 10,
    paddingHorizontal: 14, backgroundColor: '#fff', color: '#152039', fontSize: 16,
  },
  passwordWrap: { justifyContent: 'center' },
  passwordInput: { paddingRight: 58 },
  passwordToggle: {
    position: 'absolute', right: 8, top: 5, width: 43, height: 43,
    alignItems: 'center', justifyContent: 'center', borderRadius: 9,
  },
  passwordToggleText: { color: '#617089', fontSize: 24 },
  loginButton: {
    height: 56, borderRadius: 11, backgroundColor: '#ff5b00', marginTop: 19,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#ff5b00', shadowOpacity: 0.15, shadowRadius: 12,
    shadowOffset: { width: 0, height: 7 }, elevation: 2,
  },
  loginButtonPressed: { opacity: 0.76 },
  loginButtonText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  activationLink: { alignSelf: 'center', paddingVertical: 15, marginTop: 4 },
  activationLinkText: {
    fontSize: 15, fontWeight: '700', color: '#ff5b00',
    textDecorationLine: 'underline',
  },
  languageSwitch: { flexDirection: 'row', justifyContent: 'center', gap: 9, marginTop: 4 },
  languageButton: {
    minWidth: 108, height: 39, paddingHorizontal: 14,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#dbe1ea', borderRadius: 9, backgroundColor: '#fff',
  },
  languageButtonActive: { borderColor: '#ffcbae', backgroundColor: '#fff4ee' },
  languageButtonText: { color: '#5f6a80', fontSize: 14, fontWeight: '600' },
  languageButtonTextActive: { color: '#ff5b00' },
  center: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#fff', padding: 24,
  },
  button: {
    backgroundColor: '#ff5b00', paddingVertical: 15, paddingHorizontal: 22,
    alignItems: 'center', borderRadius: 12, marginTop: 5,
  },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  webContainer: { flex: 1, backgroundColor: '#fff' },
  errorText: { color: '#192538', fontSize: 16, marginBottom: 20, textAlign: 'center' },
});
