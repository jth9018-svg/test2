/** 1부터 6까지의 정수를 같은 확률로 반환한다. */
export function rollDie(random: () => number = Math.random): number {
  return Math.floor(random() * 6) + 1;
}
