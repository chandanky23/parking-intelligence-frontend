/** Runs at most `n` async jobs at the same time, the rest wait in order. Keeps a burst of cell downloads from blocking the main thread. */
export function limiter(n: number) {
  let running = 0;
  const queue: (() => void)[] = [];
  const next = () => { if (running < n) queue.shift()?.(); };
  return function run<T>(job: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      queue.push(() => {
        running++;
        job().then(resolve, reject).finally(() => { running--; next(); });
      });
      next();
    });
  };
}
