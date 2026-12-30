import { expect, test } from 'vitest';
import { addRecord, toRow, type RollRecord } from './history';

test('기록은 최근 10개만 남고 시도횟수는 이어진다', () => {
  let records: RollRecord[] = [];
  for (let attempt = 1; attempt <= 12; attempt++) {
    records = addRecord(records, { attempt, values: [1] });
  }
  expect(records.map((r) => r.attempt)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('행은 시도횟수, 주사위 3칸, 합계, 평균, 곱 순서다', () => {
  expect(toRow({ attempt: 7, values: [2, 3, 6] })).toEqual([7, 2, 3, 6, 11, 11 / 3, 36]);
});

test('없는 주사위는 빈칸이고 계산에서 빠진다', () => {
  expect(toRow({ attempt: 1, values: [4] })).toEqual([1, 4, null, null, 4, 4, 4]);
  expect(toRow({ attempt: 2, values: [4, 5] })).toEqual([2, 4, 5, null, 9, 4.5, 20]);
});
