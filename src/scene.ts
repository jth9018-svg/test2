// 회색 판과 주사위를 비스듬히 내려다본 2.5D(평행 투영) 화면으로 그린다.
import type { Rgb } from './color';
import {
  BOARD,
  CORE,
  EDGE_RADIUS,
  FACE_NORMALS,
  rotate,
  type Pose,
  type Quat,
  type Vec3,
} from './motion';

export interface DieView {
  pose: Pose;
  body: Rgb;
  pip: Rgb;
}

type Point = [number, number];

const AZIMUTH = (-60 * Math.PI) / 180;
const ELEVATION = (50 * Math.PI) / 180;
const [sinA, cosA] = [Math.sin(AZIMUTH), Math.cos(AZIMUTH)];
const [sinE, cosE] = [Math.sin(ELEVATION), Math.cos(ELEVATION)];
const TO_CAMERA: Vec3 = [cosE * cosA, cosE * sinA, sinE];
const LIGHT = normalize([-0.3, -0.55, 1.15]);

const BOARD_THICKNESS = 0.28;
const BOARD_RADIUS = 0.35;
// 튀어 오른 주사위와 판 그림자가 잘리지 않을 여백
const HEADROOM = 0.95;
const FOOTROOM = 0.45;
const VIEW_WIDTH = BOARD.width * -sinA + BOARD.depth * cosA + 0.5;
const BOARD_HEIGHT = (BOARD.width * cosA + BOARD.depth * -sinA) * sinE;
const VIEW_HEIGHT = BOARD_HEIGHT + HEADROOM + FOOTROOM;
/** 화면 가로 / 세로 비율 */
export const ASPECT = VIEW_WIDTH / VIEW_HEIGHT;

const PIP_RADIUS = 0.095;
const PIP_GAP = 0.24;
// 면 안에서 눈이 찍히는 위치
const PIPS: Record<number, Point[]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
};

