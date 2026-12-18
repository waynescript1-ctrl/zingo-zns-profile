// The real SDK's CommonJS build requires `@noble/ed25519`, which ships ESM
// only, and loading it under jest throws before any test runs. The suite
// makes no live name lookups.
//
// `resolveName` answers "no such name" and `listAllRegistrations` answers an
// empty registry by default. A test that needs a hit overrides them:
//
//   import { ZNS } from 'zcashname-sdk';
//   jest
//     .spyOn(ZNS.prototype, 'listAllRegistrations')
//     .mockResolvedValue([{ name: 'alice', address: 'u1...' }]);

class ZNS {
  constructor(options = {}) {
    this.network = options.network ?? 'testnet';
  }

  async resolveName() {
    return null;
  }

  async listAllRegistrations() {
    return [];
  }
}

module.exports = { ZNS };
