/* eslint-disable react-native/no-inline-styles */
import React from 'react';
import { View } from 'react-native';
import type { Preview } from '@storybook/react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider, useTheme, themeTokens } from '@app/theme';
import { TextScaleContext } from '@ui/primitives/Text';
import { setStoryLocale } from '../.storybook/storyDecorators';

// On web, Storybook's story container sizes to content, so a `flex: 1`
// View collapses and the white iframe body shows through. Paint the page
// and stretch the root so the theme canvas fills the viewport.
const css = `
  html, body, #storybook-root {
    height: 100%;
    margin: 0;
    background: ${themeTokens.bgCanvas};
  }
`;
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
}

const Canvas: React.FunctionComponent<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, padding: 16, backgroundColor: colors.bgCanvas }}>
      {children}
    </View>
  );
};

const preview: Preview = {
  decorators: [
    // `parameters.textScale` simulates the OS text size: the web has none.
    // The `locale` global picks the catalog: `&globals=locale:kk` in the URL.
    (Story, { parameters, globals }) => {
      setStoryLocale(globals.locale);
      return (
        <SafeAreaProvider>
          <ThemeProvider>
            <TextScaleContext.Provider value={parameters.textScale ?? 1}>
              <Canvas>
                <Story />
              </Canvas>
            </TextScaleContext.Provider>
          </ThemeProvider>
        </SafeAreaProvider>
      );
    },
  ],
  globalTypes: {
    locale: {
      description: 'Catalog the stories read',
      toolbar: {
        title: 'Locale',
        icon: 'globe',
        items: [
          { value: 'en', title: 'English' },
          { value: 'kk', title: 'Қазақша' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { locale: 'en' },
  parameters: {
    layout: 'fullscreen',
    controls: {
      matchers: { color: /(background|color)$/i, date: /Date$/ },
    },
  },
};

export default preview;
