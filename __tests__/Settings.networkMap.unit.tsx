import 'react-native';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import {
  ContextAppLoadedProvider,
  defaultAppContextLoaded,
} from '@app/context';
import { ChainNameEnum } from '@app/AppState';
import type { TranslateType } from '@app/AppState';
import en from '@app/translations/en.json';
import es from '@app/translations/es.json';
import kk from '@app/translations/kk.json';
import pt from '@app/translations/pt.json';
import ru from '@app/translations/ru.json';
import tr from '@app/translations/tr.json';
import NetworkMap from '@screens/Settings/components/NetworkMap';
import { networkMap } from '@app/uris/networkMap';
import type { DestinationId, NymRoute } from '@app/uris/networkMap';
import { requestCounts } from '@app/uris/requestCounter';

const ui = (chain: ChainNameEnum, serverUri = 'https://zec.rocks:443') => (
  <ContextAppLoadedProvider
    value={{
      ...defaultAppContextLoaded,
      translate: (key: string): TranslateType => key,
    }}
  >
    <NetworkMap chain={chain} serverUri={serverUri} />
  </ContextAppLoadedProvider>
);

const IDS: DestinationId[] = [
  'lightwalletd',
  'nym',
  'zns',
  'zcashme',
  'price',
  'servers',
  'swap',
  'explorer',
];
const ROUTES: NymRoute[] = [
  'payments',
  'setting',
  'always',
  'wallet-open',
  'never',
  'browser',
  'entry',
];

describe('Where each request goes', () => {
  test('Tests that the list stays closed until the user opens it and closes again', () => {
    const view = render(ui(ChainNameEnum.mainChainName));
    expect(view.queryByTestId('settings.netmap-list')).toBeNull();
    fireEvent.press(view.getByTestId('settings.netmap-toggle'));
    expect(view.getByTestId('settings.netmap-list')).toBeTruthy();
    fireEvent.press(view.getByTestId('settings.netmap-toggle'));
    expect(view.queryByTestId('settings.netmap-list')).toBeNull();
  });

  test('Tests that every mainnet destination shows its hosts and its Nym route', () => {
    const view = render(ui(ChainNameEnum.mainChainName));
    fireEvent.press(view.getByTestId('settings.netmap-toggle'));
    for (const row of networkMap(
      ChainNameEnum.mainChainName,
      'https://zec.rocks:443',
    )) {
      expect(view.getByTestId(`settings.netmap.${row.id}`)).toBeTruthy();
      expect(
        view.getByTestId(`settings.netmap.${row.id}.nym`),
      ).toHaveTextContent(`settings.netmap-nym-${row.nym}`);
    }
    expect(view.getByTestId('settings.netmap.zcashme.hosts')).toHaveTextContent(
      'zcash.me',
    );
    expect(
      view.getByTestId('settings.netmap.lightwalletd.hosts'),
    ).toHaveTextContent('zec.rocks');
  });

  test('Tests that an offline wallet shows the server row with no host', () => {
    const view = render(ui(ChainNameEnum.mainChainName, ''));
    fireEvent.press(view.getByTestId('settings.netmap-toggle'));
    expect(view.getByTestId('settings.netmap.lightwalletd')).toBeTruthy();
    expect(view.queryByTestId('settings.netmap.lightwalletd.hosts')).toBeNull();
  });

  test('Tests that opening the list sends no request', () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const before = requestCounts();
    const view = render(ui(ChainNameEnum.mainChainName));
    fireEvent.press(view.getByTestId('settings.netmap-toggle'));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(requestCounts()).toEqual(before);
    fetchSpy.mockRestore();
  });

  const catalogs: [string, { settings: Record<string, unknown> }][] = [
    ['en', en],
    ['es', es],
    ['kk', kk],
    ['pt', pt],
    ['ru', ru],
    ['tr', tr],
  ];
  test.each(catalogs)(
    'Tests that the %s catalog has every text of the list',
    (_locale, catalog) => {
      const keys = [
        'netmap-title',
        'netmap-show',
        'netmap-hide',
        'netmap-note',
        ...IDS.flatMap(id => [
          `netmap-${id}-title`,
          `netmap-${id}-when`,
          `netmap-${id}-learns`,
        ]),
        ...ROUTES.map(route => `netmap-nym-${route}`),
        ...networkMap(ChainNameEnum.mainChainName, 'https://zec.rocks').flatMap(
          row => [`netmap-${row.id}-title`, `netmap-nym-${row.nym}`],
        ),
      ];
      for (const key of keys) {
        expect(typeof catalog.settings[key]).toBe('string');
      }
    },
  );
});
