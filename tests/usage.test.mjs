import test from 'node:test';
import assert from 'node:assert/strict';
import { counters, observations, returnInterval } from '../src/profile/usage-model.ts';

test('return buckets use whole days without sending dates', () => {
  assert.deepEqual([-1,0,1,2,7,8].map(returnInterval), ['first','same_day','next_day','within_week','within_week','later']);
});

test('only count observed transitions and sampled shell work', () => {
  const events = [];
  const o = observations(e => events.push(e));
  o.frame(0, 'apps', false, false);
  o.frame(100, 'radio', false, false);
  o.frame(200, 'apps', false, false);
  o.frame(300, 'practice', true, false);
  o.frame(500, 'practice', true, false);
  o.frame(900, 'practice', false, true);
  o.frame(1000, 'practice', true, false);
  o.frame(1100, 'practice', false, false);
  o.frame(1200, 'practice', true, false);
  o.frame(31200, 'practice', false, false);
  o.frame(32000, 'apps', false, false);
  o.poll(32000, 51);
  o.poll(32050, 51);
  o.poll(37000, 10);
  assert.deepEqual(events, ['back_radio','start','results','start','exit_early','start','exit_later','poll','slow_poll','poll']);
  assert.equal(new Set(counters).size, 45);
  assert.ok(events.every(event => counters.includes(event)));
});

test('report positions match the collector round-trip fixture', () => {
  const counts = counters.map(() => 0);
  for (const event of ['open', 'same_day', 'start', 'results', 'backup_error', 'crash', 'slow_poll', 'back_apps']) {
    counts[counters.indexOf(event)]++;
  }
  counts[counters.indexOf('poll')] = 9;
  assert.equal(counts.join(''), '0000000000' + '101000' + '1100' + '000000' + '00100' + '1091' + '0001000000');
});
