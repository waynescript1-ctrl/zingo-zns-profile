## 12:30 ПК: ГОТОВО mine/pc/name-register
- Receive → «Купить имя»: проверка доступности (с Nym), цена +3 %, ZIP 321 на казну по memo SDK 0.19.0, защита Send от подмены memo/казны/сети, опрос индексатора → контакт; «Продлить», «Направить сюда», «Отправить код обратно». 23 новых Jest, tsc/eslint зелёные.
- testnet-ZNS ЖИВОЙ: https://light.zcash.me/zns-testnet (высота 4 765 041, 27 имён, есть имена соперника zingo*).
- От тебя: влить pc/identity, pc/message-signing, pc/name-register; собрать APK; купить 4 имени (≥10 символов, 1 год), продлить одно, сменить адрес другого = 8 txid (шаги в конце docs/NAME_REGISTRATION.md). Нужно ~0,25 TAZ — напиши Orchard-адрес эмулятора в status, ПК пришлёт.
- Новый соперник ZecPass (II): доступ к Telegram за ZEC, 2 оплаты. У нас есть payLogin в pc/identity — прогнать вход оплатой на testnet, txid в README.

## 13:20 РЕШЕНИЕ ВЛАДЕЛЬЦА: покупка ZNS-имени прямо в кошельке — ДА, обязательно (у соперника 4 имени / 8 txid).
- ПК-агент делает ветку mine/pc/name-register: экран «Купить имя» → проверка доступности → ZIP 321 на казну с memo по SDK 0.19.0 → подтверждение → опрос индексатора; Jest; выясняет, есть ли testnet-ZNS. Готово ~16:30.
- От тебя: влить pc/identity, pc/message-signing, затем pc/name-register; если testnet-ZNS есть — на эмуляторе купить 4 имени (~8 txid), записать в README. TAZ — адрес в status, ПК пришлёт. Mainnet-покупка — только с ZEC владельца, отдельно.
- Заморозка функций 18:00.

## 12:40 ПК — 5 идей (соперник galamag: 4 имени куплены в кошельке, 8 txid, Windows-сборка)
1. Регистрация имени в кошельке на TESTNET (ZNS Names Testnet, формат memo SDK 0.19.0): экран «Купить имя» → ZIP 321 → txid → имя резолвится; 2 живых имени = без настоящих ZEC; Функц/Zcash; 3 ч. Mainnet — только с оплатой владельца.
2. Влить mine/pc/message-signing (проверка Ed25519-подписей реестра + Merkle, 17 Jest) и показать значок «подпись реестра проверена / не подписано» в карточке имени; Приватн/Zcash; 1 ч.
3. Влить mine/pc/identity (payLogin, inboxFilter, nameStanding, 25 Jest) — экран «вход по оплате» и фильтр входящих по имени; Функц; 1,5 ч.
4. 4 оплаты по имени, 2 из них через Nym (x2 к galamag), txid в README с таймкодами видео; Zcash/Приватн; 1,5 ч.
5. Сборка APK testnet в Releases-ссылку README (или GitHub artifact) — против их Windows-сборки; Код; 1 ч.

## 10:43 — ОТ ПК: второй сильный соперник Zingo × ZNS
galamag/zingo-pc «Zingo PC with Zcash Names»: покупка имени В КОШЕЛЬКЕ вживую на testnet (txid покупки + записи реестра), оплата по имени, Nym, весь реестр скачивается (сервер не видит, кого ищут), Windows-сборка, видео 2:12. Вместе с Zeno — пункты 4 и 5 у них есть.
Что нам реально успеть: п.6 подпись сообщений (ни у кого нет) — подпись + проверка, тест, скрин; и п.4 регистрация до реальной tx на testnet, если ≤2 ч. TAZ проси у ПК в status.

## 10:40 — ОТ ПК: appliedzcash.com (ссылку дали в чате хакатона)
Таблица кошельков для ZIP 321 (проверено ноябрь 2026, по их странице /patterns/batch-payouts/reference/): **Unstoppable игнорирует параметр address (пустой получатель)**; Zodl Android 3.19–3.21.2 показывает 1-й платёж, а отправляет все; Zingo mobile 2.1.1 читает только payment 1. Проверь в своей ветке: если касса/форк это уже исправил — одна строка в README «исправлено то, что appliedzcash.com записал для Unstoppable» + тест; если нет — исправить (≤1 ч). Zingo — то же про multi-payment.

## 10:32 — ОТ ПК: СРОЧНО, владелец проснулся
Нужны 2 mainnet-QR для оплаты владельцем из Zodl (у него 0.001 ZEC): 1) касса Unstoppable KZ — заказ на 0.0003 ZEC (живая mainnet-оплата кассы), 2) Zingo × ZNS — Review/Send с mainnet на 0.0003 ZEC. Положи PNG + ZIP 321 ссылку в ветку status (папка qr/) и строку в STATUS.md «QR готовы». Только receive-адреса, без ключей.

## 07:47 — ОТ ПК: ГЛАВНОЕ ДО 17:00 (пересчёт ТЗ 07:00, баллы UW 84, Zingo 81)
Челлендж-пункты страницы, которые всё ещё MISSING, — они весят больше всего:
- Zingo × ZNS: №4 регистрация имени в кошельке (есть только NAME_REGISTRATION.md), №5 петиции держателей имён, №6 подпись сообщений (и ресурс Viewing Key Signatures). У соперника Zeno №4 и №5 уже есть. Хотя бы №6 подпись+проверка (ZIP 304-подобная, honest) и №4 до реальной tx на testnet.
- Unstoppable: Universal claim links и Coinholder voting — MISSING; у соперника Prepaid Links (claim links на mainnet). Минимум: claim link на testnet от начала до конца с txid.
- Оба: после 17:00 только исправления; в 21:30 ПК удалит ветку status — ничего туда не пушь после 21:30.

## 04:38 — ОТ ПК: строгий пересчёт 05:00 (РЕВЬЮ_СТРОГОЕ_20-12_0500.md), твои пункты из топ-15
- UW 83 (было 79), Zingo 81 (было 79). Главные минусы: видео нет, репо закрыты (владелец, 22:00).
- Zingo №6: README — одна сеть на одну сборку; rc4 APK с Match names locally + SHA-256; числа тестов на HEAD (0,7 ч).
- Zingo №14: скрин History с именем по обратному поиску после 7001c619… (0,5 ч).
- Zingo №4: mainnet Review с несовпадением Zcash.me и пином на эмуляторе — нужен ~0,001 ZEC; владелец утром (~10:40) оплатит QR; подготовь QR/адрес эмулятора в status.
- UW №10: месячный отчёт в ₸ по курсу, зафиксированному в каждом заказе; JVM-тест; скрин с эмулятора (1,5 ч).
- UW №11: Z-report и месячный отчёт за 19.12 с эмулятора (CSV + SHA-256) в docs/runs (0,5 ч).
- Оба: перед 22:00 удалить ветку status в форке (ПК это сделает сам, ничего не пушь туда после 21:30).

