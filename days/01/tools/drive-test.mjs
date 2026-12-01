import assert from 'node:assert/strict';

export function driving(page, drawn) {
  const step = (ticks, draw = drawn) => page.evaluate(({ ticks, draw }) => {
    const error = window.__dev.fast(ticks, { draw });
    if (error) throw new Error(error);
  }, { ticks, draw });

  const wait = ms => drawn ? page.waitForTimeout(ms) : step(Math.round(ms * .06));
  const until = async (test, arg, { timeout = 15_000 } = {}) => {
    if (drawn) return page.waitForFunction(test, arg, { timeout });
    const ticks = Math.round(timeout * .06);
    const reached = await page.evaluate(({ test, arg, ticks }) => {
      const predicate = Function('return (' + test + ')')();
      for (let i = 0; i < ticks; i++) {
        if (predicate(arg)) return true;
        const error = window.__dev.fast(1, { draw: false });
        if (error) throw new Error(error);
      }
      return !!predicate(arg);
    }, { test: String(test), arg, ticks });
    assert.ok(reached, `Condition not reached after ${ticks} ticks: ${test}`);
  };

  return { step, wait, until };
}
