# Kazakh locale

This change adds Kazakh (`kk`) as the sixth app language. Settings → Language offers it as Қазақша, and every catalog names it in its own language, for example "Kazakh (Қазақша)" in English.

## Catalog

`app/translations/kk.json` holds all 1,603 keys of `en.json` on `dev`, 1,644 texts with the array entries. The key paths, their order and the array lengths match the English catalog. Names, codes and symbols such as ZEC, Zingo and URLs stay as they are.

The terminology follows the Kazakh build of the Unstoppable wallet: wallet = әмиян, address = мекенжай, address book = мекенжай кітабы, seed phrase = қалпына келтіру фразасы, viewing key = көру кілті, spending key = жұмсау кілті, fee = комиссия, memo = мемо, swap = айырбастау, sync = синхрондау, settings = баптаулар, privacy = құпиялылық. The texts use the polite сіз forms and short button labels. The catalog was drafted with Claude Code (Anthropic) and corrected in a second review pass.

## Code

- `LanguageEnum.kk`, the `kk` catalog in `LoadingApp`, `LoadedApp` and `AppErrorBoundary`, and the language tag check that accepts `kk` from the device.
- The date-fns `kk` locale for dates and durations in `Utils`.
- The language picker entry in `en`, `es`, `pt`, `ru` and `tr`.
- The Swap hop note. The three keys `swap.leg-hop-note-1/2/3` joined around the provider name became one `swap.leg-hop-note` with `{provider}` twice. Kazakh puts the provider in a different place in the sentence, which the old split could not express.

## Tests

- `translations.keyParity`: every catalog has every English key, every Kazakh text keeps the `{placeholder}` tokens and the line breaks of its English text, and the picker of every catalog offers each value of `LanguageEnum` with a name.
- `Utils.unit`: a month and a duration read in Kazakh.
- `swap/hopNote.unit`: the note names the provider twice in English and in Kazakh.
- `whatsNew` and `ZingoAppData.appName`: the Kazakh catalog joins the existing checks.
- The Settings snapshot gains the Kazakh picker row.

```
npx jest                       # 337 suites, 2408 tests
npx tsc --noEmit
npx eslint .
```