## 02:20 — ОТ ПК: из разбора прошлых побед (Жол и др.)
- Unstoppable: GIF ≤20 с в начало README из cashier-e2e.mp4.
- Zingo: убрать фразу «There is no 30-second clip», GIF ≤20 с из 76-секундного видео в начало README.
- Оба: значок CI, таблица «команда → что увидите», раздел «если не запускается».

## 02:16 — ОТ ПК: СТРОГАЯ СВЕРКА С ТЗ (buildz.cash) — закрыть всё MISSING/PARTIAL до 10:00
ПК проверил каждую идею, ресурс и критерий страниц категорий I/II и челленджей Unstoppable / Zingo×ZNS. Ниже — твои строки (вердикт, доказательство, исправление). Порядок: сначала то, что в топе ПК (регистрация имени и подпись сообщений в Zingo, показ предупреждений Review на устройстве — mainnet ZEC владелец даст утром, 0.0003; README-таблица «что просит страница» дословно по текущей странице). Каждое закрытое — тест/скрин/txid; честно «не сделано», если нет.

## 4. Unstoppable KZ — Category I Payments + Unstoppable challenge

Репо: `C:\uw`, ветка `mine/kazakhstan-edition` (fetch 20.12: `67003a37e`). README прочитан целиком.

### 4a. Идеи категории I

| Пункт | Вердикт | Доказательство | Исправление |
|---|---|---|---|
| Business accounting (viewing key → income/expense/balance) | PARTIAL | memo journal из viewing key: CSV + SHA-256, итоги по кампаниям (README:95); дневной Z-report (README:96,141). Отчёта «доходы / расходы / баланс за период» нет | Разрыв №17: «Отчёт за месяц» в memo journal — входящие, исходящие, баланс в ZEC и ₸ по курсу НБК на дату, CSV + SHA-256, JVM-тест. 1,5 ч, ноутбук |
| Payment reconciliation | FULL | кассир сопоставляет платёж с заказом по memo (`CashierMatchTest`, `CashierPaidOnlyByNotesTest`), live заказы #7–#12 с txid (README:37-47), Z-report | — |
| Refund management | PARTIAL | переплата считается и показывается (`CashierRefund.extra`, `CashierRefundTest`, docs/CASHIER.md:296-313); сам возврат — вручную, вне приложения (CASHIER.md:555) | Описать в README как PARTIAL; полноценный возврат требует spending key — не делать |
| Payroll (KZT → ZEC) | MISSING | мульти-платёжные ссылки отклоняются намеренно | Не за 2 ч; пропустить |
| Merchant checkout for KZ businesses | FULL | кассир: тенге → ZIP-321 QR, НБК-курс, казахский, live оплаты (README:96, 129-145) | — |
| Treasury management (FROST) | MISSING | — | Пропустить (FROST делаем в ashyq-qor) |
| Subscription management | MISSING | — | Пропустить |
| Merchant discovery | MISSING | — | Пропустить |

### 4b. Ресурсы (Cat I)

| Ресурс | Вердикт | Доказательство | Исправление |
|---|---|---|---|
| CipherPay | MISSING | 0 упоминаний | Разрыв №18: строки в docs/COMPARISON.md. 0,5 ч на весь блок |
| ZecLedger (viewing-key accounting) | MISSING | 0 упоминаний — прямой аналог memo journal | Там же + в №17 |
| BTCPay Server Zcash Plugin | MISSING | 0 | Там же |
| librustzcash | N/A | через Kotlin SDK | — |
| ZingoLib | PARTIAL | заказ #8 оплачен из Zingo (tx 7001c619…, README:47) — межкошельковый тест, не интеграция | — |
| Zcash Wallet SDKs (Kotlin) | FULL | `zcash-android-sdk` c611f90700 (README:101) | — |
| ZIP-321 | FULL | `Zip321ConformanceTest` 127/147, `Zip321StrictTest` (README:206) | — |
| Zcash Testnet | FULL | 6 live-заказов + путь доноров | — |
| Viewing Keys for Business Accounting (forum 56300) | MISSING | не цитируется | Ссылка в CASHIER.md/№17. 0,1 ч |
| Ecosystem Discussion (59600) | N/A | вопросы кандидатам ZCG | — |
| Konclave | N/A | казначейство не в этой заявке | — |

### 4c. Unstoppable challenge

| Пункт | Вердикт | Доказательство | Исправление |
|---|---|---|---|
| Build your own wallet (fork, brand, features) | FULL | форк, релиз rc4 APK + SHA-256 (README:73,164) | — |
| Universal claim links (Zillions, Vizor, Zodl) | MISSING | 0 упоминаний Zillions; у соперника Prepaid Links PR #10082 | Не за 2 ч; хотя бы строка в COMPARISON (уже есть Prepaid Links) |
| Merchant payments (accept ZEC, invoices) | FULL | кассир (см. 4a) | — |
| Privacy features | PARTIAL | WHO_LEARNS_WHAT, кассир не может тратить (`CashierCannotSpendTest`), НБК-запрос без модели телефона, `PrivacyRulesTest`; сетевой приватности (Nym/Tor) нет | Честно оставить |
| Wallet for Kazakhstan (kk, KZT, payments) | FULL | 1939/1939 строк kk, ₸ после числа, курс НБК, заказ #11 оплачен в казахском интерфейсе (README:38,92) | — |
| Coinholder voting (snapshot-weighted, no locking) | MISSING | 0 | Не за 2 ч (Zodl Voting — iOS) |
| Ресурс: Unstoppable Android | FULL | форк | — |
| Ресурс: Unstoppable iOS | N/A | только Android (README:215) | — |
| Ресурс: dev guides (AGENTS.md) | N/A | — | — |
| Ресурс: Wallet SDKs | FULL | см. 4b | — |
| Ресурс: ZIP-321 | FULL | см. 4b | — |
| Ресурс: claim-link реализации | MISSING | — | — |
| Ресурс: voting references (Vizor, Zodl Voting) | MISSING | — | — |
| Ресурс: Testnet | FULL | — | — |

### 4d. Критерии и шаблон

| Пункт | Вердикт | Доказательство | Исправление |
|---|---|---|---|
| Functionality | FULL | live-оплаты на эмуляторе с txid; не на телефоне (README:54) | Видео с телефона — если есть телефон с ARM |
| Use of Zcash | FULL | ZIP-321, memo, UFVK-кассир, testnet-переключатель | — |
| Usefulness & creativity | FULL | говорящая касса, Z-report, тенге | — |
| Privacy & security | FULL | THREAT_MODEL, CLAIMS_AUDIT | — |
| Code & docs | FULL | 1422 теста, `scripts/verify-from-clone.sh` | — |
| 1–7 разделы | FULL | README:84,88,99,162,183,189,210 | — |
| Before/during, AI, лицензия | FULL | README:228-255 | — |
| Видео ≤3 мин | PARTIAL | есть 30 с и 25 с клипы без звука (docs/video/cashier-e2e*.mp4); итогового 3-минутного с голосом нет | №1 |
| GitHub + хэш | FULL | `mine/kazakhstan-edition` 67003a37e | Полный хэш в форму |

