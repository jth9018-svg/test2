import writeExcelFile from 'write-excel-file/browser';
import { COLUMNS, toRow, type RollRecord } from './history';

const AVERAGE_COLUMN = COLUMNS.indexOf('평균');

export async function downloadExcel(records: RollRecord[]): Promise<void> {
  const header = COLUMNS.map((value) => ({ value, fontWeight: 'bold' as const }));
  const rows = records.map((record) =>
    toRow(record).map((value, i) =>
      value === null
        ? null
        : { value, type: Number, ...(i === AVERAGE_COLUMN && { format: '0.00' }) },
    ),
  );
  await writeExcelFile([header, ...rows], {
    sheet: '주사위 기록',
    columns: COLUMNS.map(() => ({ width: 12 })),
  }).toFile('주사위-기록.xlsx');
}
