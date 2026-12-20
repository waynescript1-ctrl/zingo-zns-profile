import {
  AddressBookFileClass,
  ChainNameEnum,
  GlobalConst,
} from '@app/AppState';
import { isSameZnsAlias } from './znsName';

/**
 * The contact a payment to `to` names on the review: one that holds `to`, or
 * a Zcash contact on `chain` saved from the name the recipient was resolved from.
 */
export const recipientContactOf = (
  to: string,
  znsAlias: string,
  book: AddressBookFileClass[],
  chain: ChainNameEnum,
): AddressBookFileClass | undefined =>
  book.find(
    entry =>
      entry.address === to ||
      (!!znsAlias &&
        !!entry.znsAlias &&
        entry.chain === chain &&
        entry.swapChain === GlobalConst.zecSwapChain &&
        isSameZnsAlias(entry.znsAlias, znsAlias)),
  );
