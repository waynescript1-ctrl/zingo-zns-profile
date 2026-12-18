import en from '@app/translations/en.json';
import es from '@app/translations/es.json';
import pt from '@app/translations/pt.json';
import ru from '@app/translations/ru.json';
import tr from '@app/translations/tr.json';
import kk from '@app/translations/kk.json';
import { LanguageEnum } from '@app/AppState';

/** Every key a catalog holds, as dotted paths (`info.version`). */
const keysOf = (catalog: object, prefix = ''): string[] =>
  Object.entries(catalog).flatMap(([key, value]) =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? keysOf(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );

/** Every string a catalog holds, arrays included, by its dotted path. */
const stringsOf = (node: unknown, prefix = ''): [string, string][] =>
  typeof node === 'string'
    ? [[prefix, node]]
    : node !== null && typeof node === 'object'
      ? Object.entries(node).flatMap(([key, value]) =>
          stringsOf(value, prefix ? `${prefix}.${key}` : key),
        )
      : [];

/** The `{token}` placeholders of a text, sorted. */
const tokensOf = (text: string) =>
  (text.match(/\{[A-Za-z0-9_]+\}/g) ?? []).sort();

const englishKeys = keysOf(en);

const catalogs: Array<[string, object]> = [
  ['es', es],
  ['pt', pt],
  ['ru', ru],
  ['tr', tr],
  ['kk', kk],
];

const all: Array<[string, typeof en]> = [
  ['en', en],
  ['es', es],
  ['pt', pt],
  ['ru', ru],
  ['tr', tr],
  ['kk', kk],
];

describe('translation catalogs', () => {
  test.each(catalogs)(
    'Tests that %s has every English key when compared with en.json',
    (_lang, catalog) => {
      const keys = new Set(keysOf(catalog));
      expect(englishKeys.filter(key => !keys.has(key))).toEqual([]);
    },
  );

  test('Tests that every Kazakh text keeps the placeholders and line breaks of its English text when both are compared', () => {
    const kazakh = new Map(stringsOf(kk));
    const broken = stringsOf(en)
      .filter(([path, text]) => {
        const other = kazakh.get(path) ?? '';
        return (
          tokensOf(other).join() !== tokensOf(text).join() ||
          other.split('\n').length !== text.split('\n').length
        );
      })
      .map(([path]) => path);
    expect(broken).toEqual([]);
  });

  test.each(all)(
    'Tests that the %s language picker offers every app language with a name when Settings lists them',
    (_lang, catalog) => {
      const names = new Map(Object.entries(catalog.settings));
      const offered = catalog.settings.languages.map(l => l.value);
      expect(offered).toEqual(Object.values(LanguageEnum));
      offered.forEach(code =>
        expect(typeof names.get(`value-language-${code}`)).toBe('string'),
      );
    },
  );
});
