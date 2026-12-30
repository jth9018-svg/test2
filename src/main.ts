import { randomDieColors } from './color';
import { rollDie } from './dice';
import { downloadExcel } from './excel';
import { addRecord, COLUMNS, MAX_DICE, toRow, type RollRecord } from './history';
import './style.css';

const REPEAT_INTERVAL_MS = 500;

// 3x3 격자에서 눈이 찍히는 칸 번호 (왼쪽 위부터 0~8)
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const diceArea = byId('dice');
const addButton = byId<HTMLButtonElement>('add');
const removeButton = byId<HTMLButtonElement>('remove');
const rollButton = byId<HTMLButtonElement>('roll');
const repeatButton = byId<HTMLButtonElement>('repeat');
const exportButton = byId<HTMLButtonElement>('export');
const exportError = byId('export-error');
const historyHead = byId<HTMLTableRowElement>('history-head');
const historyBody = byId<HTMLTableSectionElement>('history-body');

let attempt = 0;
let records: RollRecord[] = [];
let timer: number | undefined;

function showFace(die: Element, value: number): void {
  [...die.children].forEach((cell, i) => cell.classList.toggle('pip', PIPS[value].includes(i)));
  die.setAttribute('aria-label', `주사위 눈 ${value}`);
}

function updateDiceButtons(): void {
  addButton.disabled = diceArea.children.length >= MAX_DICE;
  removeButton.disabled = diceArea.children.length <= 1;
}

function addDie(): void {
  if (diceArea.children.length >= MAX_DICE) return;
  const die = document.createElement('div');
  const { body, pip } = randomDieColors();
  die.className = 'die';
  die.setAttribute('role', 'img');
  die.style.setProperty('--body', body);
  die.style.setProperty('--pip', pip);
  die.append(...Array.from({ length: 9 }, () => document.createElement('span')));
  showFace(die, 1);
  diceArea.append(die);
  updateDiceButtons();
}

function removeDie(): void {
  if (diceArea.children.length <= 1) return;
  diceArea.lastElementChild!.remove();
  updateDiceButtons();
}

function createRow(record: RollRecord): HTMLTableRowElement {
  const row = document.createElement('tr');
  for (const value of toRow(record)) {
    // 평균만 소수가 될 수 있으므로 소수일 때만 둘째 자리까지 표시한다.
    const text = value === null ? '' : Number.isInteger(value) ? String(value) : value.toFixed(2);
    row.insertCell().textContent = text;
  }
  return row;
}

function roll(): void {
  const values = [...diceArea.children].map((die) => {
    const value = rollDie();
    showFace(die, value);
    return value;
  });
  attempt += 1;
  records = addRecord(records, { attempt, values });
  historyBody.replaceChildren(...records.map(createRow));
  exportButton.disabled = false;
}

function toggleRepeat(): void {
  if (timer === undefined) {
    roll();
    timer = window.setInterval(roll, REPEAT_INTERVAL_MS);
  } else {
    window.clearInterval(timer);
    timer = undefined;
  }
  const repeating = timer !== undefined;
  repeatButton.textContent = repeating ? '반복 정지' : '반복 시작';
  rollButton.disabled = repeating;
}

async function exportHistory(): Promise<void> {
  exportError.hidden = true;
  try {
    await downloadExcel(records);
  } catch (error) {
    console.error(error);
    exportError.hidden = false;
  }
}

historyHead.append(
  ...COLUMNS.map((name) => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = name;
    return th;
  }),
);
addButton.addEventListener('click', addDie);
removeButton.addEventListener('click', removeDie);
rollButton.addEventListener('click', roll);
repeatButton.addEventListener('click', toggleRepeat);
exportButton.addEventListener('click', exportHistory);
addDie();