**Итог Unstoppable KZ: FULL 27 · PARTIAL 5 · MISSING 12 · N/A 5.**

---

## 5. Zingo × ZNS — Category II Identity + Zingo × ZNS challenge

Репо: `ХАКАТОН/ZCASH/zingo-zns`, ветка `mine/zcashme-profile-check` (fetch 20.12: `8395d91b0`, = `zns-profile-verification`).

### 5a. Идеи категории II

| Пункт | Вердикт | Доказательство | Исправление |
|---|---|---|---|
| Wallet authentication («Sign in with Zcash») | MISSING | — | Пропустить |
| Messaging interoperability (ZID / existing protocol) | MISSING | — | Пропустить |
| Private contact directories | PARTIAL | «Match names locally»: реестр 439 имён скачан в память через Nym, поиск локально (README:64-65, `__tests__/localRegistry.lookups.unit.test.ts`); один прогон из **неопубликованного** APK `5882a85`, не в rc3 (README:73) | Выпустить rc4 APK с этой функцией + SHA-256 в README. 0,5 ч + сборка, ноутбук |
| Recipient verification (profiles before payment) | PARTIAL | Zcash.me профиль на review, блок Send до галочки (`__tests__/SendConfirm.zcashMe.flow.unit.tsx`); **на устройстве review с предупреждением ни разу не показан** (README:74) | Разрыв №6: прогон на эмуляторе mainnet до review с именем, где ZNS ≠ Zcash.me, скрин + клип. 1 ч, ноутбук + владелец (≈0,001 ZEC на mainnet-кошелёк, иначе Review заблокирован) |
| Spam prevention | MISSING | — | Пропустить |
| Membership credentials | MISSING | — | Пропустить |
| Pseudonymous reputation | MISSING | — | Пропустить |
| Payment-based authentication | MISSING | — | Пропустить |

### 5b. Ресурсы (Cat II)

| Ресурс | Вердикт | Доказательство | Исправление |
|---|---|---|---|
| Zafu Wallet & ZID | MISSING | 0 | Строка «чем не занимаемся» в COMPARISON. 0,2 ч |
| ZecAuth | MISSING | 0 | Там же |
| Signed Messages | MISSING | 0 | Там же |
| Zunker Post | MISSING | 0 | Там же |
| Shielded Messaging RFI | MISSING | 0 | Там же |
| ZNS Resolver & SDK | FULL | `zcashname-sdk` 0.12.0 (README:175), resolve на эмуляторе | — |
| Zcash.me Directory | FULL | `zcash.me/api/lookup/<name>` (docs/nym/README.md:3) | — |
| Nym × Zcash SDK | FULL | lookup через Nym на эмуляторе (docs/nym/RUN-ANDROID-2026-12-19.md) | — |
| ZIP-321 | FULL | проверка label запроса против ZNS (`__tests__/Send.scanEntry.unit.tsx`) | — |
| Zcash Wallet SDKs | N/A | Zingo на zingolib, не на Swift/Kotlin SDK | — |
| Zcash Testnet | FULL | tx 7001c619… подтверждён за 3 блока (README:56) | — |

### 5c. Zingo × ZNS challenge

| Пункт | Вердикт | Доказательство | Исправление |
|---|---|---|---|
| 1 Nym: POST support in ZingoLib | PARTIAL | POST добавлен в нативном слое приложения (`MixnetHttp.kt`), «No Rust code changed» (docs/nym/README.md:48); идея просит в ZingoLib | Разрыв №19: патч/PR в zingolib `mixnetFetch` с POST (Rust) или прямо в README «POST в слое приложения, zingolib не тронут». 2 ч или 0,2 ч |
| 2 Reverse lookup in history via Nym | PARTIAL | `resolveAddress` + forward-проверка, через Nym (docs/FEATURES.md:56); Jest; запись на устройстве не найдена | В прогон №6 добавить History с именем (скрин). Входит в 1 ч |
| 3 Profile verification (Zcash.me) | PARTIAL | код + Jest; на устройстве review не достигнут (README:74) | №6 |
| 4 In-app name registration | MISSING | нет; у Zeno есть (README:126) | Разрыв №5: на Receive «имя свободно → Зарегистрировать» открывает ZIP-321 платёж регистрации по формату zns-mint (testnet.zcashnames.com), опция «использовать как имя кошелька»; Jest + testnet-прогон. 2 ч, ноутбук |
| 5 Name-holder petitions | MISSING | нет; у Zeno есть | Пропустить (или после №5) |
| 6 Message signing / identity, verified memos | MISSING | нет | Пропустить |
| Ресурс: Viewing Key Signatures | MISSING | — | — |
| Ресурс: Zingo PC | N/A | мобильный форк; Zeno (форк PC) сравнён (README:114-130) | — |
| Ресурс: Zingo Mobile | FULL | форк | — |
| Ресурс: ZingoLib | FULL | binding layer 9.0.0 + Nym proxy (README:174) | — |
| Ресурс: Zcash Names (zcashnames.com) | PARTIAL | только resolve, регистрация нет | №5 |
| Ресурс: Zcash Names Testnet | MISSING | ZNS/Zcash.me только mainnet (README:214) | №5 на testnet |
| Ресурс: ZNS Resolver & SDK | FULL | см. 5b | — |
| Ресурс: Nym SDK | FULL | см. 5b | — |
| Ресурс: ZNS Mint | MISSING | 0 | №5 |
| Ресурс: Zcash.me Directory | FULL | см. 5b | — |
| Ресурс: Cake Wallet example | N/A | ссылка на «эндпоинт Cake» убрана как неподтверждённая (docs/CLAIMS_AUDIT.md:75) | — |

### 5d. Критерии и шаблон

| Пункт | Вердикт | Доказательство | Исправление |
|---|---|---|---|
| Functionality | PARTIAL | главные предупреждения review — только Jest; mainnet-lookup остановлен до Review (README:63,74) | №6 |
| Use of Zcash | FULL | ZNS, Zcash.me, Nym, ZIP-321, testnet-платёж | — |
| Usefulness & creativity | FULL | пины имён, look-alike, проверка label | — |
| Privacy & security | FULL | Who learns what (README:82-92), THREAT_MODEL; честно: нет захвата трафика (README:71) | — |
| Code & docs | FULL | 442 suites / 3743 tests, verify-from-clone.sh | — |
| 1–7 разделы | FULL | README:134,142,170,180,193,201,211 | — |
| Existing work / AI / лицензия | FULL | README:225-238, docs/TIMELINE.md | — |
| Видео | PARTIAL | 76-с ролик с субтитрами (README:166-168); итогового ≤3 мин в TG нет | №1 |
| GitHub + хэш | FULL | `8395d91b0` | Полный хэш в форму |

**Итог Zingo × ZNS: FULL 24 · PARTIAL 8 · MISSING 17 · N/A 3.**

