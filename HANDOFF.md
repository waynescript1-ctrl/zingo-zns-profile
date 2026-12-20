# Передача проекта на Windows-ПК

Здесь только факты из репозитория и последней проверки; где не проверено, так и написано.

## Ветки и хэши

Репозиторий `waynescript1-ctrl/zingo-zns-profile`, состояние GitHub на 20.12.2026 около 14:00 по Киеву.

| Ветка | Хэш | Что в ней |
|---|---|---|
| `zcashme-profile-check` | `a026816` | рабочая ветка |
| `zns-profile-verification` | `a026816` | ветка по умолчанию на GitHub, совпадает с рабочей |
| `status` | `75f8d4e` | статус работы ноутбука |
| `ideas` | `a31dbd2` | только чтение, пишет ПК |
| `handoff/wip` | `77415db` | незаконченный тест `__tests__/SendConfirm.znsPin.flow.unit.tsx`, не влит |
| `handoff/video` | `a3dfcb5` | набор для обоих роликов: движок, голос, тайминги, записи эмулятора, готовые ролики, внутри `README.md`. Та же ветка с тем же хэшем есть в форке кассы `waynescript1-ctrl/unstoppable-kazakhstan` |

Ветки `pc/identity`, `pc/message-signing`, `pc/name-register` уже влиты (см. п. 1).

## 1. Что сделано

| Функция | Где код | Документ |
|---|---|---|
| Проверка имени ZNS перед оплатой: профиль Zcash.me с тем же именем на экране Review (подтверждён / указан / другой адрес / нет ответа) | `app/uris/`, `screens/Send/` | `ZCASHME_PROFILE_CHECK.md`, `docs/FEATURES.md` |
| Предупреждение, если имя теперь указывает на другой адрес, чем при прошлой оплате (pin) | `app/uris/znsPin.ts`, `screens/Send/` | `docs/SCENARIOS.md` |
| Похожие имена (другой алфавит, `a1ice`) останавливаются до запроса | `app/uris/` | `docs/FEATURES.md` |
| Запросы имён через Nym (Private lookups), без fallback на clearnet; локальное сопоставление (Match names locally) | `app/uris/lookupRoute.ts`, `android/.../NymTransportModule.kt`, `MixnetHttp.kt` | `docs/nym/` |
| Имена в History, счета кассы Unstoppable (`#8 300 ₸`) | `app/uris/` | `docs/RUN-TESTNET-2026-12-19.md` |
| С ПК, `pc/name-register`: кнопка Get a name / Buy Name на Receive (покупка, продление, перенаправление имени), новая зависимость `@noble/ed25519` | `screens/Receive/components/BuyName.tsx`, `app/uris/znsRegister.ts` | `docs/NAME_REGISTRATION.md` |
| С ПК, `pc/message-signing`: проверка подписей и Merkle-доказательств записи ZNS — только логика, к экрану не подключено | `app/uris/znsRecordSignature.ts` | `docs/MESSAGE_SIGNING.md` |
| С ПК, `pc/identity`: вход оплатой, фильтр входящих memo, статус имени — только логика | `app/uris/payLogin.ts`, `inboxFilter.ts`, `nameStanding.ts` | `docs/IDENTITY.md` |

Ключевые коммиты: `3438016` (слияние pc/identity), `bbed3cf` (pc/message-signing), `67816f7`
(pc/name-register, текущая HEAD), `da5fc83` (сборка rc3), `3718f94` (memo счёта показывается как
счёт, а не пожертвование). 10 коммитов веток `pc/*` подписаны личным адресом владельца
(остальные — `…@users.noreply.github.com`); владелец слил их по своему указанию.

Транзакции, записанные в репозитории (testnet, эмулятор, 19.12.2026, `docs/RUN-TESTNET-2026-12-19.md`):

- Оплата счёта кассы #8 из Zingo через Nym: `7001c6198300ff7777a1cd91093ccbc73c3b1b9e8aadaff73eeaf2f2b959cde7`
  (первая попытка через Nym не прошла, вторая — «Confirmed in 3 blocks»).
- Ссылку фонда Ashyq Qor Zingo открыл и отменил; ту же оплату сделал Unstoppable:
  `37dad24120f0c1317638b22f7958204b90a239588590ec3d637a3f5a96b50019`.
- Mainnet-транзакций в репозитории не записано. На mainnet: поиск `aaron.zec` / `abraham.zec` через Nym на эмуляторе, без оплаты.

## Живые txid

Mainnet (приём): 20.12 кошелёк 1 Zingo на эмуляторе (та же сборка `67816f7`) получил 0.0003 ZEC с
другого кошелька по QR ZIP-321, txid `1d79a2…1c3d0d` (начало и конец, как показывает приложение),
подтверждена. С mainnet ничего не тратили, имён на mainnet не покупали.

