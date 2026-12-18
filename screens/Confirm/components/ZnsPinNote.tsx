import React, { useContext } from 'react';
import { View } from 'react-native';
import Banner from '@ui/widgets/Banner';
import { space16 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import type { ZnsPinCheck } from '@app/uris/znsPin';

type Props = { check: ZnsPinCheck; alias: string };

/** The warning for a ZNS name that pointed to another address at the last payment. */
const ZnsPinNote = ({ check, alias }: Props) => {
  const { translate } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  if (check.kind !== 'changed') {
    return null;
  }
  return (
    <View testID="send.confirm.zns-pin-changed" style={{ marginTop: space16 }}>
      <Banner
        tone="warning"
        title={t('send.zns-pin-changed-title').replace(
          '{name}',
          alias || check.name,
        )}
      >
        {t('send.zns-pin-changed')}
      </Banner>
    </View>
  );
};

export default ZnsPinNote;
