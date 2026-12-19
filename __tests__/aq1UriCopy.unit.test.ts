import en from '../app/translations/en.json';
import es from '../app/translations/es.json';
import kk from '../app/translations/kk.json';
import pt from '../app/translations/pt.json';
import ru from '../app/translations/ru.json';
import tr from '../app/translations/tr.json';

const catalogs = { en, es, kk, pt, ru, tr };

/** The possessive each catalog would use to call the donor code the user's own. */
const YOURS: Record<keyof typeof catalogs, RegExp> = {
  en: /\byour\b/i,
  es: /\btu\b/i,
  kk: /кодыңыз/i,
  pt: /\bseu\b/i,
  ru: /ваш/i,
  tr: /kodunuz/i,
};

describe('AQ1 request copy', () => {
  test.each(Object.keys(catalogs) as (keyof typeof catalogs)[])(
    'Tests that the %s donor code of a pasted request never reads as the user’s own when Send shows it. The code comes from whoever made the request.',
    locale => {
      const send = catalogs[locale].send;
      for (const key of ['aq1-uri-donation', 'aq1-uri-vote'] as const) {
        expect(send[key]).not.toMatch(YOURS[locale]);
        expect(send[key]).toContain('{slug}');
        expect(send[key]).toContain('{code}');
      }
    },
  );
});
