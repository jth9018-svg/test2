import { expect, test } from 'vitest';
import { rollDie } from './dice';

test('난수 범위의 양 끝이 1과 6이 된다', () => {
  expect(rollDie(() => 0)).toBe(1);
  expect(rollDie(() => 0.999999)).toBe(6);
});

test('난수 구간마다 1부터 6까지 하나씩 대응한다', () => {
  const values = [0, 1, 2, 3, 4, 5].map((i) => rollDie(() => (i + 0.5) / 6));
  expect(values).toEqual([1, 2, 3, 4, 5, 6]);
});
