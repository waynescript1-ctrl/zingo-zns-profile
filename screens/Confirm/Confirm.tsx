/* eslint-disable react-native/no-inline-styles */
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import Text from '@ui/primitives/Text';
import Button from '@ui/primitives/Button';
import ButtonStack from '@ui/primitives/ButtonStack';
import FullPanel from '@ui/widgets/FullPanel';
import AddressWords from '@ui/widgets/AddressWords';
import Banner from '@ui/widgets/Banner';
import { ArrowUpIcon } from '@ui/primitives/Icons/ArrowUpIcon';
import { space8, space16, useTheme } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import { useAuthorize } from '@app/hooks/useAuthorize';
import DetailRows, { DetailRow } from '@screens/Swap/components/DetailRows';
import NymNote from '@screens/Swap/components/NymNote';
import Avatar, { avatarCategoryOf } from '@ui/widgets/Avatar';
import { kindKey } from '@screens/Send/components/RecipientField';

import { AppDrawerParamList } from '@app/types';
import Utils from '@app/utils';
import { deliver } from '@app/navigation/results';
import { sendSubject } from '@screens/Send/sendSubject';
import { fiatQuote } from '@app/price/fiatQuote';
import { formatAmount, formatFiat } from '@app/utils/formatAmount';
import { sendPermit } from '@app/walletBackend/transforms/sendPermit';
import { isSameZnsAlias } from '@app/uris/znsName';
import { recipientContactOf } from '@app/uris/recipientContact';
import ZcashMeNote from '@screens/Confirm/components/ZcashMeNote';
import ZnsPinNote from '@screens/Confirm/components/ZnsPinNote';
import ZnsFreshNote from '@screens/Confirm/components/ZnsFreshNote';
import NameFacts from '@screens/Confirm/components/NameFacts';
import WhyNote from '@screens/Send/components/WhyNote';
import { WARNING_KEYS } from '@screens/Send/components/warningKeys';
import NymRecheckNote from '@screens/Confirm/components/NymRecheckNote';
import type { NymRecheck } from '@screens/Confirm/components/NymRecheckNote';
import { resolveZnsName, type ZnsResolution } from '@app/uris/resolveZnsName';
import { mixnetLookupsAvailable } from '@app/walletBackend/utils/mixnetHttp';
import Checkbox from '@ui/primitives/Checkbox';
import Aq1MemoHint from '@screens/Confirm/components/Aq1MemoHint';
import PaymentLeaksNote from '@screens/Confirm/components/PaymentLeaksNote';
import CheckedSummary from '@screens/Confirm/components/CheckedSummary';
import { checkedSummary } from '@app/uris/checkedSummary';
import {
  isTransparentAddress,
  paymentLeaks,
  profileRouteOf,
} from '@app/uris/paymentLeaks';
import { minutesSince } from '@app/uris/znsAge';
import {
  lookupZcashMe,
  zcashMeCheckFor,
  type ZcashMeCheck,
} from '@app/uris/zcashMeProfile';
import { currentLookupRoute } from '@app/uris/lookupRoute';
import type { LookupRoute } from '@app/uris/lookupTransport';
import { aq1HintFor } from '@app/utils/aq1Memo';
import {
  ChainNameEnum,
  Route,
  ProposalPoolsType,
  SnackbarDurationEnum,
} from '@app/AppState';
import { forgetZnsPin } from '@app/services/ZnsPinImpl';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

type ConfirmProps = NativeStackScreenProps<AppDrawerParamList, 'Confirm'>;

const poolCrossingKey = ({
  source,
  destination,
}: ProposalPoolsType): string | null => {
  if (source.length === 0 || destination.length === 0) {
    return null;
  }
  if (destination.includes('transparent')) {
    return 'send.deshielded';
  }
  return new Set([...source, ...destination]).size === 1
    ? 'send.private'
    : 'send.amountrevealed';
};

