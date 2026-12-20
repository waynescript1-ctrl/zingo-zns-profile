/* eslint-disable react-native/no-inline-styles */
import React, { useContext, useEffect, useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { space4, space8, space12, space16, space20 } from '@app/theme';
import { ContextAppLoaded } from '@app/context';
import { ChainNameEnum, GlobalConst } from '@app/AppState';
import Button from '@ui/primitives/Button';
import ButtonStack from '@ui/primitives/ButtonStack';
import Chip from '@ui/primitives/Chip';
import Text from '@ui/primitives/Text';
import TextField from '@ui/primitives/TextField';
import { SheetFooter } from '@ui/primitives/AppSheetModal';
import Banner from '@ui/widgets/Banner';
import Card from '@ui/widgets/Card';
import { isWalletAddress } from '@app/walletBackend';
import { parseZcashURI } from '@app/uris';
import { linkSendState } from '@app/LoadedApp/linkSendState';
import AddressBookFileImpl from '@app/services/AddressBookFileImpl';
import { fetchFiatPrice } from '@app/price/fiatPrice';
import Utils from '@app/utils';
import { networkOf } from '@app/uris/resolveZnsName';
import {
  ADDRESS_REPLY_ZATS,
  CHALLENGE_FEE_ZATS,
  claimMemo,
  claimState,
  isRequestAddress,
  openChallenges,
  otpMemo,
  pendingClaimOf,
  priceUsd,
  quoteZats,
  reconcilePendingClaim,
  registrableName,
  sentRequests,
  treasuryUri,
  unansweredClaim,
  updateMemo,
  zecText,
  type Availability,
  type ClaimState,
  type OtpChallenge,
  type PendingClaim,
  type ZnsTerm,
} from '@app/uris/znsRegister';
import { lookupName, nameAvailability } from '@app/uris/znsRegisterLookup';
import {
  clearPendingClaim,
  readPendingClaim,
  writePendingClaim,
} from '@app/services/ZnsPendingClaimImpl';

type Props = {
  /** The address a new name points at: the one Receive shows. */
  address: string;
  /** Closes the sheet and opens Send with the request. */
  onSend: () => void;
};

type Step =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'refused'; key: string }
  | { kind: 'checked'; name: string; found: Availability; usdPerZec: number };

