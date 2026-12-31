import { TILE_COUNT } from './board';
import { pickColors, type Rgb } from './color';
import { ANIMALS, type Animal } from './zodiac';

export const MAX_PLAYERS = 4;

export interface Player {
  animal: Animal;
  color: Rgb;
  /** 서 있는 칸 번호. 0은 start이다. */
  tile: number;
}

/** 서로 다른 동물과 서로 구분되는 색을 무작위로 정해 start에 세운다. */
export function createPlayers(count: number, random: () => number = Math.random): Player[] {
  const animals = [...ANIMALS];
  const firstHue = random() * 360;
  return Array.from({ length: count }, (_, i) => {
    const [animal] = animals.splice(Math.floor(random() * animals.length), 1);
    // 색상환을 인원수로 나눈 간격으로 떨어뜨려 비슷한 색이 나오지 않게 한다.
    const { body } = pickColors(random, (firstHue + (i * 360) / count) % 360);
    return { animal, color: body, tile: 0 };
  });
}

export const advanceTile = (tile: number, steps: number) => (tile + steps) % TILE_COUNT;
