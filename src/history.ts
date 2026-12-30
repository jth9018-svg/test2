export const MAX_RECORDS = 10;
export const MAX_DICE = 3;

export interface RollRecord {
  attempt: number;
  values: number[];
}

/** 기록을 추가하고 최근 MAX_RECORDS개만 남긴다. */
export function addRecord(records: RollRecord[], record: RollRecord): RollRecord[] {
  return [...records, record].slice(-MAX_RECORDS);
}

export function summarize(values: number[]): { sum: number; average: number; product: number } {
  const sum = values.reduce((a, b) => a + b, 0);
  return { sum, average: sum / values.length, product: values.reduce((a, b) => a * b, 1) };
}

export const COLUMNS = ['시도횟수', '주사위 1', '주사위 2', '주사위 3', '합계', '평균', '곱'];

/** COLUMNS 순서에 맞춘 한 행. 없는 주사위 칸은 null이다. */
export function toRow({ attempt, values }: RollRecord): (number | null)[] {
  const dice = Array.from({ length: MAX_DICE }, (_, i) => values[i] ?? null);
  const { sum, average, product } = summarize(values);
  return [attempt, ...dice, sum, average, product];
}
