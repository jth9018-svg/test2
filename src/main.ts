import { standAt, TILES } from './board';
import { pickColors } from './color';
import { rollDie } from './dice';
import { downloadExcel } from './excel';
import { advanceTile, createPlayers, MAX_PLAYERS, type Player } from './game';
import { addRecord, COLUMNS, MAX_DICE, summarize, toRow, type RollRecord } from './history';
import { createRoll, LANE_GAP, restingRotation, type RollPath, type Vec3 } from './motion';
import { ELEVATION, Scene, type DieView, type PieceView } from './scene';
import './style.css';
import { FACE, sculptPiece, SPRITE } from './zodiac';

/** 말이 한 칸을 뛰는 시간과 높이 */
const STEP_MS = 200;
const STEP_HEIGHT = 0.35;
const DROP_MS = 280;
const DROP_HEIGHT = 2;

interface Die extends DieView {
  value: number;
  /** 줄의 현재 위치. 주사위 수가 바뀌면 새 자리로 부드럽게 옮겨 간다. */
  lane: number;
  addedAt: number;
  roll?: { path: RollPath; value: number };
}

interface Piece extends Player {
  /** 화면에 그려지는 위치와 크기. 서 있는 자리로 부드럽게 옮겨 간다. */
  position: Vec3;
  scale: number;
  sprite: HTMLCanvasElement;
}

