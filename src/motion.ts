// 주사위 한 개의 움직임 계산. 길이 단위는 주사위 한 변(1), z=0이 판의 윗면이다.
// 결과 값은 미리 정해져 있고, 그 값이 위로 오는 자세에서 거꾸로 경로를 만든다.

export type Vec3 = [number, number, number];
/** 회전 사원수 [w, x, y, z] */
export type Quat = [number, number, number, number];

export interface Pose {
  /** 주사위 중심. y는 자기 줄(lane)을 기준으로 한 값이다. */
  position: Vec3;
  rotation: Quat;
}

export interface RollPath {
  durationMs: number;
  poseAt(elapsedMs: number): Pose;
}

/** 모서리를 둥글린 반지름 */
export const EDGE_RADIUS = 0.14;
/** 둥근 부분을 뺀 안쪽 정육면체의 반 변 길이 */
export const CORE = 0.5 - EDGE_RADIUS;
/** 판의 크기와 주사위 줄 간격 */
export const BOARD = { width: 5.4, depth: 4.8 };
export const LANE_GAP = 1.5;

/** 각 눈이 그려진 면의 바깥 방향. 마주 보는 면의 합은 7이다. */
export const FACE_NORMALS: Record<number, Vec3> = {
  1: [0, 0, 1],
  2: [0, -1, 0],
  3: [1, 0, 0],
  4: [-1, 0, 0],
  5: [0, 1, 0],
  6: [0, 0, -1],
};

const X: Vec3 = [1, 0, 0];
const Y: Vec3 = [0, 1, 0];
const Z: Vec3 = [0, 0, 1];

export function axisAngle([x, y, z]: Vec3, angle: number): Quat {
  const s = Math.sin(angle / 2);
  return [Math.cos(angle / 2), x * s, y * s, z * s];
}

/** b를 먼저, a를 나중에 적용하는 회전 */
export function multiply(a: Quat, b: Quat): Quat {
  const [aw, ax, ay, az] = a;
  const [bw, bx, by, bz] = b;
  return [
    aw * bw - ax * bx - ay * by - az * bz,
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
  ];
}

export function rotate([w, x, y, z]: Quat, [vx, vy, vz]: Vec3): Vec3 {
  const tx = 2 * (y * vz - z * vy);
  const ty = 2 * (z * vx - x * vz);
  const tz = 2 * (x * vy - y * vx);
  return [
    vx + w * tx + y * tz - z * ty,
    vy + w * ty + z * tx - x * tz,
    vz + w * tz + x * ty - y * tx,
  ];
}

/** 회전 q를 fraction 비율만큼만 적용한다. */
function scaleRotation(q: Quat, fraction: number): Quat {
  const [w, x, y, z] = q[0] < 0 ? q.map((n) => -n) : q;
  const length = Math.hypot(x, y, z);
  if (length < 1e-9) return [1, 0, 0, 0];
  const angle = 2 * Math.atan2(length, w) * fraction;
  return axisAngle([x / length, y / length, z / length], angle);
}

/** 이 자세로 판에 닿아 있을 때의 중심 높이 */
export function restHeight(q: Quat): number {
  const reach = [X, Y, Z].reduce((sum, axis) => sum + Math.abs(rotate(q, axis)[2]), 0);
  return EDGE_RADIUS + CORE * reach;
}

const FACE_UP: Record<number, Quat> = {
  1: [1, 0, 0, 0],
  2: axisAngle(X, -Math.PI / 2),
  3: axisAngle(Y, -Math.PI / 2),
  4: axisAngle(Y, Math.PI / 2),
  5: axisAngle(X, Math.PI / 2),
  6: axisAngle(X, Math.PI),
};

/** value가 위로 오도록 놓인 자세. heading은 놓인 방향(라디안)이다. */
export function restingRotation(value: number, heading: number): Quat {
  return multiply(axisAngle(Z, heading), FACE_UP[value]);
}

const QUARTER = Math.PI / 2;
/** 모서리를 넘을 때마다 남는 여유 에너지. 갈수록 줄고 마지막에는 간신히 넘어간다. */
const SPARE_ENERGY = [0.35, 0.12, 0.012];
const SAMPLES_PER_QUARTER = 24;
const HOP_SHARE = 0.32;
const HOP_HEIGHT = 0.9;
const MAX_CURVE = 0.25;

