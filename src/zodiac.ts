// 12지신 말 조각. 도형을 매끄럽게 이어 붙인 입체(거리 함수)를 만들고, 보드와 같은 각도에서
// 한 번만 그림으로 뽑아 둔다. 받침과 얼굴이 한 덩어리라 재질과 빛이 같다.
import type { Rgb } from './color';
import type { Vec3 } from './motion';

export const ANIMALS = [
  '쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지',
] as const;
export type Animal = (typeof ANIMALS)[number];

type Distance = (x: number, y: number, z: number) => number;

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

function ellipsoid([cx, cy, cz]: Vec3, [rx, ry, rz]: Vec3, tilt = 0): Distance {
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  return (x, y, z) => {
    const [dx, dy, dz] = [x - cx, y - cy, z - cz];
    const px = (dx * cos + dy * sin) / rx;
    const py = (dy * cos - dx * sin) / ry;
    const pz = dz / rz;
    const far = Math.sqrt(px * px + py * py + pz * pz);
    const slope = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2 + (pz / rz) ** 2);
    return slope < 1e-6 ? -Math.min(rx, ry, rz) : (far * (far - 1)) / slope;
  };
}

/** 두 점을 잇는 둥근 막대. 끝마다 굵기가 다를 수 있다. */
function rod([ax, ay, az]: Vec3, [bx, by, bz]: Vec3, startRadius: number, endRadius: number): Distance {
  const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
  const lengthSquared = ux * ux + uy * uy + uz * uz || 1;
  return (x, y, z) => {
    const [px, py, pz] = [x - ax, y - ay, z - az];
    const t = clamp((px * ux + py * uy + pz * uz) / lengthSquared, 0, 1);
    const [dx, dy, dz] = [px - ux * t, py - uy * t, pz - uz * t];
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - startRadius - (endRadius - startRadius) * t;
  };
}

