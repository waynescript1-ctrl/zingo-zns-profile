import { Base64 } from 'js-base64';
import { ChainNameEnum, ServerType, remoteServer } from '@app/AppState';

jest.mock('@app/utils', () => ({
  __esModule: true,
  default: {
    isValidAddress: jest.fn(async () => ({
      isValid: true,
      shieldedOnlyUA: '',
      reach: 'payable' as const,
    })),
    isValidOrchardOrSaplingAddress: jest.fn(async () => true),
  },
}));

import parseZcashURI from '@app/uris/parseZcashURI';
import { nameRequestUri } from '@app/uris/nameRequest';
import { qrLabelClaim, type QrLabelCheck } from '@app/uris/qrLabel';
import {
  checkRequestSignature,
  requestBase,
  requestKeyFromSeed,
  requestSigBlocks,
  requestSigChip,
  signRequest,
} from '@app/uris/signedRequest';

const server: ServerType = remoteServer(
  'https://mainnet.lightwalletd.com:9067',
  ChainNameEnum.mainChainName,
);

const ALICE_ADDR = 'u1aliceaddressplaceholderforunittestsonly';
const OTHER_ADDR = 'u1someoneelseplaceholderforunittestsonly';
const KEY = requestKeyFromSeed('abandon '.repeat(23) + 'art');
const memo = Base64.encodeURI('invoice 42');
const request = `${nameRequestUri(ALICE_ADDR, 'alice.zcash')}&amount=1.5&memo=${memo}`;
const signed = signRequest(request, 'alice.zcash', KEY);

/** What Send does: the label's name, then the signature against it. */
const check = (uri: string) => {
  const claim = qrLabelClaim(
    new URLSearchParams(requestBase(uri).split('?')[1] ?? '').get('label') ??
      undefined,
  );
  return checkRequestSignature(
    uri,
    claim.kind === 'name' ? claim.alias : undefined,
  );
};

const match: QrLabelCheck = { kind: 'match', alias: 'alice.zcash' };

describe('signed payment request', () => {
  test('the signature rides in the fragment, the request before it is unchanged', () => {
    expect(requestBase(signed)).toBe(request);
    expect(signed).toMatch(/#zns-sig=v1\.alice\.zcash\.[\w-]{43}\.[\w-]{86}$/);
  });

  test('the same seed gives the same key, another seed another', () => {
    expect(requestKeyFromSeed('abandon '.repeat(23) + 'art')).toEqual(KEY);
    expect(requestKeyFromSeed('zoo '.repeat(23) + 'wrong')).not.toEqual(KEY);
    expect(signRequest(request, 'alice.zcash', KEY)).toBe(signed);
  });

  test('signed and valid, and the record pays the same address: signed by alice.zcash', () => {
    const sig = check(signed);
    expect(sig).toMatchObject({ kind: 'valid', alias: 'alice.zcash' });
    const chip = requestSigChip(sig, match);
    expect(chip).toEqual({ kind: 'signed', alias: 'alice.zcash' });
    expect(requestSigBlocks(chip)).toBe(false);
  });

  test('a valid signature waits for the record before it reads as signed', () => {
    expect(
      requestSigChip(check(signed), { kind: 'unchecked', alias: 'alice.zcash' }),
    ).toEqual({ kind: 'pending', alias: 'alice.zcash' });
  });

  test.each([
    ['amount', signed.replace('amount=1.5', 'amount=15')],
    ['address', signed.replace(ALICE_ADDR, OTHER_ADDR)],
    ['memo', signed.replace(memo, Base64.encodeURI('invoice 43'))],
    ['memo dropped', signed.replace(`&memo=${memo}`, '')],
    ['signature byte', signed.replace(/.$/, c => (c === 'A' ? 'B' : 'A'))],
  ])('tampered %s is rejected and blocks Review', (_what, tampered) => {
    const sig = check(tampered);
    expect(sig.kind).toBe('invalid');
    const chip = requestSigChip(sig, match);
    expect(chip).toEqual({ kind: 'mismatch', alias: 'alice.zcash' });
    expect(requestSigBlocks(chip)).toBe(true);
  });

  test('a signature for another name than the label is the wrong name', () => {
    const bobLabel = signed.replace('label=alice.zcash', 'label=bob.zcash');
    expect(check(bobLabel)).toEqual({ kind: 'wrong-name', alias: 'alice.zcash' });
    const forBob = signRequest(request, 'bob.zcash', KEY);
    expect(check(forBob)).toEqual({ kind: 'wrong-name', alias: 'bob.zcash' });
    expect(requestSigBlocks(requestSigChip(check(forBob), match))).toBe(true);
  });

  test('a valid signature whose name pays another address does not match the name', () => {
    const fake = signRequest(
      nameRequestUri(OTHER_ADDR, 'alice.zcash'),
      'alice.zcash',
      requestKeyFromSeed('attacker'),
    );
    const sig = check(fake);
    expect(sig.kind).toBe('valid');
    const chip = requestSigChip(sig, { kind: 'mismatch', alias: 'alice.zcash' });
    expect(chip).toEqual({ kind: 'mismatch', alias: 'alice.zcash' });
    expect(requestSigBlocks(chip)).toBe(true);
    expect(
      requestSigChip(sig, { kind: 'nobody', alias: 'alice.zcash' }).kind,
    ).toBe('mismatch');
  });

  test('unsigned is shown as unsigned and does not block', () => {
    expect(check(request)).toEqual({ kind: 'unsigned' });
    expect(check(`${request}#other`)).toEqual({ kind: 'unsigned' });
    const chip = requestSigChip(check(request), match);
    expect(chip).toEqual({ kind: 'unsigned' });
    expect(requestSigBlocks(chip)).toBe(false);
    expect(requestSigChip(undefined, match)).toEqual({ kind: 'none' });
  });

  test('a malformed signature blocks', () => {
    for (const bad of [
      `${request}#zns-sig=v2.alice.zcash.x.y`,
      `${request}#zns-sig=v1.alice.zcash.short.short`,
      `${request}#zns-sig=v1`,
    ]) {
      expect(check(bad).kind).toBe('malformed');
      expect(requestSigBlocks(requestSigChip(check(bad), match))).toBe(true);
    }
  });

  test('a wallet that knows no signature pays the signed request as the unsigned one', async () => {
    const plain = await parseZcashURI(request, server);
    const withSig = await parseZcashURI(signed, server);
    expect(plain.kind).toBe('paymentTarget');
    expect(withSig).toEqual(plain);
    expect(withSig).toMatchObject({
      kind: 'paymentTarget',
      target: {
        address: ALICE_ADDR,
        amount: 1.5,
        label: 'alice.zcash',
        memoString: 'invoice 42',
      },
    });
  });
});
