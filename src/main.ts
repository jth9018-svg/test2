import { pickColors } from './color';
import { rollDie } from './dice';
import { downloadExcel } from './excel';
import { addRecord, COLUMNS, MAX_DICE, toRow, type RollRecord } from './history';
import { createRoll, LANE_GAP, restingRotation, type RollPath } from './motion';
import { Scene, type DieView } from './scene';
import './style.css';

/** 반복할 때 주사위가 멈춘 뒤 다음에 돌리기까지 쉬는 시간 */
const REPEAT_PAUSE_MS = 600;
const DROP_MS = 280;
const DROP_HEIGHT = 2;

interface Die extends DieView {
  value: number;
  /** 줄의 현재 위치. 주사위 수가 바뀌면 새 자리로 부드럽게 옮겨 간다. */
  lane: number;
  addedAt: number;
  roll?: { path: RollPath; value: number };
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('dice');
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
let repeating = false;
let timer: number | undefined;
let rollStartedAt: number | undefined;
let frame: number | undefined;
let lastFrameAt = 0;
const dice: Die[] = [];
const scene = new Scene(canvas);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function updateControls(): void {
  addButton.disabled = dice.length >= MAX_DICE;
  removeButton.disabled = dice.length <= 1;
  rollButton.disabled = repeating || rollStartedAt !== undefined;
  repeatButton.textContent = repeating ? '반복 정지' : '반복 시작';
}

function describeDice(): void {
  const rolling = rollStartedAt !== undefined;
  const values = dice.map((die) => die.value).join(', ');
  canvas.setAttribute('aria-label', rolling ? '주사위 굴리는 중' : `주사위 눈 ${values}`);
}

/** 첫 번째 주사위가 화면 위쪽(뒤쪽) 줄에 온다. */
const laneOf = (index: number) => ((dice.length - 1) / 2 - index) * LANE_GAP;

function addDie(): void {
  if (dice.length >= MAX_DICE) return;
  const heading = (Math.random() - 0.5) * 0.5;
  dice.push({
    ...pickColors(),
    value: 1,
    pose: { position: [-1.5, 0, 0.5], rotation: restingRotation(1, heading) },
    lane: 0,
    addedAt: reducedMotion.matches ? -Infinity : performance.now(),
  });
  dice[dice.length - 1].lane = laneOf(dice.length - 1);
  updateControls();
  describeDice();
  animate();
}

function removeDie(): void {
  if (dice.length <= 1) return;
  dice.pop();
  updateControls();
  describeDice();
  animate();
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
  timer = undefined;
  if (rollStartedAt !== undefined) return;
  for (const die of dice) {
    const value = rollDie();
    die.roll = { path: createRoll(die.pose, value), value };
  }
  rollStartedAt = performance.now();
  updateControls();
  describeDice();
  animate();
}

/** 모든 주사위가 멈추면 결과를 기록하고, 반복 중이면 다음 차례를 예약한다. */
function finishRoll(): void {
  rollStartedAt = undefined;
  const values: number[] = [];
  for (const die of dice) {
    // 굴러가는 도중에 추가된 주사위는 이번 기록에 넣지 않는다.
    if (!die.roll) continue;
    die.value = die.roll.value;
    die.roll = undefined;
    values.push(die.value);
  }
  attempt += 1;
  records = addRecord(records, { attempt, values });
  historyBody.replaceChildren(...records.map(createRow));
  exportButton.disabled = false;
  if (repeating) timer = window.setTimeout(roll, REPEAT_PAUSE_MS);
  updateControls();
  describeDice();
}

function animate(): void {
  if (frame !== undefined) return;
  lastFrameAt = performance.now();
  frame = requestAnimationFrame(tick);
}

function tick(): void {
  const now = performance.now();
  const glide = reducedMotion.matches ? 1 : 1 - Math.exp(-(now - lastFrameAt) / 60);
  lastFrameAt = now;
  let moving = false;

  if (rollStartedAt !== undefined) {
    const elapsed = reducedMotion.matches ? Infinity : now - rollStartedAt;
    let rolling = false;
    for (const die of dice) {
      if (!die.roll) continue;
      die.pose = die.roll.path.poseAt(elapsed);
      if (elapsed < die.roll.path.durationMs) rolling = true;
    }
    if (rolling) moving = true;
    else finishRoll();
  }

  const views = dice.map((die, index): DieView => {
    const target = laneOf(index);
    die.lane += (target - die.lane) * glide;
    if (Math.abs(target - die.lane) < 0.002) die.lane = target;
    else moving = true;
    const fall = Math.min(1, (now - die.addedAt) / DROP_MS);
    if (fall < 1) moving = true;
    const [x, y, z] = die.pose.position;
    return {
      ...die,
      pose: {
        rotation: die.pose.rotation,
        position: [x, y + die.lane, z + DROP_HEIGHT * (1 - fall ** 2)],
      },
    };
  });
  scene.draw(views);
  frame = undefined;
  if (moving) frame = requestAnimationFrame(tick);
}

function toggleRepeat(): void {
  repeating = !repeating;
  window.clearTimeout(timer);
  timer = undefined;
  if (repeating) roll();
  updateControls();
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
new ResizeObserver(() => {
  scene.resize();
  animate();
}).observe(canvas);
scene.resize();
addDie();
