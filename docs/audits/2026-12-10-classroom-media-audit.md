# Аудит стабильности видеосвязи Mindcrafti School (10.12.2026)

Ветка с исправлениями: `fix/classroom-media-architecture-20261210` (поверх PR #396, `9345f19`).
Проверенный production: `feea186` (`integration/railway-and-ux`), совпадает с текущей вершиной ветки.
SDK проверялся по исходникам из `node_modules`: livekit-client 2.22.3, @livekit/components-react 2.9.24.

## 0. Главный вывод

Основная причина повторяющихся проблем со звуком лежит не в конкретном браузере, а в жизненном цикле комнаты Mindcrafti:

1. Страница урока перерисовывается каждые 2 секунды (опрос статуса урока создаёт новый объект `onlineClass`).
2. `OnlineClassRoom` передавал в `LiveKitRoom` новые inline-колбэки (`onError`, `onDisconnected`).
3. В `@livekit/components-react` 2.9.24 эффект, вызывающий `room.connect()`, зависит от `onError`, поэтому `connect()` вызывался заново при каждом рендере.
4. `Room.connect()` в livekit-client 2.22.3 пропускает повторный вызов только в состоянии `Connected` (`Room.ts:847`). В состояниях `Reconnecting` и `SignalReconnecting` он запускает **второе подключение**.

Значит, любой сетевой сбой, на который SDK отвечает переподключением, почти гарантированно совпадал с 2-секундной перерисовкой. Эксперимент на настоящем SFU с реальным тоновым сигналом (раздел 8) показал:

| Сценарий | Без повторного `connect()` | С повторным `connect()` (production) |
|---|---|---|
| resume (ICE restart) | звук в обе стороны есть | комната `connected`, трек опубликован, **звука нет ни в одну сторону** |
| full reconnect | звук в обе стороны есть | **отключение `DUPLICATE_IDENTITY (2)`**, автоповтор этот код не обрабатывает |

Это объясняет одновременно жалобы «микрофон включён, но звука нет», «приходится переподключаться», «проблемы у разных браузеров и не у всех» (сбои зависят от сети конкретного участника) и то, почему локальные исправления микрофона не помогали.

Вторая независимая причина: браузер «глушит» захват микрофона (звонок, WhatsApp, Bluetooth, смена аудиомаршрута). SDK через 5 секунд ставит отправку на паузу (`replaceTrack(null)`) и возобновляет её только по событию `unmute`, которое WebKit после прерывания часто не присылает. Автоматический повторный захват в SDK работает только для UA с признаком mobile. iPadOS Safari, WKWebView на iPad и macOS Safari представляются как Mac, поэтому не восстанавливаются. Значок при этом показывает, что микрофон включён.

## 1. Карта архитектуры медиасвязи

```
OnlineClassPage
 ├─ useClassSession        опрос GET /online-classes/{id} каждые 2 с, POST connect -> токен
 ├─ PrejoinPanel           getUserMedia preview -> PrejoinChoice (намерение)
 └─ OnlineClassRoom
     └─ LiveKitRoom (components-react)   создаёт Room, connect(), audio/video=false
         ├─ ClassroomMediaGuard          ЕДИНСТВЕННЫЙ автоматический владелец камеры/микрофона
         │    intent -> setMicrophoneEnabled/setCameraEnabled (последовательно)
         │    health -> restartTrack (ended / browser-muted / upstream paused)
         │    stats  -> packet loss, замёрзшие счётчики байтов (только отчёт)
         ├─ useClassAudioFocus           setSubscribed() по room metadata mcAudioFocus
         ├─ ControlBar                   ручные mute/unmute, выбор устройства (пользователь)
         ├─ MicrophoneRecoveryControl    ручной restart/republish (ученик)
         ├─ RoomAudioRenderer/StartAudio воспроизведение, жест для автозапуска
         └─ CameraColumn                 отображение видео
Backend (liveclasses)
 ├─ OnlineClassService.connect   выдача токена (LiveKitMediaProvider, MediaGrant)
 ├─ OnlineClassAudioFocusService UpdateRoomMetadata (mcAudioFocus)
 ├─ LiveKitWebhookController/OnlineClassWebhookService  participant_joined/left, room_finished
 ├─ OnlineClassParticipant        интервалы присутствия
 └─ KolinClassDiagnostics*        категории инцидентов, хранение 7 дней
Отдельные Room: notebook-camera (PhoneCameraSession, NotebookCameraViewer), BoardLabPage.
```

Места вызовов (ветка исправлений):
- `getUserMedia`: `PrejoinPanel.tsx` (preview), `PostLessonHomeworkDialog.tsx:78`, `notebook-camera/PhoneCameraSession.ts:44`.
- `setMicrophoneEnabled` / `setCameraEnabled`: `ClassroomMediaGuard.tsx` (ensure), `MicrophoneRecoveryControl.tsx:34,37`, ControlBar (SDK), `useLiveKitRoom` при `SignalConnected` (только `false`).
- `restartTrack`: `ClassroomMediaGuard.tsx` (recover), `MicrophoneRecoveryControl.tsx:28`, SDK `LocalParticipant.handleTrackEnded`.
- `setSubscribed`: `useClassAudioFocus.ts`.
- `publishTrack` / `unpublishTrack`: `PhoneCameraSession.ts:91`, `MicrophoneRecoveryControl.tsx:33`.
- `connect` / `disconnect`: `LiveKitRoom` (components-react), `PhoneCameraSession.ts`, `NotebookCameraViewer.tsx`, `BoardLabPage.tsx`.

## 2. Подтверждённые дефекты (строки production `feea186`)

| # | Приоритет | Место | Дефект | Доказательство | Исправление |
|---|---|---|---|---|---|
| D1 | P0 | `OnlineClassRoom.tsx:1107,1121`; `useClassSession.ts:106`, `WAIT_POLL_MS = 2000` | Повторный `room.connect()` при каждой перерисовке, второй join во время переподключения | `liveKitRoomLifecycle.test.tsx` (настоящий LiveKitRoom); e2e `reconnect-connect-race.spec.mjs` на SFU | `a634167`: стабильные колбэки (`useStableHandler`), константа options |
| D2 | P0 | `useClassSession.ts:119`; `OnlineClassPage.tsx:80,84` раньше `:103` | Временная ошибка опроса 403/404/409 (деплой, прокси Railway, обновление сессии) переводит фазу в denied/unavailable, страница размонтирует активную комнату; 5xx ставит `failed` | `useClassSession.test.ts`, 4 новых кейса падали на старом коде | `a634167`: пока токен удерживается, ошибки опроса не меняют фазу |
| D3 | P0 | `PrejoinPanel.tsx:207-213` | Вход во время `checking` выключает камеру и микрофон | `PrejoinPanel.test.tsx` (падал на старом коде) | `0f3083c`: намерение сохраняется, поздний preview освобождается |
| D4 | P0 | SDK `LocalTrack.ts:442` (pause через 5 с mute), `:425-433` + `utils.ts:324` (`isMobile`) | После прерывания захвата микрофон «включён», но upstream на паузе; iPadOS/macOS Safari не восстанавливаются | разбор исходников SDK; `ClassroomMediaGuard.test.ts` | `ab120c0`: повторный захват при видимой странице |
| D5 | P0 | PR #396 `ClassroomMediaGuard.tsx:63-64` | `started = true` до завершения запуска: прерванная инициализация навсегда пропускает камеру/микрофон | тест «finishes starting devices...» | `ab120c0`: идемпотентный ensure по намерению |
| D6 | P1 | PR #396 `ClassroomMediaGuard.tsx:55` | snapshot записывает фактическое (ошибочное) состояние вместо намерения: временный сбой устройства выключал его после переподключения по новому токену | тесты intent | `ab120c0` |
| D7 | P1 | PR #396 Guard, `MicrophoneRecoveryControl` | Нет защиты от: зависшего запроса микрофона (камера ждёт вечно), устройства, открывшегося после размонтирования (горит индикатор), попыток захвата в фоне на iOS | тесты Guard | `ab120c0` |
| D8 | P1 | `KolinClassDiagnosticsService.java:70` | Производный `deleteByRecordedAtBefore` на каждый запрос: загрузка и поштучное удаление, конкурентные запросы получают `StaleStateException` / `ObjectOptimisticLockingFailureException`, транзакция с новым событием откатывается | совпадает с логами урока 3d19d51a | `6822ebd`: bulk JPQL DELETE раз в час по расписанию |
| D9 | P1 | `OnlineClassParticipant.java:155`, `OnlineClassService.java:604` | Повторная выдача токена перезаписывает `lastJoinedAt` открытого интервала, время теряется | `OnlineClassParticipantTest.repeatedTokenRequestsWhileConnectedKeepTheOpenSpan` | `6822ebd` |
| D10 | P2 | `OnlineClassWebhookService.java:170` | Выход считается по времени обработки webhook, а не события | код | `6822ebd` |
| D11 | P2 | PR #396 `OnlineClassPage.tsx` | Бюджет из 2 автоповторов на всю жизнь страницы | код | `6b426e0`: сброс после 60 с стабильного соединения |
| D12 | CI | `farhad-full-classroom.yml` | `backend-live-class-tests` не запускался (разово не скачался Maven 3.9.16), и это скрыло падение `LiveClassAuthorizationArchitectureTest` | локальный прогон | `c4892e8`: повторы прогрева wrapper |

Отдельно: `LiveClassAuthorizationArchitectureTest.everyCallerFacingServiceMethodChecksOwnership` падает уже на production `feea186` (список из 19 методов Kolin*, AudioFocus, Document). С медиа не связан, но его нужно разобрать: это архитектурная проверка авторизации.

## 3. Гипотезы, требующие воспроизведения

| Гипотеза | Почему вероятна | Как проверить |
|---|---|---|
| H1. «Включаю камеру, пропадает микрофон» (Windows, Avast/Chromium) | (a) USB-веб-камера со встроенным микрофоном переинициализирует аудиоустройство при запуске видео; (b) `Room.handleDeviceChange` -> `selectDefaultDevices` переключает активный микрофон на первый в списке, если активным был прежний первый (`Room.ts:2286-2291`); (c) D1, если включение камеры вызвало переподключение | на ПК ученика: `chrome://webrtc-internals` + диагностика `MEDIA_MIC_ENDED`/`SILENCED` из новой ветки; повторить с камерой без микрофона |
| H2. Safari 18 у преподавателя: эпизодическая потеря входящего звука | autoplay/`AudioContext` после смены вкладки; `StartAudio` есть, но требует жеста | категория `MEDIA_AUDIO_PLAYBACK_BLOCKED` и `MEDIA_AUDIO_NOT_RECEIVING` на реальном уроке |
| H3. Кратковременная утечка звука в тандеме после full reconnect и при входе нового участника | `autoSubscribe` по умолчанию `true`: SFU подписывает новые публикации до того, как `useClassAudioFocus` вызовет `setSubscribed(false)` | e2e с анализом сигнала в первые 500 мс после переподключения; решение: `autoSubscribe:false` + явная подписка |
| H4. Avast Secure Browser блокирует часть WebRTC (UDP, mDNS) | антивирусные браузеры часто режут ICE | `MEDIA_NETWORK`, TURN/TLS-логи SFU |
| H5. Переход в фон на Android WebView (Expo) останавливает захват | WebView не входит в список mobile-UA? (Android UA содержит `Mobile` только в телефонном режиме) | реальное устройство |

## 4. Независимая оценка PR #396

- **Верно:** переход на `isDesired ?? isSubscribed`. По `RemoteTrackPublication.ts:108` `isDesired` отражает последнее запрошенное состояние, а `isSubscribed` только готовый трек. Старый код при быстром переключении «вкл -> выкл» до прихода трека не отправлял отписку, и трек доходил (короткая утечка до `TrackSubscribed`). Циклов нет: после `setSubscribed(false)` событие `TrackUnsubscribed` даёт `desired === hear`.
- **Верно:** раздельный последовательный запуск камеры и микрофона, повторная синхронизация подписок после `Reconnected`, коды `DisconnectReason` в автоповторе (`0,3,9,14,15` соответствуют `UNKNOWN, SERVER_SHUTDOWN, SIGNAL_CLOSE, CONNECTION_TIMEOUT, MEDIA_FAILURE` в protocol), отказ от автоповтора при `1,2,4,5,10`.
- **Неверно или недостаточно:** D5, D6, D7, D11; восстановление только для `ended` не покрывало основной сценарий D4; самое главное, PR не затрагивал D1 и D2.
- **Новые автоповторы по токену** полезны, но без исправления D1 сами создавали повод для `DUPLICATE_IDENTITY`.

## 5. Оставаться ли на LiveKit

Да. Эксперимент показал, что «чистый» LiveKit на том же SFU переживает и resume, и full reconnect с восстановлением звука в обе стороны. Дефекты находятся в нашей интеграции. Переход на другой SFU (Daily, Jitsi, mediasoup) не устранил бы ни D1 (наша перерисовка), ни D4 (поведение WebKit), но стоил бы месяцев и нового набора проблем. Рекомендуется обновлять livekit-client осознанно, с прогоном e2e из раздела 8, и следить за issue про `connect()` в состоянии `Reconnecting`.

## 6. Рекомендуемая архитектура

1. **Медиасессия независима от UI урока.** Room создаётся один раз на токен; все колбэки и опции стабильны (сделано). Следующий шаг: создавать `Room` самим (`useState(() => new Room(opts))`) и передавать `room` в `LiveKitRoom`, чтобы библиотека не могла пересоздать его.
2. **Один владелец устройств** (`ClassroomMediaGuard`, по сути MediaSessionManager) с явным разделением: намерение / захват / публикация / транспорт (сделано). ControlBar и MicrophoneRecoveryControl только меняют намерение или запускают ручное действие.
3. **Подписки по принципу «запрещено, пока не разрешено»** для тандема: `autoSubscribe:false`, подписка вычисляется из metadata (H3). Делать только вместе с e2e на 3 браузерах, потому что ошибка здесь выключит звук всем.
4. **Присутствие по медиасессиям:** таблица `online_class_media_session(identity, joined_at, left_at)` по webhook с идемпотентностью по `event.id`; итог = объединение интервалов всех устройств. Сейчас (после D9) один открытый интервал на участника, второе устройство и запоздавший `participant_left` старой сессии всё ещё могут исказить время.
5. **Диагностика:** клиентский rate limit уже есть (20 с на категорию), серверная дедупликация 20 с; при массовом сбое добавить серверный лимит на участника (например, 30 событий в минуту).

## 7. Исправления и регрессионные тесты

| Коммит | Содержание | Тесты |
|---|---|---|
| `a634167` | D1, D2 | `liveKitRoomLifecycle.test.tsx`, `OnlineClassRoom.test.tsx` (LiveKit room lifecycle), `useClassSession.test.ts` (4 кейса) |
| `0f3083c` | D3 | `PrejoinPanel.test.tsx` |
| `ab120c0` | D4-D7, новые категории диагностики | `ClassroomMediaGuard.test.ts` (15 тестов) |
| `6822ebd` | D8-D10 | `KolinClassDiagnosticsServiceTest`, `OnlineClassParticipantTest` |
| `6b426e0` | D11 | существующие тесты страницы |
| `c4892e8` | эксперимент на SFU, CI | `e2e/reconnect-connect-race.spec.mjs` |

Каждый новый frontend-тест для D1, D2 и D3 был проверен на старом коде: он падает.

Новые категории диагностики: `MEDIA_MIC_SILENCED`, `MEDIA_CAMERA_SILENCED`, `MEDIA_MIC_NOT_SENDING` (счётчик отправленных байтов не растёт; Opus DTX отправляет пакеты и в тишине, поэтому молчание не считается сбоем), `MEDIA_AUDIO_NOT_RECEIVING`.

## 8. Результаты тестов (выполнено в этой сессии)

- Frontend: `tsc -b` без ошибок; vitest: 148 файлов, 1792 теста, все прошли; `npm run build` успешен.
- Backend: 568 тестов пакета `liveclasses` с Testcontainers PostgreSQL: 567 прошли, 1 падает и на production (см. раздел 2).
- Реальный SFU (livekit-server v1.13.11, Docker) + Chromium 1.63:
  - `audio-focus.spec.mjs` (тандем, объявления, возврат, повторный вход, проверка реального тонового сигнала): прошёл.
  - `reconnect-connect-race.spec.mjs`: результаты в таблице раздела 0.
- **Не выполнено здесь:** Firefox и WebKit в Playwright (браузеры не установлены в среде), реальный Safari, iPadOS, Android, сеть с потерями, 90-120 минут. Это обязательный этап до production (раздел 10).

## 9. Остающиеся риски

1. H1-H5 не воспроизведены на реальных устройствах.
2. Повторный захват после прерывания может не сработать, пока ОС держит микрофон (идёт звонок). Контроллер повторяет попытку не чаще раза в 30 с, а кнопка ручного восстановления остаётся. У преподавателя кнопки по-прежнему нет (сознательное решение, закреплённое тестом); стоит пересмотреть.
3. SDK при окончании трека сам перезапускает микрофон с `deviceId: 'default'`, то есть может сменить выбранный микрофон.
4. Кратковременная утечка звука в тандеме при входе и полном переподключении (H3).
5. Учёт присутствия для нескольких устройств одного участника (раздел 6, п. 4).
6. `LiveClassAuthorizationArchitectureTest` красный на production.

## 10. План развёртывания и отката

1. Ревью ветки, CI (включая `backend-live-class-tests` и новый e2e на SFU).
2. Staging на Railway с тем же LiveKit. Ручной прогон по чек-листу на реальных устройствах: Mac Safari (преподаватель), Windows Chrome/Edge/Avast, Linux Firefox, iPad (Safari и приложение), Android Chrome:
   - 3 участника, разные браузеры; 100 переключений тандема с проверкой на слух;
   - выключение Wi-Fi на 5, 15, 30 с; переход Wi-Fi -> мобильная сеть;
   - переход в WhatsApp/звонок и возврат; блокировка экрана iPad;
   - включение/выключение камеры при активном микрофоне; отказ в разрешении камеры;
   - деплой backend во время урока (проверка D2);
   - урок 90 минут с PDF и доской.
3. Production в окно без уроков. Первые дни смотреть в диагностике: `CONNECTION_LOST` с кодом 2, `MEDIA_MIC_SILENCED`/`RECOVERED`, `MEDIA_MIC_NOT_SENDING`, `MEDIA_AUDIO_NOT_RECEIVING`.
4. Откат: изменения только во frontend-бандле и в двух backend-методах без миграций БД. Откат = повторный деплой `feea186` (или revert коммитов по отдельности: D1/D2 независимы от остальных). Новые категории диагностики старый backend отклонит с 400, клиент это игнорирует.

## Почему прежние исправления не помогали

Они меняли код захвата микрофона и маршрутизации звука, то есть реагировали на симптом. Корневой механизм D1 запускался из несвязанного места (опрос статуса и inline-колбэки) и проявлялся только при сетевом сбое, поэтому зависел от сети конкретного участника и выглядел как «проблема некоторых браузеров». D4 проявлялся только после прерывания захвата и только на устройствах, которые SDK не считает мобильными. Ни один unit-тест с моками LiveKit не мог поймать ни то, ни другое: нужны тесты с настоящим `LiveKitRoom` и настоящим SFU, они теперь добавлены.
