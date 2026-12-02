import assert from 'node:assert/strict';
import test from 'node:test';
import { createScanGate } from '../src/services/scanGate.js';

test('camera submits one request at a time and holds the result for two seconds', async () => {
  let time = 0;
  const scan = createScanGate(() => time);
  const seen = [];
  let finish;
  const pending = scan('first', async (code) => {
    seen.push(code);
    return new Promise((resolve) => { finish = resolve; });
  });
  const submit = async (code) => { seen.push(code); return true; };
  time = 100;
  await scan('second', submit);
  finish(true);
  await pending;
  time = 2099;
  await scan('second', submit);
  assert.deepEqual(seen, ['first']);
  time = 2100;
  await scan('second', submit);
  assert.deepEqual(seen, ['first', 'second']);
});

test('a visible code stays suppressed until it leaves the preview', async () => {
  let time = 0;
  const scan = createScanGate(() => time);
  const seen = [];
  const submit = async (code) => { seen.push(code); return true; };
  for (time = 0; time <= 5000; time += 100) await scan('first', submit);
  assert.deepEqual(seen, ['first']);
  time = 5600;
  await scan('', submit);
  await scan('first', submit);
  assert.deepEqual(seen, ['first', 'first']);
});
