// 말이 다니는 칸의 배치. 좌표는 motion.ts와 같다(주사위 한 변 = 1, +x 동쪽, +y 북쪽).

/** 꼭지점을 뺀 한 변의 블럭 수 */
export const BLOCKS_PER_SIDE = 11;
const STEPS_PER_SIDE = BLOCKS_PER_SIDE + 1;
export const TILE_COUNT = STEPS_PER_SIDE * 4;

const BLOCK_WIDTH = 0.85;
/** 블럭의 안쪽에서 바깥쪽까지의 길이. 꼭지점은 이 길이의 정사각형이다. */
const BLOCK_DEPTH = 1.45;
/** 안쪽 회색 판 한 변의 길이 */
export const INNER_SIZE = BLOCK_WIDTH * BLOCKS_PER_SIDE;
/** 칸까지 포함한 보드 한 변의 길이 */
export const TRACK_SIZE = INNER_SIZE + BLOCK_DEPTH * 2;

export type Side = 'south' | 'west' | 'north' | 'east';
export type TileKind = Side | 'corner';
export type Flat = [number, number];

export interface Tile {
  kind: TileKind;
  center: Flat;
  size: Flat;
}

const SIDES: { kind: Side; along: Flat }[] = [
  { kind: 'south', along: [-1, 0] },
  { kind: 'west', along: [0, 1] },
  { kind: 'north', along: [1, 0] },
  { kind: 'east', along: [0, -1] },
];

/** 0번은 남동쪽 꼭지점(start)이고, 서쪽으로 출발해 시계 방향으로 번호가 커진다. */
export const TILES: Tile[] = SIDES.flatMap(({ kind, along: [ax, ay] }) => {
  const reach = (TRACK_SIZE - BLOCK_DEPTH) / 2;
  // 변이 시작되는 꼭지점의 중심. 진행 방향을 왼쪽으로 돌리면 바깥쪽이다.
  const corner: Flat = [(-ax - ay) * reach, (ax - ay) * reach];
  return Array.from({ length: STEPS_PER_SIDE }, (_, step): Tile => {
    if (step === 0) return { kind: 'corner', center: corner, size: [BLOCK_DEPTH, BLOCK_DEPTH] };
    const distance = BLOCK_DEPTH / 2 + (step - 0.5) * BLOCK_WIDTH;
    return {
      kind,
      center: [corner[0] + ax * distance, corner[1] + ay * distance],
      size: ax !== 0 ? [BLOCK_WIDTH, BLOCK_DEPTH] : [BLOCK_DEPTH, BLOCK_WIDTH],
    };
  });
});

const SLOTS: Record<number, Flat[]> = {
  1: [[0, 0]],
  2: [[-0.5, 0.5], [0.5, -0.5]],
  3: [[-1, 0.5], [1, 0.5], [0, -0.5]],
  4: [[-1, 0.5], [1, 0.5], [-1, -0.5], [1, -0.5]],
};
const SLOT_SCALE: Record<number, number> = { 1: 1, 2: 0.9, 3: 0.8, 4: 0.8 };

/** 한 칸에 말 count개가 있을 때 slot번째 말이 서는 자리와 크기 */
export function standAt(tile: number, slot: number, count: number): { at: Flat; scale: number } {
  const { kind, center, size } = TILES[tile];
  const spread = size.map((length) => (length > BLOCK_WIDTH ? 0.36 : 0.27));
  const [x, y] = SLOTS[count][slot];
  // start 문구가 말에 가리지 않도록 뒤쪽에 세운다.
  const back = tile === 0 ? 0.3 : 0;
  // 앞뒤 자리는 간격 1(±0.5)로 적혀 있어 두 배로 벌린다.
  const at: Flat = [center[0] + x * spread[0], center[1] + y * 2 * spread[1] * (kind === 'corner' ? 0.8 : 1) + back];
  return { at, scale: SLOT_SCALE[count] };
}
