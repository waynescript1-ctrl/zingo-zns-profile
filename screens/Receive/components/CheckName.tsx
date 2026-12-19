/* eslint-disable react-native/no-inline-styles */
import React, { useContext, useEffect, useRef, useState } from 'react';
import { Keyboard, Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {
  iconSizeSm,
  radiusMd,
  space4,
  space8,
  space12,
  space16,
  space20,
  useTheme,
} from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import Button from '@ui/primitives/Button';
import ButtonStack from '@ui/primitives/ButtonStack';
import Text from '@ui/primitives/Text';
import Card from '@ui/widgets/Card';
import TextField from '@ui/primitives/TextField';
import { SheetFooter } from '@ui/primitives/AppSheetModal';
import { VerifyCheckIcon } from '@ui/primitives/Icons/VerifyCheckIcon';
import { VerifyXIcon } from '@ui/primitives/Icons/VerifyXIcon';
import { isWalletAddress } from '@app/walletBackend';
import {
  checkOwnName,
  nameProofOf,
  type NameSelfCheck,
  type ZcashMeAnswer,
  type ZnsAnswer,
} from '@app/uris/nameSelfCheck';

type Line = {
  id: 'zns' | 'zcashme';
  kind: 'here' | 'elsewhere' | 'muted';
  text: string;
};

/** A mixnet failure reads as it does in the Send review. */
const MIXNET_KEY = 'send.zcashme-mixnet';

const lineKind = (answer: ZnsAnswer | ZcashMeAnswer): Line['kind'] =>
  answer.kind === 'here' || answer.kind === 'elsewhere' ? answer.kind : 'muted';

type Props = {
  /** Gets each check that finishes while the sheet is open. */
  onChecked?: (check: NameSelfCheck) => void;
};

/** The sheet where the user checks where ZNS and Zcash.me send payments for their own name. */
const CheckName = ({ onChecked }: Props) => {
  const { translate, zcashMeCheck, info } = useContext(ContextAppLoaded);
  const { colors } = useTheme();
  const t = (key: string) => translate(key) as string;
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState<NameSelfCheck | undefined>(undefined);
  /** The chain tip when the shown check ran, so the card keeps the height it was checked at. */
  const [checkedTip, setCheckedTip] = useState(0);
  /** The number of the latest check, raised again when the name changes or the sheet closes. */
  const asked = useRef(0);
  useEffect(
    () => () => {
      asked.current += 1;
    },
    [],
  );

  const run = async () => {
    Keyboard.dismiss();
    setBusy(true);
    const id = ++asked.current;
    const tip = info.latestBlock;
    const found = await checkOwnName(name, {
      isMine: isWalletAddress,
      zcashMe: zcashMeCheck,
    });
    if (id === asked.current) {
      onChecked?.(found);
      setCheck(found);
      setCheckedTip(tip);
      setBusy(false);
    }
  };

  const lines: Line[] =
    check?.kind === 'checked'
      ? [
          {
            id: 'zns' as const,
            kind: lineKind(check.zns),
            text: t(
              check.zns.kind === 'mixnet'
                ? MIXNET_KEY
                : `receive.checkname-zns-${check.zns.kind}`,
            ).replace('{name}', `${check.username}.zcash`),
          },
          ...(check.zcashMe.kind === 'off'
            ? []
            : [
                {
                  id: 'zcashme' as const,
                  kind: lineKind(check.zcashMe),
                  text: t(
                    check.zcashMe.kind === 'mixnet'
                      ? MIXNET_KEY
                      : check.zcashMe.kind === 'here' && check.zcashMe.verified
                        ? 'receive.checkname-zcashme-here-verified'
                        : `receive.checkname-zcashme-${check.zcashMe.kind}`,
                  ).replace('{name}', check.username),
                },
              ]),
        ]
      : [];

  const proof =
    check?.kind === 'checked' ? nameProofOf(check, checkedTip) : undefined;
  const proofLines = proof
    ? [
        t('receive.checkname-proof-title').replace(
          '{name}',
          `${proof.name}.zcash`,
        ),
        t('receive.checkname-proof-zns'),
        ...(proof.zcashMe
          ? [t(`receive.checkname-proof-zcashme-${proof.zcashMe}`)]
          : []),
        ...(proof.height
          ? [
              t('receive.checkname-proof-height').replace(
                '{height}',
                String(proof.height),
              ),
            ]
          : []),
        t('receive.checkname-proof-note'),
      ]
    : [];

  return (
    <View style={{ paddingHorizontal: space20 }}>
      <Text
        variant="caption"
        tone="muted"
        style={{ textAlign: 'center', marginBottom: space8 }}
      >
        {t('receive.checkname-sub')}
      </Text>
      <TextField
        testID="receive.checkname-input"
        label={t('receive.checkname')}
        placeholder={t('receive.checkname-placeholder')}
        value={name}
        onChangeText={text => {
          asked.current += 1;
          setName(text);
          setCheck(undefined);
          setBusy(false);
        }}
        autoCapitalize="none"
        maxLength={70}
        clearable
        clearLabel={t('clear')}
        error={check?.kind === 'error' ? t(check.errorKey) : undefined}
        onSubmitEditing={run}
        returnKeyType="search"
      />
      {lines.map(line => (
        <View
          key={line.id}
          testID={`receive.checkname-${line.kind}`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginTop: space8,
            gap: space8,
          }}
        >
          {line.kind === 'here' && (
            <VerifyCheckIcon size={iconSizeSm} color={colors.fgAccent} />
          )}
          {line.kind === 'elsewhere' && (
            <VerifyXIcon size={iconSizeSm} color={colors.fgDanger} />
          )}
          <Text
            variant="bodySmall"
            tone={
              line.kind === 'here'
                ? 'accent'
                : line.kind === 'elsewhere'
                  ? 'danger'
                  : 'muted'
            }
            style={{ flexShrink: 1 }}
          >
            {line.text}
          </Text>
        </View>
      ))}
      {proof && (
        <View testID="receive.checkname-proof" style={{ marginTop: space16 }}>
          <Card>
            {proofLines.map((line, index) => (
              <Text
                key={line}
                variant={index === 0 ? 'body' : 'bodySmall'}
                tone={index === proofLines.length - 1 ? 'muted' : undefined}
                style={{ marginTop: index === 0 ? 0 : space4 }}
              >
                {line}
              </Text>
            ))}
          </Card>
          <View
            testID="receive.checkname-proof-qr"
            style={{
              marginTop: space8,
              alignSelf: 'center',
              padding: space12,
              borderRadius: radiusMd,
              backgroundColor: colors.bgQrPaper,
            }}
          >
            <QRCode
              value={proofLines.join('\n')}
              size={160}
              ecl="M"
              color={colors.fgQrInk}
              backgroundColor={colors.bgQrPaper}
            />
          </View>
          <View style={{ marginTop: space8, alignItems: 'center' }}>
            <Button
              testID="receive.checkname-proof-share"
              variant="text"
              size="small"
              inline
              title={t('receive.checkname-proof-share')}
              onPress={() =>
                Share.share({ message: proofLines.join('\n') }).catch(
                  () => undefined,
                )
              }
            />
          </View>
        </View>
      )}
      <SheetFooter style={{ paddingHorizontal: space20 }}>
        <View style={{ marginTop: space16, marginBottom: space4 }}>
          <ButtonStack>
            <Button
              testID="receive.checkname-run"
              variant="primary"
              title={t('receive.checkname-run')}
              busy={busy}
              onPress={run}
              disabled={!name.trim()}
            />
          </ButtonStack>
        </View>
      </SheetFooter>
    </View>
  );
};

export default CheckName;