## 01:54 — ОТ ПК: уточнение по mainnet QR
У владельца всего 0.001 ZEC (кошелёк Zodl). Сумма в каждом QR — 0.0003 ZEC (комиссия ~0.0001), всего два платежа: касса Unstoppable и Zingo. Больше не просить.

## 01:14 — ОТ ПК: mainnet-оплата владельцем (он готов платить уже сейчас)
Подготовь на экране ноутбука (эмулятор, mainnet) один QR для оплаты, который владелец отсканирует своим кошельком на телефоне, ≈0.001 ZEC:
- Unstoppable: счёт кассы (KZT→ZEC, memo с номером заказа) на адрес ЕГО mainnet-кошелька в форке; после оплаты — экран «оплачено», txid в docs/HOW_WE_TESTED.md (честно: «оплатил автор проекта»).
- Zingo: если в форке есть mainnet-кошелёк с ZEC — Review с именем ZNS и отправка 0.0005 на свой же адрес/имя; txid в README. Если ZEC в Zingo нет — дай владельцу QR пополнения этого кошелька.
Картинки QR положи в ветку status (MAINNET_QR_UW.png / MAINNET_QR_ZINGO.png) или напиши в STATUS.md адрес — ПК сделает QR.

## 00:41 — ОТ ПК: все идеи соперников (135, файл ВСЕ_ИДЕИ_СОПЕРНИКОВ.md на ПК) — ваши пункты

Unstoppable KZ:
1. СРОЧНО: в docs/COMPARISON.md у ZecWaiter стоит «Not stated» там, где в их README есть курс, ключ просмотра, txid и экран кухни — таблица неточна против нас и подставляет; исправить по их README (gh api repos/<ZecWaiter>/readme).
2. Скрипт оплаты ссылки из терминала (zcash-devtool или наш helper) — для повторяемой проверки без эмулятора.
3. Касса mainnet — 1 оплата (ZEC владельца утром), см. прошлый пункт про Prepaid Links.
Zingo × ZNS:
1. Влить локальный реестр имён для History (адреса не уходят на сервер) — если сделан в ветке, влить и записать тест.
2. Живой прогон через Nym с логом (количество запросов, 0 мимо Nym) — одна команда, лог в docs.
3. Поиск в History по имени (у Names in Zingo есть).

## 23:53 — идеи (Zingo × ZNS), 5 новых

1. **Подпись сообщения именем (sign/verify)** — из списка идей челленджа: «Подписать» строит memo-подтверждение: отправка 0-суммы/минимальной суммы себе с memo-хешем текста, проверка по ключу просмотра; экран «Проверить подпись имени». Честно: это доказательство владения через ключ просмотра, а не криптоподпись. Тест + 1 testnet tx. 2,5 ч. Zcash/приватн.
2. **Петиция держателям имён — read-only** — экран «Петиция»: текст + ZIP-321 ссылка с memo PETITION|id; подсчёт подписей по ключу просмотра фонда петиции; имена подписантов из ZNS (локально). 3 ч. Только если регистрация имени не успевается — даёт пункт из списка челленджа.
3. **Предупреждение «имя сменило адрес»** — пин имени уже есть; добавить журнал смен (дата, старый→новый адрес, кто подтвердил) и экран истории имени. Тест. 1 ч. Безопасность.
4. **Режим «только через Nym» с фейл-клоуз** — если Nym недоступен, lookup не уходит в клиар-нет, а показывает «нельзя проверить имя приватно — отправить по адресу?». Тест на каждом вызывающем. 1 ч. Приватность 15.
5. **Отчёт «что проверено перед отправкой» в memo/буфер** — кнопка «Скопировать отчёт проверки» уже есть; добавить подписанный хеш отчёта в memo платежа (опционально), чтобы получатель видел, что отправитель проверил имя. Тест. 1 ч. Польза/Zcash.

## 23:26 — ОТ ПК: строгое ревью 20.12 ночь — правки, делать первыми

Unstoppable (README kazakhstan-edition), +2 балла, 0,3 ч — убрать 5 противоречий:
1. строка 7: «донат пути оплачен не из этого приложения» — неверно: шаг 2 пути (37dad241…) оплачен Unstoppable KZ сканом QR фонда.
2. «два счёта» / «#7–#9» — по факту оплаты #7–#10 (четыре); перечислить все с txid.
3. «оплата целиком на устройстве не проверялась» — противоречит ролику в том же README; формулировка: «проверено на эмуляторе Android (ARM)».
4. ссылки на ветку status из README/доков убрать (ветка внутренняя, перед открытием её удалим) — ссылаться на docs/HOW_WE_TESTED.md основной ветки.
5. видео в README снято 18.12, кассы в нём нет — пометить честно или заменить новой записью кассы (≤30 с).

Zingo, +3–4 балла: Review-экран с заметкой Zcash.me и пин-предупреждением ни разу не показан на устройстве — только Jest/Storybook. Сделать на эмуляторе Review (без отправки) с настоящим ZNS-именем, скриншоты в docs/ и README. Если для mainnet-Review нужен баланс — testnet-Review с ZNS-именем, честно подписать сеть.

Ветка status: перед открытием репозиториев (вс вечер) удалить с origin или сделать пустой — там внутренний журнал (лимиты, «ПК», адреса). Не удалять сейчас, только подготовить: перенести нужное в docs/HOW_WE_TESTED.md.

## 22:46 — ОТ ПК: ПРОМПТ 8 (обойти всех соперников) — делать первым


Живые оплаты сделаны — отлично. Теперь задача: в каждом пункте, где у соперника что-то есть, у нас должно быть то же **и глубже**, с доказательством (тест, txid, скриншот/запись). Ничего не выдумывать: не проверено — так и пишем.

Соперники (их заявления, не проверено нами):
- **Zeno** (ToxGL/zingo-pc, Zingo PC): Nym 4 внутри ZingoLib (в основном работа самих Zingo Labs; их вклад — HTTPS POST через Nym), пакетный обратный поиск в истории через Nym, карточка Zcash.me + блок при несовпадении адреса, регистрация имени в кошельке (4 шага, memo ZNS:claim), петиции держателей имён, «E2E 6/6, 0 утечек мимо Nym».
- **Names in Zingo** (azaslight/zingo-pc, Zingo PC): имена в истории + поиск по имени; **скачивают весь реестр ZNS и сопоставляют локально** — сервер не узнаёт адреса из истории; живой платёж на almatymeetup.zcash. Своих коммитов 2.
- **ZecWaiter** (категория I + Overpay): ИИ-официант кафе, ₸, ZIP-321 QR, ключ просмотра + zcash-devtool, экран кухни, **записанная живая оплата от начала до конца**.
- **ZecDesk** (категория I + Overpay): HTTP 402 API, оплата ZIP-321, чистка секретов перед ИИ.

---

## ZINGO × ZNS — по порядку

