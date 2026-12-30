import { expect, test } from 'vitest';
import { contrastRatio, pickColors } from './color';

test('어떤 색이 나와도 눈금과 몸통의 명암비가 4.5 이상이다', () => {
  let lowest = Infinity;
  for (let hue = 0; hue < 360; hue++) {
    for (let step = 0; step <= 20; step++) {
      const randoms = [hue / 360, step / 20];
      const { body, pip } = pickColors(() => randoms.shift()!);
      lowest = Math.min(lowest, contrastRatio(body, pip));
    }
  }
  expect(lowest).toBeGreaterThanOrEqual(4.5);
});