interface Sample {
  time: number;
  x: number;
  y: number;
  heading: number;
  angle: number;
}

/** 정육면체가 모서리를 축으로 미끄러지지 않고 구를 때, 한 번 넘어가는 동안의 이동 거리 */
const advance = (angle: number) =>
  CORE * (1 - Math.cos(angle) + Math.sin(angle)) + EDGE_RADIUS * angle;

function tumble(base: number, curve: number): Sample[] {
  const total = advance(QUARTER) * SPARE_ENERGY.length;
  const barrier = CORE * Math.SQRT2;
  const step = QUARTER / SAMPLES_PER_QUARTER;
  const samples: Sample[] = [{ time: 0, x: 0, y: 0, heading: base - curve, angle: 0 }];
  SPARE_ENERGY.forEach((spare, turn) => {
    for (let i = 1; i <= SAMPLES_PER_QUARTER; i++) {
      const last = samples[samples.length - 1];
      const middle = (i - 0.5) * step;
      const height = CORE * (Math.cos(middle) + Math.sin(middle));
      const moved = advance(i * step) - advance((i - 1) * step);
      const travelled = advance(QUARTER) * turn + advance(i * step);
      const heading = base + curve * ((2 * travelled) / total - 1);
      samples.push({
        time: last.time + step / Math.sqrt(barrier + spare - height),
        x: last.x + moved * Math.cos(heading),
        y: last.y + moved * Math.sin(heading),
        heading,
        angle: turn * QUARTER + i * step,
      });
    }
  });
  return samples;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 현재 자세에서 튀어 올랐다가 판 반대쪽으로 굴러가 value가 위로 오게 멈추는 경로 */
export function createRoll(
  from: Pose,
  value: number,
  random: () => number = Math.random,
): RollPath {
  const side = from.position[0] > 0 ? -1 : 1;
  const base = side > 0 ? 0 : Math.PI;
  const curve = (random() * 2 - 1) * MAX_CURVE;
  const durationMs = 1250 + random() * 250;
  const endX = side * (1.3 + random() * 0.45);
  // 같은 눈이 위로 와도 옆면은 매번 달라지게 한다.
  const settled = restingRotation(value, 0);
  const upright = multiply(axisAngle(Z, Math.floor(random() * 4) * QUARTER), settled);

  const samples = tumble(base, curve);
  const end = samples[samples.length - 1];
  const rollingRotation = (heading: number, angle: number) =>
    multiply(axisAngle(Z, heading), multiply(axisAngle(Y, angle - end.angle), upright));

  const landing: Vec3 = [endX - end.x, -end.y, 0];
  const landingRotation = rollingRotation(samples[0].heading, 0);
  const [w, x, y, z] = landingRotation;
  const twist = multiply(from.rotation, [w, -x, -y, -z]);
  const rollAxis = rotate(axisAngle(Z, samples[0].heading), Y);

  function hop(t: number): Pose {
    const spin = axisAngle(rollAxis, -(1 - t) * 2 * Math.PI);
    const rotation = multiply(spin, multiply(scaleRotation(twist, 1 - t), landingRotation));
    return {
      position: [
        mix(from.position[0], landing[0], t),
        mix(from.position[1], landing[1], t),
        restHeight(rotation) + HOP_HEIGHT * 4 * t * (1 - t),
      ],
      rotation,
    };
  }

  function roll(t: number): Pose {
    const time = t * end.time;
    const next = Math.max(
      1,
      samples.findIndex((sample) => sample.time >= time),
    );
    const a = samples[next - 1];
    const b = samples[next];
    const part = (time - a.time) / (b.time - a.time);
    const rotation = rollingRotation(
      mix(a.heading, b.heading, part),
      mix(a.angle, b.angle, part),
    );
    return {
      position: [
        landing[0] + mix(a.x, b.x, part),
        landing[1] + mix(a.y, b.y, part),
        restHeight(rotation),
      ],
      rotation,
    };
  }

  return {
    durationMs,
    poseAt(elapsedMs) {
      const t = Math.min(1, Math.max(0, elapsedMs / durationMs));
      return t < HOP_SHARE ? hop(t / HOP_SHARE) : roll((t - HOP_SHARE) / (1 - HOP_SHARE));
    },
  };
}