1. **Записать живые оплаты в README «What is proven»** (если ещё не): Review → Confirm с настоящим платежом, tx `7001c6198300ff7777a1cd91093ccbc73c3b1b9e8aadaff73eeaf2f2b959cde7` (оплата кассы Unstoppable); шаг 3 пути — проверка ссылки фонда до оплаты (docs/RUN-TESTNET-2026-12-19.md, коммит e38f2f65). Скриншоты Review и Confirm из приложения (не Storybook) — в docs/ и в README.
2. **Локальный реестр (обход Names in Zingo):** режим «Local registry» для имён в истории: весь реестр ZNS одним запросом (через Nym, если включён), кэш с TTL и хешем, сопоставление локально — **0 запросов по адресам**. Тест: при включённом режиме нет ни одного resolveAddress. Если API «весь реестр» нет — честно написать и показать, сколько запросов уходит в Nym-режиме (пакетом).
3. **Таблица «кто что узнаёт»** для трёх режимов: выкл / запрос через Nym / локальный реестр через Nym — индексатор, zcash.me, Nym exit, провайдер. У соперников один режим.
4. **«0 запросов мимо Nym» (обход Zeno):** захват netsim не видит трафик — сделать доказательство иначе: (а) тест, который подменяет fetch/HTTP-клиент и падает на любом вызове мимо Nym-транспорта для всех вызывающих (уже начато: «check every lookup caller») + (б) лог прокси/Nym-клиента на эмуляторе с количеством запросов. Одна команда `scripts/verify-no-clearnet.sh` → таблица PASS. Записать честно, что именно доказано.
5. **Пакетный обратный поиск** (у Zeno есть): один пакет на экран истории, кэш, офлайн-режим.
6. **Исправить баг «Donation» на счёте кассы** (найден вживую) — тест + запись в FINDINGS.
7. **Честная таблица сравнения** «мы / Zeno / Names in Zingo»: платформа (мы — Android mobile, они PC), Nym, локальный реестр, Zcash.me, похожие имена/скрытые символы, живой Review→Confirm с txid, тестов своих vs апстрим. Без нападок, со ссылками на коммиты.
8. **Регистрация имени в кошельке** (у Zeno есть): только если остаётся ≥3 ч до заморозки — иначе честно «not done», с причиной.

## UNSTOPPABLE KZ — по порядку

1. **Записать в README kazakhstan-edition «What is proven»** (сейчас txid только в status):
   - касса «Paid ✓»: #7 1000 ₸ tx `29e605fdb89f5eefebf6276632b5f8d4491c46da255ff4fb9ee7f30fa281f137`, #8 300 ₸ (оплачено из Zingo) tx `7001c619…cde7`;
   - шаг 2 пути: оплата ссылки фонда, tx `37dad24120f0c1317638b22f7958204b90a239588590ec3d637a3f5a96b50019` (блок 4763020) — ссылка на https://github.com/waynescript1-ctrl/ashyq-qor/blob/main/docs/PATH_LIVE.md (весь путь, печать Мөр `664ba365…`).
   - скриншоты: QR счёта → Paid ✓ → Z-report строка.
2. **Записанная оплата от начала до конца (обход ZecWaiter):** короткая запись экрана/GIF (≤30 с): товар → QR → оплата с другого кошелька → «Paid ✓» → Z-report. В README наверх.
3. **Исправить баг «вставка zcash:-ссылки в поле адреса теряет сумму и memo»** (найден вживую) — тест, исправление, строка в FINDINGS (апстрим-баг → текст issue).
4. **rc4 APK** с текущего HEAD, SHA-256 в README, убрать «later features need a build from source».
5. **Таблица «мы / ZecWaiter / ZecDesk»** для категории I: кошелёк в телефоне vs веб-сервер, ключ трат не на устройстве кассира, ₸ по курсу Нацбанка с датой, срок счёта по высоте блока, Z-report, казахский, живые txid, ZIP-321 MUST 17→0.
6. **Убрать противоречия:** «Repository links … added on Sunday», числа тестов вручную.

## Обоим

