# Video script: pay by name, check the name (about 2 min 40 s)

One scenario, real screens. Each scene has the English line for subtitles and the Russian voice-over line. Fill every TODO from a recorded run before the video goes out. Cut a shot that was not recorded. A Storybook render goes on screen only with the caption "Storybook, sample data".

## Shots to record in advance

| # | Shot | Device | Notes |
| --- | --- | --- | --- |
| S1 | A phone with a chat message "pay me at alice.zec" | any phone | a staged message, no real person |
| S2 | Send, recipient `abraham.zec` typed, Private lookups (Nym) on, the row turns `u13z3y...errrlc · via Nym` | Android emulator, mainnet wallet | about 40 s in the recorded run. Speed the wait up and show a timer |
| S3 | Settings → Privacy & Security with its switches | same | recorded on 19 Dec with three of them (`docs/nym/shots/android-settings.png`). Settings now has more: re-record |
| S4 | Send, recipient `аlice.zec` with a Cyrillic `а`: "Letters from another alphabet" | same | needs no balance |
| S5 | Send, `rnaria.zec` with a contact `maria` saved: "Looks like maria" | same | needs no balance |
| S6 | The review with the Zcash.me note for a found name | mainnet wallet with a small balance | TODO: not reached on a device yet |
| S7 | The review with "pointed to a different address when you last paid it" and the tick box holding Send | wallet with a balance and a name whose address changes | TODO. Without such a name, use the Storybook story Send / ZNS pin note → Changed with its caption |
| S8 | The tick, then Send, then the sent payment in History | same | TODO |
| S9 | Terminal: `npx jest` summary line | laptop | must match the README totals |
| S10 | The path-of-money scheme ([docs/PIPELINE.md](docs/PIPELINE.md)) | slide | |

## 0:00–0:30 The problem

| Time | Picture | English line | Russian voice-over |
| --- | --- | --- | --- |
| 0:00 | S1 | You pay by name now: alice.zec instead of a long address. | Теперь платят по имени: alice.zec вместо длинного адреса. |
| 0:10 | S1, the name blinks to a look-alike | What if the address behind the name was swapped, or the name only looks like the one you know? | А если адрес за именем подменили, или имя только похоже на знакомое? |
| 0:22 | S2 | This Zingo fork checks the name before you pay. | Этот форк Zingo проверяет имя до оплаты. |

## 0:30–1:45 Live demo

| Time | Picture | English line | Russian voice-over |
| --- | --- | --- | --- |
| 0:30 | S3 | Private lookups are on. The name servers see a Nym exit, and the phone's address is hidden from them. | Включён приватный поиск. Серверы имён видят выход сети Nym, адрес телефона от них скрыт. |
| 0:40 | S2 | I type a name. It is found through the Nym mixnet. | Ввожу имя. Оно найдено через сеть Nym. |
| 0:55 | S4 | One letter from another alphabet, and Zingo stops before any lookup. | Одна буква из другого алфавита, и Zingo останавливается до любого запроса. |
| 1:05 | S5 | A Latin look-alike of a saved name is stopped too. | Латинский двойник сохранённого имени тоже останавливается. |
| 1:15 | S6 | At the review Zingo shows the Zcash.me profile with the same name. | На экране проверки Zingo показывает профиль Zcash.me с тем же именем. |
| 1:25 | S7 | The name now points to another address than last time. Send waits until I confirm it with the recipient. | Имя теперь ведёт на другой адрес, чем в прошлый раз. Отправка ждёт, пока я не сверю его с получателем. |
| 1:38 | S8 | Checked, ticked, paid. | Сверил, отметил, оплатил. |

## 1:45–2:30 Proof

| Time | Picture | English line | Russian voice-over |
| --- | --- | --- | --- |
| 1:45 | S8, History row | The payment's txid: TODO. | txid платежа: TODO. |
| 1:55 | S9 | 3194 Jest tests in 397 suites pass. | Проходят 3194 теста Jest в 397 наборах. |
| 2:05 | `docs/nym/RUN-ANDROID-2026-12-19.md` | The Nym lookup ran on an Android 14 emulator. The log is in the repository. | Поиск через Nym прошёл на эмуляторе Android 14. Журнал есть в репозитории. |
| 2:15 | GitHub, branch `pr/zcashme-check` | The code is split for Zingo into one commit per area. | Код разбит для Zingo на коммиты по частям. |
| 2:22 | GitHub release page | APK and SHA-256: TODO. | APK и SHA-256: TODO. |

The fork has no published APK at the commit that added this script. Cut the APK shot if none exists on the day of recording.

## 2:30–2:40 The path of money

| Time | Picture | English line | Russian voice-over |
| --- | --- | --- | --- |
| 2:30 | S10, step 3 lit | This is step three of one path: a checked link, a cashier in tenge, a checked name, an open fund, sealed reports, and an AI check paid in ZEC. | Это третий шаг одного пути: проверенная ссылка, касса в тенге, проверенное имя, открытый фонд, запечатанные отчёты и ИИ-проверка за ZEC. |
| 2:36 | S10, the five names | zip321-kit, Unstoppable Kazakhstan, Ashyq Qor, Mor. | zip321-kit, Unstoppable Kazakhstan, Ashyq Qor, Mor. |
