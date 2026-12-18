/** The last task queued under each storage key. */
const tails: Map<string, Promise<unknown>> = new Map();

/** Runs `task` after every earlier task queued under `key` has settled. */
export function queued<T>(key: string, task: () => Promise<T>): Promise<T> {
  const run = (tails.get(key) ?? Promise.resolve()).then(task);
  const tail = run.catch(() => undefined);
  tails.set(key, tail);
  tail.then(() => {
    if (tails.get(key) === tail) {
      tails.delete(key);
    }
  });
  return run;
}