/** The sheet where the user buys a ZNS name for the address Receive shows, and follows the names they paid for. */
const BuyName = ({ address, onSend }: Props) => {
  const {
    translate,
    server,
    valueTransfers,
    zecPrice,
    setSendPageState,
    setAddressBook,
    addressBook,
    addLastSnackbar,
  } = useContext(ContextAppLoaded);
  const t = (key: string) => translate(key) as string;
  const chain = server.chainName;
  const network = networkOf(chain) ?? undefined;
  const [text, setText] = useState('');
  const [term, setTerm] = useState<'year' | 'forever'>('year');
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const [states, setStates] = useState<Record<string, ClaimState>>({});
  const asked = useRef(0);
  const sent = network ? sentRequests(valueTransfers ?? [], network) : [];
  const challenges = openChallenges(
    valueTransfers ?? [],
    sent,
    Date.now() / 1000,
  );
  const termOf = (): ZnsTerm => (term === 'year' ? { years: 1 } : 'forever');
  const addressFits = !!network && isRequestAddress(address, network);
  const claims = sent.flatMap(s =>
    s.request.action === 'claim' && s.confirmations > 0 ? [s.request] : [],
  );
  const claimKey = claims.map(c => `${c.name}:${c.ua}`).join(',');
  // The request saved before Send last opened, kept until History shows it.
  const [stored, setStored] = useState<PendingClaim | undefined>();
  const sentKey = sent.map(s => s.txid).join(',');

  useEffect(() => {
    let live = true;
    readPendingClaim().then(found => {
      if (!live) {
        return;
      }
      if (!found || found.network !== network) {
        setStored(undefined);
        return;
      }
      if (reconcilePendingClaim(found, sent) === 'paid') {
        setStored(undefined);
        clearPendingClaim();
        return;
      }
      setStored(found);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sentKey, network]);

  useEffect(() => {
    let live = true;
    claims.forEach(c =>
      lookupName(c.name, chain).then(found => {
        if (!live) {
          return;
        }
        const state = claimState(found, c.ua);
        setStates(prev => ({ ...prev, [`${c.name}:${c.ua}`]: state }));
        const alias = `${c.name}.zec`;
        if (
          state === 'yours' &&
          !addressBook.some(e => e.znsAlias === alias && e.address === c.ua)
        ) {
          const own = addressBook.find(e => e.address === c.ua);
          AddressBookFileImpl.writeAddressBookItem(
            own ? own.label : alias,
            c.ua,
            own ? own.color : Utils.generateColorList(1)[0],
            true,
            chain,
            GlobalConst.zecSwapChain,
            alias,
          ).then(book => live && setAddressBook(book));
        }
      }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claimKey, chain]);

  const usdPerZec = async (): Promise<number> => {
    if (zecPrice.usd > 0) {
      return zecPrice.usd;
    }
    const fetched = await fetchFiatPrice('USD');
    return fetched.kind === 'fiatPrice' ? fetched.price : 0;
  };

  const check = async () => {
    Keyboard.dismiss();
    const typed = registrableName(text);
    if (typed.kind === 'refused') {
      setStep({ kind: 'refused', key: `receive.buyname-refused-${typed.why}` });
      return;
    }
    const id = ++asked.current;
    setStep({ kind: 'busy' });
    const [found, rate] = await Promise.all([
      nameAvailability(typed.name, chain, isWalletAddress),
      usdPerZec(),
    ]);
    if (id === asked.current) {
      setStep({
        kind: 'checked',
        name: typed.name,
        found,
        usdPerZec: rate,
      });
    }
  };

  const openSend = async (memo: string, zats: number) => {
    if (!network) {
      return;
    }
    const parsed = await parseZcashURI(
      treasuryUri(network, memo, zats),
      server,
    );
    if (parsed.kind === 'error') {
      addLastSnackbar(Utils.renderErrorKeyed(parsed, translate));
      return;
    }
    setSendPageState(linkSendState(parsed.target));
    onSend();
  };

  const pending =
    step.kind === 'checked' && step.found.kind === 'free'
      ? unansweredClaim(sent, step.name, { kind: 'not-found' }, stored)
      : undefined;
  const pendingUnsent = !!pending && !('txid' in pending);

  /** Saves the claim before Send opens with it, so a crash leaves a trace. */
  const sendClaim = async (memo: string, zats: number) => {
    if (!network) {
      return;
    }
    const record = pendingClaimOf(network, memo, zats, Date.now());
    if (record) {
      if (!(await writePendingClaim(record))) {
        addLastSnackbar(t('receive.buyname-unsaved'));
        return;
      }
      setStored(record);
    }
    await openSend(memo, zats);
  };

  const cancelStored = async () => {
    await clearPendingClaim();
    setStored(undefined);
  };
  const quote =
    step.kind === 'checked' && step.usdPerZec > 0
      ? quoteZats(priceUsd(step.name, termOf()), step.usdPerZec)
      : 0;

  const reply = (challenge: OtpChallenge) => {
    const asking = sent.find(
      s =>
        s.request.action === 'update' &&
        s.request.name === challenge.name &&
        s.request.ua === challenge.ua,
    );
    const renewal =
      asking?.request.action === 'update' ? asking.request.term : undefined;
    usdPerZec().then(rate =>
      renewal && rate > 0
        ? openSend(
            otpMemo(challenge),
            quoteZats(priceUsd(challenge.name, renewal), rate),
          )
        : renewal
          ? addLastSnackbar(t('receive.buyname-no-price'))
          : openSend(otpMemo(challenge), ADDRESS_REPLY_ZATS),
    );
  };

  if (!network) {
    return (
      <View style={{ paddingHorizontal: space20 }}>
        <Text variant="body" tone="muted">
          {t('receive.buyname-no-network')}
        </Text>
      </View>
    );
  }

  const ownNames = claims.filter(c => states[`${c.name}:${c.ua}`] === 'yours');

  return (
    <View style={{ paddingHorizontal: space20 }}>
      <Text
        variant="caption"
        tone="muted"
        style={{ textAlign: 'center', marginBottom: space8 }}
      >
        {t('receive.buyname-sub')}
      </Text>
      {chain === ChainNameEnum.mainChainName ? (
        <Banner tone="warning" title={t('receive.buyname-mainnet')} />
      ) : (
        <Text variant="caption" tone="muted">
          {t('receive.buyname-testnet')}
        </Text>
      )}
      <View style={{ marginTop: space12 }}>
        <TextField
          testID="receive.buyname-input"
          label={t('receive.buyname-name')}
          placeholder={t('receive.buyname-placeholder')}
          value={text}
          onChangeText={next => {
            asked.current += 1;
            setText(next);
            setStep({ kind: 'idle' });
          }}
          autoCapitalize="none"
          maxLength={70}
          clearable
          clearLabel={t('clear')}
          error={step.kind === 'refused' ? t(step.key) : undefined}
          onSubmitEditing={check}
          returnKeyType="search"
        />
      </View>
      <View style={{ flexDirection: 'row', gap: space8, marginTop: space8 }}>
        <Chip
          testID="receive.buyname-year"
          selected={term === 'year'}
          onPress={() => setTerm('year')}
        >
          {t('receive.buyname-year')}
        </Chip>
        <Chip
          testID="receive.buyname-forever"
          selected={term === 'forever'}
          onPress={() => setTerm('forever')}
        >
          {t('receive.buyname-forever')}
        </Chip>
      </View>
      {!addressFits && (
        <Text
          testID="receive.buyname-address"
          variant="bodySmall"
          tone="danger"
          style={{ marginTop: space8 }}
        >
          {t('receive.buyname-address')}
        </Text>
      )}
      {step.kind === 'checked' && (
        <View testID="receive.buyname-result" style={{ marginTop: space12 }}>
          <Card>
            <Text variant="body">
              {t(
                step.found.kind === 'free'
                  ? pending
                    ? pendingUnsent
                      ? 'receive.buyname-unsent'
                      : 'receive.buyname-pending'
                    : 'receive.buyname-free'
                  : step.found.kind === 'taken'
                    ? step.found.mine
                      ? 'receive.buyname-taken-mine'
                      : 'receive.buyname-taken'
                    : step.found.kind === 'mismatch'
                      ? 'receive.buyname-mismatch'
                      : step.found.reason === 'mixnet'
                        ? 'send.zcashme-mixnet'
                        : 'receive.buyname-failed',
              ).replace('{name}', `${step.name}.zec`)}
            </Text>
            {step.found.kind === 'free' && !pending && (
              <Text variant="bodySmall" style={{ marginTop: space4 }}>
                {quote > 0
                  ? t('receive.buyname-price')
                      .replace('{usd}', String(priceUsd(step.name, termOf())))
                      .replace('{zec}', zecText(quote))
                      .replace('{rate}', step.usdPerZec.toFixed(2))
                  : t('receive.buyname-no-price')}
              </Text>
            )}
          </Card>
        </View>
      )}
      {stored && (
        <View testID="receive.buyname-unsent" style={{ marginTop: space16 }}>
          <Card>
            <Text variant="body">
              {t('receive.buyname-unsent').replace(
                '{name}',
                `${stored.name}.zec`,
              )}
            </Text>
            <View
              style={{ flexDirection: 'row', gap: space8, marginTop: space8 }}
            >
              <Button
                testID="receive.buyname-resume"
                variant="text"
                size="small"
                inline
                title={t('receive.buyname-resume')}
                onPress={() => openSend(stored.memo, stored.zats)}
              />
              <Button
                testID="receive.buyname-cancel"
                variant="text"
                size="small"
                inline
                title={t('receive.buyname-cancel')}
                onPress={cancelStored}
              />
            </View>
          </Card>
        </View>
      )}
      {(ownNames.length > 0 || challenges.length > 0 || sent.length > 0) && (
        <View testID="receive.buyname-mine" style={{ marginTop: space16 }}>
          <Text variant="bodyStrong">{t('receive.buyname-requests')}</Text>
          {challenges.map(({ challenge }) => (
            <View key={otpMemo(challenge)} style={{ marginTop: space8 }}>
              <Text variant="bodySmall">
                {t('receive.buyname-challenge').replace(
                  '{name}',
                  `${challenge.name}.zec`,
                )}
              </Text>
              <Button
                testID="receive.buyname-confirm"
                variant="text"
                size="small"
                inline
                title={t('receive.buyname-confirm')}
                onPress={() => reply(challenge)}
              />
            </View>
          ))}
          {sent.map(s => {
            const name =
              s.request.action === 'otp'
                ? s.request.challenge.name
                : s.request.name;
            const state =
              s.request.action === 'claim' && s.confirmations > 0
                ? states[`${s.request.name}:${s.request.ua}`]
                : undefined;
            return (
              <Text
                key={s.txid + s.request.action}
                variant="bodySmall"
                tone={state === 'yours' ? 'accent' : 'muted'}
                style={{ marginTop: space4 }}
              >
                {t(
                  s.confirmations === 0
                    ? 'receive.buyname-sent-mempool'
                    : state
                      ? `receive.buyname-state-${state}`
                      : `receive.buyname-sent-${s.request.action}`,
                ).replace('{name}', `${name}.zec`)}
              </Text>
            );
          })}
          {ownNames.map(c => (
            <View
              key={`${c.name}:${c.ua}`}
              style={{ flexDirection: 'row', gap: space8, marginTop: space8 }}
            >
              <Button
                testID="receive.buyname-renew"
                variant="secondary"
                size="small"
                title={t('receive.buyname-renew').replace(
                  '{name}',
                  `${c.name}.zec`,
                )}
                onPress={() =>
                  openSend(
                    updateMemo({ name: c.name, ua: c.ua, term: { years: 1 } }),
                    CHALLENGE_FEE_ZATS,
                  )
                }
              />
              {addressFits && c.ua !== address && (
                <Button
                  testID="receive.buyname-move"
                  variant="secondary"
                  size="small"
                  title={t('receive.buyname-move')}
                  onPress={() =>
                    openSend(
                      updateMemo({ name: c.name, ua: address }),
                      CHALLENGE_FEE_ZATS,
                    )
                  }
                />
              )}
            </View>
          ))}
        </View>
      )}
      <SheetFooter style={{ paddingHorizontal: space20 }}>
        <View style={{ marginTop: space16, marginBottom: space4 }}>
          <ButtonStack>
            {step.kind === 'checked' &&
            step.found.kind === 'free' &&
            !pending &&
            quote > 0 &&
            addressFits ? (
              <Button
                testID="receive.buyname-send"
                variant="primary"
                title={t('receive.buyname-send')}
                onPress={() =>
                  sendClaim(
                    claimMemo({ name: step.name, ua: address, term: termOf() }),
                    quote,
                  )
                }
              />
            ) : (
              <Button
                testID="receive.buyname-check"
                variant="primary"
                title={t('receive.buyname-check')}
                busy={step.kind === 'busy'}
                onPress={check}
                disabled={!text.trim()}
              />
            )}
          </ButtonStack>
        </View>
      </SheetFooter>
    </View>
  );
};

export default BuyName;
