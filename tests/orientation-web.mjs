// Exercise the host callbacks without personal browser storage or a network.
import assert from 'node:assert/strict';
import { prepare } from '../src/device/web.ts';

const app = prepare();
const choose = mode => app.call(`orientation:${mode}`);
const status = mode => app.call(`orientation-confirm:${mode}`);
assert.equal(choose(1), '');
const locks = [];
const orientation = {
  unlock() {},
  lock(mode) {
    return new Promise((resolve, reject) => locks.push({mode, resolve, reject}));
  }
};
globalThis.screen = { orientation };
assert.equal(choose(1), 'later');
assert.equal(locks[0].mode, 'portrait');
assert.equal(choose(0), 'ok');
assert.equal(choose(1), 'later');
locks[0].resolve();
await Promise.resolve();
assert.equal(status(1), 'later');
locks[1].reject(new Error('permission denied'));
await Promise.resolve();
assert.equal(status(1), '');
assert.equal(choose(2), 'later');
assert.equal(locks[2].mode, 'landscape');
locks[2].resolve();
await Promise.resolve();
assert.equal(status(2), 'ok');
assert.equal(prepare().call('orientation-confirm:2'), '');
assert.equal(choose(3), 'ok');
assert.equal(status(2), '');
orientation.unlock = () => { throw new Error('inactive document'); };
assert.equal(choose(0), '');
delete orientation.lock;
assert.equal(choose(1), '');
console.log('PASS browser orientation callbacks, denied and superseded requests');