function normalize([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** 월드 좌표 → 화면 좌표(주사위 한 변 = 1, 아래쪽이 +) */
const project = ([x, y, z]: Vec3): Point => [
  -sinA * x + cosA * y,
  sinE * (cosA * x + sinA * y) - cosE * z,
];

interface Patch {
  normal: Vec3;
  corners: Vec3[];
}

/** 모서리가 둥근 정육면체의 표면을 작은 사각형으로 나눈다. */
function buildRoundedCube(): Patch[] {
  const steps = 4;
  const nodes: { core: number; tilt: number }[] = [];
  for (let i = 0; i <= steps; i++) nodes.push({ core: -CORE, tilt: -1 + i / steps });
  for (let i = 0; i <= steps; i++) nodes.push({ core: CORE, tilt: i / steps });
  const patches: Patch[] = [];
  for (const n of Object.values(FACE_NORMALS)) {
    const u: Vec3 = [Math.abs(n[1]) + Math.abs(n[2]), Math.abs(n[0]), 0];
    const v = cross(n, u);
    const at = (i: number, j: number) => {
      const [a, b] = [nodes[i], nodes[j]];
      const tilts = [Math.tan((a.tilt * Math.PI) / 4), Math.tan((b.tilt * Math.PI) / 4)];
      const normal = normalize(n.map((c, k) => c + u[k] * tilts[0] + v[k] * tilts[1]) as Vec3);
      const point = n.map(
        (c, k) => c * CORE + u[k] * a.core + v[k] * b.core + normal[k] * EDGE_RADIUS,
      ) as Vec3;
      return { normal, point };
    };
    for (let i = 0; i < nodes.length - 1; i++) {
      for (let j = 0; j < nodes.length - 1; j++) {
        const quad = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        const sum = quad.reduce<Vec3>(
          (s, q) => [s[0] + q.normal[0], s[1] + q.normal[1], s[2] + q.normal[2]],
          [0, 0, 0],
        );
        patches.push({ normal: normalize(sum), corners: quad.map((q) => q.point) });
      }
    }
  }
  return patches;
}

const CUBE = buildRoundedCube();

/** 윗면은 원래 색 그대로, 옆면은 어둡게, 빛을 받는 모서리는 살짝 밝게 칠한다. */
function shade(color: Rgb, normal: Vec3): string {
  const lit = Math.max(0, dot(normal, LIGHT));
  const flatTop = LIGHT[2];
  const level = 0.42 + 0.58 * Math.min(1, lit / flatTop);
  const shine = 0.35 * Math.max(0, lit - flatTop) / (1 - flatTop);
  const channels = color.map((c) => Math.round(c * level + (255 - c * level) * shine));
  return `rgb(${channels.join(' ')})`;
}

function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const hull: Point[] = [];
    for (const p of list) {
      while (hull.length > 1) {
        const [a, b] = [hull[hull.length - 2], hull[hull.length - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        hull.pop();
      }
      hull.push(p);
    }
    return hull.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

export class Scene {
  private readonly context: CanvasRenderingContext2D;
  private unit = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.context = canvas.getContext('2d')!;
    canvas.style.aspectRatio = String(ASPECT);
  }

  /** 화면 크기와 해상도에 맞춘다. */
  resize(): void {
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(this.canvas.clientWidth * ratio);
    this.canvas.height = Math.round(this.canvas.clientWidth / ASPECT * ratio);
    this.unit = this.canvas.width / VIEW_WIDTH;
  }

  draw(dice: DieView[]): void {
    const { context: c, canvas } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    this.drawBoard();
    dice.forEach((die) => this.drawShadow(die.pose));
    // 카메라에서 먼 주사위부터 그린다.
    const depth = ({ pose }: DieView) => cosA * pose.position[0] + sinA * pose.position[1];
    [...dice].sort((a, b) => depth(a) - depth(b)).forEach((die) => this.drawDie(die));
  }

  /** 화면 좌표(주사위 한 변 = 1)로 그리도록 맞춘다. */
  private useScreen(): void {
    const { unit } = this;
    const originY = (HEADROOM + BOARD_HEIGHT / 2) * unit;
    this.context.setTransform(unit, 0, 0, unit, this.canvas.width / 2, originY);
  }

  /** origin을 지나고 u, v 방향으로 뻗은 평면 위에 그리도록 맞춘다. */
  private usePlane(origin: Vec3, u: Vec3, v: Vec3): void {
    this.useScreen();
    this.context.transform(...project(u), ...project(v), ...project(origin));
  }

  private traceSlab(z: number, inset = 0): void {
    const { width, depth } = BOARD;
    this.usePlane([0, 0, z], [1, 0, 0], [0, 1, 0]);
    this.context.beginPath();
    this.context.roundRect(
      inset - width / 2,
      inset - depth / 2,
      width - inset * 2,
      depth - inset * 2,
      BOARD_RADIUS - inset,
    );
  }

  private drawBoard(): void {
    const { context: c, unit } = this;
    const { width, depth } = BOARD;
    c.save();
    this.traceSlab(-BOARD_THICKNESS);
    c.fillStyle = '#7d838c';
    c.shadowColor = 'rgb(31 41 55 / 35%)';
    c.shadowBlur = unit * 0.3;
    c.shadowOffsetY = unit * 0.12;
    c.fill();
    c.restore();
    const layers = Math.ceil(BOARD_THICKNESS * unit);
    c.fillStyle = '#8b919a';
    for (let i = 1; i < layers; i++) {
      this.traceSlab(-BOARD_THICKNESS * (1 - i / layers));
      c.fill();
    }
    this.traceSlab(0);
    c.fillStyle = '#d5d8dc';
    c.fill();
    this.traceSlab(0, 0.05);
    const surface = c.createLinearGradient(-width / 2, -depth / 2, width / 2, depth / 2);
    surface.addColorStop(0, '#c3c7cc');
    surface.addColorStop(1, '#b1b6bd');
    c.fillStyle = surface;
    c.fill();
  }

  private drawShadow({ position, rotation }: Pose): void {
    const { context: c, unit, canvas } = this;
    const outline = CUBE.map(({ corners }) => {
      const p = rotate(rotation, corners[0]);
      const z = p[2] + position[2];
      return project([
        p[0] + position[0] - (LIGHT[0] / LIGHT[2]) * z,
        p[1] + position[1] - (LIGHT[1] / LIGHT[2]) * z,
        0,
      ]);
    });
    const lift = Math.max(0, position[2] - 0.65);
    // Safari는 canvas blur 필터를 지원하지 않아, 도형은 화면 밖에 두고 그림자만 보이게 한다.
    const away = canvas.width * 2;
    c.save();
    // 그림자는 판 위에만 드리운다.
    this.traceSlab(0);
    c.clip();
    this.useScreen();
    c.shadowColor = `rgb(31 41 55 / ${(0.42 / (1 + lift)).toFixed(3)})`;
    c.shadowBlur = unit * (0.1 + lift * 0.25);
    c.shadowOffsetX = away;
    c.translate(-away / unit, 0);
    this.trace(convexHull(outline));
    c.fill();
    c.restore();
  }

  private drawDie({ pose, body, pip }: DieView): void {
    const { context: c, unit } = this;
    const { position, rotation } = pose;
    const place = (p: Vec3): Vec3 => {
      const [x, y, z] = rotate(rotation, p);
      return [x + position[0], y + position[1], z + position[2]];
    };
    this.useScreen();
    // 사각형 사이의 틈이 보이지 않도록 같은 색으로 얇게 테두리를 친다.
    c.lineWidth = 0.8 / unit;
    c.lineJoin = 'round';
    for (const { normal, corners } of CUBE) {
      const n = rotate(rotation, normal);
      if (dot(n, TO_CAMERA) <= 0) continue;
      c.fillStyle = c.strokeStyle = shade(body, n);
      this.trace(corners.map((corner) => project(place(corner))));
      c.fill();
      c.stroke();
    }
    for (const [value, normal] of Object.entries(FACE_NORMALS)) {
      this.drawPips(PIPS[Number(value)], normal, rotation, place, pip);
    }
  }

  private drawPips(
    pips: Point[],
    normal: Vec3,
    rotation: Quat,
    place: (p: Vec3) => Vec3,
    color: Rgb,
  ): void {
    const n = rotate(rotation, normal);
    if (dot(n, TO_CAMERA) <= 0.01) return;
    const u: Vec3 = [Math.abs(normal[1]) + Math.abs(normal[2]), Math.abs(normal[0]), 0];
    const center = place([normal[0] / 2, normal[1] / 2, normal[2] / 2]);
    this.usePlane(center, rotate(rotation, u), rotate(rotation, cross(normal, u)));
    const { context: c } = this;
    c.fillStyle = shade(color, n);
    for (const [x, y] of pips) {
      c.beginPath();
      c.arc(x * PIP_GAP, y * PIP_GAP, PIP_RADIUS, 0, Math.PI * 2);
      c.fill();
    }
  }

  private trace(points: Point[]): void {
    const { context: c } = this;
    c.beginPath();
    points.forEach(([x, y]) => c.lineTo(x, y));
    c.closePath();
  }
}
