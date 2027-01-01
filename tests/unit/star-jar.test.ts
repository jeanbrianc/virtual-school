import test from 'node:test';
import assert from 'node:assert/strict';
import { jarState, type JarEvent } from '../../src/domain/jar/ledger';
import { makeContext, makeFamily } from './helpers';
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
