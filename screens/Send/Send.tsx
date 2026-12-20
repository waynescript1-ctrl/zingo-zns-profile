/* eslint-disable react-native/no-inline-styles */
import React, {
  useState,
  useEffect,
  useContext,
  useCallback,
  useRef,
  useMemo,
  useSyncExternalStore,
} from 'react';
import TitleBar from '@ui/widgets/TitleBar';
import { scanPending } from '@app/walletBackend/utils/scanPending';
import {
  getFreshness,
  subscribeFreshness,
} from '@app/walletBackend/utils/syncFreshness';
import {
  View,
  Keyboard,
  Platform,
  StyleSheet,
  NativeSyntheticEvent,
  TextInputEndEditingEventData,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { useNavigation, useScrollToTop } from '@react-navigation/native';
import {
  useTheme,
  iconSizeSm,
  space4,
  space8,
  space16,
  space20,
} from '@app/theme';
import TextField, { FieldAction } from '@ui/primitives/TextField';
import { getNumberFormatSettings } from 'react-native-localize';

import {
  sendGateOpen,
  shownStatusKey,
} from '@app/walletBackend/transforms/mixnetView';
import Button from '@ui/primitives/Button';
import AppSheet from '@ui/primitives/AppSheet';
import {
  KeyboardAwareScrollView,
  KeyboardAwareScrollViewRef,
  useKeyboardState,
} from 'react-native-keyboard-controller';
import {
  SendPageStateClass,
  ToAddrClass,
  GlobalConst,
  Route,
  ProposalPoolsType,
  SnackbarDurationEnum,
  ChainNameEnum,
} from '@app/AppState';
import { hasUnconfirmedFunds } from '@app/wallet/classes';
// Imported straight from the module rather than through the `uris` barrel, so
// the ZNS SDK stays out of the module graph of everything else that barrel
// serves (the wallet backend among them).
import { markZnsChecked } from '@app/services/ZnsCheckedImpl';
import { dayOf } from '@app/uris/znsRecheckDue';
import { treasuryPayment } from '@app/uris/znsRegister';
import {
  CACHE_TTL_MS,
  networkOf,
  resolveZnsName,
  znsAnsweredAt,
} from '@app/uris/resolveZnsName';
import {
  qrLabelClaim,
  qrLabelNeedsTick,
  qrLabelVerdict,
  type QrLabelCheck,
  type QrLabelClaim,
} from '@app/uris/qrLabel';
import QrLabelNote from './components/QrLabelNote';
import RequestSigNote from './components/RequestSigNote';
import {
  checkRequestSignature,
  requestSigBlocks,
  requestSigChip,
  type RequestSignature,
} from '@app/uris/signedRequest';
import { recheckZnsContact, ZnsCheck } from '@app/uris/recheckZnsContact';
import { parseTypedName, znsName } from '@app/uris/znsName';
import { lookalikeMessage, lookalikeReason } from '@app/uris/lookalikeReason';
import { confusableWith, contactTwin, knownNames } from '@app/uris/confusable';
import {
  freshCheckFor,
  minutesSince,
  registrationAge,
  type ZnsFreshCheck,
} from '@app/uris/znsAge';
import {
  lookupZcashMe,
  zcashMeAnsweredAt,
  zcashMeCheckFor,
  type ZcashMeCheck,
} from '@app/uris/zcashMeProfile';
import { pinCheckFor, type ZnsPins } from '@app/uris/znsPin';
import type { ZnsRegistration } from '@app/uris/znsRpc';
import type { ReviewLabel } from '@app/uris/checkedSummary';
import { checkedOnlyHolds, recipientProof } from '@app/uris/checkedRecipient';
import {
  onCheckedOnlyChange,
  readCheckedOnly,
} from '@app/services/CheckedOnlyImpl';
import ClipboardSwapNote from './components/ClipboardSwapNote';
import ContactTwinNote from './components/ContactTwinNote';
import { swappedPaste } from '@app/utils/copyWatch';
import CheckedOnlyNote from './components/CheckedOnlyNote';
import { currentLookupRoute } from '@app/uris/lookupRoute';
import {
  isTransparentAddress,
  profileRouteOf,
  type ReviewLookups,
} from '@app/uris/paymentLeaks';
import { pinZnsAddress, readZnsPins } from '@app/services/ZnsPinImpl';
import { readAllZnsSent } from '@app/services/ZnsSentImpl';
import { paidHistory } from '@app/uris/paidHistory';
import { recordSentZcashMe, sentRecordOf } from '@app/services/ZcashMeSentImpl';
import { recordZnsSent, type ZnsSent } from '@app/services/ZnsSentImpl';
import AddressBookFileImpl from '@app/services/AddressBookFileImpl';
import {
  getSpendableBalanceWithAddress,
  isWalletAddress,
  sendAllPreview,
  sendPreview,
} from '@app/walletBackend';
import {
  computingEnd,
  nowSeconds,
  settleSend,
} from '@app/walletBackend/transforms/sendSettlement';
import { isOnTop } from '@app/navigation/navigate';
import Utils from '@app/utils';
import {
  formatAmount,
  formatFiat,
  toAmountInput,
} from '@app/utils/formatAmount';
/** After utils: the uris barrel and utils import each other, and this order resolves it. */
import { parseZcashURI } from '@app/uris';
import { aq1DonorOf } from '@app/utils/aq1Memo';
import { useResult } from '@app/navigation/results';
import { sendSubject } from './sendSubject';
import {
  fiatEligible,
  fiatQuote,
  toFiatText,
  toZecText,
} from '@app/price/fiatQuote';
import { HomeTabScreenProps, WalletNavigation } from '@app/types';
import { ContextAppLoaded } from '@app/context';
import Header from '@ui/widgets/Header';
import BottomSheet, { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useDismissSheetsOnBlur } from '@app/hooks/useDismissSheetsOnBlur';
import { useOptionsPanelSheetSlide } from '@app/hooks/useOptionsPanelSheetSlide';
import { RPCSendProposeType } from '@app/walletBackend/types/RPCSendProposeType';
import ShowAddressAlertAsync from '@app/services/showAddressAlertAsync';
import RecipientField from './components/RecipientField';
import type { NameLookup } from './components/RecipientField';
import AmountCard from './components/AmountCard';
import Text from '@ui/primitives/Text';
import { PlusIcon } from '@ui/primitives/Icons/PlusIcon';
import SendErrorSheet from './components/SendErrorSheet';
import { sendEmail } from '@app/services/sendEmail';
import { RPCSpendablebalanceType } from '@app/walletBackend/types/RPCSpendablebalanceType';
import { XIcon } from '@ui/primitives/Icons/XIcon';
import { InfoIcon } from '@ui/primitives/Icons/InfoIcon';
import { PANEL_TOP } from '@ui/widgets/Header/Header';
import { onTabScroll } from '@app/navigation/tabBarScroll';
import { useScrollEdges } from '@ui/widgets/ScrollEdges';
import { dismissOnDrag } from '@ui/primitives/keyboardDismiss';

type SendProps = HomeTabScreenProps<'Send'>;

/** How long a typed name sits still before it is looked up. */
const NAME_LOOKUP_MS = 700;
/** A ZNS name the recipient came from, with the route and the registration of its lookup. */
type PickedName = {
  alias: string;
  address: string;
  via?: 'nym';
  registration?: ZnsRegistration;
  registrationUnread?: true;
  /** When the answer the name came from arrived. */
  checkedAt?: number;
};

/** The registered name inside a ZNS alias. */
const bareName = (alias: string) => znsName(alias) ?? undefined;
/** How long a resolved name sits still before its Zcash.me profile is asked for. */
const ZCASHME_PREFETCH_MS = 400;
/** Text that starts like a Zcash address or URI, never a name. */
const ADDRESS_LIKE =
  /^(u1|utest1|uregtest1|zs1|ztestsapling|zregtestsapling|t1|t3|tm|tex|zcash:)/i;

const Send: React.FunctionComponent<SendProps> = () => {
  const { edges, fades } = useScrollEdges({
    sides: 'top',
    surface: 'surface',
  });
  const navigation = useNavigation<WalletNavigation>();
  const context = useContext(ContextAppLoaded);
  const {
    sendTransaction,
    clearToAddr,
    setScrollToTop,
    setScrollToNewest,
    setShieldingAmount,
    translate,
    info,
    totalBalance,
    sendPageState,
    zecPrice,
    netInfo,
    server,
    setBackgroundError,
    addLastSnackbar,
    somePending,
    addressBook,
    addresses,
    setAddressBook,
    launchAddTagModal,
    defaultUnifiedAddress,
    shieldingAmount,
    zingolibVersion,
    setPrivacyOption,
    mixnetView,
    sendPermitNow,
    zcashMeCheck,
    privateLookups,
  } = context;
  const { colors } = useTheme();
  const showFiat = fiatEligible(server, server.chainName);
  const quote = fiatQuote(zecPrice, server, server.chainName);

  const [memoEnabled, setMemoEnabled] = useState<boolean>(false);
  const [validAddress, setValidAddress] = useState<number>(0); // 1 - OK, 0 - Empty, -1 - KO, -2 - Sapling, -3 - unsupported
  const [publicReceiver, setPublicReceiver] = useState<boolean>(false);
  const [legacyReceiver, setLegacyReceiver] = useState<boolean>(false);
  const [shieldedReceiver, setShieldedReceiver] = useState<boolean>(false);
  const [ownAddress, setOwnAddress] = useState<boolean>(false);
  // A ZNS alias the indexer does not know. Reported in place of the
  // invalid-address text, which would be wrong: the address is not malformed,
  // the name simply is not registered.
  const [nameLookup, setNameLookup] = useState<NameLookup>({ kind: 'none' });
  const [nameAttempt, setNameAttempt] = useState<number>(0);
  // The alias a resolution came from, kept beside the address it produced.
  // Resolving replaces the alias in the field with a unified address, and
  // without this the origin of that address would be lost — the user typed
  // "pepe.zcash" and would be looking at a string of base32.
  const [zns, setZns] = useState<PickedName | null>(null);
  /** The route and the registration of the last name the lookup found. */
  const foundName = useRef<PickedName | undefined>(undefined);
  /** The recipient's name is being asked again before the review opens. */
  const [checkingName, setCheckingName] = useState<boolean>(false);
  /** The check before the review, the recipient it checks and whether Send left. */
  const review = useRef<
    { stop: AbortController; to: string; left: boolean } | undefined
  >(undefined);
  const [validAmount, setValidAmount] = useState<number>(0); // 1 - OK, 0 - Empty, -1 - Invalid number, -2 - Invalid Amount
  /** The field that has focus, for its blue edge. */
  const [focusedField, setFocusedField] = useState<
    'none' | 'address' | 'amount' | 'memo'
  >('none');
  const [validMemo, setValidMemo] = useState<number>(0); // 1 - OK, 0 - Empty, -1 - KO
  const [sendButtonEnabled, setSendButtonEnabled] = useState<boolean>(false);
  const [maxAmount, setMaxAmount] = useState<number>(0);
  const [spendable, setSpendable] = useState<number>(0);
  const [fee, setFee] = useState<number>(0);
  const [proposalPools, setProposalPools] = useState<ProposalPoolsType>({
    source: [],
    destination: [],
  });
  const [stillConfirming, setStillConfirming] = useState<boolean>(false);
  const [updatingToField, setUpdatingToField] = useState<boolean>(false);
  const [negativeMaxAmount, setNegativeMaxAmount] = useState<boolean>(false);
  const [inputZec, setInputZec] = useState<boolean>(true);
  const [proposeSendLastError, setProposeSendLastError] = useState<string>('');
  const [spendableBalanceLastError, setSpendableBalanceLastError] =
    useState<string>('');
  const keyboardVisible = useKeyboardState(state => state.isVisible);
  const [contentHeight, setContentHeight] = useState<number>(0);
  const [addressText, setAddressText] = useState<string>(
    sendPageState.toaddr.to,
  );
  const [memoText, setMemoText] = useState<string>(sendPageState.toaddr.memo);
  /** The memo the last payment URI carried. */
  const [uriMemo, setUriMemo] = useState<string>('');
  /** The ZNS name the label of the last scanned or pasted request claims, with the address it pays. */
  const [qrLabel, setQrLabel] = useState<
    { claim: QrLabelClaim; address: string } | undefined
  >(undefined);
  const [labelCheck, setLabelCheck] = useState<QrLabelCheck>({ kind: 'none' });
  // The signature of the last scanned or pasted request, for its address.
  const [requestSig, setRequestSig] = useState<
    { signature: RequestSignature; address: string } | undefined
  >(undefined);
  const [labelAck, setLabelAck] = useState(false);
  /** A pasted address that is not the one this app copied a moment ago. */
  const [pasteSwap, setPasteSwap] = useState('');
  const [pasteSwapAck, setPasteSwapAck] = useState(false);
  /** The wallet pays only recipients a contact, a name answer or a matching request label vouches for. */
  const [checkedOnly, setCheckedOnlyState] = useState(false);
  useEffect(() => {
    let live = true;
    readCheckedOnly()
      .then(on => live && setCheckedOnlyState(on))
      .catch(() => undefined);
    const stop = onCheckedOnlyChange(setCheckedOnlyState);
    return () => {
      live = false;
      stop();
    };
  }, []);
  /** The route and answer time of the last label lookup, for the review's summary. */
  const [labelAsked, setLabelAsked] = useState<Omit<ReviewLabel, 'check'>>({});
  const labelRun = useRef(0);
  const [amountText, setAmountText] = useState<string>(
    sendPageState.toaddr.amount,
  );
  const [amountCurrencyText, setAmountCurrencyText] = useState<string>(
    sendPageState.toaddr.amountCurrency,
  );
  const [includeUAMemoBoolean, setIncludeUAMemoBoolean] = useState<boolean>(
    sendPageState.toaddr.includeUAMemo,
  );
  /** The memo field opens on "Add a memo", or by itself once it has text. */
  const [memoOpen, setMemoOpen] = useState<boolean>(false);
  /** A name typed in To, as the Zcash Name it would be: "maria" reads "maria.zec". */
  const fieldName = parseTypedName(addressText);
  const nameQuery = fieldName.kind === 'alias' ? fieldName.alias : '';
  /** A name with letters outside a–z: the field flags it and asks no one. */
  const lookalike = fieldName.kind === 'lookalike';
  /** Which character of a look-alike name blocks it, said locally before any lookup. */
  const lookalikeWhy = lookalike ? lookalikeReason(addressText) : null;
  const lookalikeText = lookalikeWhy
    ? lookalikeMessage(lookalikeWhy, key => translate(key) as string)
    : undefined;
  /** The bare names of past ZNS payments of this wallet. */
  const [paidNames, setPaidNames] = useState<string[]>([]);
  /** The phone reports no network: names are matched against saved contacts only and nothing is looked up. */
  const offline = netInfo.isConnected === false;
  /** A known name that the typed name reads like: the field flags it and asks no one. */
  const typedBare = bareName(nameQuery) ?? '';
  const twin = confusableWith(typedBare, knownNames(addressBook, paidNames));
  const twinName = twin.kind === 'confusable' ? twin.known : '';
  const [containerH, setContainerH] = useState<number>(0);

  const scrollViewRef = useRef<KeyboardAwareScrollViewRef>(null);
  // A press on the tab while it is open scrolls the form to the top.
  useScrollToTop(scrollViewRef);
  // The user asked for the whole balance: MAX sets it, typing in the amount
  // field clears it. A send-all proposal can come back with less than the
  // figure MAX offered — the change output the send path always writes costs
  // one more ZIP 317 action — and it writes that corrected amount into the
  // field, so the intent cannot be read back from the amount alone.
  const sendAllRef = useRef<boolean>(false);
  const sendSheetRef = useRef<BottomSheet>(null);
  const sendErrorSheetRef = useRef<BottomSheetModal>(null);

  // Fee (`sendPreview`) and/or spendable-balance RPC error → the CTA turns into
  // a tappable "calculation error" button that opens SendErrorSheet, which
  // lists BOTH errors (they are often the same failure, shown under each label
  // so that is explicit).
  /** The AQ1 donation, vote or shop invoice of a payment URI's memo, while the memo stays as the URI gave it. */
  const uriDonor =
    !!uriMemo && uriMemo === memoText
      ? aq1DonorOf(
          Utils.buildMemo(
            memoText,
            includeUAMemoBoolean,
            defaultUnifiedAddress,
          ),
        )
      : ({ kind: 'none' } as const);
  /** A payment to the ZNS treasury: Send pays it only with the request memo as the request gave it. */
  const treasury = treasuryPayment(
    addressText,
    memoText,
    uriMemo,
    includeUAMemoBoolean,
    networkOf(server.chainName) ?? undefined,
  );
  const showCalcError = !!(spendableBalanceLastError || proposeSendLastError);
  // Nothing to spend or a failed read turn Available red.
  const spendableError = negativeMaxAmount || !!spendableBalanceLastError;
  const memoBytes = Utils.countMemoBytes(
    memoText,
    includeUAMemoBoolean,
    defaultUnifiedAddress,
  );
  const memoTooLong = memoBytes > GlobalConst.memoMaxLength;
  /** Each calculation takes a number; a reply that is no longer the latest is dropped. */
  const feeCalculationGenRef = useRef<number>(0);
  const spendableGenRef = useRef<number>(0);
  /** The last spendable read for an address while zingolib had nothing left to scan. */
  const spendableAtTipRef = useRef<{ address: string; zec: number }>({
    address: '',
    zec: 0,
  });
  const { decimalSeparator } = getNumberFormatSettings();
  useDismissSheetsOnBlur();
  const sheetSlideStyle = useOptionsPanelSheetSlide();

  // Fixed under the header's icons, as Swap: no stops to drag between.
  const sendSnapPoints = useMemo(
    () => [containerH > 0 ? containerH - PANEL_TOP : '93%'],
    [containerH],
  );

  const sendHeader = <TitleBar title={translate('send.title') as string} />;

  const defaultValueFee = (): void => {
    setFee(0);
    setProposalPools({ source: [], destination: [] });
    setProposeSendLastError('');
  };

  // The balance poll hands over a fresh object every tick, identical numbers
  // included. Depending on the figure instead of the object keeps the
  // spendable query — a proposal, and since send-all sizing landed a costly
  // one — from running again for a balance that did not move.
  const spendableTotal = totalBalance ? totalBalance.totalSpendableBalance : 0;
  /** The height the wallet has scanned to: the fee is asked again once a new block is scanned, not as soon as it appears. */
  const walletHeight = useSyncExternalStore(
    subscribeFreshness,
    () => getFreshness().walletHeight,
  );

  const defaultValuesSpendableMaxAmount = useCallback((): void => {
    setSpendable(spendableTotal);
    const max = spendableTotal;
    if (max > 0) {
      // if max have to be more than 0, then the user can send a memo with amount 0 & some fee.
      setMaxAmount(max);
      setNegativeMaxAmount(false);
    } else {
      // if max is 0 or less than 0 then the user CANNOT send anything  because of the fee
      setMaxAmount(0);
      setNegativeMaxAmount(true);
    }
    setSpendableBalanceLastError('');
  }, [spendableTotal]);

  // Whether this send empties the wallet: MAX was pressed, or the amount
  // typed is the maximum itself. Both travel the send-all path, so the fee
  // quoted and the transaction sent come from the same proposal.
  const isSendAllAmount = useCallback(
    (amountPar: string): boolean =>
      sendAllRef.current ||
      (maxAmount > 0 &&
        Utils.parseStringLocaleToNumberFloat(amountPar) ===
          Number(maxAmount.toFixed(8))),
    [maxAmount],
  );

  const calculateFeeWithPropose = useCallback(
    async (
      amountPar: string,
      addressPar: string,
      memoPar: string,
      includeUAMemoPar: boolean,
    ): Promise<void> => {
      const generation = ++feeCalculationGenRef.current;

      // if no address -> make no sense to run the propose
      if (!addressPar || validAddress !== 1) {
        defaultValueFee();
        return;
      }
      if (amountPar === '' || validAmount !== 1) {
        defaultValueFee();
        return;
      }
      if (
        Utils.parseStringLocaleToNumberFloat(amountPar) === 0 &&
        !memoEnabled
      ) {
        defaultValueFee();
        return;
      }
      if (validMemo === -1) {
        defaultValueFee();
        return;
      }

      let sendJson;

      const sendPageStateCalculateFee = new SendPageStateClass(
        new ToAddrClass(0),
      );
      sendPageStateCalculateFee.toaddr.to = addressPar;
      sendPageStateCalculateFee.toaddr.memo = memoPar;
      sendPageStateCalculateFee.toaddr.includeUAMemo = includeUAMemoPar;
      sendPageStateCalculateFee.toaddr.amount = amountPar;

      sendJson = await Utils.getSendManyJSON(
        sendPageStateCalculateFee,
        defaultUnifiedAddress,
      );
      // fee
      let proposeFee = 0;
      let proposePools: ProposalPoolsType = { source: [], destination: [] };
      // A MAX send is proposed as a send-all: the figure the spendable
      // balance reports is sized by zingolib's send-max proposal, which an
      // ordinary send request for the same amount can be refused for.
      const runPropose = isSendAllAmount(amountPar)
        ? await sendAllPreview(
            addressPar,
            memoEnabled
              ? Utils.buildMemo(
                  memoPar,
                  includeUAMemoPar,
                  defaultUnifiedAddress,
                )
              : '',
          )
        : await sendPreview(JSON.stringify(sendJson));

      // discard result if a newer calculation (or a clear) has superseded this one
      if (feeCalculationGenRef.current !== generation) {
        return;
      }

      if (!runPropose.ok) {
        if (
          (await scanPending()) ||
          feeCalculationGenRef.current !== generation
        ) {
          return;
        }
        setProposeSendLastError(runPropose.error.message);
      } else {
        try {
          let runProposeJson: RPCSendProposeType;
          runProposeJson = await JSON.parse(runPropose.value);
          if (runProposeJson.error) {
            if (
              (await scanPending()) ||
              feeCalculationGenRef.current !== generation
            ) {
              return;
            }
            // The error message already reaches the UI via
            // setProposeSendLastError; do not mirror to console (Audit Issue K).
            setProposeSendLastError(runProposeJson.error);
          } else {
            if (runProposeJson.fee !== undefined) {
              proposeFee = runProposeJson.fee / 10 ** 8;
              setProposeSendLastError('');
            }
            proposePools = {
              source: runProposeJson.source_pools ?? [],
              destination: runProposeJson.destination_pools ?? [],
            };
            if (runProposeJson.amount !== undefined) {
              const newAmount = runProposeJson.amount / 10 ** 8;
              updateToField(
                null,
                toAmountInput(newAmount) || '0',
                null,
                null,
                null,
              );
              setProposeSendLastError('');
            }
          }
        } catch {
          // snack with error
          setProposeSendLastError(runPropose.value);
        }
      }
      setFee(proposeFee);
      setProposalPools(proposePools);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      server,
      defaultUnifiedAddress,
      validAddress,
      validAmount,
      validMemo,
      memoEnabled,
      /* added */ spendable,
      maxAmount,
      somePending,
      stillConfirming,
      walletHeight,
    ],
    // The App have to re-calculate de fee if some of these data changed:
    // - spendable
    // - maxAmount
    // - somePending
    // - stillConfirming
    // - walletHeight
  );

  const calculateSpendableBalance = useCallback(
    async (addressPar: string): Promise<void> => {
      const generation = ++spendableGenRef.current;
      // if no address -> make no sense to run the propose
      if (!addressPar || validAddress !== 1) {
        defaultValuesSpendableMaxAmount();
        setSpendableBalanceLastError('');
        return;
      }
      // spendable TOTAL calculated
      let spendableBalance = spendableTotal;
      const start = Date.now();
      const runSpendableBalance =
        await getSpendableBalanceWithAddress(addressPar);
      if (Date.now() - start > 4000) {
        console.log(
          '=========================================== > spendable balance with address - ',
          Date.now() - start,
        );
      }
      if (spendableGenRef.current !== generation) {
        return;
      }
      let readError = '';
      if (!runSpendableBalance.ok) {
        readError = runSpendableBalance.error.message;
      } else {
        try {
          const runSpendableBalanceJson: RPCSpendablebalanceType =
            await JSON.parse(runSpendableBalance.value);
          if (runSpendableBalanceJson.spendable_balance !== undefined) {
            // Audit Issue K — do not log the spendable balance value.
            spendableBalance =
              runSpendableBalanceJson.spendable_balance / 10 ** 8;
          }
        } catch (e) {
          readError =
            runSpendableBalance.value +
            ' ' +
            (e instanceof Error ? e.message : String(e));
        }
      }

      const held = spendableAtTipRef.current;
      const settled =
        (!readError && spendableBalance > 0) || !(await scanPending());
      if (spendableGenRef.current !== generation) {
        return;
      }
      if (settled) {
        setSpendableBalanceLastError(readError);
        if (!readError) {
          spendableAtTipRef.current = {
            address: addressPar,
            zec: spendableBalance,
          };
        }
      } else {
        setSpendableBalanceLastError('');
        spendableBalance =
          held.address === addressPar && held.zec > 0
            ? held.zec
            : spendableTotal;
      }

      setSpendable(spendableBalance);
      // max amount
      const max = spendableBalance;
      if (max > 0) {
        // if max have to be more than 0, then the user can send a memo with amount 0 & some fee.
        setMaxAmount(max);
        setNegativeMaxAmount(false);
      } else {
        // if max is 0 or less than 0 then the user CANNOT send anything  because of the fee
        setMaxAmount(0);
        setNegativeMaxAmount(true);
      }
    },
    [defaultValuesSpendableMaxAmount, spendableTotal, validAddress],
  );

  const updateToField = async (
    addressPar: string | null,
    amountPar: string | null,
    amountCurrencyPar: string | null,
    memoPar: string | null,
    includeUAMemoPar: boolean | null,
  ) => {
    if (addressPar !== null) {
      //Alert.alert('', addressPar);
      //setAddressText(addressPar);
      // Attempt to parse as URI if it starts with zcash
      if (
        addressPar.toLowerCase().startsWith(GlobalConst.zcash) ||
        addressPar.toLowerCase().includes(':')
      ) {
        const parsed = await parseZcashURI(addressPar, server);

        // Audit Issue H — surface the parser error and abort before any
        // Send-state mutation. A failure result carries no target, so a
        // malformed URI cannot reach the state updates below.
        if (parsed.kind === 'error') {
          addLastSnackbar(Utils.renderErrorKeyed(parsed, translate));
          return;
        }

        const target = parsed.target;
        if (target) {
          // redo the to addresses
          [target].forEach(tgt => {
            if (tgt.address) {
              setAddressText(tgt.address);
            }
            const claim = qrLabelClaim(tgt.label);
            setQrLabel(
              tgt.address ? { claim, address: tgt.address } : undefined,
            );
            setRequestSig(
              tgt.address
                ? {
                    signature: checkRequestSignature(
                      addressPar,
                      claim.kind === 'name' ? claim.alias : undefined,
                    ),
                    address: tgt.address,
                  }
                : undefined,
            );
            if (tgt.amount) {
              setAmountText(toAmountInput(tgt.amount));
            }
            setUriMemo(tgt.memoString ?? '');
            if (tgt.memoString) {
              setMemoText(tgt.memoString);
            }
          });
        }
      } else {
        // The label check stays with the request: the effect below drops it
        // once To holds another address, so an edit that keeps the address
        // cannot clear a warning.
        setAddressText(addressPar.replace(/[ \t\n\r]+/g, '')); // Remove spaces
      }
    }

    if (amountPar !== null) {
      const amountTemp = amountPar.substring(0, 20);
      setAmountCurrencyText(toFiatText(amountTemp, zecPrice.zecPrice));
      setAmountText(amountTemp);
    }

    if (amountCurrencyPar !== null) {
      const amountCurrencyTemp = amountCurrencyPar.substring(0, 15);
      setAmountText(toZecText(amountCurrencyTemp, zecPrice.zecPrice));
      setAmountCurrencyText(amountCurrencyTemp);
    }

    if (memoPar !== null) {
      setMemoText(memoPar);
    }

    if (includeUAMemoPar !== null) {
      setIncludeUAMemoBoolean(includeUAMemoPar);
    }
  };

  useEffect(() => {
    const stillConf =
      (!!totalBalance && hasUnconfirmedFunds(totalBalance)) || somePending;
    //const showUpgrade =
    //  (somePending ? 0 : totalBalance.transparentBal) === 0 && totalBalance.spendablePrivate > fee;
    setStillConfirming(stillConf);
  }, [shieldingAmount, somePending, totalBalance]);

  useEffect(() => {
    calculateFeeWithPropose(
      amountText,
      addressText,
      memoText,
      includeUAMemoBoolean,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    calculateFeeWithPropose,
    amountText,
    amountCurrencyText,
    includeUAMemoBoolean,
    // don't have to recalculate the fee if the memo change.
    // memoText,
    addressText,
  ]);

  useEffect(() => {
    if (!addressText.toLowerCase().startsWith(GlobalConst.zcash)) {
      calculateSpendableBalance(addressText);
    }
  }, [calculateSpendableBalance, addressText]);

  useEffect(() => {
    if (validAddress !== 1) {
      setOwnAddress(false);
      return;
    }
    let current = true;
    isWalletAddress(addressText).then(own => {
      if (current) {
        setOwnAddress(own);
      }
    });
    return () => {
      current = false;
    };
  }, [addressText, validAddress]);

  useEffect(() => {
    if (review.current && review.current.to !== addressText) {
      review.current.stop.abort();
    }
  }, [addressText]);

  useEffect(
    () => () => {
      if (review.current) {
        review.current.left = true;
        review.current.stop.abort();
      }
    },
    [],
  );

  // Zcash Name Service: a name in the recipient field ("maria" or
  // "maria.zec") is looked up after a pause and shown in the results box
  // under the field; it goes into the field only when the user picks it, so
  // nothing replaces what they are still typing.
  useEffect(() => {
    if (lookalike) {
      setValidAddress(0);
      setNameLookup({
        kind: 'lookalike',
        known: contactTwin(addressText, knownNames(addressBook, paidNames)),
        detail: lookalikeText,
      });
      return;
    }
    if (twinName) {
      setValidAddress(0);
      setNameLookup({ kind: 'confusable', name: typedBare, known: twinName });
      return;
    }
    if (!nameQuery) {
      setNameLookup({ kind: 'none' });
      setZns(previous =>
        previous && previous.address !== addressText ? null : previous,
      );
      return;
    }
    setValidAddress(0);
    // Offline nothing is sent and nothing waits to be sent: the user types
    // again or taps the row once the phone is back online.
    if (offline) {
      setNameLookup({ kind: 'offline', name: nameQuery });
      return;
    }
    setNameLookup({ kind: 'loading', name: nameQuery });
    let cancelled = false;
    const timerId = setTimeout(async () => {
      const paid = Object.keys(await readZnsPins().catch((): ZnsPins => ({})));
      if (cancelled) {
        return;
      }
      setPaidNames(paid);
      const twinPaid = confusableWith(typedBare, knownNames(addressBook, paid));
      if (twinPaid.kind === 'confusable') {
        setNameLookup({
          kind: 'confusable',
          name: typedBare,
          known: twinPaid.known,
        });
        return;
      }
      const resolution = await resolveZnsName(nameQuery, server.chainName);
      if (cancelled) {
        return;
      }
      const checkedAt = znsAnsweredAt(nameQuery, server.chainName);
      foundName.current = resolution.ok
        ? {
            checkedAt,
            alias: nameQuery,
            address: resolution.address,
            via: resolution.via,
            registration: resolution.registration,
            registrationUnread: resolution.registrationUnread,
          }
        : undefined;
      const age = resolution.ok
        ? registrationAge(resolution.registration, info.latestBlock).kind
        : 'unknown';
      const records = resolution.ok
        ? await readAllZnsSent().catch(() => ({}))
        : {};
      if (cancelled) {
        return;
      }
      const paidBefore = resolution.ok
        ? paidHistory(
            bareName(nameQuery) ?? '',
            resolution.address,
            records,
            context.valueTransfers ?? [],
          )
        : undefined;
      setNameLookup(
        resolution.ok
          ? {
              kind: 'found',
              name: nameQuery,
              address: resolution.address,
              via: resolution.via,
              fresh: age === 'fresh',
              ageUnknown: age === 'no-tip',
              checkedMinutes: minutesSince(checkedAt, Date.now()),
              paid: paidBefore,
            }
          : resolution.reason === 'bad-signature'
            ? { kind: 'bad-signature', name: nameQuery }
            : resolution.reason === 'mixnet'
              ? { kind: 'mixnet', name: nameQuery }
              : resolution.reason === 'nym-only'
                ? { kind: 'nym-only', name: nameQuery }
                : resolution.reason === 'network'
                  ? { kind: 'failed', name: nameQuery }
                  : { kind: 'missing', name: nameQuery },
      );
    }, NAME_LOOKUP_MS);
    return () => {
      cancelled = true;
      clearTimeout(timerId);
    };
    // addressText only matters through nameQuery, which it derives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    nameQuery,
    lookalike,
    lookalikeText,
    twinName,
    server.chainName,
    nameAttempt,
    privateLookups,
  ]);

  useEffect(() => {
    const getMemoEnabled = async (
      address: string,
      serverChainName: string,
    ): Promise<boolean> => {
      return await Utils.isValidOrchardOrSaplingAddress(
        address,
        serverChainName,
      );
    };

    let cancelled = false;
    if (addressText) {
      getMemoEnabled(addressText, server.chainName).then(r => {
        if (cancelled) {
          return;
        }
        setMemoEnabled(r);
        if (!r) {
          setMemoText('');
        }
      });
    } else {
      setMemoEnabled(false);
      setMemoText('');
    }
    return () => {
      cancelled = true;
    };
  }, [server.chainName, addressText]);

  useEffect(() => {
    let cancelled = false;
    if (addressText) {
      // A name is not an address: the lookup above owns what it shows.
      if (!nameQuery && !lookalike) {
        Utils.isValidAddress(addressText, server.chainName).then(r => {
          if (cancelled) {
            return;
          }
          const code = !r.isValid
            ? -1
            : r.reach === 'saplingPoolClosed'
              ? -2
              : r.reach === 'unsupported'
                ? -3
                : 1;
          setValidAddress(code);
          setPublicReceiver(r.isValid && r.reach === 'transparentOnly');
          setLegacyReceiver(r.isValid && r.reach === 'ironwoodOverSapling');
          setShieldedReceiver(
            r.isValid &&
              r.reach === 'payable' &&
              /^u(?:1|test1|regtest1)/i.test(addressText),
          );
          if (code !== 1) {
            setSpendableBalanceLastError('');
          }
        });
      }
    } else {
      setValidAddress(0);
    }

    if (memoText || includeUAMemoBoolean) {
      const len = Utils.countMemoBytes(
        memoText,
        includeUAMemoBoolean,
        defaultUnifiedAddress,
      );
      if (len > GlobalConst.memoMaxLength) {
        setValidMemo(-1);
      } else {
        setValidMemo(1);
      }
    } else {
      setValidMemo(0);
    }

    let invalid = false;
    if (amountCurrencyText !== '') {
      if (isNaN(Utils.parseStringLocaleToNumberFloat(amountCurrencyText))) {
        setValidAmount(-1); // invalid number
        invalid = true;
      }
    }
    if (!invalid) {
      if (amountText !== '') {
        if (isNaN(Utils.parseStringLocaleToNumberFloat(amountText))) {
          setValidAmount(-1); // invalid number
        } else {
          if (
            Utils.parseStringLocaleToNumberFloat(amountText) >= 0 &&
            Utils.parseStringLocaleToNumberFloat(amountText) <=
              Number(maxAmount.toFixed(8))
          ) {
            setValidAmount(1); // valid
          } else {
            setValidAmount(-2); // invalid amount
          }
        }
      } else {
        setValidAmount(0); // empty
      }
    }
    return () => {
      cancelled = true;
    };
  }, [
    decimalSeparator,
    server.chainName,
    addressText,
    nameQuery,
    lookalike,
    amountCurrencyText,
    amountText,
    memoText,
    includeUAMemoBoolean,
    spendable,
    fee,
    maxAmount,
    defaultUnifiedAddress,
  ]);

  useEffect(() => {
    setSendButtonEnabled(
      // send amount 0 with transparent address make no sense.
      // you always will get `dust` error.
      validAddress === 1 &&
        validAmount === 1 &&
        validMemo !== -1 &&
        fee > 0 &&
        maxAmount > 0 &&
        !(
          !memoEnabled && Utils.parseStringLocaleToNumberFloat(amountText) === 0
        ) &&
        treasury.kind !== 'refused' &&
        sendGateOpen(mixnetView),
    );
  }, [
    treasury.kind,
    memoEnabled,
    amountText,
    validAddress,
    validAmount,
    validMemo,
    fee,
    maxAmount,
    mixnetView,
  ]);

  // A request opened from outside Send (a zcash: link) carries its label and
  // memo in the send state; they get the same checks as a scanned or pasted
  // request. Any other new send state clears the request memo.
  useEffect(() => {
    const { to, uriLabel, uriMemo: linkMemo } = sendPageState.toaddr;
    if (to && uriLabel) {
      setQrLabel({ claim: qrLabelClaim(uriLabel), address: to });
    }
    setUriMemo(linkMemo);
  }, [sendPageState.toaddr]);

  useEffect(() => {
    setAddressText(sendPageState.toaddr.to);
    setAmountText(sendPageState.toaddr.amount);
    setAmountCurrencyText(sendPageState.toaddr.amountCurrency);
    setMemoText(sendPageState.toaddr.memo);
    setIncludeUAMemoBoolean(sendPageState.toaddr.includeUAMemo);
  }, [
    sendPageState.toaddr.amount,
    sendPageState.toaddr.amountCurrency,
    sendPageState.toaddr.includeUAMemo,
    sendPageState.toaddr.memo,
    sendPageState.toaddr.to,
  ]);

  /** A contact or own address chosen in the book; replacing a valid address asks first. */
  const pickFromBook = async (itemValue: string) => {
    if (
      validAddress === 1 &&
      addressText &&
      itemValue &&
      addressText !== itemValue
    ) {
      setUpdatingToField(true);
      await ShowAddressAlertAsync(translate)
        .then(() => {
          updateToField(itemValue, null, null, null, null);
        })
        .catch(() => {
          updateToField(addressText, null, null, null, null);
        });
      setTimeout(() => {
        setUpdatingToField(false);
      }, 500);
    } else if (addressText !== itemValue) {
      updateToField(itemValue, null, null, null, null);
    }
  };

  useResult('send.contact', a => pickFromBook(a));
  const openBook = () =>
    navigation.navigate(Route.AddressBook, { pick: 'send.contact' });

  const clearState = () => {
    feeCalculationGenRef.current += 1;
    spendableGenRef.current += 1;
    sendAllRef.current = false;
    setAddressText('');
    setAmountText('');
    setAmountCurrencyText('');
    setMemoText('');
    setIncludeUAMemoBoolean(false);
    clearToAddr();
    setSpendable(0);
    setSpendableBalanceLastError('');
  };

  const buildSendState = () => {
    return {
      toaddr: {
        to: addressText,
        amount: amountText,
        amountCurrency: amountCurrencyText,
        memo: memoText,
        includeUAMemo: includeUAMemoBoolean,
        znsAlias: zns?.address === addressText ? zns.alias : '',
      },
    } as SendPageStateClass;
  };

  // Confirm has already replaced itself with the sending screen, so a send
  // that went never has its review under it.
  const confirmSend = async (sendPageStatePar: SendPageStateClass) => {
    const subject = sendSubject(
      sendPageStatePar.toaddr,
      addressBook,
      defaultUnifiedAddress,
      server.chainName,
    );
    const permit = sendPermitNow();
    if (permit.kind === 'error') {
      navigation.navigate(Route.Computing, {
        phase: 'failed',
        failure: {
          kind: 'verbatim',
          text: translate(permit.errorKey) as string,
        },
        stage: 'create',
        since: nowSeconds(),
        subject,
      });
      return;
    }

    // The MAX send travels the send-all path all the way: quoted and sent by
    // the same proposal, so the amount confirmed is the amount broadcast.
    const sendAllSend = isSendAllAmount(sendPageStatePar.toaddr.amount);
    const paid = confirmedName.current;
    const check = confirmedCheck.current;
    if (
      check.kind !== 'none' &&
      Date.now() - confirmedAt.current >= CACHE_TTL_MS
    ) {
      const again = await recheckZnsContact(
        sendPageStatePar.toaddr.to,
        sendPageStatePar.toaddr.znsAlias,
        addressBook,
        server.chainName,
      );
      const moved =
        (again.kind === 'current' ||
          again.kind === 'changed' ||
          again.kind === 'moved') &&
        again.address !== sendPageStatePar.toaddr.to;
      if (moved) {
        setZns({
          alias: again.alias,
          address: again.address,
          via: again.via,
          registration: again.registration,
          registrationUnread: again.registrationUnread,
        });
        setAddressText(again.address);
      }
      if (moved || again.kind === 'gone' || again.kind === 'refused') {
        navigation.navigate(Route.Computing, {
          phase: 'failed',
          failure: {
            kind: 'verbatim',
            text: (
              translate(
                moved
                  ? 'send.zns-moved'
                  : again.kind === 'refused'
                    ? 'send.zns-bad-signature'
                    : 'send.zns-gone',
              ) as string
            ).replace('{name}', again.alias),
          },
          stage: 'create',
          since: nowSeconds(),
          subject,
        });
        return;
      }
    }
    const settlement = await settleSend(() =>
      sendTransaction(sendPageStatePar, sendAllSend),
    );

    if (settlement.kind === 'sent') {
      if (paid) {
        pinZnsAddress(paid.name, sendPageStatePar.toaddr.to, paid.registration)
          .then(pins => setPaidNames(Object.keys(pins)))
          .catch(() => undefined);
        markZnsChecked(paid.name, dayOf(Date.now())).catch(() => undefined);
        recordZnsSent(settlement.txids, {
          name: paid.name,
          route: paid.route,
          at: Date.now(),
        }).catch(() => undefined);
      }
      const record = paid?.zcashMe && sentRecordOf(paid.zcashMe);
      if (record) {
        recordSentZcashMe(settlement.txids, record).catch(() => undefined);
      }
      if (check.kind === 'changed') {
        setAddressBook(
          await AddressBookFileImpl.followZnsAlias(
            server.chainName,
            check.alias,
            check.address,
          ),
        );
      }
      clearState();
      setScrollToTop(true);
      setScrollToNewest(true);
    }
    if (isOnTop(Route.Computing)) {
      navigation.navigate(Route.Computing, {
        ...computingEnd(settlement),
        subject,
      });
    } else if (settlement.kind === 'failed') {
      addLastSnackbar(
        (translate('send.failed-away') as string)
          .replace('{amount}', subject.amount)
          .replace('{who}', subject.who),
      );
    }
  };

  const scanButton = useRef<View>(null);

  const scrollToEnd = () => {
    if (scrollViewRef.current) {
      scrollViewRef.current.scrollTo({ y: contentHeight, animated: true });
    }
  };

  // The shared scanner opens from the scan button and takes a Zcash
  // address or a zcash: URI; a bare address goes in as a URI.
  useResult('send.address', a =>
    updateToField(
      a.toLowerCase().startsWith(GlobalConst.zcash) || a.includes(':')
        ? a
        : GlobalConst.zcash + a,
      null,
      null,
      null,
      null,
    ),
  );
  // The confirmation screen, beneath which this form keeps its state, asks
  // for the proposal on entry and for the send on its button.
  useResult('send.propose', () =>
    calculateFeeWithPropose(
      amountText,
      addressText,
      memoText,
      includeUAMemoBoolean,
    ),
  );
  // The state Confirm was opened with, so the send matches what it shows.
  const confirmedState = useRef<SendPageStateClass | undefined>(undefined);
  const confirmedCheck = useRef<ZnsCheck>({ kind: 'none' });
  /** When the review of the confirmed payment opened. */
  const confirmedAt = useRef(0);
  /** The ZNS name of the confirmed payment, what Zcash.me said about it and its registration. */
  const confirmedName = useRef<
    | {
        name: string;
        zcashMe?: ZcashMeCheck;
        registration?: ZnsRegistration;
        route: ZnsSent['route'];
      }
    | undefined
  >(undefined);
  useResult('send.confirm', () => {
    if (confirmedState.current) {
      confirmSend(confirmedState.current);
    }
  });
  const setQrcodeModalShow = () => {
    const open = (origin?: { x: number; y: number }) =>
      navigation.navigate(Route.Scanner, {
        request: 'send.address',
        accepts: { kind: 'zcash', chain: server.chainName },
        texts: {
          title: translate('scanner.title') as string,
          hint: translate('scanner.hint-address') as string,
          miss: translate('scanner.miss-address') as string,
          found: translate('scanner.found') as string,
          back: translate('scanner.back') as string,
          torch: translate('scanner.torch') as string,
        },
        origin,
      });
    if (scanButton.current) {
      scanButton.current.measureInWindow((x, y, width, height) =>
        open({ x: x + width / 2, y: y + height / 2 }),
      );
    } else {
      open();
    }
  };

  /**
   * A contact saved from a ZNS name holds where the name pointed then. The
   * name is asked again here: the payment follows the owner to a new address
   * and the review says it did, and a name nobody holds stops it.
   */
  /** Asks ZNS on the lookup route of the setting for the name a request label claims. */
  const checkLabel = async (alias: string, address: string) => {
    const run = ++labelRun.current;
    setLabelAck(false);
    setLabelCheck({ kind: 'checking', alias });
    setLabelAsked({});
    const route = privateLookups ? 'nym' : 'clearnet';
    const found = await resolveZnsName(alias, server.chainName, { route });
    if (run === labelRun.current) {
      setLabelCheck(qrLabelVerdict(alias, found, address));
      const answered = found.ok || found.reason === 'not-found';
      setLabelAsked({
        route,
        at: answered
          ? (znsAnsweredAt(alias, server.chainName) ?? Date.now())
          : undefined,
      });
    }
  };

  // The label check follows the request while its address stays in To. With
  // private lookups on it runs at once over Nym; otherwise it waits for a
  // press, so the name in a scanned label leaves the phone only when asked.
  useEffect(() => {
    labelRun.current += 1;
    setLabelAck(false);
    setLabelAsked({});
    if (!qrLabel || qrLabel.address !== addressText) {
      setLabelCheck({ kind: 'none' });
      return;
    }
    const { claim } = qrLabel;
    if (claim.kind === 'lookalike') {
      setLabelCheck(claim);
    } else if (claim.kind === 'none' || !networkOf(server.chainName)) {
      setLabelCheck({ kind: 'none' });
    } else if (privateLookups) {
      checkLabel(claim.alias, qrLabel.address);
    } else {
      setLabelCheck({ kind: 'unchecked', alias: claim.alias });
    }
    // checkLabel reads only what these name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qrLabel, addressText, privateLookups, server.chainName]);
  const labelHold = qrLabelNeedsTick(labelCheck) && !labelAck;
  const sigChip = requestSigChip(
    requestSig && requestSig.address === addressText
      ? requestSig.signature
      : undefined,
    labelCheck,
  );
  // A request whose signature does not match its name has no way past.
  const sigHold = requestSigBlocks(sigChip);

  const setConfirmModalShow = async () => {
    if (labelHold || sigHold || checkedHold || swapHold) {
      return;
    }
    const shown = buildSendState();
    review.current?.stop.abort();
    const current = {
      stop: new AbortController(),
      to: shown.toaddr.to,
      left: false,
    };
    review.current = current;
    const { signal } = current.stop;
    const end = () => {
      current.stop.abort();
      if (review.current === current) {
        review.current = undefined;
      }
      if (!current.left) {
        setCheckingName(false);
      }
    };
    setCheckingName(true);
    const mainnet = server.chainName === ChainNameEnum.mainChainName;
    const typedName = mainnet ? bareName(shown.toaddr.znsAlias) : undefined;
    const early =
      typedName && zcashMeCheck
        ? lookupZcashMe(typedName, { signal })
        : undefined;
    const check = await recheckZnsContact(
      shown.toaddr.to,
      shown.toaddr.znsAlias,
      addressBook,
      server.chainName,
    );
    if (signal.aborted) {
      end();
      return;
    }
    if (check.kind === 'gone') {
      end();
      addLastSnackbar(
        (translate('send.zns-gone') as string).replace('{name}', check.alias),
        SnackbarDurationEnum.longer,
      );
      return;
    }
    if (check.kind === 'refused') {
      end();
      addLastSnackbar(
        (translate('send.zns-bad-signature') as string).replace(
          '{name}',
          check.alias,
        ),
        SnackbarDurationEnum.longer,
      );
      return;
    }
    if (check.kind === 'moved') {
      end();
      setZns({
        alias: check.alias,
        address: check.address,
        via: check.via,
        registration: check.registration,
        registrationUnread: check.registrationUnread,
      });
      setAddressText(check.address);
      addLastSnackbar(
        (translate('send.zns-moved') as string).replace('{name}', check.alias),
        SnackbarDurationEnum.longer,
      );
      return;
    }
    if (
      (check.kind === 'changed' || check.kind === 'current') &&
      check.address !== shown.toaddr.to
    ) {
      shown.toaddr.to = check.address;
      shown.toaddr.znsAlias = check.alias;
      current.to = check.address;
      setZns({
        alias: check.alias,
        address: check.address,
        via: check.via,
        registration: check.registration,
        registrationUnread: check.registrationUnread,
      });
      setAddressText(check.address);
    }
    const pinName = bareName(
      check.kind === 'none' ? shown.toaddr.znsAlias : check.alias,
    );
    const profileName = mainnet ? pinName : undefined;
    const pins = pinName ? readZnsPins().catch((): ZnsPins => ({})) : undefined;
    const route = currentLookupRoute();
    const profile =
      profileName && zcashMeCheck
        ? await (profileName === typedName && early
            ? early
            : lookupZcashMe(profileName, { signal }))
        : undefined;
    const zcashMe =
      profileName && profile
        ? zcashMeCheckFor(profileName, profile, shown.toaddr.to)
        : undefined;
    const lookups: ReviewLookups = {
      name:
        check.kind === 'current' || check.kind === 'changed'
          ? (check.via ?? 'clearnet')
          : check.kind === 'unchecked'
            ? route
            : zns?.address === shown.toaddr.to
              ? (zns.via ?? 'clearnet')
              : undefined,
      profile: profile && profileRouteOf(profile, route),
    };
    const memoDropped =
      isTransparentAddress(shown.toaddr.to) &&
      (shown.toaddr.memo !== '' || shown.toaddr.includeUAMemo);
    const registration =
      check.kind === 'current' || check.kind === 'changed'
        ? check.registration
        : zns?.address === shown.toaddr.to
          ? zns.registration
          : undefined;
    const unread =
      check.kind === 'current' || check.kind === 'changed'
        ? !!check.registrationUnread
        : zns?.address === shown.toaddr.to && !!zns.registrationUnread;
    const znsPin =
      pinName && pins
        ? pinCheckFor(
            await pins,
            pinName,
            shown.toaddr.to,
            registration,
            unread,
          )
        : undefined;
    const age = registrationAge(registration, info.latestBlock);
    const known =
      pins && age.kind === 'fresh'
        ? knownNames(addressBook, Object.keys(await pins))
        : [];
    const znsFresh: ZnsFreshCheck = pinName
      ? freshCheckFor(pinName, age, confusableWith(pinName, known))
      : { kind: 'none' };
    if (signal.aborted) {
      end();
      return;
    }
    end();
    if (memoDropped) {
      shown.toaddr.memo = '';
      shown.toaddr.includeUAMemo = false;
      setMemoText('');
      setIncludeUAMemoBoolean(false);
    }
    confirmedState.current = shown;
    confirmedCheck.current = check;
    confirmedAt.current = Date.now();
    confirmedName.current = pinName
      ? {
          name: pinName,
          zcashMe,
          registration,
          route:
            check.kind === 'unchecked'
              ? 'unchecked'
              : (lookups.name ?? 'unchecked'),
        }
      : undefined;
    navigation.navigate(Route.Confirm, {
      calculatedFee: fee,
      proposalPools: proposalPools,
      sendAllAmount: isSendAllAmount(amountText),
      sendPageState: shown,
      znsCheck: check,
      zcashMe,
      znsPin,
      znsFresh,
      znsUnread: pinName && unread ? pinName : undefined,
      checkedAt: {
        name:
          check.kind === 'none' && zns?.address === shown.toaddr.to
            ? zns.checkedAt
            : undefined,
        profile:
          profileName && zcashMeCheck
            ? zcashMeAnsweredAt(profileName)
            : undefined,
      },
      zcashMeAsk: profileName && !zcashMeCheck ? profileName : undefined,
      lookups,
      memoDropped,
      label:
        labelCheck.kind === 'none'
          ? undefined
          : { check: labelCheck, ...labelAsked },
    });
  };

  //  'Render, spendable',
  //  spendable,
  //  'maxAmount',
  //  maxAmount,
  //  'Fee',
  //  fee,
  //  keyboardVisible,
  //  contentHeight,
  //);

  /** The saved Zcash contact the address in To belongs to. */
  const recipientContact =
    validAddress === 1
      ? addressBook.find(
          entry =>
            entry.address === addressText &&
            entry.swapChain === GlobalConst.zecSwapChain,
        )
      : undefined;
  /** The saved or paid name the label of the request in To is drawn like without being it. */
  const labelTwin =
    qrLabel && qrLabel.address === addressText
      ? qrLabel.claim.kind === 'name'
        ? contactTwin(qrLabel.claim.alias, knownNames(addressBook, paidNames))
        : qrLabel.claim.kind === 'lookalike'
          ? contactTwin(qrLabel.claim.label, knownNames(addressBook, paidNames))
          : undefined
      : undefined;
  /** The red row shows while To still holds the address of a swapped paste. */
  const swapShown =
    !!pasteSwap && validAddress === 1 && addressText.trim() === pasteSwap;
  const swapHold = swapShown && !pasteSwapAck;
  /** Only checked recipients is on and nothing vouches for the valid address in To. */
  const checkedHold = checkedOnlyHolds(
    checkedOnly,
    validAddress === 1,
    recipientProof({
      contact: !!recipientContact,
      nameAddress: zns?.address ?? '',
      labelMatched: labelCheck.kind === 'match',
      address: addressText,
    }),
  );
  /** The picked ZNS name, or the name of the picked contact, whose Zcash.me profile the review will show. */
  const prefetchName =
    zcashMeCheck && server.chainName === ChainNameEnum.mainChainName
      ? bareName(
          zns?.address === addressText
            ? zns.alias
            : (recipientContact?.znsAlias ?? ''),
        )
      : undefined;
  useEffect(() => {
    if (!prefetchName || offline) {
      return;
    }
    const stop = new AbortController();
    const timerId = setTimeout(
      () => lookupZcashMe(prefetchName, { signal: stop.signal }),
      ZCASHME_PREFETCH_MS,
    );
    return () => {
      clearTimeout(timerId);
      stop.abort();
    };
    // The prefetch for a name picked while offline is skipped, not kept for later.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefetchName]);
  /** Contacts whose name starts with what is typed, while it is not an address. */
  const contactMatches = (() => {
    const typed = addressText.trim().toLowerCase();
    if (!typed || validAddress === 1 || ADDRESS_LIKE.test(typed)) {
      return [];
    }
    const query = typed.replace(/\.(zec|zcash)$/, '');
    return addressBook
      .filter(
        entry =>
          !entry.own &&
          !(addresses ?? []).some(a => a.address === entry.address) &&
          entry.swapChain === GlobalConst.zecSwapChain &&
          entry.label.toLowerCase().startsWith(query),
      )
      .slice(0, 5);
  })();
  /** What is still confirming: the balance it is not yet spendable. */
  const confirmingAmount =
    stillConfirming && totalBalance
      ? Math.max(
          0,
          totalBalance.totalIronwoodBalance +
            totalBalance.totalOrchardBalance +
            totalBalance.totalSaplingBalance -
            totalBalance.totalSpendableBalance,
        )
      : 0;

  const returnPage = (
    <View
      testID="send.container"
      style={{ flex: 1 }}
      onLayout={e => setContainerH(e.nativeEvent.layout.height)}
    >
      <View
        accessible={true}
        accessibilityLabel={translate('send.title-acc') as string}
        style={{
          display: 'flex',
          justifyContent: 'flex-start',
          width: '100%',
        }}
      >
        <View>
          <Header
            title={''}
            noBalance={true}
            noSyncingStatus={true}
            noPrivacy={true}
            setPrivacyOption={setPrivacyOption}
            addLastSnackbar={addLastSnackbar /* context */}
            setShieldingAmount={setShieldingAmount}
            setBackgroundError={setBackgroundError /* context */}
          />
        </View>
      </View>
      <Animated.View
        pointerEvents="box-none"
        style={[StyleSheet.absoluteFill, sheetSlideStyle]}
      >
        {/* Mounted once measured, at its snap: a tab is in place on its first frame. */}
        {containerH > 0 && (
          <AppSheet
            ref={sendSheetRef}
            snapPoints={sendSnapPoints}
            animateOnMount={false}
            header={sendHeader}
          >
            <KeyboardAwareScrollView
              onScroll={e => {
                onTabScroll(e);
                edges.onScroll(e);
              }}
              onLayout={edges.onLayout}
              scrollEventThrottle={16}
              ref={scrollViewRef}
              onContentSizeChange={(_, height) => setContentHeight(height)}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={dismissOnDrag}
              bottomOffset={space16}
              contentContainerStyle={{}}
              testID="send.scroll-view"
              bounces={false}
              alwaysBounceVertical={false}
            >
              <View
                style={{
                  marginBottom:
                    Platform.OS === GlobalConst.platformOSandroid ? 30 : 250,
                  paddingHorizontal: space20,
                  paddingTop: space8,
                }}
              >
                <RecipientField
                  text={addressText}
                  onChangeText={text => {
                    const swapped = swappedPaste(addressText, text);
                    if (swapped) {
                      setPasteSwap(swapped);
                      setPasteSwapAck(false);
                    }
                    updateToField(text, null, null, null, null);
                  }}
                  onClear={() => updateToField('', null, null, null, null)}
                  valid={validAddress}
                  publicReceiver={publicReceiver}
                  legacyReceiver={legacyReceiver}
                  shieldedReceiver={shieldedReceiver}
                  focused={focusedField === 'address'}
                  onFocus={() => setFocusedField('address')}
                  onBlur={() => setFocusedField('none')}
                  contact={recipientContact}
                  pickedName={
                    !recipientContact && zns?.address === addressText
                      ? zns.alias
                      : ''
                  }
                  matches={contactMatches}
                  lookup={nameLookup}
                  onPickContact={entry =>
                    updateToField(entry.address, null, null, null, null)
                  }
                  onRetryName={() => setNameAttempt(n => n + 1)}
                  onPickName={(name, address) => {
                    const found = foundName.current;
                    setZns(
                      found?.alias === name && found.address === address
                        ? found
                        : { alias: name, address },
                    );
                    updateToField(address, null, null, null, null);
                  }}
                  onOpenBook={openBook}
                  onScan={setQrcodeModalShow}
                  scanRef={scanButton}
                  own={ownAddress}
                  onSaveContact={() =>
                    launchAddTagModal(
                      addressText,
                      undefined,
                      zns?.address === addressText ? zns.alias : undefined,
                    )
                  }
                  busy={updatingToField}
                />
                <QrLabelNote
                  check={labelCheck}
                  onCheck={() => {
                    if (
                      (labelCheck.kind === 'unchecked' ||
                        labelCheck.kind === 'unreachable') &&
                      qrLabel
                    ) {
                      checkLabel(labelCheck.alias, qrLabel.address);
                    }
                  }}
                  acknowledged={labelAck}
                  onAcknowledge={setLabelAck}
                />
                <RequestSigNote chip={sigChip} />
                {!!labelTwin && <ContactTwinNote known={labelTwin} />}
                {swapShown && (
                  <ClipboardSwapNote
                    acknowledged={pasteSwapAck}
                    onAcknowledge={setPasteSwapAck}
                  />
                )}
                {checkedHold && (
                  <CheckedOnlyNote
                    onSave={() =>
                      launchAddTagModal(addressText, undefined, undefined)
                    }
                    onCheck={
                      (labelCheck.kind === 'unchecked' ||
                        labelCheck.kind === 'unreachable') &&
                      qrLabel
                        ? () => checkLabel(labelCheck.alias, qrLabel.address)
                        : undefined
                    }
                  />
                )}

                <AmountCard
                  value={inputZec ? amountText : amountCurrencyText}
                  onChangeText={text => {
                    // typing an amount drops the MAX intent
                    sendAllRef.current = false;
                    if (inputZec) {
                      updateToField(
                        null,
                        text.substring(0, 20),
                        null,
                        null,
                        null,
                      );
                    } else {
                      updateToField(
                        null,
                        null,
                        text.substring(0, 15),
                        null,
                        null,
                      );
                    }
                  }}
                  inFiat={!inputZec}
                  ticker={info.currencyName}
                  fiat={zecPrice.currency}
                  onToggleUnit={
                    showFiat && quote.kind !== 'none'
                      ? () => {
                          if (inputZec && !amountCurrencyText) {
                            setAmountCurrencyText(
                              toFiatText(amountText, zecPrice.zecPrice),
                            );
                          }
                          setInputZec(!inputZec);
                        }
                      : undefined
                  }
                  converted={
                    inputZec
                      ? quote.kind === 'quote'
                        ? `≈ ${formatFiat(
                            (Utils.parseStringLocaleToNumberFloat(amountText) ||
                              0) * quote.price,
                            quote.currency,
                          )}`
                        : ''
                      : `≈ ${formatAmount(
                          Utils.parseStringLocaleToNumberFloat(amountText) || 0,
                        )} ${info.currencyName}`
                  }
                  available={
                    !inputZec && quote.kind === 'quote'
                      ? formatFiat(maxAmount * quote.price, quote.currency)
                      : `${formatAmount(maxAmount)} ${info.currencyName}`
                  }
                  availableError={spendableError}
                  onMax={() => {
                    if (spendableBalanceLastError || proposeSendLastError) {
                      sendErrorSheetRef.current?.present();
                      return;
                    }
                    if (maxAmount <= 0) {
                      return;
                    }
                    const maxStr = toAmountInput(maxAmount);
                    sendAllRef.current = true;
                    updateToField(null, maxStr, null, null, null);
                    calculateFeeWithPropose(
                      maxStr,
                      addressText,
                      memoText,
                      includeUAMemoBoolean,
                    );
                  }}
                  fee={
                    fee > 0 ? `${formatAmount(fee)} ${info.currencyName}` : ''
                  }
                  invalid={validAmount < 0}
                  focused={focusedField === 'amount'}
                  onFocus={() => setFocusedField('amount')}
                  onBlur={() => setFocusedField('none')}
                />
                {validAmount < 0 && (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: space8,
                      marginTop: space8,
                    }}
                  >
                    <InfoIcon size={iconSizeSm} color={colors.fgDanger} />
                    <Text
                      testID="send.amount.error"
                      variant="bodySmall"
                      tone="danger"
                      style={{ flexShrink: 1 }}
                    >
                      {validAmount === -1
                        ? (translate('send.amount-zero') as string)
                        : confirmingAmount > 0
                          ? (translate('send.amount-confirming') as string)
                              .replace(
                                '{confirming}',
                                `${formatAmount(confirmingAmount)} ${info.currencyName}`,
                              )
                              .replace(
                                '{max}',
                                `${formatAmount(maxAmount)} ${info.currencyName}`,
                              )
                          : (translate('send.amount-over') as string)}
                    </Text>
                  </View>
                )}

                {treasury.kind !== 'none' && (
                  <Text
                    testID={`send.zns-${treasury.kind}`}
                    variant="caption"
                    tone={treasury.kind === 'refused' ? 'danger' : 'muted'}
                    style={{ marginTop: space8 }}
                  >
                    {treasury.kind === 'refused'
                      ? (translate(
                          `send.zns-refused-${treasury.why}`,
                        ) as string)
                      : (
                          translate(
                            `send.zns-request-${treasury.request.action}`,
                          ) as string
                        ).replace(
                          '{name}',
                          treasury.request.action === 'otp'
                            ? treasury.request.challenge.name
                            : treasury.request.name,
                        )}
                  </Text>
                )}

                {memoEnabled === true &&
                  (memoOpen || !!memoText ? (
                    <View style={{ marginTop: space16 }}>
                      <TextField
                        testID="send.memo-field"
                        label={translate('send.memo') as string}
                        labelRight={
                          <Text variant="caption" tone="muted">
                            {translate('send.memo-private') as string}
                          </Text>
                        }
                        accessibilityLabel={
                          translate('send.memo-acc') as string
                        }
                        placeholder={
                          translate('send.memo-placeholder') as string
                        }
                        multiline
                        value={memoText}
                        error={
                          memoTooLong
                            ? (translate('send.memo-count') as string)
                                .replace('{n}', String(memoBytes))
                                .replace(
                                  '{max}',
                                  String(GlobalConst.memoMaxLength),
                                )
                            : undefined
                        }
                        footer={
                          <Text
                            testID="send.memo-count"
                            variant="caption"
                            tone="muted"
                            style={{ textAlign: 'right' }}
                          >
                            {(translate('send.memo-count') as string)
                              .replace('{n}', String(memoBytes))
                              .replace(
                                '{max}',
                                String(GlobalConst.memoMaxLength),
                              )}
                          </Text>
                        }
                        onChangeText={(text: string) => {
                          updateToField(
                            null,
                            !amountText && !!text ? '0' : null,
                            null,
                            text,
                            null,
                          );
                        }}
                        onEndEditing={(
                          e: NativeSyntheticEvent<TextInputEndEditingEventData>,
                        ) => {
                          updateToField(
                            null,
                            !amountText && !!e.nativeEvent.text ? '0' : null,
                            null,
                            e.nativeEvent.text,
                            null,
                          );
                          calculateFeeWithPropose(
                            amountText,
                            addressText,
                            e.nativeEvent.text,
                            includeUAMemoBoolean,
                          );
                        }}
                        maxLines={4}
                        maxLength={GlobalConst.memoMaxLength}
                        onBlur={() => setFocusedField('none')}
                        onFocus={() => {
                          setFocusedField('memo');
                          if (keyboardVisible) {
                            scrollToEnd();
                          } else {
                            setTimeout(() => scrollToEnd(), 1000);
                          }
                        }}
                        trailing={
                          memoText ? (
                            <FieldAction
                              icon={XIcon}
                              label={translate('clear') as string}
                              onPress={() =>
                                updateToField(null, null, null, '', null)
                              }
                            />
                          ) : undefined
                        }
                      />
                      {uriDonor.kind !== 'none' && (
                        <Text
                          testID="send.aq1-uri"
                          variant="caption"
                          tone="muted"
                          style={{ marginTop: space8 }}
                        >
                          {(
                            translate(`send.aq1-uri-${uriDonor.kind}`) as string
                          )
                            .replace('{slug}', uriDonor.slug)
                            .replace('{code}', uriDonor.code)
                            .replace(
                              '{order}',
                              'order' in uriDonor ? String(uriDonor.order) : '',
                            )
                            .replace(
                              '{amount}',
                              'amount' in uriDonor ? uriDonor.amount : '',
                            )}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <View
                      style={{ marginTop: space16, alignItems: 'flex-start' }}
                    >
                      <Button
                        testID="send.memo-open"
                        variant="text"
                        size="small"
                        inline
                        icon={PlusIcon}
                        title={translate('send.memo-add') as string}
                        onPress={() => setMemoOpen(true)}
                      />
                    </View>
                  ))}

                {/* The button waits while the mixnet cannot carry a send, and says
                  why and what the transport is doing. */}
                {mixnetView.kind === 'transport' && mixnetView.sendBlocked && (
                  <View
                    testID="send.mixnet-blocked"
                    style={{
                      alignItems: 'center',
                      rowGap: space4,
                      marginTop: space16,
                    }}
                  >
                    <Text
                      variant="bodySmall"
                      tone="muted"
                      style={{ textAlign: 'center' }}
                    >
                      {translate('send.nym-blocked') as string}
                    </Text>
                    <Text
                      variant="body"
                      style={{ textAlign: 'center', fontWeight: '500' }}
                    >
                      {translate(shownStatusKey(mixnetView)) as string}
                    </Text>
                  </View>
                )}
                <View style={{ marginTop: space16, marginBottom: space20 }}>
                  {showCalcError ? (
                    <Button
                      variant="text"
                      icon={InfoIcon}
                      title={translate('send.calc-error') as string}
                      onPress={() => sendErrorSheetRef.current?.present()}
                      testID="send.calc-error"
                    />
                  ) : (
                    <Button
                      testID={
                        sendButtonEnabled
                          ? 'send.button'
                          : 'send.button-disabled'
                      }
                      variant="primary"
                      title={
                        translate(
                          checkingName ? 'send.zns-checking' : 'send.review',
                        ) as string
                      }
                      disabled={
                        !sendButtonEnabled ||
                        checkingName ||
                        labelHold ||
                        sigHold ||
                        checkedHold ||
                        swapHold
                      }
                      onPress={async () => {
                        if (
                          review.current &&
                          !review.current.stop.signal.aborted
                        ) {
                          return;
                        }
                        setSendButtonEnabled(false);
                        updateToField(null, null, null, memoText, null);
                        if (!netInfo.isConnected || server.kind === 'offline') {
                          addLastSnackbar(
                            translate('loadedapp.connection-error') as string,
                          );
                          return;
                        }
                        if (
                          validAmount === 1 &&
                          amountText &&
                          isSendAllAmount(amountText)
                        ) {
                          addLastSnackbar(
                            `${translate('send.sendall-message') as string}`,
                          );
                        }
                        // A transparent address carries no memo.
                        if (!memoEnabled) {
                          setMemoText('');
                          updateToField(null, null, null, '', false);
                        }
                        Keyboard.dismiss();
                        await setConfirmModalShow();
                        setSendButtonEnabled(true);
                      }}
                    />
                  )}
                </View>
              </View>
            </KeyboardAwareScrollView>
            {fades}
          </AppSheet>
        )}
      </Animated.View>
      <SendErrorSheet
        ref={sendErrorSheetRef}
        title={translate('send.calc-error') as string}
        spendableError={spendableBalanceLastError}
        feeError={proposeSendLastError}
        spendableLabel={translate('send.spendable') as string}
        feeLabel={translate('send.fee') as string}
        onSupport={() => {
          const parts: string[] = [];
          if (spendableBalanceLastError) {
            parts.push(
              `${translate('send.spendable') as string}: ${spendableBalanceLastError}`,
            );
          }
          if (proposeSendLastError) {
            parts.push(
              `${translate('send.fee') as string}: ${proposeSendLastError}`,
            );
          }
          sendEmail(
            translate,
            zingolibVersion,
            translate('send.calc-error') as string,
            parts.join('\n\n'),
          );
        }}
        translate={translate}
      />
    </View>
  );

  return returnPage;
};

export default React.memo(Send);
