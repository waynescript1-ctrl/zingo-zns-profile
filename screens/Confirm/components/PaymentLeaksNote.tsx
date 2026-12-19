import React, { useContext } from 'react';
import { View } from 'react-native';
import Banner from '@ui/widgets/Banner';
import Text from '@ui/primitives/Text';
import { space16 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import type { PaymentLeak } from '@app/uris/paymentLeaks';

type Props = { leaks: PaymentLeak[] };

/** The note on the review that lists what the payment shows outside the wallet. */
const PaymentLeaksNote = ({ leaks }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  if (leaks.length === 0) {
    return undefined;
  }
  const title = t('send.leaks-title');
  const lines = leaks.map(leak => ({ leak, text: t(`send.leak-${leak}`) }));
  return (
    <View
      testID="send.confirm.leaks"
      accessible
      accessibilityRole="summary"
      accessibilityLabel={[title, ...lines.map(line => line.text)].join('. ')}
      style={{ marginTop: space16 }}
    >
      <Banner
        tone={leaks.includes('transparent') ? 'warning' : 'info'}
        plain={!leaks.includes('transparent')}
        title={title}
      >
        {lines.map(({ leak, text }) => (
          <Text
            key={leak}
            testID={`send.confirm.leak-${leak}`}
            variant="caption"
            tone="muted"
          >
            {text}
          </Text>
        ))}
      </Banner>
    </View>
  );
};

export default PaymentLeaksNote;
