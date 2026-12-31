// 회색 판과 둘레의 칸, 주사위, 말을 비스듬히 내려다본 2.5D(평행 투영) 화면으로 그린다.
import { TILES, TRACK_SIZE, type Tile, type TileKind } from './board';
import type { Rgb } from './color';
import {
  CORE,
  EDGE_RADIUS,
  FACE_NORMALS,
  rotate,
  type Pose,
  type Quat,
  type Vec3,
} from './motion';
import { drawHead, type Animal } from './zodiac';

export interface DieView {
  pose: Pose;
  body: Rgb;
  pip: Rgb;
}

export interface PieceView {
  /** 말이 디딘 자리. z는 칸 윗면에서 떠 있는 높이다. */
  position: Vec3;
  scale: number;
  color: Rgb;
  animal: Animal;
  /** 이번에 움직일 차례인 말 위에 화살표를 띄운다. */
  active: boolean;
}

type Point = [number, number];

const AZIMUTH = (-70 * Math.PI) / 180;
const ELEVATION = (50 * Math.PI) / 180;
const [sinA, cosA] = [Math.sin(AZIMUTH), Math.cos(AZIMUTH)];
const [sinE, cosE] = [Math.sin(ELEVATION), Math.cos(ELEVATION)];
const TO_CAMERA: Vec3 = [cosE * cosA, cosE * sinA, sinE];
const LIGHT = normalize([-0.3, -0.55, 1.15]);

const BOARD_THICKNESS = 0.28;
const BOARD_RADIUS = 0.35;
const BOARD_SIZE = TRACK_SIZE + 0.24;
// 뒤쪽 칸에서 뛰는 말과 판 그림자가 잘리지 않을 여백
const HEADROOM = 1.4;
const FOOTROOM = 0.45;
const VIEW_WIDTH = BOARD_SIZE * (cosA - sinA) + 0.5;
const BOARD_HEIGHT = BOARD_SIZE * (cosA - sinA) * sinE;
const VIEW_HEIGHT = BOARD_HEIGHT + HEADROOM + FOOTROOM;
/** 화면 가로 / 세로 비율 */
export const ASPECT = VIEW_WIDTH / VIEW_HEIGHT;

const TILE_HEIGHT = 0.1;
const TILE_GAP = 0.055;
const TILE_COLORS: Record<TileKind, Rgb> = {
  corner: [255, 212, 38],
  south: [240, 106, 106],
  west: [74, 152, 232],
  north: [74, 182, 112],
  east: [164, 118, 222],
};

/** 체스 말 받침의 옆모습: [높이, 반지름] */
const PIECE_PROFILE: Point[] = [
  [0, 0.29], [0.09, 0.3], [0.13, 0.25], [0.18, 0.25], [0.25, 0.18], [0.45, 0.125],
  [0.7, 0.11], [0.74, 0.21], [0.81, 0.21], [0.86, 0.13], [0.95, 0.15],
];
const PIECE_HEIGHT = PIECE_PROFILE[PIECE_PROFILE.length - 1][0];
const HEAD_SIZE = 0.42;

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

const scaled = (color: Rgb, level: number) =>
  `rgb(${color.map((c) => Math.round(Math.min(255, c * level))).join(' ')})`;

const depthOf = (x: number, y: number) => cosA * x + sinA * y;
// 카메라에서 먼 칸부터 그린다.
const TILES_BACK_TO_FRONT = [...TILES].sort(
  (a, b) => depthOf(...a.center) - depthOf(...b.center),
);