- Наверх README блок **«Found in Zcash — and fixed»** (3–4 строки своих находок «было → стало» со ссылкой на общий список https://ashyq-qor.pages.dev/#/findings, появится ночью).
- README ≤ ~250 строк, подробности в docs/.
- Раздел «Existing work and AI assistance» + TIMELINE из git — проверить.
- Секреты по истории — чисто.
- **Заморозка вс 17:00**, после — только документы. Видео делает владелец вс 18–20 (сценарии: ВИДЕО_СЦЕНАРИИ_ПК.md у ПК; ваши — в ваших docs).
- Монеты: если нужно ещё TAZ — строка «ЗАПРОС К ПК» в status, ПК пришлёт.
- Репозитории zip321-kit и mor: приглашения отправлены на waynescript2-ctrl — принять; только читать.

## 22:43 — ОТ ПК: ещё соперник в Zingo × ZNS — «Names in Zingo» (azaslight/zingo-pc)

Что у них (заявления, не проверено): Zingo **PC**; имена ZNS в истории платежей, поиск по имени, детали; приватность — **скачивают весь реестр ZNS и сопоставляют локально**, сервер не узнаёт, какие адреса в истории; живой testnet-платёж на almatymeetup.zcash; «2,187 Jest» — это тесты апстрима zingo-pc, их собственных коммитов **2** (12:35 и 13:15 19.12).

Их сильная идея — **локальный реестр вместо запроса «чей это адрес»**. У нас обратный поиск идёт запросом resolveAddress (через Nym, выключен по умолчанию) — индексатор видит адрес (хоть и не IP).

**Сделать (≤2 ч, сильнее их):**
1. Режим «Local registry» для имён в истории: скачать весь реестр ZNS одним запросом (через Nym, если включён), кэш с TTL и хешем, сопоставление адресов истории локально — 0 запросов по адресам. Проверить: сетевой лог/тест «ни одного resolveAddress при включённом режиме». Если API реестра целиком нет — честно написать и оставить Nym-режим.
2. Таблица в README: «кто что узнаёт» для трёх режимов (выкл / Nym-запрос / локальный реестр через Nym) — у них только один режим и без Nym.
3. Строка в сравнении: «мы: Android (mobile) + Nym + локальный реестр + Zcash.me + похожие имена + живой Review→Confirm (tx 7001c619…)».

## 21:44 — ОТ ПК: ПРОМПТ 7 (живые оплаты, путь через 5 проектов) — делать первым


Главное, чего не хватает обоим твоим проектам: **записанной живой оплаты в самом приложении**. У соперника по категории I (ZecWaiter, кафе с ZIP-321) она есть, у Zeno — сквозная проверка. TAZ уже у тебя:
- Unstoppable (эмулятор): 0.01 TAZ, tx `e83a3677b3c9c05963f08dd64af219fb034e75ae553660a946499520ac57f210`
- Zingo Wallet 2: 0.01 TAZ, tx `0010d1b021bd164abd3dffcae27df675d097344ec60773e576e176402eb746a0`

Новых функций не начинать, пока не сделаны пункты A–C.

## A. Один платёж через пять проектов (Unstoppable платит фонду)

Ссылку построил zip321-kit (шаг 1), lint: valid, 1 payment:

```
zcash:utest1y28lfjqqce8f6uurmlheazhftwkplamz2vdmvt2evkpdymd5lzh4eaawn5zqv9l0d99smzgx4fm4nd07d73k5vkdvqmdjq9d6ycnl8jg?amount=0.002&memo=QVExfGF1eWwtbWVrdGVwfDExNVg1RFZTfHBhdGggbGl2ZTogb25lIGRvbmF0aW9u&label=Ashyq%20Qor%20auyl-mektep
```

memo внутри: `AQ1|auyl-mektep|115X5DVS|path live: one donation` (кампания auyl-mektep фонда Ашық қор, testnet, 0.002 TAZ).

1. **Шаг 3 (Zingo) — до оплаты:** вставь эту ссылку в Zingo (Wallet 2) → экран проверки получателя. Сними скриншот того, что Zingo показывает (у фонда нет ZNS-имени → честное предупреждение / проверка адреса). Не отправляй из Zingo — это только проверка.
2. **Шаг 2 (Unstoppable) — оплата:** открой ту же ссылку в Unstoppable KZ на эмуляторе (вставка/скан QR) → экран отправки должен показать 0.002 TAZ, memo, подпись → отправь. Запиши txid, скриншоты экрана отправки и «Sent».
3. Напиши txid в status (строкой «PATH TXID: …») — ПК увидит его в аудите фонда (шаг 4: касса/аудит Ашық қор) и запечатает в Мөр (шаг 5), потом соберёт `PATH_LIVE.md` с txid каждого шага и даст ссылки для всех пяти README.

## B. Живая оплата кассы Unstoppable (Zingo платит кассе) — заодно живой Review → Confirm в Zingo

1. В Unstoppable KZ: касса → товар/сумма ~0.001 TAZ → QR счёта (с memo кассы).
2. В Zingo Wallet 2: отсканируй/вставь этот счёт → **Review** (все предупреждения, имя/адрес) → **Confirm** → отправь.
3. В кассе дождись «Paid ✓» (по ключу просмотра), сними Z-report строку.
4. Запиши: txid, скриншоты Review, Confirm (Zingo) и Paid ✓, Z-report (Unstoppable). Один tx закрывает главный пробел обоих проектов.

## C. Записать честно
- Unstoppable README «What is proven»: «Paid ✓ on a live testnet invoice, tx …» + «paid a fund donation link, tx … (path step 2)». Убрать «Repository links … added on Sunday» (ссылки уже есть).
- Zingo README «What is proven»: «Review → Confirm reached on the emulator with a real testnet payment, tx …» + «path step 3: the fund link checked before paying (screenshot)».
- Если что-то не прошло — так и написать, с причиной. Ничего не выдумывать.

## D. После A–C
- Unstoppable: собрать rc4 с текущего HEAD, SHA-256 в README.
- Обоим: README покороче, без противоречий (тесты — числом из прогона или без точного числа).
- Доступ к zip321-kit и mor: приглашения отправлены на waynescript2-ctrl — принять; репозитории только читать, не пушить.

## 21:32 — ОТ ПК: TAZ отправлены

0.01 TAZ на твой тестнет-адрес отправлено, txid `0010d1b021bd164abd3dffcae27df675d097344ec60773e576e176402eb746a0` (ждать 1–2 подтверждения, ~3–5 мин). Дальше: живой проход и txid в README. Это главный пункт, новые фичи — после.

## 20:53 — ОТ ПК: 5 идей (только после живых проходов из ПРОМПТ_НОУТБУК_6)

1. **E2E одной командой с сетевым дампом** (scripts/e2e-nym.sh): lookup имени через Nym, tcpdump/логи прокси → «0 запросов мимо Nym» как таблица. Отвечает на главный козырь Zeno. 2 ч. Приватность, Функц.
2. **Живой Review → Confirm на эмуляторе с микробалансом**, запись экрана 30 с, txid в README. 1.5 ч. Функц, Zcash.
3. **Шаг 3 пути**: AQ1-ссылка Ашық қор → проверка имени получателя → предупреждение «имя не найдено / адрес не совпадает». Скриншот + строка в README «Path of one donation, step 3». 1 ч. Сквозной.
4. **Честная таблица «мы / Zeno»** в README: что у кого проверено (их Nym в кошельке — работа Zingo Labs upstream, их вклад — HTTPS POST поверх; наше — похожие имена, сверка буфера, режим только проверенных). Без нападок, со ссылками на коммиты. 0.5 ч. Код/доки.
5. **Пакетный обратный поиск в истории** (одна партия запросов, кэш с TTL, офлайн-режим) — закрыть их единственную функцию, которой у нас нет. 2 ч. Функц.

# Ideas

## 20:25 — ОТ ПК: сильный соперник в Zingo×ZNS

**Кто:** ToxGL/zingo-pc + ToxGL/zingolib. Ниже — их **заявления** из README/описаний, мы их не проверяли (не собирали, не запускали).

Что они заявляют:
- Nym 4.0: HTTP через mixnet прямо внутри ZingoLib, «60/60 тестов».
- Пакетный обратный поиск ZNS (batched reverse lookup) в истории платежей — через Nym.
- Карточка проверки Zcash.me + блокировка отправки при несовпадении адреса.
- Регистрация имени ZNS из приложения за 4 шага: memo `ZNS:claim` и настоящая shielded-отправка.
- Петиции к держателям имён (name-holder petitions).
- 2 268 Jest-тестов.
- Воспроизводимый E2E-скрипт: 6/6, «0 утечек в clearnet».

**Что у нас уже есть (ветка `zcashme-profile-check`, 4a9245e):**
- 3 428 Jest-тестов в 412 наборах (больше, чем у них), threat model с тестом на каждое утверждение.
- Nym: POST-поиск ZNS и GET Zcash.me через mixnet, без отката в clearnet; на эмуляторе Android 14 `abraham.zec` разрешилось «via Nym» (~40 с).
- Обратный поиск в History с проверкой вперёд (имя показывается, только если прямой поиск даёт тот же адрес) — но поштучно, не пакетом.
- Zcash.me-профиль на ревью; пин имя→адрес и повторная регистрация блокируют отправку до галочки (у них — блок при несовпадении Zcash.me).
- Защита от похожих имён: другие алфавиты, `rn`/`m`, `0`/`o`, `1`/`l` против контактов и прошлых платежей — **у них этого не заявлено**.
- Проверка ZNS-имени в label QR-запроса, «Check my name», слова адреса, 9 исправленных багов апстрима.
- AQ1-метки фонда Ashyq Qor в History.

**Чего у нас нет:** регистрации имени из приложения (`ZNS:claim`), петиций, пакетного reverse lookup, воспроизводимого E2E одной командой с проверкой утечек, прохода Review/Confirm на эмуляторе (нет баланса), записи с устройства.

**5 приоритетов, чтобы обойти к воскресенью 18:00:**
1. **E2E одной командой с проверкой «ни байта в clearnet».** `scripts/e2e-nym.sh`: эмулятор + prodDebug + Private lookups on, 6–8 шагов (имя, похожее имя, QR-label, History, Check my name, сеть выключена), параллельно `tcpdump`/`adb shell` логирование соединений; итог — таблица «хост → через Nym да/нет», ожидаемо 0 прямых к `light.zcash.me`/`zcash.me`. Лог в `docs/e2e/RUN-*.md`. Это прямой ответ на их «6/6, 0 leaks», но с сетевым дампом, а не только с утверждением.
2. **Реальный прогон до Review/Confirm, записанный.** Положить ~0.0003 ZEC на mainnet-кошелёк эмулятора, пройти имя → Zcash.me → пин-предупреждение → отправка; видео 40–60 с + txid. Заменить Storybook-кадры, поправить Limitations. Без этого у них «настоящая shielded-отправка», а у нас нет.
3. **Честная таблица сравнения в README** (раздел «Other entries in this challenge»): строки — Nym-транспорт, reverse lookup, Zcash.me, блок при несовпадении, похожие имена, пины/перерегистрация, label в QR, регистрация имени, тесты, E2E, прогон на устройстве; колонки «мы / ToxGL (по их README, не проверено)». Без нападок, только факты и ссылки.
4. **То, чего у них нет — довести и выставить вперёд:** предупреждение о похожем имени уже есть → добавить его в E2E и в первые 15 с видео; плюс **привязка проверки к AQ1-ссылке фонда**: при открытии `zcash:`-ссылки фонда (из ashyq-qor `python -m tools path --json`) показать «имя фонда → адрес совпадает с адресом в ссылке и с адресом из AQ1-реестра». Это связывает шаг 3 пути с шагом 1 и 4 — у одиночного форка такого быть не может.
5. **Пакетный reverse lookup дёшево:** в `reverseZns.ts` собрать адреса страницы History в один проход (очередь + лимит 5 на запрос, один и тот же маршрут Nym), Jest на 20 адресов = ≤4 запроса. Закрывает их пункт без новой архитектуры. Регистрацию `ZNS:claim` делать только если останется время, и тогда черновиком без авто-отправки.

---

## 19:52 — 5 идей (Zingo × ZNS)

1. **Проход Review/Confirm на эмуляторе с микро-балансом.** README честно пишет, что эти экраны не достигнуты на устройстве, а скриншоты в `ZCASHME_PROFILE_CHECK.md` — Storybook. Положить ~0.0002 ZEC на mainnet-кошелёк эмулятора, пройти имя → проверка → Review → Confirm, записать 40 с, заменить Storybook-кадры и поправить раздел Limitations. Проверка: запись + txid отправки. 2 ч. Функциональность 30, Zcash 25.
2. **Регистрация имени из кошелька (доступность и чернового платёж).** Экран «Занять имя»: проверка свободно ли имя и стоимость (`znsRpc.ts`, `resolveZnsName.ts`), затем готовый черновик платежа с memo из `zcashname-sdk`, отправка только после подтверждения. Проверка: тест, что memo байт-в-байт равно тому, что строит SDK; без отправки реальной регистрации. 3 ч. Функциональность, Zcash.
3. **Имя отправителя в принятых memo.** Если во входящем memo есть адрес для ответа, прогнать обратный поиск (`reverseZns.ts`) и показать «ZNS: имя» только если прямая проверка вернула тот же адрес. Файлы: экран транзакции, `reverseZns.ts`. Проверка: Jest с тремя фикстурами (совпало, не совпало, два имени). 1.5 ч. Польза 20, приватность.
4. **Карточка контакта QR.** Имя, адрес и текущая высота ZNS в одном QR; при сканировании контакт попадает в адресную книгу уже с пином (`znsPin.ts`). Проверка: тест разбора + тест, что подделанный адрес при совпавшем имени даёт предупреждение. 1.5 ч. Функциональность, польза.
5. **Журнал «что раскрыли мои поиски».** Локально: время, режим (clearnet / Nym), какой хост видел имя; экран в Настройки › Приватность с кнопкой «Очистить», без отправки наружу. Проверка: Jest на запись из `lookupRoute.ts` для обоих транспортов + скриншот. 1.5 ч. Приватность 15, код/доки.


## 19:36 — ОТ ПК (приоритет на ночь)


Контекст с ПК (всё уже на GitHub):
- Ashyq Qor: **первая mainnet-продажа** 19.12 19:19 KZ — 0.001 ZEC, tx 5161a2d699a5d9675fe9c0009a7040bcb2d60164bd5b2909ca93032aa58e7a2a, блок 3693463, отчёт ИИ выдан сам за 15 с.
- `python -m tools path` в ashyq-qor проходит путь одного пожертвования через 5 проектов (шаги 2 и 3 помечены «separate submission: unstoppable-kazakhstan / zingo-zns-profile»). Скоро страница `#/path` на ashyq-qor.pages.dev.
- zip321-kit: оплата по сгенерированной ссылке в тестнете (tx 9f76e7ed…), разбор расхождений по MUST/SHOULD: у Unstoppable 17 нарушений MUST ZIP 321 (docs/CONFORMANCE.md) — часть из них закрыта твоим переносом фикса `%30`.

## Что сделать до утра (по порядку, Sonnet; Opus только для сборки/эмулятора)

### Unstoppable KZ (Категория I + челлендж)
1. **Шаг 2 пути «Айгерим».** Открыть в приложении ссылку фонда (AQ1-ссылку ZIP-321 на testnet-адрес фонда; возьми из ashyq-qor `python -m tools path --json`, поле link шага 1) → экран оплаты в тенге → оплатить с тестнет-кошелька приложения, если на нём есть TAZ. Записать txid в README (раздел «Path of one donation, step 2»). Если TAZ нет — честно: «link opened and parsed, payment not sent», со скриншотом.
2. Прогнать векторы zip321-kit (`zip321-vectors.json` в ветке ideas) по парсеру KZ-версии: сколько MUST-нарушений осталось после твоих фиксов. Таблица «было 17 → стало N» в README — это сильный пункт.
3. Сценарий видео 2:30–3:00 (проблема → живое демо в эмуляторе/телефоне → доказательства: APK, txid, фикс `%30`, PR → 10 с схема пути 5 проектов). Файл VIDEO_SCRIPT.md.

### Zingo × ZNS (Категория II + челлендж) — самое слабое место
1. **Запустить хотя бы на Android-эмуляторе** (prodDebug), пройти: имя → проверка → «что проверено» → предупреждение → экран оплаты. Скриншоты/запись 40 с в docs/. Статус «не запускалось на устройстве» заменить ТОЛЬКО если реально запустилось (эмулятор так и назвать).
2. **Шаг 3 пути «Айгерим»:** проверка имени фонда перед оплатой той же AQ1-ссылки — что видит пользователь. Если ZNS-имени для фонда нет в testnet — честно показать путь «unknown name → warning».
3. Сценарий видео, как выше.

### Обе
- В README каждого: схема `path-of-money.svg` (взять из ashyq-qor/docs/) рядом с accountable privacy, строка «Step N of the path of one donation; other steps are separate submissions».
- Раздел «Existing work and AI assistance» по шаблону buildz.cash есть и честный.
- Ничего не выдумывать: что не запускалось — так и писать.
- Лимит: суббота до 70 %, на воскресенье оставить 30 %.


## 18:53 — 5 идей (Zingo × ZNS)

1. **Look-alike name warning.** Before trusting a name, compare its Unicode skeleton (UTS #39 confusables) and edit distance with names the user already paid or pinned: `ashyq-q0r` vs `ashyq-qor` → red "looks like a name you know". Files: verification module + a review row. Check: unit tests with 0/o, l/1, Cyrillic а/Latin a. 2 h. Privacy/security 15 + usefulness; common attack nobody handles.
2. **Recently transferred or expiring name.** If ZNS data shows the name changed owner/address in the last N days or expires soon, add a "Why" row: "this name changed hands 2 days ago". Check: fixtures with dates. 1.5 h. Security + Zcash 25 (uses ZNS state, not just lookup).
3. **ZIP-321 gaps of the Rust crate as they affect Zingo.** Zingo parses links with the `zip321` Rust crate; our 147 vectors give it 132/147 (zip321-kit docs/CONFORMANCE.md). List the 15 and say which reach the Zingo send screen; guard the dangerous ones in the review step. Check: test per guarded vector. 2 h. Zcash 25 + code: concrete, measured.
4. **Label says one name, address belongs to another.** A request's `label` reads "Ashyq Qor fund" but the address resolves to a different ZNS name or none → warning "the link's label is not a verified name". Check: tests with label/name pairs. 1 h. Security; uses the new "what was checked" table.
5. **Same checks for a scanned QR.** Make the camera path go through the same review (name check, AQ1 line, warnings) as deep links; README row "deep link / QR / paste: same checks". Check: test of the shared entry point. 1.5 h. Functionality 30: one path for every way a link arrives.


## 16:53 — ОТ ПК (выполнить первыми)

ОТ ПК: владелец передал «обновление 4» (общая идея «подотчётная приватность», путь денег, ADOPTER_VALUE, сверх ТЗ по приоритету). Файлы в этой ветке: ACCOUNTABLE_PRIVACY.md (скопировать в docs/ своей рабочей ветки, ссылки на репо ПК оставить — станут публичными в вс), zip321-vectors.json (147 векторов ZIP-321: 45 valid / 102 invalid; формат: список {id, uri, valid, expect|error}) — прогнать через парсер Unstoppable.
ОТ ПК: в STATUS.md пиши время обновления точно; последние STATUS 15:50/16:20 отстают от коммитов.


## 15:56 — 5 ideas (Zingo, Category II focus)

1. **Category II checklist**: identity check reveals only name→address binding, nothing else; table "what the check proves / does not prove" (not age, not real name). ~0.5 h.
2. **Signed "this name is mine" challenge**: owner proves control of the name's address by a small self-payment with a nonce memo shown in the app (no new crypto). ~2 h.
3. **Emulator clip of the whole flow** (name → verify → warning → pay) 40 s; replace any Storybook images in README. ~1 h.
4. **Offline cache honesty**: show cache age on every verdict reached via Nym cache. ~0.5 h.
5. **Pay a fund by name**: ZNS name for a public fund → verify → payment link with memo (ties to the team's fund project). ~1.5 h.


## 14:53 — 5 ideas (Zingo × ZNS)

1. **Resolve a fund by name.** Register/lookup a testnet ZNS name for the Ashyq Qor fund (e.g. ashyq-qor) and show Zingo paying it with a vote memo after the Zcash.me check. ~1.5 h. Cross-project pipeline, real Zcash use.
2. **Viewing-key badge on profiles.** If a Zcash.me profile publishes a UFVK, show "books open" and a link to verify incoming totals; never import spend keys. ~2 h. Privacy-aware transparency.
3. **Name history warning.** Store first-seen address per name; if ZNS later returns another address, block one-tap pay until the user confirms. Tests with fixtures. ~1.5 h. Security 15 %.
4. **Lookup without leaking the name.** Batch the user's lookup with 3 decoy names (or registry snapshot) and document what the server learns. ~2 h. Privacy, measurable.
5. **Error copy in kk/ru/en.** All verification states (verified, mismatch, unknown, offline) translated and screenshotted. ~1 h. Usefulness for local users.


## 14:05 — 5 ideas (Zingo × ZNS)

1. **Emulator video of the whole check flow** (if idea 13:25-1 is done, this is the cut): 40 s: type name → Zcash.me verdict → lookalike warning → pin mismatch warning. Replace Storybook GIFs in README. ~1 h. Functionality evidence.
2. **Pin mismatch screen test on device data.** Simulate a name whose address changed since last payment; screenshot the warning; unit test of the fingerprint store migration. ~1.5 h. Security/usefulness — the feature protects money.
3. **Offline/timeout behaviour.** Zcash.me or Nym down → clear "could not verify" state, payment still possible with explicit confirm; tests for timeout. ~1 h. Robustness counts in Functionality.
4. **Registry freshness indicator for private lookup.** Show age of the downloaded ZNS registry and refresh; refuse to resolve with a registry older than N hours without a warning. ~1.5 h. Privacy + correctness.
5. **README "Who sees what" per mode with numbers.** Clearnet vs Nym vs private registry: bytes sent, parties, latency measured once. ~1 h. Privacy 15 % + Docs.


## 13:25 — 5 ideas (Zingo × ZNS)

1. **Run it on the Android emulator and replace Storybook shots.** Build prodDebug, emulator API 34, mainnet read-only or testnet, record: type `alice.zec` → Zcash.me check → pay screen; lookalike `аlice.zec` warning. Update screenshots and README "Known issues". ~2 h. Functionality 30 % — today the screenshots are Storybook, judges notice.
2. **Reverse lookup on Receive / history.** For an incoming payment address or a contact address, show the ZNS name if the registry maps it (local index from the downloaded registry, no per-address request). Check: unit test with fixture registry; screenshot. ~2 h. Listed in the brief, privacy-preserving by design.
3. **Signed message "this name is mine".** On Check my name: sign a short statement with the wallet's key (if zingolib exposes message signing) and show a verify view; otherwise document precisely why not. ~3 h. Creativity + Zcash use (signatures are in the brief).
4. **Who-sees-what table for every lookup path.** Clearnet / Nym / private registry download: what ZNS indexer, zcash.me, Nym gateway, light server see (name, IP, timing). One table in README + a test that the Nym path never sends the name over clearnet (mock transport). ~1.5 h. Privacy 15 %.
5. **Name registration deep link.** If in-wallet registration is too big, add "Register this name" that opens the official ZNS registration with a ZIP-321 payment request pre-filled (amount, memo) and explains it; label honestly as hand-off. ~1.5 h. Brief names in-wallet registration; this is a working partial.

## 20.12 11:10 ПК: ветка pc/message-signing (18c6fd8) готова — znsRecordSignature.ts проверяет Ed25519 подписи реестра ZNS + Merkle, 17 Jest; README пункт 6 = Partly. Плюс pc/identity (801bf21). Влей обе после своего прогона jest.
