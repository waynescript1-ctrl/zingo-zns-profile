import { Base64 } from 'js-base64';
import {
  MAX_LOGIN_ZATS,
  MAX_TTL_S,
  answerChallenge,
  createVerifier,
  loginMemoText,
  parseLoginMemo,
  readEnterRequest,
} from '@app/uris/payLogin';

const SERVICE_ADDR = 'utest1service9q8w7e6r5t4y3u2i1o0p';
const NOW = 1_800_000_000;

const counter = () => {
  let n = 0;
  return () => {
    n += 1;
    const bytes = new Uint8Array(16);
    bytes[15] = n;
    return bytes;
  };
};

const verifier = (clock = { t: NOW }, minZats = 10_000) => ({
  clock,
  v: createVerifier({
    service: 'forum.example',
    minZats,
    now: () => clock.t,
    random: counter(),
  }),
});

const memoOf = (uri: string): string =>
  Base64.decode(/[?&]memo=([^&]*)/.exec(uri)?.[1] ?? '');

describe('payLogin', () => {
  test('Tests that a challenge memo reads back as the same fields when it is written and parsed.', () => {
    const { v } = verifier();
    const c = v.challenge('alice');
    expect(parseLoginMemo(loginMemoText(c))).toEqual({ ok: true, memo: c });
  });

  test('Tests that the parser reads only the first line when Zingo appended a reply-to address.', () => {
    const { v } = verifier();
    const c = v.challenge('alice');
    const read = parseLoginMemo(`${loginMemoText(c)}\nReply to: \nutest1abc`);
    expect(read).toEqual({ ok: true, memo: c });
  });

  test('Tests that the parser refuses memos with a bad nonce, an extra field or an unknown kind.', () => {
    expect(parseLoginMemo('hello')).toEqual({ ok: false, error: 'not-login' });
    for (const bad of [
      'ZLOGIN1 challenge forum.example abc 1800000300 alice',
      'ZLOGIN1 challenge forum.example 00000000000000000000000000000001 1800000300',
      'ZLOGIN1 enter forum.example 00000000000000000000000000000001 1800000300 alice',
      'ZLOGIN1 grant forum.example 00000000000000000000000000000001 1800000300',
      'ZLOGIN1 challenge Forum.example 00000000000000000000000000000001 1800000300 alice',
      'ZLOGIN1 challenge forum.example 00000000000000000000000000000001 1800000300 Alice',
    ]) {
      expect(parseLoginMemo(bad)).toEqual({ ok: false, error: 'malformed' });
    }
  });

  test('Tests that the name holder logs in when the wallet pays the challenge back. The full round runs through the verifier.', () => {
    const { v } = verifier();
    const c = v.challenge('alice');
    const answer = answerChallenge(loginMemoText(c), 'alice', SERVICE_ADDR, 10_000, NOW + 5);
    expect(answer.ok).toBe(true);
    if (!answer.ok) {
      return;
    }
    expect(answer.uri.startsWith(`zcash:${SERVICE_ADDR}?amount=0.0001&memo=`)).toBe(true);
    const memo = memoOf(answer.uri);
    expect(memo).toBe(loginMemoText({ ...c, kind: 'response' }));
    expect(v.accept({ txid: 'a1', memo, zats: 10_000 })).toEqual({
      ok: true,
      kind: 'name',
      name: 'alice',
      nonce: c.nonce,
    });
    expect(v.pendingCount()).toBe(0);
  });

  test('Tests that the verifier refuses a second note with the same nonce or the same txid.', () => {
    const { v } = verifier();
    const c = v.challenge('alice');
    const memo = loginMemoText({ ...c, kind: 'response' });
    expect(v.accept({ txid: 'a1', memo, zats: 10_000 }).ok).toBe(true);
    expect(v.accept({ txid: 'a2', memo, zats: 10_000 })).toEqual({ ok: false, reason: 'replay' });
    const d = v.challenge('bob');
    expect(
      v.accept({ txid: 'a1', memo: loginMemoText({ ...d, kind: 'response' }), zats: 10_000 }),
    ).toEqual({ ok: false, reason: 'replay' });
  });

  test('Tests that the verifier refuses a response after its stored expiry when the memo carries a later one.', () => {
    const { v, clock } = verifier();
    const c = v.challenge('alice');
    clock.t = c.expires + 1;
    const memo = loginMemoText({ ...c, kind: 'response', expires: c.expires + 9999 });
    expect(v.accept({ txid: 'a1', memo, zats: 10_000 })).toEqual({ ok: false, reason: 'expired' });
  });

  test('Tests that the verifier refuses an underpaid note, a foreign service, an unknown nonce, the challenge echoed back and another name.', () => {
    const { v } = verifier();
    const c = v.challenge('alice');
    const response = { ...c, kind: 'response' as const };
    expect(v.accept({ txid: 't1', memo: loginMemoText(response), zats: 9_999 })).toEqual({ ok: false, reason: 'underpaid' });
    expect(v.accept({ txid: 't2', memo: loginMemoText({ ...response, service: 'other.example' }), zats: 10_000 })).toEqual({ ok: false, reason: 'wrong-service' });
    expect(v.accept({ txid: 't3', memo: loginMemoText({ ...response, nonce: 'f'.repeat(32) }), zats: 10_000 })).toEqual({ ok: false, reason: 'unknown-nonce' });
    expect(v.accept({ txid: 't4', memo: loginMemoText(c), zats: 10_000 })).toEqual({ ok: false, reason: 'wrong-kind' });
    expect(v.accept({ txid: 't5', memo: loginMemoText({ ...response, name: 'mallory' }), zats: 10_000 })).toEqual({ ok: false, reason: 'wrong-name' });
    expect(v.accept({ txid: 't6', memo: loginMemoText(response), zats: 10_000 }).ok).toBe(true);
  });

  test('Tests that the wallet refuses to answer a challenge for another name, an expired one or one that asks too much.', () => {
    const { v } = verifier();
    const c = v.challenge('alice');
    const text = loginMemoText(c);
    expect(answerChallenge(text, 'bob', SERVICE_ADDR, 10_000, NOW)).toEqual({ ok: false, error: 'malformed' });
    expect(answerChallenge(text, 'alice', SERVICE_ADDR, 10_000, c.expires + 61)).toEqual({ ok: false, error: 'expired' });
    expect(answerChallenge(text, 'alice', SERVICE_ADDR, MAX_LOGIN_ZATS + 1, NOW)).toEqual({ ok: false, error: 'amount' });
    expect(answerChallenge(text, 'alice', 'utest1 bad', 10_000, NOW)).toEqual({ ok: false, error: 'address' });
  });

  test('Tests that the wallet refuses a challenge that expires further out than the longest allowed window.', () => {
    const memo = loginMemoText({
      kind: 'challenge',
      service: 'forum.example',
      nonce: '0'.repeat(32),
      expires: NOW + MAX_TTL_S + 3600,
      name: 'alice',
    });
    expect(answerChallenge(memo, 'alice', SERVICE_ADDR, 10_000, NOW)).toEqual({ ok: false, error: 'expired' });
  });

  test('Tests that pay to enter logs in the nonce once when the payer sends the request memo.', () => {
    const { v } = verifier();
    const e = v.enter();
    const text = loginMemoText(e);
    expect(readEnterRequest(text, 10_000, NOW)).toEqual({ ok: true, memo: e });
    expect(readEnterRequest(text, 0, NOW)).toEqual({ ok: false, error: 'amount' });
    expect(v.accept({ txid: 'e1', memo: text, zats: 10_000 })).toEqual({ ok: true, kind: 'enter', nonce: e.nonce });
    expect(v.accept({ txid: 'e2', memo: text, zats: 10_000 })).toEqual({ ok: false, reason: 'replay' });
  });

  test('Tests that the verifier refuses to issue with a random source of the wrong length.', () => {
    const v = createVerifier({
      service: 'forum.example',
      minZats: 1,
      now: () => NOW,
      random: () => new Uint8Array(8),
    });
    expect(() => v.enter()).toThrow('random');
  });
});
