import { describe, expect, it } from 'vitest';
import { BLOCKS_PER_SIDE, TILE_COUNT, TILES } from './board';
import { advanceTile, createPlayers } from './game';

describe('보드', () => {
  it('변마다 블럭 11개와 꼭지점 4개가 있다', () => {
    const count = (kind: string) => TILES.filter((tile) => tile.kind === kind).length;
    expect(TILES).toHaveLength(TILE_COUNT);
    expect(count('corner')).toBe(4);
    for (const side of ['south', 'west', 'north', 'east']) expect(count(side)).toBe(BLOCKS_PER_SIDE);
  });

  it('남동쪽 꼭지점에서 서쪽으로 출발해 시계 방향으로 돈다', () => {
    const corners = [0, 12, 24, 36].map((i) => TILES[i].center.map(Math.sign));
    expect(corners).toEqual([[1, -1], [-1, -1], [-1, 1], [1, 1]]);
    expect(TILES[1].center[0]).toBeLessThan(TILES[0].center[0]);
  });

  it('이웃한 칸은 빈틈없이 맞닿는다', () => {
    TILES.forEach((tile, i) => {
      const next = TILES[(i + 1) % TILE_COUNT];
      const axis = tile.center[1] === next.center[1] ? 0 : 1;
      const distance = Math.abs(tile.center[axis] - next.center[axis]);
      expect(distance).toBeCloseTo((tile.size[axis] + next.size[axis]) / 2);
      expect(tile.center[1 - axis]).toBeCloseTo(next.center[1 - axis]);
    });
  });
});

describe('말', () => {
  it('인원수만큼 서로 다른 동물이 start에서 시작한다', () => {
    for (let n = 1; n <= 4; n++) {
      for (let i = 0; i < 200; i++) {
        const players = createPlayers(n);
        expect(new Set(players.map((p) => p.animal)).size).toBe(n);
        expect(players.every((p) => p.tile === 0)).toBe(true);
      }
    }
  });

  it('12가지 동물이 모두 나올 수 있다', () => {
    const seen = new Set(Array.from({ length: 1000 }, () => createPlayers(1)[0].animal));
    expect(seen.size).toBe(12);
  });

  it('한 바퀴를 돌면 start를 지나 이어서 간다', () => {
    expect(advanceTile(0, 5)).toBe(5);
    expect(advanceTile(46, 5)).toBe(3);
  });
});
