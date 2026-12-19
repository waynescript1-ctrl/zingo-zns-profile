// Sends the app's Zcash.me and ZNS lookups through the Nym mixnet from Node,
// with Nym's mixFetch standing in for the native proxy the app hosts.
//
//   MIX_FETCH=/abs/path/node_modules/@nymproject/mix-fetch/dist/index.js \
//     node_modules/.bin/tsx --tsconfig scripts/nym-proof/tsconfig.json \
//     scripts/nym-proof/run.ts zooko aarnott

import {
  FetchLike,
  LookupRequest,
  fetchTransport,
  sendLookup,
} from '@app/uris/lookupTransport';
import { clearZcashMeCache, lookupZcashMe } from '@app/uris/zcashMeProfile';
import { askZnsIndexer } from '@app/uris/znsRpc';

type MixFetchModule = {
  setupMixTunnel: () => Promise<void>;
  mixFetch: FetchLike;
  disconnectMixTunnel: () => Promise<void>;
};

const started = Date.now();
const stamp = () => new Date().toISOString();
const short = (address: string) =>
  `${address.slice(0, 10)}…${address.slice(-6)} (${address.length} chars)`;

const timed = async <T>(work: () => Promise<T>) => {
  const from = Date.now();
  const answer = await work();
  return { answer, ms: Date.now() - from };
};

const main = async () => {
  const [profileName = 'zooko', znsName = 'aarnott'] = process.argv.slice(2);
  const path = process.env.MIX_FETCH;
  if (!path) {
    throw new Error('set MIX_FETCH to the path of @nymproject/mix-fetch');
  }
  const keep = setInterval(() => {}, 1000);
  const nym: MixFetchModule = await import(path);

  console.log(`| ${stamp()} | tunnel | starting |`);
  const tunnel = await timed(() => nym.setupMixTunnel());
  console.log(`| ${stamp()} | tunnel | ready in ${tunnel.ms} ms |`);

  const transport = fetchTransport('nym', nym.mixFetch);
  const send = (request: LookupRequest) =>
    sendLookup('nym', { nym: transport }, request);

  const exit = await timed(() =>
    send({ method: 'GET', url: 'https://api.ipify.org?format=json' }),
  );
  console.log(
    `| ${stamp()} | exit address (api.ipify.org) | ${
      exit.answer.kind === 'answered'
        ? exit.answer.response.body
        : exit.answer.reason
    } | ${exit.ms} ms |`,
  );

  for (const name of [profileName, `${profileName}-nobody-zz`]) {
    clearZcashMeCache();
    const found = await timed(() => lookupZcashMe(name, { transport }));
    const shown =
      found.answer.kind === 'profile'
        ? `profile @${found.answer.profile.username}, address ${short(found.answer.profile.address)}, verified ${found.answer.profile.addressVerified}, via ${found.answer.profile.via}`
        : found.answer.kind;
    console.log(`| ${stamp()} | Zcash.me GET ${name} | ${shown} | ${found.ms} ms |`);
  }

  for (const name of [znsName, `${znsName}-nobody-zz`]) {
    const found = await timed(() => askZnsIndexer('mainnet', name, send));
    const shown =
      found.answer.kind === 'address'
        ? `address ${short(found.answer.address)}, via ${found.answer.via}`
        : found.answer.kind === 'failed'
          ? `failed: ${found.answer.reason}`
          : found.answer.kind;
    console.log(`| ${stamp()} | ZNS POST resolve ${name} | ${shown} | ${found.ms} ms |`);
  }

  await nym.disconnectMixTunnel();
  clearInterval(keep);
  console.log(`| ${stamp()} | total | ${Date.now() - started} ms |`);
  process.exit(0);
};

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
