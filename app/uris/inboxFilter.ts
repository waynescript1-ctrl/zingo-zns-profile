import { GlobalConst } from '@app/AppState';
import { hasHiddenCharacters, memoNameMentions } from './memoNames';

// A memo inbox filter. A shielded memo carries no sender, and anyone can
// write any name into it. The filter lets a memo through when it paid at
// least the minimum or when its reply-to address is the address the user
// saved for a ZNS name. Every input is local: the memo, the amount, and the
// name to address pairs the caller passes in.

export type InboxRules = {
  on: boolean;
  /** Smallest payment, in zatoshis, that lets any memo through. */
  minZats: number;
  /** Bare ZNS names with the address the user saved or paid for each. */
  names: Record<string, string>;
};

export type InboxSort =
  | { kind: 'inbox'; why: 'off' | 'no-memo' | 'paid' }
  | { kind: 'inbox'; why: 'known-name'; name: string }
  | {
      kind: 'filtered';
      why: 'below-minimum' | 'hidden-text' | 'lookalike';
    }
  | { kind: 'filtered'; why: 'name-mismatch'; name: string };

/** The memo body and the reply-to address Zingo appends after "Reply to:". */
export const splitReplyTo = (
  memo: string,
): { body: string; replyTo?: string } => {
  const at = memo.lastIndexOf(GlobalConst.replyTo);
  if (at === -1) {
    return { body: memo };
  }
  const tail = memo.slice(at + GlobalConst.replyTo.length).trim();
  return /^[0-9a-z]+$/i.test(tail)
    ? { body: memo.slice(0, at), replyTo: tail }
    : { body: memo };
};

const owns = (names: Record<string, string>, name: string): string | undefined =>
  Object.prototype.hasOwnProperty.call(names, name) ? names[name] : undefined;

/** Where the inbox puts a received memo of `zats` zatoshis under `rules`. */
export const sortMemo = (
  memo: string,
  zats: number,
  rules: InboxRules,
): InboxSort => {
  if (!rules.on) {
    return { kind: 'inbox', why: 'off' };
  }
  if (memo.trim() === '') {
    return { kind: 'inbox', why: 'no-memo' };
  }
  const { body, replyTo } = splitReplyTo(memo);
  if (hasHiddenCharacters(body.replace(/[\n\r ]/g, ''))) {
    return { kind: 'filtered', why: 'hidden-text' };
  }
  const mentions = memoNameMentions(body);
  if (mentions.some(m => m.kind === 'lookalike')) {
    return { kind: 'filtered', why: 'lookalike' };
  }
  for (const m of mentions) {
    if (m.kind !== 'name') {
      continue;
    }
    const bare = m.alias.replace(/\.(zcash|zec)$/, '');
    const saved = owns(rules.names, bare);
    if (saved !== undefined && saved !== replyTo) {
      return { kind: 'filtered', why: 'name-mismatch', name: bare };
    }
  }
  if (replyTo) {
    const name = Object.keys(rules.names).find(n => rules.names[n] === replyTo);
    if (name) {
      return { kind: 'inbox', why: 'known-name', name };
    }
  }
  return Number.isSafeInteger(zats) && zats >= rules.minZats
    ? { kind: 'inbox', why: 'paid' }
    : { kind: 'filtered', why: 'below-minimum' };
};