/** 이음매를 k만큼 매끄럽게 만드는 합치기 */
function blend(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** 얼굴 조각. x는 좌우 대칭, +y가 위, +z가 얼굴 앞쪽이고 머리 반지름은 약 0.7이다. */
class Sculpture {
  private readonly steps: { distance: Distance; k: number; cut: boolean }[] = [];
  private readonly darks: Distance[] = [];

  distance(x: number, y: number, z: number): number {
    const side = Math.abs(x);
    let d = 10;
    for (const { distance, k, cut } of this.steps) {
      const next = distance(side, y, z);
      d = cut ? -blend(-d, next, k) : blend(d, next, k);
    }
    return d;
  }

  /** 눈동자나 파인 홈처럼 어둡게 칠할 정도 (0~1) */
  darkness(x: number, y: number, z: number): number {
    const side = Math.abs(x);
    let d = 10;
    for (const dark of this.darks) d = Math.min(d, dark(side, y, z));
    return clamp(0.7 - d / 0.05, 0, 1);
  }

  add(distance: Distance, k = 0.08): this {
    this.steps.push({ distance, k, cut: false });
    return this;
  }

  cut(distance: Distance, k = 0.04): this {
    this.steps.push({ distance, k, cut: true });
    return this;
  }

  oval(center: Vec3, radii: Vec3, k?: number, tilt?: number): this {
    return this.add(ellipsoid(center, radii, tilt), k);
  }

  /** 점들을 잇는 막대. 굵기는 처음에서 끝으로 갈수록 변한다. */
  limb(points: Vec3[], from: number, to: number, k?: number): this {
    const radius = (i: number) => from + ((to - from) * i) / (points.length - 1);
    for (let i = 1; i < points.length; i++) {
      this.add(rod(points[i - 1], points[i], radius(i - 1), radius(i)), k);
    }
    return this;
  }

  /** 앞에서 봤을 때 (x, y) 자리의 표면 점 */
  private surface(x: number, y: number): Vec3 {
    let z = 2;
    for (let i = 0; i < 80 && z > -1; i++) {
      const d = this.distance(x, y, z);
      if (d < 0.002) break;
      z -= d * 0.7;
    }
    return [x, y, z];
  }

  /** 눈구멍을 파고 동그란 눈알을 넣는다. */
  eye(x: number, y: number, r = 0.12): this {
    const [, , z] = this.surface(x, y);
    this.cut(ellipsoid([x, y, z + r * 0.3], [r * 1.45, r * 1.45, r]), 0.05);
    const ball = ellipsoid([x, y, z - r * 0.35], [r, r * 1.1, r]);
    this.darks.push(ball);
    return this.add(ball, 0.01);
  }

  pit(x: number, y: number, rx: number, ry: number): this {
    const [, , z] = this.surface(x, y);
    const hole = ellipsoid([x, y, z], [rx, ry, Math.max(rx, ry)]);
    this.darks.push(hole);
    return this.cut(hole);
  }

  /** 표면을 따라 새긴 선 */
  groove(points: [number, number][], r = 0.045): this {
    const path: Vec3[] = [];
    points.forEach(([x, y], i) => {
      if (i > 0) path.push(this.surface((points[i - 1][0] + x) / 2, (points[i - 1][1] + y) / 2));
      path.push(this.surface(x, y));
    });
    for (let i = 1; i < path.length; i++) {
      const line = rod(path[i - 1], path[i], r, r);
      this.darks.push(line);
      this.cut(line, 0.02);
    }
    return this;
  }

  /** 코끝처럼 튀어나온 어두운 부분 */
  nose(center: Vec3, radii: Vec3): this {
    const shape = ellipsoid(center, radii);
    this.darks.push(shape);
    return this.add(shape, 0.02);
  }

  /** 바깥 귀에 안쪽을 오목하게 판 모양 */
  ear([x, y, z]: Vec3, [rx, ry, rz]: Vec3, tilt = 0): this {
    this.oval([x, y, z], [rx, ry, rz], 0.08, tilt);
    return this.cut(ellipsoid([x, y, z + rz * 0.9], [rx * 0.66, ry * 0.7, rz * 0.9], tilt));
  }
}

const HEADS: Record<Animal, (s: Sculpture) => void> = {
  쥐: (s) =>
    s
      .oval([0, 0, 0], [0.6, 0.6, 0.58])
      .limb([[0, -0.1, 0.2], [0, -0.32, 0.85]], 0.44, 0.17, 0.12)
      .ear([0.66, 0.6, -0.05], [0.46, 0.46, 0.15])
      .oval([0, -0.56, 0.78], [0.09, 0.14, 0.05], 0.02)
      .nose([0, -0.27, 1.02], [0.13, 0.11, 0.1])
      .eye(0.3, 0.1, 0.11)
      .groove([[0.24, -0.3], [0.4, -0.24]], 0.02)
      .groove([[0.22, -0.4], [0.38, -0.42]], 0.02),
  소: (s) =>
    s
      .oval([0, 0.12, 0], [0.56, 0.6, 0.54])
      .oval([0, -0.4, 0.4], [0.5, 0.36, 0.4], 0.12)
      .limb([[0.38, 0.52, 0], [0.85, 0.62, 0], [0.92, 1.12, 0.05]], 0.17, 0.03)
      .oval([0.84, 0.18, -0.02], [0.34, 0.16, 0.12], 0.06, -0.25)
      .oval([0, 0.66, 0.2], [0.24, 0.17, 0.2])
      .eye(0.33, 0.14)
      .pit(0.2, -0.32, 0.075, 0.09)
      .groove([[0, -0.58], [0.24, -0.52]]),
  호랑이: (s) =>
    s
      .oval([0, 0, 0], [0.76, 0.72, 0.58])
      .oval([0.48, -0.25, 0.15], [0.38, 0.36, 0.34], 0.12)
      .ear([0.58, 0.64, 0], [0.29, 0.29, 0.16])
      .oval([0.17, -0.3, 0.55], [0.24, 0.2, 0.2], 0.04)
      .nose([0, -0.13, 0.72], [0.14, 0.09, 0.1])
      .eye(0.33, 0.08)
      .groove([[0, 0.6], [0.22, 0.58]], 0.04)
      .groove([[0, 0.44], [0.17, 0.44]], 0.04)
      .groove([[0, 0.28], [0.13, 0.28]], 0.04)
      .groove([[0, 0.6], [0, 0.28]], 0.04)
      .groove([[0.56, -0.06], [0.74, 0]], 0.04)
      .groove([[0.56, -0.26], [0.78, -0.24]], 0.04),
  토끼: (s) =>
    s
      .oval([0, -0.05, 0], [0.62, 0.6, 0.56])
      .oval([0.26, -0.28, 0.3], [0.3, 0.26, 0.28], 0.1)
      .ear([0.32, 0.95, -0.05], [0.2, 0.62, 0.15], -0.16)
      .oval([0, -0.52, 0.52], [0.1, 0.15, 0.06], 0.02)
      .nose([0, -0.17, 0.6], [0.11, 0.075, 0.08])
      .eye(0.33, 0.08, 0.13)
      .groove([[0, -0.52], [0, -0.64]], 0.015),
  용: (s) =>
    s
      .oval([0, 0.1, 0], [0.54, 0.54, 0.5])
      .limb([[0, -0.1, 0.25], [0, -0.35, 0.72]], 0.42, 0.32, 0.1)
      .limb([[0.25, 0.5, -0.05], [0.45, 0.95, -0.1], [0.4, 1.35, -0.1]], 0.13, 0.04)
      .limb([[0.44, 0.88, -0.1], [0.75, 1.12, -0.1]], 0.08, 0.03, 0.04)
      .limb([[0.45, 0.2, -0.05], [1.08, 0.42, -0.1]], 0.2, 0.02)
      .limb([[0.45, -0.05, -0.05], [1.12, -0.05, -0.1]], 0.2, 0.02)
      .limb([[0.4, -0.3, -0.05], [0.98, -0.5, -0.1]], 0.2, 0.02)
      .limb([[0.1, 0.24, 0.52], [0.5, 0.42, 0.34]], 0.1, 0.07, 0.04)
      .oval([0.17, -0.2, 0.98], [0.12, 0.1, 0.1], 0.05)
      .limb([[0.3, -0.35, 0.85], [0.72, -0.62, 0.7], [0.98, -0.42, 0.6]], 0.055, 0.03, 0.03)
      .eye(0.29, 0.13)
      .pit(0.16, -0.24, 0.05, 0.045)
      .groove([[0, -0.52], [0.26, -0.46]])
      .limb([[0.22, -0.48, 0.95], [0.22, -0.68, 0.97]], 0.06, 0.02, 0.01),
  뱀: (s) =>
    s
      // 코브라처럼 펼친 목
      .oval([0, -0.12, -0.2], [0.98, 0.82, 0.2])
      .oval([0, 0.2, 0.15], [0.5, 0.42, 0.5], 0.06)
      .oval([0, 0.05, 0.55], [0.34, 0.27, 0.36], 0.12)
      .groove([[0.6, 0.18], [0.82, 0.1]])
      .groove([[0.6, -0.08], [0.88, -0.14]])
      .groove([[0.55, -0.34], [0.78, -0.42]])
      .eye(0.32, 0.26, 0.13)
      .pit(0.1, 0.12, 0.035, 0.035)
      .groove([[0, -0.06], [0.26, 0]], 0.03)
      .limb([[0, -0.08, 0.85], [0, -0.34, 0.98], [0.13, -0.52, 0.98]], 0.05, 0.035, 0.02),
  말: (s) =>
    s
      .oval([0, 0.3, 0], [0.48, 0.5, 0.5])
      .limb([[0, 0.2, 0.12], [0, -0.58, 0.55]], 0.44, 0.32, 0.12)
      .limb([[0.27, 0.65, 0], [0.33, 1.22, 0.02]], 0.19, 0.03)
      // 이마로 흘러내린 갈기와 목덜미 갈기
      .limb([[0, 0.95, -0.05], [0.05, 0.6, 0.42], [0, 0.25, 0.58]], 0.2, 0.05, 0.03)
      .limb([[0.1, 0.9, -0.05], [0.18, 0.55, 0.42]], 0.13, 0.03, 0.02)
      .limb([[0.3, 0.5, -0.3], [0.62, 0.1, -0.3]], 0.2, 0.03, 0.03)
      .limb([[0.3, 0.15, -0.3], [0.62, -0.28, -0.3]], 0.2, 0.03, 0.03)
      .limb([[0.25, -0.2, -0.3], [0.54, -0.65, -0.3]], 0.2, 0.03, 0.03)
      .eye(0.35, 0.18, 0.11)
      .pit(0.16, -0.52, 0.065, 0.09)
      .groove([[0, -0.78], [0.18, -0.74]]),
  양: (s) => {
    s.oval([0, 0, -0.05], [0.66, 0.66, 0.5]);
    const wool: Vec3[] = [
      [0, 0.72, 0], [0.38, 0.62, 0], [0.62, 0.36, 0], [0.62, -0.42, 0], [0.38, -0.62, 0],
      [0.2, 0.5, 0.3], [0, 0.46, 0.38],
    ];
    wool.forEach((center) => s.oval(center, [0.25, 0.25, 0.25], 0.03));
    s.oval([0, -0.15, 0.32], [0.4, 0.55, 0.42], 0.04);
    // 말린 뿔: 바깥에서 가운데로 감기는 나선
    const curl = Array.from({ length: 11 }, (_, i): Vec3 => {
      const angle = 2.4 - i * 0.75;
      const reach = 0.33 - i * 0.027;
      return [0.8 + Math.cos(angle) * reach, 0.02 + Math.sin(angle) * reach, 0.2 + i * 0.02];
    });
    s.limb(curl, 0.14, 0.05, 0.015)
      .eye(0.22, -0.02, 0.1)
      .pit(0.07, -0.38, 0.035, 0.045)
      .groove([[0, -0.52], [0.15, -0.48]], 0.03);
  },
  원숭이: (s) =>
    s
      .oval([0, 0.05, -0.05], [0.7, 0.68, 0.56])
      .ear([0.8, 0, 0], [0.29, 0.33, 0.15])
      .limb([[0, 0.72, 0], [0.04, 0.98, 0.05]], 0.14, 0.04)
      .oval([0.23, 0.14, 0.3], [0.3, 0.3, 0.26], 0.05)
      .oval([0, -0.32, 0.32], [0.46, 0.34, 0.38], 0.06)
      .eye(0.24, 0.12)
      .pit(0.07, -0.16, 0.04, 0.035)
      .groove([[0, -0.44], [0.17, -0.41], [0.29, -0.3]]),
  닭: (s) =>
    s
      .oval([0, 0, 0], [0.56, 0.62, 0.54])
      // 목 깃털
      .limb([[0.3, -0.35, 0], [0.62, -0.75, 0]], 0.26, 0.05)
      .limb([[0.1, -0.4, 0.2], [0.26, -0.88, 0.3]], 0.24, 0.05)
      .oval([0, 0.86, 0.05], [0.19, 0.36, 0.16], 0.04)
      .oval([0.28, 0.7, 0.05], [0.17, 0.3, 0.15], 0.04, -0.4)
      .oval([0.14, -0.48, 0.55], [0.13, 0.24, 0.11], 0.02)
      .limb([[0, -0.03, 0.45], [0, -0.17, 1]], 0.23, 0.03, 0.03)
      .eye(0.3, 0.14)
      .groove([[0.02, -0.17], [0.17, -0.13]], 0.02),
  개: (s) =>
    s
      .oval([0, 0.05, 0], [0.62, 0.62, 0.55])
      .limb([[0.5, 0.5, 0.05], [0.84, 0.15, 0.08], [0.82, -0.42, 0.1]], 0.14, 0.2, 0.04)
      .oval([0, -0.27, 0.45], [0.35, 0.28, 0.36], 0.1)
      .nose([0, -0.12, 0.8], [0.16, 0.12, 0.1])
      .eye(0.28, 0.14)
      .groove([[0, -0.24], [0, -0.36], [0.2, -0.38]])
      .oval([0, -0.52, 0.66], [0.1, 0.16, 0.06], 0.02),
  돼지: (s) =>
    s
      .oval([0, 0, 0], [0.74, 0.68, 0.58])
      .oval([0.42, -0.25, 0.22], [0.32, 0.28, 0.28], 0.12)
      .limb([[0.42, 0.45, 0.1], [0.72, 0.92, 0.22]], 0.25, 0.04, 0.05)
      .limb([[0, -0.12, 0.4], [0, -0.14, 0.72]], 0.3, 0.27, 0.05)
      .cut(ellipsoid([0, -0.14, 1.08], [0.3, 0.27, 0.12]), 0.03)
      .eye(0.36, 0.17, 0.11)
      .pit(0.11, -0.14, 0.055, 0.085)
      .groove([[0, -0.52], [0.18, -0.46]], 0.03),
};

/** 받침의 옆모습: [높이, 반지름] */
const PROFILE: [number, number][] = [
  [0, 0.3], [0.09, 0.31], [0.13, 0.26], [0.19, 0.26], [0.26, 0.19], [0.45, 0.13],
  [0.64, 0.12], [0.7, 0.205], [0.76, 0.205], [0.82, 0.15], [0.9, 0.17], [1.3, 0.12],
];
const PROFILE_TOP = PROFILE[PROFILE.length - 1][0];

function baseRadius(y: number): number {
  const next = clamp(PROFILE.findIndex(([height]) => height >= y), 1, PROFILE.length - 1);
  const [y0, r0] = PROFILE[next - 1];
  const [y1, r1] = PROFILE[next];
  return r0 + (r1 - r0) * clamp((y - y0) / (y1 - y0), 0, 1);
}

const RADII = Array.from({ length: 131 }, (_, i) => baseRadius((i / 130) * PROFILE_TOP));

function baseDistance(x: number, y: number, z: number): number {
  const at = clamp((y / PROFILE_TOP) * 130, 0, 129.999);
  const i = Math.floor(at);
  const radius = RADII[i] + (RADII[i + 1] - RADII[i]) * (at - i);
  // 반지름이 급하게 변하는 곳을 건너뛰지 않도록 거리를 줄여 잡는다.
  return Math.max((Math.sqrt(x * x + z * z) - radius) * 0.6, -y, y - PROFILE_TOP);
}

const HEAD_CENTER = 1.18;
const HEAD_SCALE = 0.42;
/** 얼굴이 내려다보는 시선 쪽으로 고개를 든 각도 */
const HEAD_LIFT = (38 * Math.PI) / 180;
const [sinLift, cosLift] = [Math.sin(HEAD_LIFT), Math.cos(HEAD_LIFT)];

/** 그림이 담는 범위(말 좌표). 원점은 말 바닥의 중심이다. */
export const SPRITE = { halfWidth: 0.56, top: 1.46, bottom: -0.28 };
/** 그림에서 얼굴 중심의 높이와, 귀나 뿔까지 담는 반지름 */
export const FACE = { y: 0.82, radius: 0.6 };
const PIXELS_PER_UNIT = 120;
const LIGHT: Vec3 = [-0.5, 0.72, 0.48];

/** 말 하나를 color 재질로 조각한 그림 */
export function sculptPiece(animal: Animal, color: Rgb, elevation: number): HTMLCanvasElement {
  const head = new Sculpture();
  HEADS[animal](head);
  const toHead = (x: number, y: number, z: number): Vec3 => {
    const dy = y - HEAD_CENTER;
    return [
      x / HEAD_SCALE,
      (dy * cosLift - z * sinLift) / HEAD_SCALE,
      (z * cosLift + dy * sinLift) / HEAD_SCALE,
    ];
  };
  const distance: Distance = (x, y, z) => {
    const base = baseDistance(x, y, z);
    const [hx, hy, hz] = toHead(x, y, z);
    // 얼굴에서 먼 곳은 자세히 계산하지 않는다.
    const away = Math.sqrt(hx * hx + hy * hy + hz * hz) - 1.65;
    if (away > 0.3) return Math.min(base, away * HEAD_SCALE);
    return blend(base, head.distance(hx, hy, hz) * HEAD_SCALE * 0.85, 0.05);
  };

  const canvas = document.createElement('canvas');
  const width = (canvas.width = Math.round(SPRITE.halfWidth * 2 * PIXELS_PER_UNIT));
  const height = (canvas.height = Math.round((SPRITE.top - SPRITE.bottom) * PIXELS_PER_UNIT));
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(width, height);
  const [sinE, cosE] = [Math.sin(elevation), Math.cos(elevation)];
  const pixel = 1 / PIXELS_PER_UNIT;

  for (let row = 0; row < height; row++) {
    const up = SPRITE.top - (row + 0.5) * pixel;
    for (let column = 0; column < width; column++) {
      const x = (column + 0.5) * pixel - SPRITE.halfWidth;
      // 시선 위의 점: 화면 위치에서 카메라 쪽으로 t만큼 나온 곳
      let t = 1.9;
      let closest = 10;
      let closestT = t;
      for (let i = 0; i < 140 && t > -0.6; i++) {
        const d = distance(x, up * cosE + t * sinE, t * cosE - up * sinE);
        if (d < closest) [closest, closestT] = [d, t];
        if (d < pixel * 0.08) break;
        t -= Math.max(d, pixel * 0.1);
      }
      // 윤곽선에 걸친 화소는 스쳐 간 거리만큼 투명하게 해서 계단을 없앤다.
      const alpha = clamp(1 - closest / pixel, 0, 1);
      if (alpha === 0) continue;
      const y = up * cosE + closestT * sinE;
      const z = closestT * cosE - up * sinE;

      const e = pixel * 0.6;
      const nx = distance(x + e, y, z) - distance(x - e, y, z);
      const ny = distance(x, y + e, z) - distance(x, y - e, z);
      const nz = distance(x, y, z + e) - distance(x, y, z - e);
      const length = Math.hypot(nx, ny, nz) || 1;
      const [ux, uy, uz] = [nx / length, ny / length, nz / length];
      const size = Math.hypot(...LIGHT);
      const facing = (ux * LIGHT[0] + uy * LIGHT[1] + uz * LIGHT[2]) / size;
      // 움푹한 곳은 주변에 가려 어두워진다.
      let open = 1;
      for (const reach of [0.03, 0.08, 0.15]) {
        const gap = distance(x + ux * reach, y + uy * reach, z + uz * reach);
        open -= clamp(1 - gap / (reach * 0.8), 0, 1) * 0.2;
      }
      const dark = head.darkness(...toHead(x, y, z));
      const level = (0.34 + 0.86 * Math.max(0, facing)) * open * (1 - 0.72 * dark);
      // 빛과 시선의 중간 방향을 향한 면이 반짝인다.
      const [hx, hy, hz] = [LIGHT[0] / size, LIGHT[1] / size + sinE, LIGHT[2] / size + cosE];
      const glint = Math.max(0, (ux * hx + uy * hy + uz * hz) / Math.hypot(hx, hy, hz));
      const shine = 0.5 * glint ** 40 + 0.1 * glint ** 8;

      const at = (row * width + column) * 4;
      color.forEach((c, i) => {
        const lit = Math.min(255, c * level);
        image.data[at + i] = lit + (255 - lit) * shine;
      });
      image.data[at + 3] = alpha * 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
