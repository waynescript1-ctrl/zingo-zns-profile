/* eslint-disable react-native/no-inline-styles */
import React, { useContext } from 'react';
import { Share, View } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import QRCode from 'react-native-qrcode-svg';
import {
  radiusMd,
  space8,
  space12,
  space16,
  space20,
  useTheme,
} from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import { SnackbarDurationEnum } from '@app/AppState';
import { nameRequestUri } from '@app/uris/nameRequest';
import Utils from '@app/utils';
import Button from '@ui/primitives/Button';
import Text from '@ui/primitives/Text';
import { CopyIcon } from '@ui/primitives/Icons/CopyIcon';

type Props = {
  address: string;
  /** The user's ZNS name that Check my name found on `address`. */
  alias: string;
  /** The zcash: link Share my name sends, absent when the check did not prove the name on `address`. */
  shareUri?: string;
};

/** A ZIP-321 request for the address with the user's ZNS name as its label, as a QR and a copy. */
export default function NameRequest({ address, alias, shareUri }: Props) {
  const { translate, addLastSnackbar } = useContext(ContextAppLoaded);
  const { colors } = useTheme();
  const t = (key: string) => translate(key) as string;
  const uri = nameRequestUri(address, alias);

  return (
    <View
      testID="receive.name-request"
      style={{ paddingHorizontal: space20, alignItems: 'center', gap: space12 }}
    >
      <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
        {t('receive.name-request-sub').replace('{name}', alias)}
      </Text>
      <View
        testID="receive.name-request-qr"
        style={{
          padding: space12,
          borderRadius: radiusMd,
          backgroundColor: colors.bgQrPaper,
        }}
      >
        <QRCode
          value={uri}
          size={200}
          ecl="M"
          color={colors.fgQrInk}
          backgroundColor={colors.bgQrPaper}
        />
      </View>
      <Text
        testID="receive.name-request-uri"
        variant="address"
        style={{ textAlign: 'center' }}
      >
        {nameRequestUri(Utils.trimToSmall(address, 10), alias)}
      </Text>
      <View
        style={{
          alignSelf: 'stretch',
          marginTop: space8,
          marginBottom: space16,
        }}
      >
        <Button
          testID="receive.name-request-copy"
          variant="secondary"
          icon={CopyIcon}
          title={t('receive.name-request-copy')}
          onPress={() => {
            Clipboard.setString(uri);
            addLastSnackbar(
              t('receive.name-request-copied'),
              SnackbarDurationEnum.short,
            );
          }}
        />
        {!!shareUri && (
          <Button
            testID="receive.name-share"
            variant="text"
            title={t('receive.name-share')}
            onPress={() =>
              Share.share({ message: shareUri }).catch(() => undefined)
            }
          />
        )}
      </View>
    </View>
  );
}
