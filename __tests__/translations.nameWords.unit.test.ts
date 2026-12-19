import en from '../app/translations/en.json';
import kk from '../app/translations/kk.json';
import ru from '../app/translations/ru.json';

const KEYS = [
  'receive.checkname-invalid',
  'receive.checkname',
  'send.aq1-malformed',
  'history.zcashme-unchecked',
  'settings.zcashme-title',
  'settings.zcashme-hint',
  'send.zcashme-verified',
  'send.zcashme-unverified',
];

const text = (catalog: object, path: string): string => {
  const found = path
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        typeof node === 'object' && node !== null
          ? Object.entries(node).find(([k]) => k === part)?.[1]
          : undefined,
      catalog,
    );
  return typeof found === 'string' ? found : '';
};

const placeholders = (s: string) => (s.match(/\{[a-z]+\}/g) ?? []).sort();

describe('Name copy in Russian and Kazakh', () => {
  test.each(KEYS)(
    'Tests that %s keeps the placeholders of the English text when it is translated',
    path => {
      const source = placeholders(text(en, path));
      expect(text(ru, path)).not.toBe('');
      expect(text(kk, path)).not.toBe('');
      expect(placeholders(text(ru, path))).toEqual(source);
      expect(placeholders(text(kk, path))).toEqual(source);
    },
  );

  test('Tests that the Kazakh name texts say атау when they name a ZNS or Zcash.me name. The word ат means a horse or a person’s given name.', () => {
    for (const path of [
      'settings.zcashme-title',
      'receive.checkname',
      'settings.zcashme-hint',
      'send.zcashme-verified',
      'send.zcashme-unverified',
      'receive.checkname-invalid',
    ]) {
      expect(text(kk, path)).toMatch(/атау/i);
      expect(text(kk, path)).not.toMatch(
        /(^|[\s«])(ат|аты|атына|атымды|аттарды)(?=[\s».,]|$)/i,
      );
    }
  });

  test('Tests that the name rule says Latin letters when Receive refuses a name in Russian or Kazakh', () => {
    expect(text(ru, 'receive.checkname-invalid')).toMatch(/латинские/);
    expect(text(kk, 'receive.checkname-invalid')).toMatch(/латын/);
  });
});
