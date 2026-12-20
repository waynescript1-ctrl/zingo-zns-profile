import { sortMemo, splitReplyTo, type InboxRules } from '@app/uris/inboxFilter';

const ALICE = 'u1alice7wq3r9h0m4ld8x2kfz6tq5n0yp3c8vj';
const OTHER = 'u1other5k2m8d9x0q7w3e4r6t1y2u3i9o8p7a';
const reply = (address: string) => `\nReply to: \n${address}`;

const rules: InboxRules = {
  on: true,
  minZats: 50_000,
  names: { alice: ALICE },
};

describe('inboxFilter', () => {
  test('Tests that the body and the reply-to address split when Zingo appended one.', () => {
    expect(splitReplyTo(`hi${reply(ALICE)}`)).toEqual({ body: 'hi', replyTo: ALICE });
    expect(splitReplyTo('hi')).toEqual({ body: 'hi' });
    expect(splitReplyTo(`hi${reply('not an address')}`)).toEqual({ body: `hi${reply('not an address')}` });
  });

  test('Tests that a memo below the minimum is filtered when no saved name matches its reply-to address.', () => {
    expect(sortMemo('buy now', 1_000, rules)).toEqual({ kind: 'filtered', why: 'below-minimum' });
    expect(sortMemo(`buy now${reply(OTHER)}`, 1_000, rules)).toEqual({ kind: 'filtered', why: 'below-minimum' });
  });

  test('Tests that a memo at or above the minimum reaches the inbox from any sender.', () => {
    expect(sortMemo('paid question', 50_000, rules)).toEqual({ kind: 'inbox', why: 'paid' });
  });

  test('Tests that a small memo reaches the inbox when its reply-to address is the one saved for a name.', () => {
    expect(sortMemo(`lunch?${reply(ALICE)}`, 1, rules)).toEqual({ kind: 'inbox', why: 'known-name', name: 'alice' });
  });

  test('Tests that a memo naming a saved name is filtered when its reply-to address is another one. The amount does not let it through.', () => {
    expect(sortMemo(`it is alice.zcash, new wallet${reply(OTHER)}`, 1_000_000, rules)).toEqual({
      kind: 'filtered',
      why: 'name-mismatch',
      name: 'alice',
    });
    expect(sortMemo('it is alice.zcash', 1_000_000, rules)).toEqual({
      kind: 'filtered',
      why: 'name-mismatch',
      name: 'alice',
    });
  });

  test('Tests that a memo with a look-alike name or hidden characters is filtered whatever it paid.', () => {
    expect(sortMemo('from аlice.zcash', 1_000_000, rules)).toEqual({ kind: 'filtered', why: 'lookalike' });
    expect(sortMemo('pay u1ab\u200bcd', 1_000_000, rules)).toEqual({ kind: 'filtered', why: 'hidden-text' });
  });

  test('Tests that the filter lets everything through when it is off or the memo is empty.', () => {
    expect(sortMemo('spam', 0, { ...rules, on: false })).toEqual({ kind: 'inbox', why: 'off' });
    expect(sortMemo('  ', 0, rules)).toEqual({ kind: 'inbox', why: 'no-memo' });
  });

  test('Tests that a name inherited from Object.prototype gives no match when a memo mentions it.', () => {
    expect(sortMemo('ask constructor.zcash', 1, rules)).toEqual({ kind: 'filtered', why: 'below-minimum' });
  });
});
