import test from 'node:test';
import assert from 'node:assert/strict';
import { jarState, validJarEvent, type JarEvent } from '../../src/domain/jar/ledger';
import { makeContext, makeFamily } from './helpers';
import { SyncingDatabase } from '../../src/data/storage/syncing';
import { validChange } from '../../src/sync/protocol';
import { parseHash, routeToHash } from '../../src/app/router';

function event(id: string, kind: JarEvent['kind'], extra: Partial<JarEvent> = {}): JarEvent {
  return {
    id,
    childId: 'child_izzy',
    at: '2027-01-01T00:00:00.000Z',
    kind,
    label: 'Moment',
    ...extra,
  };
}

test('independent awards merge, duplicate IDs do not count, redemption cannot overdraw', () => {
  const awards = Array.from({ length: 5 }, (_, i) => event('a' + i, 'award'));
  const purchase = event('b', 'redeem', { cost: 5 });
  const overlap = event('c', 'redeem', { cost: 5 });
  const result = jarState([overlap, purchase, ...awards, awards[0]!]);
  assert.equal(result.balance, 0);
  assert.equal(result.earned, 5);
  assert.deepEqual([...result.skipped], ['c']);
});
test('undo only reverses a real award once and never creates a negative balance', () => {
  const a = event('a', 'award');
  const result = jarState([event('c', 'undo', { target: 'a' }), a, event('b', 'undo', { target: 'a' })]);
  assert.equal(result.balance, 0);
  assert.equal(result.earned, 0);
  assert.deepEqual([...result.skipped], ['c']);
});
test('jar events persist by child', async () => {
  const source = makeContext();
  await makeFamily(source.ctx, ['Izzy', 'Georgia']);
  await source.db.table<JarEvent>('jarEvents').put(event('a', 'award'));
  assert.equal((await source.db.table('jarEvents').where('childId', 'child_georgia')).length, 0);
  assert.equal(jarState(await source.db.table<JarEvent>('jarEvents').where('childId', 'child_izzy')).balance, 1);
});
test('jar route roundtrips', () => {
  assert.deepEqual(parseHash(routeToHash({ name: 'jar', childId: 'child_izzy' })), { name: 'jar', childId: 'child_izzy' });
});

test('reward catalog edits preserve balances, paid prices and undo eligibility', () => {
  const award = event('a', 'award');
  const set = event('b', 'reward-set', { rewardId: 'park', label: 'Park trip', cost: 1, icon: '🌳' });
  assert.equal(jarState([set, award]).undoable?.id, 'a');
  const spend = event('c', 'redeem', { rewardId: 'park', label: 'Park trip', cost: 1 });
  const reprice = event('d', 'reward-set', { rewardId: 'park', label: 'Park trip', cost: 7, icon: '🌳' });
  const remove = event('e', 'reward-retire', { rewardId: 'book', label: 'A new book' });
  const result = jarState([remove, reprice, spend, set, award]);
  assert.equal(result.balance, 0);
  assert.equal(result.earned, 1);
  assert.deepEqual(
    result.ordered.map((e) => e.id),
    ['a', 'c'],
  );
  assert.equal(result.ordered[1]?.cost, 1);
  assert.equal(result.rewards.find((r) => r.id === 'park')?.cost, 7);
  assert.equal(
    result.rewards.some((r) => r.id === 'book'),
    false,
  );
  assert.equal(result.skipped.size, 0);
});
test('reward edits validate and synchronize as individual events', async () => {
  const left = makeContext();
  const right = makeContext();
  const db1 = new SyncingDatabase(left.db, 'mom');
  const db2 = new SyncingDatabase(right.db, 'dad');
  const set = event('custom_prize', 'reward-set', { rewardId: 'park', label: 'Park trip', cost: 3, icon: '🌳' });
  assert.equal(validJarEvent(set), true);
  for (const cost of [0, -1, 1.5, 10000, Infinity]) assert.equal(validJarEvent({ ...set, cost }), false);
  assert.equal(validJarEvent({ ...set, label: ' ' }), false);
  assert.equal(validJarEvent({ ...set, icon: 'invalid' }), false);
  await db1.table<JarEvent>('jarEvents').put(set);
  const box = (await db1.outbox())[0]!;
  const change = validChange(await db1.changeFor(box));
  assert.ok(change);
  await db2.applyRemote([change]);
  assert.equal(jarState(await db2.table<JarEvent>('jarEvents').where('childId', 'child_izzy')).rewards.find((r) => r.id === 'park')?.cost, 3);
  assert.equal(
    jarState(await db2.table<JarEvent>('jarEvents').where('childId', 'child_georgia')).rewards.some((r) => r.id === 'park'),
    false,
  );
});
