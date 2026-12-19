import { SendPageStateClass, ToAddrClass } from '@app/AppState';
import type ZcashURITargetClass from '@app/uris/classes/ZcashURITargetClass';
import { toAmountInput } from '@app/utils/formatAmount';

/** The Send state a `zcash:` link fills: address, amount, memo, and the request's label and memo for Send's checks. */
export const linkSendState = (
  target: ZcashURITargetClass,
): SendPageStateClass => {
  const to = new ToAddrClass(0);
  to.to = target.address || '';
  to.amount = target.amount ? toAmountInput(target.amount) : '';
  to.memo = target.memoString || '';
  to.uriLabel = target.label || '';
  to.uriMemo = target.memoString || '';
  return new SendPageStateClass(to);
};
