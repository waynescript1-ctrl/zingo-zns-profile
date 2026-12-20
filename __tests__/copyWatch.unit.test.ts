import {
  COPY_WATCH_MS,
  copyWatchState,
  forgetCopy,
  noteCopy,
  swappedPaste,
  watchCopies,
} from '@app/utils/copyWatch';

const MINE = 'u1' + 'a'.repeat(60);
const OTHER = 'u1' + 'b'.repeat(60);
const T0 = 1_800_000_000_000;

beforeEach(() => forgetCopy());

describe('copyWatch', () => {
  test('Tests that the watch keeps only a SHA-256 hash and a time when an address is copied', () => {
    noteCopy(MINE, T0);
    const state = copyWatchState();
    expect(state).toEqual({
      hash: expect.stringMatching(/^[0-9a-f]{64}$/),
      at: T0,
    });
    expect(JSON.stringify(state)).not.toContain(MINE);
    expect(JSON.stringify(state)).not.toContain('a'.repeat(20));
  });

  test('Tests that a different pasted address within the minute is flagged when an address was copied', () => {
    noteCopy(MINE, T0);
    expect(swappedPaste('', OTHER, T0 + 5_000)).toBe(OTHER);
    expect(swappedPaste('', `  ${OTHER}\n`, T0 + 5_000)).toBe(OTHER);
    expect(swappedPaste('', `zcash:${OTHER}?amount=1`, T0 + 5_000)).toBe(OTHER);
  });

  test('Tests that a different pasted address within the minute is flagged when it arrives in capitals', () => {
    noteCopy(MINE, T0);
    expect(swappedPaste('', OTHER.toUpperCase(), T0 + 5_000)).toBe(
      OTHER.toUpperCase(),
    );
  });

  test('Tests that pasting the same address, typing, or pasting text that is no address is never flagged', () => {
    noteCopy(MINE, T0);
    expect(swappedPaste('', MINE, T0 + 1_000)).toBeUndefined();
    expect(swappedPaste(OTHER.slice(0, -1), OTHER, T0 + 1_000)).toBeUndefined();
    expect(
      swappedPaste('', 'hello there my friend, a long note', T0),
    ).toBeUndefined();
  });

  test('Tests that nothing is flagged once the minute has passed or with no copy at all', () => {
    expect(swappedPaste('', OTHER, T0)).toBeUndefined();
    noteCopy(MINE, T0);
    expect(swappedPaste('', OTHER, T0 + COPY_WATCH_MS)).toBe(OTHER);
    expect(swappedPaste('', OTHER, T0 + COPY_WATCH_MS + 1)).toBeUndefined();
    expect(swappedPaste('', OTHER, T0 - 1)).toBeUndefined();
  });

  test('Tests that copying text that is no address forgets the last copied address', () => {
    noteCopy(MINE, T0);
    noteCopy('thanks for lunch', T0 + 1);
    expect(copyWatchState()).toBeUndefined();
    expect(swappedPaste('', OTHER, T0 + 2)).toBeUndefined();
  });

  test('Tests that a watched clipboard still copies and records the copy once when wrapped twice', () => {
    const copied: string[] = [];
    const clipboard = { setString: (text: string) => copied.push(text) };
    watchCopies(clipboard);
    watchCopies(clipboard);
    clipboard.setString(MINE);
    expect(copied).toEqual([MINE]);
    expect(copyWatchState()?.hash).toMatch(/^[0-9a-f]{64}$/);
  });
});
