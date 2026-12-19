/** What vouches for the recipient in To: a saved contact, a name ZNS answered this session, a request label that matched, or nothing. */
export type RecipientProof = 'contact' | 'name' | 'label' | 'none';

type Input = {
  /** A saved contact holds the address. */
  contact: boolean;
  /** The address a name ZNS answered in this session was picked for, empty without one. */
  nameAddress: string;
  /** The label of the request in To claims a name that ZNS points at this address. */
  labelMatched: boolean;
  /** The address in To. */
  address: string;
};

/** The first thing that vouches for the address in To, in the order contact, name, label. */
export const recipientProof = (input: Input): RecipientProof => {
  if (input.contact) {
    return 'contact';
  }
  if (input.nameAddress !== '' && input.nameAddress === input.address) {
    return 'name';
  }
  return input.labelMatched ? 'label' : 'none';
};

/** Whether the only checked recipients setting holds the review: on, with a valid address nothing vouches for. */
export const checkedOnlyHolds = (
  on: boolean,
  validAddress: boolean,
  proof: RecipientProof,
): boolean => on && validAddress && proof === 'none';
