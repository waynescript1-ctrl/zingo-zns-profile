let mockFile: string | null = null;

jest.mock('@app/services/appFiles', () => ({
  readAppFile: jest.fn(async () =>
    mockFile === null ? { kind: 'missing' } : { kind: 'text', text: mockFile },
  ),
  writeAppFile: jest.fn(async (_name: string, contents: string) => {
    mockFile = contents;
  }),
}));

jest.mock('@app/uris', () => ({
  serverUris: () => [
    { uri: 'https://mainnet.example:9067', chainName: 'main' },
  ],
}));

jest.mock('@app/walletBackend/utils/walletStore', () => ({
  activeWalletEntry: jest.fn(async () => ({ kind: 'none' })),
  updateWalletMeta: jest.fn(),
}));

import SettingsFileImpl from '@app/services/SettingsFileImpl';
import { SettingsNameEnum } from '@app/AppState';

describe('SettingsFileImpl localRegistry', () => {
  beforeEach(() => {
    mockFile = null;
  });

  test('Tests that Match names locally is off when the settings file has no saved value. Every existing install starts with it off.', async () => {
    mockFile = JSON.stringify({});
    expect((await SettingsFileImpl.readSettings()).localRegistry).toBe(false);
  });

  test('Tests that Match names locally saved on reads back on', async () => {
    mockFile = JSON.stringify({});
    await SettingsFileImpl.writeSettings(SettingsNameEnum.localRegistry, true);
    expect((await SettingsFileImpl.readSettings()).localRegistry).toBe(true);
  });
});
