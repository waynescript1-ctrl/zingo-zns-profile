jest.mock('@app/utils', () => ({
  __esModule: true,
  default: {
    isValidAddress: jest.fn(async () => ({
      isValid: true,
      shieldedOnlyUA: '',
      reach: 'payable',
    })),
    isValidOrchardOrSaplingAddress: jest.fn(async () => true),
  },
}));

import { ChainNameEnum, remoteServer } from '@app/AppState';
import ZcashURITargetClass from '@app/uris/classes/ZcashURITargetClass';
import parseZcashURI from '@app/uris/parseZcashURI';
import { linkSendState } from '@app/LoadedApp/linkSendState';

const LINK =
  'zcash:u1ctp4e3fcxlg8dz0pu97chtyudk2yf3pgry7z29kj95x94swjfyym4jt8x2ztaum3h74ukvfkj5r866yswag8zz2e8z2urgvp2yvmw4jj?label=aaron.zec';

describe('linkSendState', () => {
  test('Tests that a zcash: link fills the address, the amount, the memo and the label of its request', () => {
    const target = new ZcashURITargetClass('u1link', 0.5, 'hi');
    target.label = 'aaron.zec';
    const { toaddr } = linkSendState(target);
    expect(toaddr.to).toBe('u1link');
    expect(toaddr.amount).toBe('0.5');
    expect(toaddr.memo).toBe('hi');
    expect(toaddr.uriLabel).toBe('aaron.zec');
  });

  test('Tests that a zcash: link keeps its memo as the request memo for the AQ1 line', () => {
    const { toaddr } = linkSendState(
      new ZcashURITargetClass('u1link', 0.5, 'AQ1|baspana-almaty|7KQ2M9XD|hi'),
    );
    expect(toaddr.uriMemo).toBe('AQ1|baspana-almaty|7KQ2M9XD|hi');
    expect(
      linkSendState(new ZcashURITargetClass('u1link')).toaddr.uriMemo,
    ).toBe('');
  });

  test('Tests that a link without a label leaves the label empty', () => {
    expect(
      linkSendState(new ZcashURITargetClass('u1link')).toaddr.uriLabel,
    ).toBe('');
  });

  test('Tests that the label of a parsed link reaches the Send state', async () => {
    const parsed = await parseZcashURI(
      LINK,
      remoteServer('https://zec.rocks:443', ChainNameEnum.mainChainName),
    );
    expect(parsed.kind).toBe('paymentTarget');
    if (parsed.kind === 'paymentTarget') {
      expect(linkSendState(parsed.target).toaddr.uriLabel).toBe('aaron.zec');
    }
  });
});
