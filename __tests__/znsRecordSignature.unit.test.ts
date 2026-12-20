import * as ed from '@noble/ed25519';
import {
  checkClaimMemo,
  checkRecordProof,
  checkRecordSignature,
  recordLeaf,
  recordSigningPayload,
  verifyEd25519,
} from '@app/uris/znsRecordSignature';

// Vectors made with zcashname-sdk 0.12.0 in Node: its verifyRegistration and verifyProof return true for them.
const OPERATOR = 'ebVWLo/mVPlAeLES6KmLp5AfhTrmlb7X4OORC60ElmQ=';
const UA =
  'utest17ax7n7shdzechufvzt5k6cmke0t92l7elfyl0qldcnrjxfmhjejts8rtatvdh0ph96c2uhlxmnpkpnlw8ux4a89dshu29fh6nquutq2g';
const SIG =
  'DCyocQzbpvi3vCgLYZZeUx/RzpB4+bMezkhqQBt03Vqnj8JZk4y2AmhFe4haus5GK6h0bXxj2l/1six5Rjv1CQ==';
const PROOF = {
  index: 1,
  path: [
    '7a1b92a6578d1e5c0f8af0095c7726ddb46e0e912664b93d6d0393d5af462f6e',
    '4e95d75c8f3b40c56450a56358e1aa1e5423d21c1adf40350d7bfc11e48454b3',
  ],
  root: 'c39694474dc191080e82759a928bc6bb103f0efaa6de46769c353c50f1748a0b',
  height: 4764759,
  leaf_count: 3,
};
const signed = {
  name: 'aigerimcakes',
  address: UA,
  nonce: 0,
  last_action: 'claim',
  signature: SIG,
};
const hex = (u: Uint8Array) =>
  Array.from(u, b => b.toString(16).padStart(2, '0')).join('');

describe('checkRecordSignature', () => {
  test('Tests that a record signed by the operator key reads as valid. The signed text is CLAIM, the name and the address.', () => {
    expect(checkRecordSignature(signed, { offeredKey: OPERATOR })).toEqual({
      kind: 'valid',
      payload: `CLAIM:aigerimcakes:${UA}`,
    });
  });

  test('Tests that a record reads as invalid when its address differs from the signed one.', () => {
    expect(
      checkRecordSignature(
        { ...signed, address: UA.replace('q', 'p') },
        { offeredKey: OPERATOR },
      ).kind,
    ).toBe('invalid');
  });

  test('Tests that a record reads as invalid when another key signed it.', () => {
    const other = ed.etc.concatBytes(new Uint8Array(31), new Uint8Array([9]));
    const key = btoa(String.fromCharCode(...ed.getPublicKey(other)));
    expect(checkRecordSignature(signed, { offeredKey: key }).kind).toBe('invalid');
  });

  test('Tests that a record reads as unsigned when the answer has no signature. The live light.zcash.me answer of 20 Dec 2026 is used.', () => {
    const live = {
      name: 'aaron',
      address:
        'u12zsp6tdmy0h7qn3n5f24alvlg8luyzumgp3qpprcltuhwge2rs7xfm7g6524jvjf4v4sutlndp9jmrr72cyvwapx9n9rlx94zqa7s5td',
      txid: 'd7f30d03c6499439fa5bca5ac8b662bf3eecea007c588f969da3d8d9fcbe3a67',
      height: 3575826,
      last_action: 'claim',
      expires_at: '1824339371',
    };
    expect(checkRecordSignature(live, { offeredKey: OPERATOR })).toEqual({
      kind: 'unsigned',
    });
    expect(checkRecordProof(live)).toEqual({ kind: 'noProof' });
  });

  test('Tests that the pinned key wins over a new key the indexer offers. The check stops before any signature math.', () => {
    expect(
      checkRecordSignature(signed, {
        pinnedKey: OPERATOR,
        offeredKey: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
      }).kind,
    ).toBe('operatorKeyChanged');
  });

  test('Tests that a signed record reads as noOperatorKey when no key is known.', () => {
    expect(checkRecordSignature(signed, {}).kind).toBe('noOperatorKey');
  });

  test('Tests that a LIST record reads as unknownAction. The indexer keeps a LIST signature on the listing.', () => {
    expect(
      checkRecordSignature({ ...signed, last_action: 'LIST' }, { offeredKey: OPERATOR }),
    ).toEqual({ kind: 'unknownAction', action: 'LIST' });
  });
});

describe('recordSigningPayload', () => {
  test('Tests that UPDATE, DELIST and RELEASE carry the nonce in the signed text, as the indexer signs them.', () => {
    expect(
      recordSigningPayload({ name: 'a', address: 'u1x', nonce: 4, lastAction: 'UPDATE' }),
    ).toBe('UPDATE:a:u1x:4');
    expect(recordSigningPayload({ name: 'a', nonce: 2, last_action: 'delist' })).toBe(
      'DELIST:a:2',
    );
    expect(recordSigningPayload({ name: 'a', last_action: 'RELEASE' })).toBeUndefined();
  });
});

describe('verifyEd25519', () => {
  test('Tests that malformed base64 and wrong lengths read as false.', () => {
    expect(verifyEd25519('x', 'not base64!', OPERATOR)).toBe(false);
    expect(verifyEd25519('x', SIG, 'AAAA')).toBe(false);
  });
});

describe('checkRecordProof', () => {
  test('Tests that the leaf matches the leaf of zcashname-sdk for the same record.', () => {
    expect(hex(recordLeaf('aigerimcakes', UA, 0, 'CLAIM'))).toBe(
      'c5e9bd8f4d1a8873402f1be697c022068b80b072c62eb260280e70bf416eac6d',
    );
  });

  test('Tests that a proof folds up to its root. The tree holds three leaves, with the last one doubled.', () => {
    expect(checkRecordProof({ ...signed, proof: PROOF })).toEqual({
      kind: 'matchesRoot',
      root: PROOF.root,
      height: 4764759,
    });
  });

  test('Tests that a proof reads as mismatch when the indexer swaps the address.', () => {
    expect(
      checkRecordProof({ ...signed, address: 'utest1swapped', proof: PROOF }).kind,
    ).toBe('mismatch');
  });

  test('Tests that a proof with a bad sibling reads as malformed.', () => {
    expect(
      checkRecordProof({ ...signed, proof: { ...PROOF, path: ['zz'] } }).kind,
    ).toBe('malformed');
  });
});

describe('checkClaimMemo', () => {
  test('Tests that a signed CLAIM memo verifies against the operator key.', () => {
    expect(
      checkClaimMemo(`ZNS:CLAIM:aigerimcakes:${UA}:${SIG}\0\0\0`, OPERATOR),
    ).toEqual({ kind: 'signedClaim', valid: true, name: 'aigerimcakes', address: UA });
  });

  test('Tests that a signed CLAIM memo reads as not valid when no operator key is known.', () => {
    expect(checkClaimMemo(`ZNS:CLAIM:aigerimcakes:${UA}:${SIG}`, undefined)).toMatchObject({
      kind: 'signedClaim',
      valid: false,
    });
  });

  test('Tests that a mint memo reads as unsignedMintClaim with its term.', () => {
    expect(checkClaimMemo(`ZNS:claim:forever:aigerimcakes:${UA}`, OPERATOR)).toEqual({
      kind: 'unsignedMintClaim',
      name: 'aigerimcakes',
      address: UA,
      term: 'forever',
    });
  });

  test('Tests that a payment memo reads as notAClaim.', () => {
    expect(checkClaimMemo('thanks for the coffee', OPERATOR)).toEqual({
      kind: 'notAClaim',
    });
  });
});
