import { checkedOnlyHolds, recipientProof } from '@app/uris/checkedRecipient';

const base = {
  contact: false,
  nameAddress: '',
  labelMatched: false,
  address: 'u1pay',
};

describe('recipientProof', () => {
  test('Tests that a saved contact, a name answered for this address and a matching label each vouch for it', () => {
    expect(recipientProof({ ...base, contact: true })).toBe('contact');
    expect(recipientProof({ ...base, nameAddress: 'u1pay' })).toBe('name');
    expect(recipientProof({ ...base, labelMatched: true })).toBe('label');
  });

  test('Tests that nothing vouches for a pasted address when the name was answered for another address', () => {
    expect(recipientProof(base)).toBe('none');
    expect(recipientProof({ ...base, nameAddress: 'u1other' })).toBe('none');
    expect(recipientProof({ ...base, nameAddress: '', address: '' })).toBe(
      'none',
    );
  });
});

describe('checkedOnlyHolds', () => {
  test('Tests that the setting holds the review only when it is on and a valid address has no proof', () => {
    expect(checkedOnlyHolds(true, true, 'none')).toBe(true);
    expect(checkedOnlyHolds(false, true, 'none')).toBe(false);
    expect(checkedOnlyHolds(true, false, 'none')).toBe(false);
    for (const proof of ['contact', 'name', 'label'] as const) {
      expect(checkedOnlyHolds(true, true, proof)).toBe(false);
    }
  });
});