/**
 * The review of a send, in the full panel: who it goes to with their avatar,
 * the amount at 36 with its value, then privacy, memo, fee and total; a
 * note lists what the payment shows outside the wallet, and the Nym note
 * says the send goes through the mixnet.
 */
const Confirm: React.FunctionComponent<ConfirmProps> = ({
  navigation,
  route,
}) => {
  const context = useContext(ContextAppLoaded);
  const {
    info,
    translate,
    zecPrice,
    defaultUnifiedAddress,
    server,
    addressBook,
    addLastSnackbar,
  } = context;
  const { colors } = useTheme();
  const t = (key: string) => translate(key) as string;
  const quote = fiatQuote(zecPrice, server, server.chainName);
  const permit = sendPermit(context);

  const authorize = useAuthorize();
  /** One press sends once, however long the device lock takes to answer. */
  const sending = useRef(false);

  const {
    calculatedFee,
    proposalPools,
    sendAllAmount,
    sendPageState,
    znsCheck = { kind: 'none' },
    zcashMe = { kind: 'none' },
    zcashMeAsk,
    znsPin = { kind: 'unpinned' },
    znsFresh = { kind: 'none' },
    znsUnread,
    checkedAt = {},
    lookups = {},
    memoDropped = false,
    label,
  } = route.params;
  const to = sendPageState.toaddr;
  /** The user dropped the saved address of the recipient's name on this review. */
  const [pinForgotten, setPinForgotten] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  /** The second look at a clearnet name answer over Nym, asked on this review. */
  const [nymCheck, setNymCheck] = useState<NymRecheck>({ kind: 'idle' });
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  /** Offers the Nym look when the name came over clearnet and this phone can reach the mixnet. */
  const [nymOffered] = useState(
    () =>
      !!to.znsAlias &&
      lookups.name === 'clearnet' &&
      server.chainName === ChainNameEnum.mainChainName &&
      mixnetLookupsAvailable(),
  );
  /** True while Check again over Nym waits, so no send starts before its answer. */
  const nymBusy = useRef(false);
  const checkOverNym = async () => {
    if (sending.current) {
      return;
    }
    nymBusy.current = true;
    setNymCheck({ kind: 'checking' });
    const found = await resolveZnsName(to.znsAlias, server.chainName, {
      fresh: true,
      route: 'nym',
    }).catch((): ZnsResolution => ({ ok: false, reason: 'mixnet' }));
    nymBusy.current = false;
    if (!mounted.current) {
      return;
    }
    if (!found.ok && found.reason === 'not-found') {
      setAcknowledged(false);
      setNymCheck({ kind: 'missing' });
    } else if (!found.ok) {
      setNymCheck({ kind: 'failed' });
    } else if (found.address === to.to) {
      setNymCheck({ kind: 'same' });
    } else {
      setAcknowledged(false);
      setNymCheck({ kind: 'differs', address: found.address });
    }
  };
  /** Shows the pin note for a repointed name the contact check missed, or for a name registered again. */
  const pinNote =
    (znsPin.kind === 'changed' && znsCheck.kind !== 'changed') ||
    znsPin.kind === 'reregistered' ||
    znsPin.kind === 'unread';
  /** Whether a ZNS note on the review shows the tick box. */
  const znsAck =
    pinNote ||
    znsCheck.kind === 'changed' ||
    znsFresh.kind === 'fresh-lookalike' ||
    nymCheck.kind === 'differs' ||
    nymCheck.kind === 'missing';

  const forgetPin = (name: string) =>
    forgetZnsPin(name)
      .then(() => {
        setPinForgotten(true);
        addLastSnackbar(
          t('send.zns-pin-forgot').replace('{name}', to.znsAlias || name),
          SnackbarDurationEnum.short,
        );
      })
      .catch(() => undefined);

  const memoTotal = Utils.buildMemo(
    to.memo,
    to.includeUAMemo,
    defaultUnifiedAddress,
  );
  const amount = Utils.parseStringLocaleToNumberFloat(to.amount);
  const total = amount + calculatedFee;

  const contact = useMemo(
    () => recipientContactOf(to.to, to.znsAlias, addressBook, server.chainName),
    [addressBook, to.to, to.znsAlias, server.chainName],
  );
  /** The one-time Zcash.me check the user asked for on this review. */
  const [asked, setAsked] = useState<
    | { kind: 'idle' }
    | { kind: 'asking' }
    | { kind: 'done'; check: ZcashMeCheck; route: LookupRoute }
  >({ kind: 'idle' });
  const askStop = useRef(new AbortController());
  useEffect(() => () => askStop.current.abort(), []);
  const askZcashMe = async (name: string) => {
    setAsked({ kind: 'asking' });
    const current = currentLookupRoute();
    const lookup = await lookupZcashMe(name, {
      signal: askStop.current.signal,
    });
    if (lookup.kind === 'aborted') {
      return;
    }
    const check = zcashMeCheckFor(name, lookup, to.to);
    if (check.kind === 'other-address') {
      setAcknowledged(false);
    }
    setAsked({
      kind: 'done',
      check,
      route: profileRouteOf(lookup, current),
    });
  };
  const profileCheck = asked.kind === 'done' ? asked.check : zcashMe;
  /** The payment waits for the tick while the review warns of a new address, a new registration, a fresh look-alike name or a profile with another address. */
  const ackNeeded = znsAck || profileCheck.kind === 'other-address';
  const now = Date.now();
  const nameAge = to.znsAlias ? minutesSince(checkedAt.name, now) : undefined;
  const profileAge = minutesSince(checkedAt.profile, now);
  const leaks = paymentLeaks({
    to: to.to,
    memo: memoDropped || memoTotal !== '',
    lookups:
      asked.kind === 'done' ? { ...lookups, profile: asked.route } : lookups,
  });
  const who = contact?.label ?? (to.znsAlias || '');
  const summary = checkedSummary({
    alias: to.znsAlias,
    contactName:
      !!to.znsAlias &&
      !!contact?.znsAlias &&
      isSameZnsAlias(contact.znsAlias, to.znsAlias),
    znsCheck,
    nameRoute: lookups.name,
    nameAt: checkedAt.name,
    znsPin,
    pinForgotten,
    label,
    ageUnknown: znsFresh.kind === 'age-unknown',
    now,
  });

  const close = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  // Send, beneath this screen, runs the proposal once more on entry.
  useEffect(() => {
    deliver('send.propose', '');
  }, []);

  const privacyKey = poolCrossingKey(proposalPools);
  const unit = info.currencyName;
  const rows: DetailRow[] = [
    {
      label: t('send.confirm-privacy-level'),
      value: privacyKey ? t(privacyKey) : '-',
      badge: t('send.nym-enhanced'),
    },
    ...(memoTotal
      ? [{ label: t('send.memo'), value: memoTotal, wrap: true }]
      : []),
    {
      label: t('send.network-fee'),
      value: `${formatAmount(calculatedFee)} ${unit}`,
    },
    { label: t('send.total'), value: `${formatAmount(total)} ${unit}` },
  ];

  const avatar = contact ? (
    <Avatar
      kind="contact"
      name={contact.label}
      category={avatarCategoryOf(contact.color)}
      size="lg"
    />
  ) : to.znsAlias ? (
    <Avatar
      kind="contact"
      name={to.znsAlias}
      category={avatarCategoryOf(to.znsAlias)}
      size="lg"
    />
  ) : (
    <Avatar kind="icon" icon={ArrowUpIcon} size="lg" />
  );

  return (
    <FullPanel
      title={t('send.review')}
      onBack={close}
      testID="send.confirm.scroll-view"
      footer={
        <View>
          {permit.kind === 'error' && (
            <Text
              testID="send.confirm.refusal"
              variant="caption"
              tone="muted"
              style={{ textAlign: 'center', marginBottom: 12 }}
            >
              {t(permit.errorKey)}
            </Text>
          )}
          <ButtonStack>
            <Button variant="quiet" title={t('cancel')} onPress={close} />
            <Button
              testID="send.confirm.button"
              variant="nym"
              title={
                znsCheck.kind === 'changed'
                  ? t('send.confirm-nym-new')
                  : sendAllAmount
                    ? t('send.confirm-nym-all')
                    : t('send.confirm-nym')
              }
              onPress={async () => {
                if (sending.current || nymBusy.current) {
                  return;
                }
                sending.current = true;
                if (!(await authorize()) || nymBusy.current) {
                  sending.current = false;
                  return;
                }
                // The review leaves the stack: back from the sending screen
                // never reopens a send that has gone.
                navigation.replace(Route.Computing, {
                  subject: sendSubject(
                    to,
                    addressBook,
                    defaultUnifiedAddress,
                    server.chainName,
                  ),
                });
                deliver('send.confirm', '');
              }}
              disabled={
                permit.kind === 'error' ||
                (ackNeeded && !acknowledged) ||
                nymCheck.kind === 'checking'
              }
            />
          </ButtonStack>
        </View>
      }
    >
      <View style={{ alignItems: 'center', paddingTop: 8 }}>
        <View style={{ marginBottom: 12 }}>{avatar}</View>
        <Text
          variant="caption"
          style={{
            color: colors.fgNym,
            fontWeight: '600',
            textTransform: 'uppercase',
            marginBottom: 8,
          }}
        >
          {t('send.nym-processing-title')}
        </Text>
        <Text
          variant="bodyStrong"
          style={{ fontWeight: '600', textAlign: 'center' }}
        >
          {who ? (
            t('send.sending-to').replace('{who}', who)
          ) : (
            <>
              {t('send.sending-to').replace('{who}', '')}
              <Text variant="address">{Utils.trimToSmall(to.to, 6)}</Text>
            </>
          )}
        </Text>
        <Text
          variant="caption"
          tone="muted"
          style={{ marginTop: 4, textAlign: 'center' }}
        >
          {who ? (
            <>
              <Text variant="address">{Utils.trimToSmall(to.to, 6)}</Text>
              {` · ${t(kindKey(to.to))}`}
            </>
          ) : (
            t(kindKey(to.to))
          )}
        </Text>
        <View style={{ marginTop: space8 }}>
          <AddressWords testID="send.confirm.words" address={to.to} compact />
        </View>
        <Text
          testID="send.confirm.amount"
          variant="balance"
          style={{ marginTop: 12, fontVariant: ['tabular-nums'] }}
        >
          {formatAmount(amount)}
          <Text variant="subtitle" tone="muted">{` ${unit}`}</Text>
        </Text>
        {quote.kind === 'quote' && (
          <Text
            testID="send.confirm.fiat"
            variant="bodySmall"
            tone="muted"
            style={{ marginTop: 4, fontVariant: ['tabular-nums'] }}
          >
            {formatFiat(amount * quote.price, quote.currency)}
          </Text>
        )}
      </View>
      <View style={{ marginTop: 24 }}>
        <DetailRows rows={rows} />
      </View>
      <Aq1MemoHint hint={aq1HintFor(to.memo, memoTotal)} />
      {znsCheck.kind === 'changed' && (
        <View testID="send.confirm.zns-changed" style={{ marginTop: space16 }}>
          <Banner
            tone="warning"
            title={t('send.zns-changed-title').replace(
              '{name}',
              znsCheck.alias,
            )}
          >
            {t('send.zns-changed').replace(
              '{previous}',
              Utils.trimToSmall(znsCheck.previous, 6),
            )}
          </Banner>
          <WhyNote topic={WARNING_KEYS['contact-changed'].why} />
          {!pinNote && (
            <Checkbox
              testID="send.confirm.zns-changed-ack"
              label={t(WARNING_KEYS['contact-changed'].tick ?? '')}
              checked={acknowledged}
              onChange={setAcknowledged}
            />
          )}
        </View>
      )}
      {pinNote && (
        <ZnsPinNote
          check={znsPin}
          alias={to.znsAlias}
          onForget={pinForgotten ? undefined : forgetPin}
          acknowledged={acknowledged}
          onAcknowledge={setAcknowledged}
        />
      )}
      <ZnsFreshNote
        check={znsFresh}
        alias={to.znsAlias}
        withAck={!pinNote && znsCheck.kind !== 'changed'}
        acknowledged={acknowledged}
        onAcknowledge={setAcknowledged}
      />
      {nymOffered && (
        <NymRecheckNote
          check={nymCheck}
          alias={to.znsAlias}
          address={to.to}
          onCheck={checkOverNym}
          withAck={
            !pinNote &&
            znsCheck.kind !== 'changed' &&
            znsFresh.kind !== 'fresh-lookalike'
          }
          acknowledged={acknowledged}
          onAcknowledge={setAcknowledged}
        />
      )}
      <NameFacts
        alias={to.znsAlias}
        publicAddress={isTransparentAddress(to.to)}
        checkedMinutes={nameAge}
      />
      {znsUnread && znsPin.kind !== 'unread' && (
        <Text
          testID="send.confirm.zns-unread"
          variant="caption"
          tone="muted"
          style={{ marginTop: space16, textAlign: 'center' }}
        >
          {t('send.zns-unread').replace('{name}', to.znsAlias || znsUnread)}
        </Text>
      )}
      {znsUnread && znsPin.kind !== 'unread' && (
        <WhyNote topic={WARNING_KEYS.unchecked.why} center />
      )}
      {znsCheck.kind === 'unchecked' && (
        <Text
          testID="send.confirm.zns-unchecked"
          variant="caption"
          tone="muted"
          style={{ marginTop: space16, textAlign: 'center' }}
        >
          {t('send.zns-unchecked').replace('{name}', znsCheck.alias)}
        </Text>
      )}
      {znsCheck.kind === 'unchecked' && (
        <WhyNote topic={WARNING_KEYS.unchecked.why} center />
      )}
      <ZcashMeNote
        check={profileCheck}
        address={to.to}
        withAck={!znsAck}
        acknowledged={acknowledged}
        onAcknowledge={setAcknowledged}
      />
      {asked.kind !== 'done' &&
        zcashMe.kind !== 'none' &&
        zcashMe.kind !== 'unchecked' &&
        profileAge !== undefined && (
          <Text
            testID="send.confirm.profile-age"
            variant="caption"
            tone="muted"
            style={{ marginTop: space8, textAlign: 'center' }}
          >
            {t('send.profile-age').replace('{n}', String(profileAge))}
          </Text>
        )}
      {zcashMeAsk && asked.kind !== 'done' && (
        <View style={{ marginTop: space16, alignItems: 'center' }}>
          <Button
            testID="send.confirm.zcashme-ask"
            variant="text"
            size="small"
            inline
            busy={asked.kind === 'asking'}
            disabled={asked.kind === 'asking'}
            title={t('send.zcashme-ask').replace('{name}', zcashMeAsk)}
            onPress={() => askZcashMe(zcashMeAsk)}
          />
        </View>
      )}
      {zcashMeAsk && asked.kind === 'done' && asked.check.kind === 'none' && (
        <Text
          testID="send.confirm.zcashme-none"
          variant="caption"
          tone="muted"
          style={{ marginTop: space16, textAlign: 'center' }}
        >
          {t('send.zcashme-none').replace('{name}', zcashMeAsk)}
        </Text>
      )}
      <CheckedSummary summary={summary} />
      <PaymentLeaksNote leaks={leaks} />
      <View style={{ marginTop: space16 }}>
        <NymNote text={t('send.nym-warning')} />
      </View>
    </FullPanel>
  );
};

export default Confirm;
