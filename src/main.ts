import { rollDie } from './dice';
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

const die = document.querySelector<HTMLDivElement>('#die')!;
const rollButton = document.querySelector<HTMLButtonElement>('#roll')!;
const repeatButton = document.querySelector<HTMLButtonElement>('#repeat')!;
const countText = document.querySelector<HTMLElement>('#count')!;

const cells = Array.from({ length: 9 }, () => {
  const cell = document.createElement('span');
  die.append(cell);
  return cell;
});

let count = 0;
let timer: number | undefined;

function roll(): void {
  const value = rollDie();
  cells.forEach((cell, i) => cell.classList.toggle('pip', PIPS[value].includes(i)));
  die.setAttribute('aria-label', `주사위 눈 ${value}`);
  count += 1;
  countText.textContent = String(count);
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

rollButton.addEventListener('click', roll);
repeatButton.addEventListener('click', toggleRepeat);
