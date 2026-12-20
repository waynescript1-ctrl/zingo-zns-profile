import {
  nameRequestUri,
  nameShareUri,
  ownAliasFor,
  ownNameOf,
} from '@app/uris/nameRequest';
import type { NameSelfCheck, ZnsAnswer } from '@app/uris/nameSelfCheck';
import { qrLabelClaim } from '@app/uris/qrLabel';

const OWN = 'u1mine7wq3r9h0m4ld8x2kfz6tq5n0yp3c8vj2s7g4e9ha6r1u5m3k8d2xq9f';

const checked = (zns: ZnsAnswer): NameSelfCheck => ({
  kind: 'checked',
  username: 'alice',
  zns,
  zcashMe: { kind: 'off' },
});

describe('nameRequest', () => {
  test('Tests that a check whose ZNS name points to the wallet gives the name and the address it points to.', () => {
    expect(ownNameOf(checked({ kind: 'here', address: OWN }))).toEqual({
      kind: 'own-name',
      alias: 'alice.zcash',
      address: OWN,
    });
  });

  test('Tests that every other ZNS answer gives no own name when the check finishes.', () => {
    for (const zns of [
      { kind: 'elsewhere' },
      { kind: 'not-found' },
      { kind: 'no-answer' },
      { kind: 'mixnet' },
    ] as ZnsAnswer[]) {
      expect(ownNameOf(checked(zns))).toEqual({ kind: 'none' });
    }
    expect(
      ownNameOf({ kind: 'error', errorKey: 'receive.checkname-invalid' }),
    ).toEqual({ kind: 'none' });
  });

  test('Tests that the alias is offered only for the address the name points to when Receive shows another one.', () => {
    const own = ownNameOf(checked({ kind: 'here', address: OWN }));
    expect(ownAliasFor(own, OWN)).toBe('alice.zcash');
    expect(ownAliasFor(own, 'u1other')).toBeUndefined();
    expect(ownAliasFor({ kind: 'none' }, OWN)).toBeUndefined();
  });

  test('Tests that the request is a ZIP-321 URI whose label the payer reads as the ZNS name when it is scanned.', () => {
    const uri = nameRequestUri(OWN, 'alice.zcash');
    expect(uri).toBe(`zcash:${OWN}?label=alice.zcash`);
    const label = decodeURIComponent(uri.split('?label=')[1]);
    expect(qrLabelClaim(label)).toEqual({
      kind: 'name',
      alias: 'alice.zcash',
    });
  });

  test.each([
    ['a capital letter', 'Alice'],
    ['a zero-width space', 'al\u200bice'],
    ['a bidi override', 'al\u202eice'],
    ['a Cyrillic letter', '\u0430lice'],
    ['a hyphen', 'al-ice'],
    ['its suffix', 'alice.zcash'],
    ['a space', 'al ice'],
  ])(
    'Tests that a check gives no own name when its username holds %s, even when ZNS points the name to the wallet. The request label carries only a plain ZNS name.',
    (_what, username) => {
      expect(
        ownNameOf({
          kind: 'checked',
          username,
          zns: { kind: 'here', address: OWN },
          zcashMe: { kind: 'off' },
        }),
      ).toEqual({ kind: 'none' });
    },
  );

  test('Tests that the shared link carries the shown address and the name as a .zec label that a payer reads as the same ZNS name', () => {
    const own = ownNameOf(checked({ kind: 'here', address: OWN }));
    const uri = nameShareUri(own, OWN);
    expect(uri).toBe(`zcash:${OWN}?label=alice.zec`);
    expect(
      qrLabelClaim(decodeURIComponent(`${uri}`.split('?label=')[1])),
    ).toEqual({
      kind: 'name',
      alias: 'alice.zec',
    });
  });

  test('Tests that no link is shared when the own name is on another address or no check proved it', () => {
    const own = ownNameOf(checked({ kind: 'here', address: OWN }));
    expect(nameShareUri(own, 'u1other')).toBeUndefined();
    expect(nameShareUri({ kind: 'none' }, OWN)).toBeUndefined();
    expect(
      nameShareUri(ownNameOf(checked({ kind: 'elsewhere' })), OWN),
    ).toBeUndefined();
  });
});
