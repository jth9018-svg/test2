import { describe, expect, it } from 'vitest';
import { INNER_SIZE } from './board';
import {
  createRoll,
  FACE_NORMALS,
  LANE_GAP,
  restHeight,
  restingRotation,
  rotate,
  type Pose,
} from './motion';

const VALUES = [1, 2, 3, 4, 5, 6];

function topValue({ rotation }: Pose): number {
  return VALUES.find((value) => rotate(rotation, FACE_NORMALS[value])[2] > 0.9999)!;
}

function restingPose(value: number, x: number): Pose {
  return { position: [x, 0, 0.5], rotation: restingRotation(value, 0.2) };
}

describe('createRoll', () => {
  it('어떤 눈에서 시작해도 정해진 눈이 위로 온 채 판에 놓인다', () => {
    for (const start of VALUES) {
      for (const value of VALUES) {
        for (const x of [-1.5, 1.5]) {
          const path = createRoll(restingPose(start, x), value);
          const end = path.poseAt(path.durationMs);
          expect(topValue(end)).toBe(value);
          expect(end.position[2]).toBeCloseTo(0.5);
        }
      }
    }
  });

  it('현재 자세에서 끊김 없이 이어지고 판을 뚫거나 벗어나지 않는다', () => {
    let pose = restingPose(1, -1.5);
    for (let i = 0; i < 200; i++) {
      const path = createRoll(pose, (i % 6) + 1);
      let previous = pose;
      for (let ms = 0; ms <= path.durationMs + 4; ms += 4) {
        const next = path.poseAt(ms);
        const moved = Math.hypot(...next.position.map((n, k) => n - previous.position[k]));
        expect(moved).toBeLessThan(0.12);
        for (const value of VALUES) {
          const a = rotate(previous.rotation, FACE_NORMALS[value]);
          const b = rotate(next.rotation, FACE_NORMALS[value]);
          expect(Math.hypot(...a.map((n, k) => n - b[k]))).toBeLessThan(0.25);
        }
        expect(next.position[2]).toBeGreaterThanOrEqual(restHeight(next.rotation) - 1e-9);
        expect(Math.abs(next.position[0])).toBeLessThan(INNER_SIZE / 2 - 0.5);
        // 옆 줄 주사위와 겹치지 않을 만큼만 휘어진다.
        expect(Math.abs(next.position[1])).toBeLessThan((LANE_GAP - 1) / 2);
        previous = next;
      }
      pose = previous;
    }
  });
});