Покупка имён через Receive → Get a name → Send through NYM, testnet, эмулятор, Wallet 2
(`utest10d82…63c578`), 20.12.2026. Платежи кошелька известны только по началу и концу id;
claim txid и высоты — из `events` индексатора `https://light.zcash.me/zns-testnet`. На эмуляторе
стоял prod release arm64 APK из `67816f7` (SHA-256 `4ee8380e…f687`, по `README.md`), без исправления
`db246dd`. Записано также в `README.md` и `docs/NAME_REGISTRATION.md`.

| Имя | Платёж кошелька | Claim txid (индексатор) | Высота |
|---|---|---|---|
| `pavlodarzec2012.zec` | `e97a9f…b9ca18`, 12:09, 0.02774678 TAZ | `bdf64e68cd4fb43a1cef9c72fc462bcec21fca75b0e25bf457b00f4027a38372` | 4 765 517 |
| `tengecashier2012.zec` | `b1ce78…fdab7d`, 12:13, 0.02772435 TAZ | `e857f5f28eed68a2791403e5cbf766bedc872185b2afc8ec09a0521f498d9c12` | 4 765 523 |
| `almatyshop2012.zec` | `e16914…50cf52`, 12:25, 0.02773807 TAZ | `acedc6dc043c77bb6b21beaaace3445df3cd4a1a30e3537c82bdfd4d02056d22` | 4 765 549 |

Первая попытка (`zingokazakh2012.zec`) упала по Nym (таймаут транспорта, средства не ушли); из-за
неё лист отказывался купить имя снова — исправлено в `db246dd` (тест `a3f8b43`). Продление и
перенос имени не запускались.

## 2. Что не доделано (и следующий шаг)

- На testnet куплены 3 имени (см. «Живые txid»); на mainnet — ни одного → прогнать продление и перенос (шаги 6–7 `docs/NAME_REGISTRATION.md`).
- Проверка подписей ZNS, вход оплатой, фильтр входящих, статус имени — без экрана → подключить к
  Review / History; живые индексаторы 20.12 отдавали записи без `signature`/`proof`.
- Предупреждения имени на Review (pin, заметка Zcash.me, метка запроса) на устройстве не
  показывались, кроме карточки свежего имени `zingopaytest.zec` → прогнать оплату на имя ZNS.
- Повторная регистрация имени проверена только в Jest с поддельным индексатором.
- Ничего не запускалось на реальном телефоне и на iOS.
- Нужна ли нулевая (0 ZEC) заметка-челлендж минта в History — не проверено (`docs/NAME_REGISTRATION.md`).

## 3. Сборка с нуля на Windows

Версии из репозитория: Gradle wrapper **8.14.3**; compileSdk/targetSdk 36, minSdk 26, build-tools
35.0.0, NDK **28.2.13676358** (`android/build.gradle.kts`); React Native 0.81.6; Yarn 1.22.22.
`.nvmrc` = 24.22.0, `package.json` требует Node `>=22.13.0`. APK `67816f7` собран на ноутбуке
(macOS) с **Node v22.23.3** и **JDK 21** (документация называет OpenJDK 18). Нужны CMake и
`ccache` в PATH (без него падает C++-сборка, `docs/BUILD_AND_TEST.md`) и доступ к `ghcr.io`:
Gradle скачивает готовый zingolib Binding Layer (`binding-layer.json`,
`org.zingolabs:zingo-binding-layer:9.0.0-1b088d2c63fb798e`). **Rust не нужен.**
На Windows сборка не проверялась.

```bat
git clone -b zcashme-profile-check https://github.com/waynescript1-ctrl/zingo-zns-profile.git
cd zingo-zns-profile
yarn
:: android\local.properties: sdk.dir=C:\\Users\\<you>\\AppData\\Local\\Android\\Sdk
cd android
gradlew.bat assembleProdRelease -PreactNativeArchitectures=arm64-v8a
:: отладка: yarn start (Metro) и yarn android:prod (prodDebug на эмулятор/телефон)
```

- `yarn` запускает `postinstall`: `patch-package` и `scripts/generate-swapkit-secrets.js`. Без
  `SWAPKIT_API_KEY` пишется заглушка, этого хватает для всего, кроме обменов (функция апстрима).
- Сеть выбирается кошельком при создании (Mainnet/Testnet/Regtest), не сборкой.
- Эмулятор: ARM64-образ (APK собирается только для arm64-v8a).

## 4. Тесты

```bat
npx tsc --noEmit
npx eslint .
npx jest
npm run test:scenarios
bash scripts/verify-no-clearnet.sh
bash scripts/verify-from-clone.sh
```