interface Move {
  piece: Piece;
  from: Vec3;
  steps: number;
  startedAt: number;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = byId<HTMLCanvasElement>('dice');
const addButton = byId<HTMLButtonElement>('add');
const removeButton = byId<HTMLButtonElement>('remove');
const rollButton = byId<HTMLButtonElement>('roll');
const resetButton = byId<HTMLButtonElement>('reset');
const playerCounts = byId('player-counts');
const playerList = byId('players');
const status = byId('status');
const exportButton = byId<HTMLButtonElement>('export');
const exportError = byId('export-error');
const historyHead = byId<HTMLTableRowElement>('history-head');
const historyBody = byId<HTMLTableSectionElement>('history-body');

let attempt = 0;
let records: RollRecord[] = [];
let pieces: Piece[] = [];
let turn = 0;
let move: Move | undefined;
let rollStartedAt: number | undefined;
let frame: number | undefined;
let lastFrameAt = 0;
const dice: Die[] = [];
const scene = new Scene(canvas);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function updateControls(): void {
  addButton.disabled = dice.length >= MAX_DICE;
  removeButton.disabled = dice.length <= 1;
  rollButton.disabled = rollStartedAt !== undefined || move !== undefined;
}

function describeDice(): void {
  const rolling = rollStartedAt !== undefined;
  const values = dice.map((die) => die.value).join(', ');
  canvas.setAttribute('aria-label', rolling ? '주사위 굴리는 중' : `주사위 눈 ${values}`);
}

const nameOf = (index: number) => `${index + 1}P ${pieces[index].animal}`;
const placeOf = (tile: number) => (tile === 0 ? 'start' : `${tile}번 칸`);

/** 말마다 얼굴, 이름, 위치를 보여 주고 차례인 말을 강조한다. */
function showPlayers(): void {
  playerList.replaceChildren(
    ...pieces.map((piece, index) => {
      const item = document.createElement('li');
      item.style.setProperty('--piece', `rgb(${piece.color.join(' ')})`);
      if (index === turn) item.setAttribute('aria-current', 'true');
      const face = document.createElement('canvas');
      face.width = face.height = 132;
      const { sprite } = piece;
      const unit = sprite.width / (SPRITE.halfWidth * 2);
      const size = FACE.radius * 2 * unit;
      const left = (SPRITE.halfWidth - FACE.radius) * unit;
      const top = (SPRITE.top - FACE.y - FACE.radius) * unit;
      face.getContext('2d')!.drawImage(sprite, left, top, size, size, 0, 0, 132, 132);
      item.append(face, `${nameOf(index)} · ${placeOf(piece.tile)}`);
      return item;
    }),
  );
}

/** 첫 번째 주사위가 화면 위쪽(뒤쪽) 줄에 온다. */
const laneOf = (index: number) => ((dice.length - 1) / 2 - index) * LANE_GAP;

function startingPose(): DieView['pose'] {
  const heading = (Math.random() - 0.5) * 0.5;
  return { position: [-1.5, 0, 0.5], rotation: restingRotation(1, heading) };
}

function addDie(): void {
  if (dice.length >= MAX_DICE) return;
  dice.push({
    ...pickColors(),
    value: 1,
    pose: startingPose(),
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
  if (rollStartedAt !== undefined || move) return;
  for (const die of dice) {
    const value = rollDie();
    die.roll = { path: createRoll(die.pose, value), value };
  }
  rollStartedAt = performance.now();
  status.textContent = `${nameOf(turn)} 차례: 주사위 굴리는 중`;
  updateControls();
  describeDice();
  animate();
}

/** 모든 주사위가 멈추면 결과를 기록하고, 차례인 말을 합계만큼 움직인다. */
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
  const steps = summarize(values).sum;
  const piece = pieces[turn];
  move = { piece, from: piece.position, steps, startedAt: performance.now() };
  status.textContent = `${nameOf(turn)}: ${steps}칸 이동`;
  updateControls();
  describeDice();
}

function finishMove({ piece, steps }: Move): void {
  move = undefined;
  piece.tile = advanceTile(piece.tile, steps);
  const arrived = `${nameOf(turn)}: ${steps}칸 이동해서 ${placeOf(piece.tile)}에 도착`;
  turn = (turn + 1) % pieces.length;
  status.textContent = pieces.length > 1 ? `${arrived}. 다음은 ${nameOf(turn)} 차례` : arrived;
  showPlayers();
  updateControls();
}

/** 말이 칸을 하나씩 뛰어 지나갈 때의 위치 */
function hopAt({ piece, from, steps }: Move, progress: number): Vec3 {
  const step = Math.min(steps - 1, Math.floor(progress));
  const part = progress - step;
  const [x0, y0] = step === 0 ? from : TILES[advanceTile(piece.tile, step)].center;
  const [x1, y1] = TILES[advanceTile(piece.tile, step + 1)].center;
  return [x0 + (x1 - x0) * part, y0 + (y1 - y0) * part, STEP_HEIGHT * 4 * part * (1 - part)];
}

/** 움직이지 않는 말들을 칸 안의 제자리로 옮긴다. 아직 옮기는 중이면 true */
function settlePieces(glide: number): boolean {
  let moving = false;
  const standing = pieces.filter((piece) => piece !== move?.piece);
  for (const piece of standing) {
    const mates = standing.filter((other) => other.tile === piece.tile);
    const { at, scale } = standAt(piece.tile, mates.indexOf(piece), mates.length);
    const [x, y] = piece.position;
    if (Math.hypot(at[0] - x, at[1] - y) + Math.abs(scale - piece.scale) < 0.004) {
      piece.position = [...at, 0];
      piece.scale = scale;
    } else {
      piece.position = [x + (at[0] - x) * glide, y + (at[1] - y) * glide, 0];
      piece.scale += (scale - piece.scale) * glide;
      moving = true;
    }
  }
  return moving;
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

  if (move) {
    const progress = reducedMotion.matches ? Infinity : (now - move.startedAt) / STEP_MS;
    if (progress < move.steps) {
      move.piece.position = hopAt(move, Math.max(0, progress));
      move.piece.scale += (1 - move.piece.scale) * glide;
    } else {
      move.piece.position = hopAt(move, move.steps);
      finishMove(move);
    }
    moving = true;
  }
  if (settlePieces(glide)) moving = true;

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
  const pieceViews = pieces.map((piece, index): PieceView => ({
    ...piece,
    active: pieces.length > 1 && index === turn,
  }));
  scene.draw(views, pieceViews);
  frame = undefined;
  if (moving) frame = requestAnimationFrame(tick);
}

/** 기록, 주사위, 말 위치, 차례를 처음으로 되돌린다. 말의 동물과 색, 주사위 수는 그대로 둔다. */
function reset(): void {
  attempt = 0;
  records = [];
  historyBody.replaceChildren();
  exportButton.disabled = true;
  exportError.hidden = true;
  rollStartedAt = undefined;
  move = undefined;
  for (const die of dice) {
    die.roll = undefined;
    die.value = 1;
    die.pose = startingPose();
  }
  turn = 0;
  pieces.forEach((piece, index) => {
    piece.tile = 0;
    const { at, scale } = standAt(0, index, pieces.length);
    piece.position = [...at, 0];
    piece.scale = scale;
  });
  status.textContent = `${nameOf(turn)} 차례`;
  showPlayers();
  updateControls();
  describeDice();
  animate();
}

/** 새로 뽑은 말로 처음부터 시작한다. */
function startGame(count: number): void {
  pieces = createPlayers(count).map((player) => ({
    ...player,
    position: [0, 0, 0],
    scale: 1,
    sprite: sculptPiece(player.animal, player.color, ELEVATION),
  }));
  [...playerCounts.children].forEach((button, index) => {
    button.classList.toggle('secondary', index + 1 !== count);
    button.setAttribute('aria-pressed', String(index + 1 === count));
  });
  reset();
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
playerCounts.append(
  ...Array.from({ length: MAX_PLAYERS }, (_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `${index + 1}인`;
    button.addEventListener('click', () => startGame(index + 1));
    return button;
  }),
);
addButton.addEventListener('click', addDie);
removeButton.addEventListener('click', removeDie);
rollButton.addEventListener('click', roll);
resetButton.addEventListener('click', reset);
exportButton.addEventListener('click', exportHistory);
new ResizeObserver(() => {
  scene.resize();
  animate();
}).observe(canvas);
scene.resize();
addDie();
startGame(1);