function pieceRadius(z: number): { radius: number; slope: number } {
  const next = Math.max(1, PIECE_PROFILE.findIndex(([height]) => height >= z));
  const [z0, r0] = PIECE_PROFILE[next - 1];
  const [z1, r1] = PIECE_PROFILE[next];
  return { radius: r0 + ((r1 - r0) * (z - z0)) / (z1 - z0), slope: (r1 - r0) / (z1 - z0) };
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

  draw(dice: DieView[], pieces: PieceView[]): void {
    const { context: c, canvas } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    this.drawBoard();
    dice.forEach((die) => this.drawShadow(die.pose));
    pieces.forEach((piece) => this.drawPieceShadow(piece));
    // 카메라에서 먼 것부터 그린다.
    const items = [
      ...dice.map((die) => ({ at: die.pose.position, draw: () => this.drawDie(die) })),
      ...pieces.map((piece) => ({ at: piece.position, draw: () => this.drawPiece(piece) })),
    ];
    items
      .sort((a, b) => depthOf(a.at[0], a.at[1]) - depthOf(b.at[0], b.at[1]))
      .forEach((item) => item.draw());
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
    this.usePlane([0, 0, z], [1, 0, 0], [0, 1, 0]);
    this.context.beginPath();
    this.context.roundRect(
      inset - BOARD_SIZE / 2,
      inset - BOARD_SIZE / 2,
      BOARD_SIZE - inset * 2,
      BOARD_SIZE - inset * 2,
      BOARD_RADIUS - inset,
    );
  }

  private drawBoard(): void {
    const { context: c, unit } = this;
    const half = BOARD_SIZE / 2;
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
    const surface = c.createLinearGradient(-half, -half, half, half);
    surface.addColorStop(0, '#c3c7cc');
    surface.addColorStop(1, '#b1b6bd');
    c.fillStyle = surface;
    c.fill();
    TILES_BACK_TO_FRONT.forEach((tile) => this.drawTile(tile));
    this.drawStartLabel();
  }

  /** 옆면이 보이는 납작한 블럭 */
  private drawTile({ kind, center: [x, y], size: [width, depth] }: Tile): void {
    const { context: c } = this;
    const color = TILE_COLORS[kind];
    const [w, d] = [width / 2 - TILE_GAP, depth / 2 - TILE_GAP];
    const at = (dx: number, dy: number, z: number) => project([x + dx * w, y + dy * d, z]);
    const h = TILE_HEIGHT;
    this.useScreen();
    c.fillStyle = scaled(color, 0.72);
    this.trace([at(-1, -1, 0), at(1, -1, 0), at(1, -1, h), at(-1, -1, h)]);
    c.fill();
    c.fillStyle = scaled(color, 0.55);
    this.trace([at(1, -1, 0), at(1, 1, 0), at(1, 1, h), at(1, -1, h)]);
    c.fill();
    c.fillStyle = scaled(color, 1);
    c.strokeStyle = scaled(color, 1.25);
    c.lineWidth = 0.025;
    c.lineJoin = 'round';
    this.trace([at(-1, -1, h), at(1, -1, h), at(1, 1, h), at(-1, 1, h)]);
    c.fill();
    c.stroke();
  }

  private drawStartLabel(): void {
    const { context: c } = this;
    const { center: [x, y], size } = TILES[0];
    // 글자는 아래쪽이 +이므로 y축을 뒤집은 평면에 쓴다.
    this.usePlane([x, y - size[1] * 0.33, TILE_HEIGHT], [1, 0, 0], [0, -1, 0]);
    // 1보다 작은 글꼴 크기는 브라우저마다 다르게 처리해서, 크게 쓰고 줄인다.
    c.scale(0.01, 0.01);
    c.font = '800 29px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#5b3a00';
    // 일부 글꼴은 <-를 화살표 한 글자로 합치므로, 폭 없는 문자를 넣어 그대로 보이게 한다.
    c.fillText('start <\u200c-', 0, 0, 100);
  }

  private drawPieceShadow({ position: [x, y, z], scale }: PieceView): void {
    const { context: c } = this;
    // 빛의 반대쪽으로 길게 늘인 타원
    const [dx, dy] = [-LIGHT[0] / LIGHT[2], -LIGHT[1] / LIGHT[2]];
    const reach = 0.45 * scale;
    this.usePlane([x + dx * (z + reach), y + dy * (z + reach), TILE_HEIGHT], [1, 0, 0], [0, 1, 0]);
    c.rotate(Math.atan2(dy, dx));
    c.scale(0.5 * scale, 0.27 * scale);
    const fade = c.createRadialGradient(0, 0, 0.3, 0, 0, 1);
    fade.addColorStop(0, `rgb(31 41 55 / ${(0.4 / (1 + z)).toFixed(3)})`);
    fade.addColorStop(1, 'rgb(31 41 55 / 0)');
    c.fillStyle = fade;
    c.beginPath();
    c.arc(0, 0, 1, 0, Math.PI * 2);
    c.fill();
  }

  /** 체스 말 받침을 얇은 원판으로 쌓고 그 위에 동물 얼굴을 정면으로 올린다. */
  private drawPiece({ position: [x, y, z], scale, color, animal, active }: PieceView): void {
    const { context: c, unit } = this;
    const [baseX, baseY] = project([x, y, z + TILE_HEIGHT]);
    const useBase = () => {
      this.useScreen();
      c.translate(baseX, baseY);
      c.scale(scale, scale);
    };
    const layers = Math.ceil(PIECE_HEIGHT * cosE * scale * unit);
    for (let i = 0; i <= layers; i++) {
      const height = (PIECE_HEIGHT * i) / layers;
      const { radius, slope } = pieceRadius(height);
      // 위를 향한 면일수록 밝다.
      const level = 0.9 - 0.25 * (slope / Math.hypot(1, slope));
      useBase();
      c.translate(0, -height * cosE);
      c.scale(radius, radius * sinE);
      const surface = c.createLinearGradient(-1, 0, 1, 0);
      surface.addColorStop(0, scaled(color, level * 0.85));
      surface.addColorStop(0.3, scaled(color, level * 1.3));
      surface.addColorStop(1, scaled(color, level * 0.5));
      c.fillStyle = surface;
      c.beginPath();
      c.arc(0, 0, 1, 0, Math.PI * 2);
      c.fill();
    }
    useBase();
    c.translate(0, -PIECE_HEIGHT * cosE - HEAD_SIZE * 0.6);
    c.scale(HEAD_SIZE, HEAD_SIZE);
    drawHead(c, animal);
    if (!active) return;
    c.beginPath();
    c.moveTo(-0.3, -1.9);
    c.lineTo(0.3, -1.9);
    c.lineTo(0, -1.5);
    c.closePath();
    c.fillStyle = scaled(color, 1);
    c.strokeStyle = '#fff';
    c.lineWidth = 0.12;
    c.lineJoin = 'round';
    c.stroke();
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
