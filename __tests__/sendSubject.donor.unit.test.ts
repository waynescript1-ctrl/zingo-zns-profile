jest.mock('@app/RPCModule', () => ({ __esModule: true, default: {} }));

import { ChainNameEnum, ToAddrClass } from '@app/AppState';
import { sendSubject } from '@screens/Send/sendSubject';

const UA = 'u1fundreplyaddress';
const to = (memo: string, includeUAMemo = false) => {
  const addr = new ToAddrClass(0);
  addr.to = 'u1fund';
  addr.amount = '0.5';
  addr.memo = memo;
  addr.includeUAMemo = includeUAMemo;
  return addr;
};

describe('sendSubject donor', () => {
  test('Tests that a send whose memo is an AQ1 donation carries its donor code', () => {
    expect(
      sendSubject(
        to('AQ1|baspana-almaty|7KQ2M9XD|hi', true),
        [],
        UA,
        ChainNameEnum.mainChainName,
      ).donor,
    ).toEqual({ kind: 'donation', slug: 'baspana-almaty', code: '7KQ2M9XD' });
  });

  test('Tests that a vote carries its donor code until the reply-to address breaks it', () => {
    const vote = 'AQ1|baspana-almaty|VOTE|P1|05VA0QHP|yes|0.7NS9NANXQWWV3HWA';
    expect(
      sendSubject(to(vote), [], UA, ChainNameEnum.mainChainName).donor?.kind,
    ).toBe('vote');
    expect(
      sendSubject(to(vote, true), [], UA, ChainNameEnum.mainChainName).donor,
    ).toBeUndefined();
  });

  test('Tests that a plain memo or a spend carries no donor code', () => {
    expect(
      sendSubject(to('thanks'), [], UA, ChainNameEnum.mainChainName).donor,
    ).toBeUndefined();
    expect(
      sendSubject(
        to('AQ1|baspana-almaty|OUT|rent'),
        [],
        UA,
        ChainNameEnum.mainChainName,
      ).donor,
    ).toBeUndefined();
  });
});