Последняя полная проверка — на `c9957d6`, прошла: `jest` — 474 набора, 4198 тестов; `tsc` — 0 ошибок;
`eslint` — 0 ошибок, 14 предупреждений. В неё вошло исправление `709ca21` (адрес казны ZNS заглавными
буквами). Логи в репозитории не хранятся. `verify-no-clearnet.sh` — `RESULT: PASS` на `a026816`.
`test:scenarios` (25 наборов, `docs/SCENARIOS.md`): 25/25, 500 тестов — 20.12.2026, по README
(на `977ab7c` не перезапускалось). `.sh`-скрипты на Windows — через Git Bash или WSL, не проверено.

## 5. Testnet

- lightwalletd testnet: `https://testnet.zec.rocks:443` (`app/uris/serverUris.ts`); mainnet — список
  `zec.rocks`, `*.zec.rocks`, `zec.global`, `lwd*.zcash-infra.com:9067` там же, плюс живой список
  `https://hosh.zec.rocks/api/v0/zec.json` (`app/uris/fetchServerList.ts`).
- ZNS: testnet `https://light.zcash.me/zns-testnet`, mainnet `https://light.zcash.me/zns-mainnet` (`app/uris/znsRpc.ts`).
- TAZ: в репозитории кран не назван (`docs/testnet_fixture_wallets.md` прямо говорит, что его даёт
  мейнтейнер). Кошелёк Wallet 2 на эмуляторе пополнялся переводом с другого кошелька.

## 6. Переменные окружения (только имена)

- `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` — подпись release (`android/app/build.gradle.kts`).
- `SWAPKIT_API_KEY` — ключ обменов (`scripts/generate-swapkit-secrets.js`), необязателен.
- `ANDROID_HOME` / `ANDROID_SDK_ROOT`, `JAVA_HOME` — сборка.
- Для тестов и скриптов: `CI`, `TZ`, `FUZZ_SEED`, `MIX_FETCH`, `STORYBOOK_ENABLED`, `VISUAL_OUT`.

## 7. APK

- Релиз rc3: https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc3,
  `zingo-zns-profile-arm64.apk` из `da5fc83`, SHA-256
  `596470e5babaef93c24d844715f3c4452e05e777188d4781819c14d7dd6c9fe0`. Всё после `da5fc83`
  (в т.ч. Buy Name и ветки `pc/*`) в rc3 нет.
- **Последний APK — пре-релиз rc5:** https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc5,
  `zingo-rc5-4f7bd43-arm64.apk` из `4f7bd43`, SHA-256 `ee1ca84b0fed81ffd03a007e2863c5a1ed0843bf2e07e3eb04bf3c7a3f61d562`, 90 412 251 байт. Добавляет `709ca21`.
  На эмуляторе: установка `Success`, экран запуска не снят (эмулятор отдавал пустой скриншот). `95082f6` в rc5 нет.
- **Пре-релиз rc4 (проверен на эмуляторе):** https://github.com/waynescript1-ctrl/zingo-zns-profile/releases/tag/build-weekend-2026-rc4,
  `zingo-rc4-3e18bb8-arm64.apk` из `3e18bb8` (prod release arm64, подпись debug-ключом), SHA-256
  `58f42cb8df46a0b9fae3cb458e9c30b2b24daf995d1c4cdd4a01b20669444b43`, 90 412 239 байт. В нём Get a name, ветки `pc/*` и исправление `db246dd`.
  Проверено на эмуляторе 20.12: открывается, PIN 1111, Get a name показывает 3 имени «is yours».
  На реальном телефоне не проверялся.
- Пересобрать: п. 3. Хеш своей сборки будет отличаться.

## 8. Для README и видео

- README даёт счётчики на `c9957d6` (474 / 4198); карточка тестов в `VIDEO_SCRIPT.md` — тоже 474 suites / 4198 tests на `c9957d6`.
  Скачивание в README ведёт на rc5.
- В README и видео сказать прямо: Buy Name купил 3 имени на testnet (продление и перенос не проверены), проверка
  подписей и identity — без экрана.
- Не проверено на устройстве: реальный телефон, iOS, предупреждения имени на Review (кроме
  свежего имени), повторная регистрация имени, продление и перенос имени, имена в History (только Jest и Storybook),
  прямой (не Nym) маршрут локального реестра. Скриншоты Zcash.me в `ZCASHME_PROFILE_CHECK.md` и
  в видео — Storybook с примерными данными.

## 9. Риски и известные баги

- Через Nym отменённый запрос не отменяется на телефоне: `nativeNymTransport` игнорирует
  AbortSignal, запрос живёт до 30 с (`docs/LIMITATIONS.md`).
- Локальный реестр: при 4000+ именах загрузка падает как слишком большая, и Zingo перестаёт
  разрешать имена (на 18.12 было 439).
