import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guessHandshape, heldMatch, type Point3 } from '../../src/domain/languages/handshape';
import { ASL_LETTERS, LOCALES, PHRASES, meaningChoices } from '../../src/domain/languages/starter';

function hand(extended: readonly number[], thumb: 'side' | 'tucked'): Point3[] {
  const points: Point3[] = [{ x: 0, y: 0, z: 0 }];
  const append = (pairs: readonly [number, number][]) => points.push(...pairs.map(([x, y]) => ({ x, y, z: 0 })));
  append(
    thumb === 'side'
      ? [
          [-0.2, 0.3],
          [-0.48, 0.5],
          [-0.77, 0.51],
          [-1.1, 0.51],
        ]
      : [
          [-0.2, 0.2],
          [-0.5, 0.5],
          [-0.43, 0.9],
          [-0.23, 1.08],
        ],
  );
  for (const [finger, x] of [-0.4, 0, 0.3, 0.55].entries()) {
    append(
      extended.includes(finger)
        ? [
            [x, 1],
            [x, 1.4],
            [x, 1.7],
            [x, 2],
          ]
        : [
            [x, 1],
            [x, 1.32],
            [x + 0.03, 1.1],
            [x + 0.06, 0.84],
          ],
    );
  }
  return points;
}

test('starter tracks have four distinct phrases with one valid match in each question', () => {
  assert.deepEqual(
    ASL_LETTERS.map((item) => item.id),
    ['L', 'I'],
  );
  for (const { id } of LOCALES) {
    assert.equal(PHRASES[id].length, 4);
    assert.equal(new Set(PHRASES[id].map((card) => card.written)).size, 4);
    for (const [index, card] of PHRASES[id].entries()) {
      const choices = meaningChoices(id, index);
      assert.equal(choices.length, 3);
      assert.equal(new Set(choices).size, 3);
      assert.equal(choices[index % 3], card.meaning);
    }
    assert.deepEqual(meaningChoices(id, -1), []);
    assert.deepEqual(meaningChoices(id, 4), []);
  }
});

test('only the two supported landmark patterns match; mirrored hands match too', () => {
  const l = hand([0], 'side');
  const i = hand([3], 'tucked');
  assert.equal(guessHandshape(l), 'L');
  assert.equal(guessHandshape(i), 'I');
  assert.equal(guessHandshape(l.map(({ x, y, z }) => ({ x: -2 * x + 4, y: 2 * y - 5, z }))), 'L');
  assert.equal(guessHandshape(i.map(({ x, y, z }) => ({ x: -x + 4, y: y - 1, z }))), 'I');
  assert.equal(guessHandshape(hand([], 'tucked')), null);
  assert.equal(guessHandshape(hand([0, 1, 2, 3], 'side')), null);
  assert.equal(guessHandshape(hand([0, 3], 'side')), null);
  assert.equal(guessHandshape(hand([0], 'tucked')), null);
  assert.equal(guessHandshape(hand([3], 'side')), null);
  assert.equal(guessHandshape([]), null);
  assert.equal(guessHandshape(l.map(() => ({ x: 0, y: 0, z: 0 }))), null);
  assert.equal(guessHandshape(l.map((p, j) => (j === 2 ? { ...p, x: NaN } : p))), null);
});

test('the tentative match requires a continuous hold', () => {
  assert.deepEqual(heldMatch(null, 100, true), { since: 100, held: false });
  assert.deepEqual(heldMatch(100, 649, true), { since: 100, held: false });
  assert.deepEqual(heldMatch(100, 650, true), { since: 100, held: true });
  assert.deepEqual(heldMatch(100, 655, false), { since: null, held: false });
});
