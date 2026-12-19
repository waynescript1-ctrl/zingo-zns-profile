const METHODS = ['log', 'info', 'warn', 'error', 'debug'] as const;

/** An address of any Zcash pool: unified, Sapling or transparent, on mainnet or testnet. */
const ADDRESS = /\b(u1|utest1|zs1|ztestsapling1|t1|tm|tex1)[0-9a-z]{25,}/i;

/** A SHA-256 or a txid in hex, the form of the registry hash. */
const HASH = /\b[0-9a-f]{64}\b/i;

/** The text of one console argument, an error with its message and stack. */
const textOf = (arg: unknown): string => {
  if (typeof arg === 'string') {
    return arg;
  }
  if (arg instanceof Error) {
    return `${arg.message} ${arg.stack ?? ''}`;
  }
  try {
    return JSON.stringify(arg) ?? String(arg);
  } catch {
    return String(arg);
  }
};

/** The console calls of one test whose text holds an address, a hash or one of `secrets`. */
export const leakedCalls = (calls: string[], secrets: string[]): string[] =>
  calls.filter(
    call =>
      ADDRESS.test(call) ||
      HASH.test(call) ||
      secrets.some(secret => call.toLowerCase().includes(secret.toLowerCase())),
  );

/** Fails each test of the suite whose console calls hold an address, a 64-digit hex hash or one of `secrets`. */
export const watchConsole = (secrets: string[]): void => {
  let spies: jest.SpyInstance[] = [];
  beforeEach(() => {
    spies = METHODS.map(method => jest.spyOn(console, method));
  });
  afterEach(() => {
    const calls = spies.flatMap(spy =>
      spy.mock.calls.map((args: unknown[]) => args.map(textOf).join(' ')),
    );
    spies.forEach(spy => spy.mockRestore());
    expect(leakedCalls(calls, secrets)).toEqual([]);
  });
};