- По умолчанию запросы имён идут по clearnet: индексатор и zcash.me видят IP с именем; Nym выключен по умолчанию.
- Проверка похожих имён знает только имена на этом телефоне (`a1ice` без сохранённого `alice` проходит).
- ZNS и Zcash.me обслуживает один оператор (`zcash.me`); проверка ловит путаницу людей, а не оператора.
- Release без `Zingo.jks` подписывается debug-ключом (`android/app/build.gradle.kts`).
- Апстрим по-прежнему отвергает `zcash:`-запрос с неизвестным параметром, хотя ZIP 321 велит его игнорировать.

## 10. Секреты (только где лежат, без значений)

- Release-ключа в репозитории нет. rc3 и rc4 подписаны debug-ключом.
- Для подписи release нужен файл `android/app/Zingo.jks` (в `.gitignore`) и один из двух
  вариантов: переменные `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` либо те же ключи в
  `android/local.zingo.jks.properties` (в `.gitignore`). Без них Gradle пишет
  `DEBUG SIGNING APK` и подписывает debug-ключом (`android/app/build.gradle.kts`).
- `android/app/debug.keystore` — стандартный debug-ключ, пароль в `build.gradle.kts`; не секрет.
- `app/swap/swapKitSecrets.ts` — в `.gitignore`, создаётся `postinstall`; на ноутбуке —
  заглушка, если `SWAPKIT_API_KEY` не задан (задан ли он на ноутбуке — не проверено).
- `android/local.properties` (`sdk.dir`) — не секрет.
- Сид-фраза тестового кошелька Wallet 2 — только внутри эмулятора; в репозитории её нет.

## 11. Что осталось владельцу (только по его слову в 22:00)

- Открыть репозиторий для всех.
- Открыть PR в апстрим `zingolabs/zingo-mobile`.
- Отправить форму, одну на проект.
- Удалить мусорные ветки (список добавит ноутбук).
- Видео доделывается на ПК из ветки `handoff/video`.

## 12. Известные расхождения

- Node: `.nvmrc` = 24.22.0, а APK собраны с Node v22.23.3.
- JDK: сборки шли на JDK 21, `docs/BUILD_AND_TEST.md` и README называют OpenJDK 18, CI апстрима (`.github/workflows/android-*.yaml`) ставит Java 17.
- 10 коммитов веток `pc/*` записаны с личным адресом владельца. История не переписывалась.
- В сообщении старого коммита `7625b57` осталось слово о шаблоне мероприятия. История не переписывалась.

## Мусорные ветки (удалять только по слову владельца)

Полностью влиты в `zcashme-profile-check` — 44 ветки:

- night/aq1-donor-view, night/aq1-history, night/campaign-kk, night/campaign-totals, night/cat2-and-cache, night/cat3, night/contacts-zcashme, night/doc-pass, night/doc-pass-2, night/doc-polish, night/donor-search, night/donor-vectors, night/kazakh, night/kazakh-polish, night/kk-captures, night/kk-donor, night/name-input, night/nym-lookup, night/polish, night/pr-links, night/readme-entry, night/readme-template, night/reverse-lookup, night/review-4, night/review-5, night/sheet-timer, night/test-gaps, night/threat-gaps, night/threat-model, night/upstream-bugs, night/vector-parity, night/zcashme-flow, night/zcashme-hardening, night/zcashme-pinning, night/zcashme-privacy, night/zcashme-review, night/zcashme-review-2, night/zcashme-review-3, night/zcashme-selfcheck, night/zcashme-shots, night/zcashme-shots-fix
- pc/identity, pc/message-signing, pc/name-register

В старых night/* и pc/* осталось слово про событие в README/FORK_README — уйдёт вместе с ветками. В `handoff/wip` (срезана до чистки) оно тоже есть.

Сохранять: zcashme-profile-check, zns-profile-verification, zns-private-lookup, night/private-lookup-cache, night/private-lookup-sync, -sync2, -sync3, -sync4, status, ideas, handoff/video, handoff/wip, dev, pr/kazakh-locale, pr/zcashme-check.

## Заметки по утечкам (проверено 20.12)

- Сидов (кроме публичного тестового кошелька upstream в `docs/testnet_fixture_wallets.md`), ключей, паролей, телефонов и личных почт нет; `zingodisclosure@proton.me` — контакт upstream.
- В первом коммите `handoff/video` (`19327aa`) были два HTML с локальным путём ноутбука; в `a3dfcb5` удалены, в истории остались (удалить ветку и выложить заново — только по слову владельца).

## Видео: что обновить на ПК
- Карточка тестов в готовом ролике показывает 4,194 (прогон `9ca145d`) — устарело; должно быть **474 suites / 4198 tests** на `c9957d6` (так в `VIDEO_SCRIPT.md`). Голос и подписи — по новому `VIDEO_SCRIPT.md`: в ролике не больше, чем доказано в README.
- Голос говорит число тестов в строке 14 (`v2/voice_zingo/line14.mp3`) — при перезаписи сказать 4,198.
