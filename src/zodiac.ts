// 12지신 동물의 얼굴 그림. 중심이 (0, 0)이고 얼굴 반지름이 약 0.8인 좌표로 그린다.

export const ANIMALS = [
  '쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지',
] as const;
export type Animal = (typeof ANIMALS)[number];

const INK = '#33272a';
const LINE = 0.075;

type Context = CanvasRenderingContext2D;

class Pen {
  constructor(private readonly c: Context) {}

  /** 테두리가 있는 타원 */
  oval(x: number, y: number, rx: number, ry: number, fill: string, tilt = 0): void {
    this.c.beginPath();
    this.c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
    this.c.fillStyle = fill;
    this.c.fill();
    this.c.stroke();
  }

  /** 테두리가 없는 타원 */
  spot(x: number, y: number, rx: number, ry: number, fill: string, tilt = 0): void {
    this.c.beginPath();
    this.c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
    this.c.fillStyle = fill;
    this.c.fill();
  }

  shape(path: string, fill: string): void {
    const shape = new Path2D(path);
    this.c.fillStyle = fill;
    this.c.fill(shape);
    this.c.stroke(shape);
  }

  patch(path: string, fill: string): void {
    this.c.fillStyle = fill;
    this.c.fill(new Path2D(path));
  }

  line(path: string, color = INK, width = LINE): void {
    this.c.save();
    this.c.strokeStyle = color;
    this.c.lineWidth = width;
    this.c.stroke(new Path2D(path));
    this.c.restore();
  }

  /** 같은 그림을 왼쪽과 오른쪽에 대칭으로 그린다. */
  both(draw: () => void): void {
    draw();
    this.c.save();
    this.c.scale(-1, 1);
    draw();
    this.c.restore();
  }

  eyes(x: number, y: number, size = 0.12): void {
    this.both(() => this.spot(x, y, size, size * 1.15, INK));
    for (const side of [-1, 1]) {
      this.spot(side * x - size * 0.3, y - size * 0.4, size * 0.35, size * 0.35, '#fff');
    }
  }
}

const HEADS: Record<Animal, (p: Pen) => void> = {
  쥐(p) {
    p.both(() => {
      p.oval(0.68, -0.58, 0.42, 0.42, '#8f98a5');
      p.spot(0.68, -0.56, 0.25, 0.25, '#f3b3bd');
    });
    p.shape('M-.72 -.1C-.72 -.62 -.4 -.8 0 -.8S.72 -.62 .72 -.1C.7 .4 .3 .85 0 .85S-.7 .4 -.72 -.1Z', '#a9b1bd');
    p.spot(0, 0.5, 0.32, 0.26, '#e4e8ed');
    p.eyes(0.3, -0.05);
    p.both(() => p.line('M.3 .45L.85 .35M.3 .55L.82 .62', INK, 0.045));
    p.shape('M-.09 .66H.09V.84H-.09Z', '#fff');
    p.oval(0, 0.42, 0.14, 0.11, '#ee8397');
  },
  소(p) {
    p.both(() => {
      p.shape('M.35 -.65C.65 -.68 .8 -.85 .78 -1.15C1.12 -.85 1 -.42 .5 -.38Z', '#f6ecd2');
      p.oval(0.85, -0.22, 0.3, 0.17, '#a9693a', 0.25);
    });
    p.shape('M-.62 -.3C-.6 -.7 -.3 -.78 0 -.78S.6 -.7 .62 -.3L.55 .45C.5 .8 -.5 .8 -.55 .45Z', '#c98147');
    p.patch('M-.2 -.74Q0 -.8 .2 -.74L.12 -.2Q0 -.1 -.12 -.2Z', '#f6e3c8');
    p.eyes(0.33, -0.12);
    p.oval(0, 0.5, 0.6, 0.36, '#f5cdb0');
    p.both(() => p.spot(0.23, 0.42, 0.09, 0.11, '#8c4a35'));
    p.line('M-.2 .66Q0 .76 .2 .66');
  },
  호랑이(p) {
    p.both(() => {
      p.oval(0.58, -0.6, 0.29, 0.29, '#f29a2e');
      p.spot(0.58, -0.58, 0.15, 0.15, '#fff1dc');
    });
    p.oval(0, 0, 0.85, 0.8, '#f7a437');
    p.both(() => {
      p.spot(0.25, 0.38, 0.32, 0.27, '#fff6e8');
      p.spot(0.35, -0.28, 0.2, 0.13, '#fff6e8');
      p.patch('M.83 -.18L.5 -.06L.85 .02ZM.82 .16L.54 .2L.74 .38Z', INK);
    });
    // 이마의 王 무늬
    p.line('M-.2 -.66H.2M-.17 -.5H.17M-.22 -.34H.22M0 -.66V-.34', INK, 0.08);
    p.eyes(0.35, -0.02);
    p.shape('M-.13 .16H.13L0 .3Z', '#e2697c');
    p.line('M0 .3V.42M-.22 .46Q-.08 .54 0 .42Q.08 .54 .22 .46');
  },
  토끼(p) {
    p.both(() => {
      p.oval(0.34, -0.92, 0.21, 0.55, '#fff', 0.14);
      p.spot(0.34, -0.88, 0.1, 0.38, '#f7b2c1', 0.14);
    });
    p.oval(0, 0.08, 0.78, 0.72, '#fff');
    p.both(() => p.spot(0.5, 0.3, 0.15, 0.1, '#fbc4cf'));
    p.eyes(0.32, 0.02, 0.13);
    p.shape('M-.1 .4H.1V.62H-.1Z', '#fff');
    p.shape('M-.1 .2H.1L0 .32Z', '#ee8397');
    p.line('M-.2 .4Q-.06 .48 0 .34Q.06 .48 .2 .4');
  },
  용(p) {
    p.both(() => {
      p.shape('M.22 -.62L.38 -1.2L.52 -.98L.74 -1.12L.62 -.82L.5 -.52Z', '#f3c64b');
      p.shape('M.6 -.4L1.08 -.5L.88 -.2L1.1 .02L.82 .1L.92 .4L.55 .35Z', '#e4553f');
    });
    p.shape('M-.65 -.25C-.65 -.65 -.35 -.78 0 -.78S.65 -.65 .65 -.25C.65 .05 .55 .15 .55 .4C.55 .75 .3 .86 0 .86S-.55 .75 -.55 .4C-.55 .15 -.65 .05 -.65 -.25Z', '#2fa56b');
    p.spot(0, 0.52, 0.44, 0.26, '#8ad9a5');
    p.both(() => {
      p.oval(0.32, -0.16, 0.17, 0.18, '#ffe98a');
      p.spot(0.32, -0.15, 0.06, 0.14, INK);
      p.line('M.12 -.4L.52 -.48', INK, 0.1);
      p.spot(0.15, 0.38, 0.07, 0.06, INK);
      p.shape('M.2 .64L.34 .62L.27 .8Z', '#fff');
      p.line('M.42 .42C.7 .5 .72 .75 .98 .72', '#f3c64b', 0.08);
    });
    p.line('M-.38 .62Q0 .7 .38 .62');
  },
  뱀(p) {
    p.line('M0 .6V.92M0 .92L-.12 1.08M0 .92L.12 1.08', '#e0344a', 0.08);
    p.shape('M0 -.75C.45 -.75 .85 -.45 .85 -.05C.85 .25 .5 .35 .42 .5C.32 .7 .15 .76 0 .76S-.32 .7 -.42 .5C-.5 .35 -.85 .25 -.85 -.05C-.85 -.45 -.45 -.75 0 -.75Z', '#8cc63f');
    p.patch('M0 -.68L.17 -.45L0 -.2L-.17 -.45Z', '#4f8a22');
    p.both(() => {
      p.patch('M.38 -.6L.56 -.44L.42 -.32L.27 -.48Z', '#4f8a22');
      p.oval(0.48, -0.06, 0.18, 0.18, '#ffe04f');
      p.spot(0.48, -0.06, 0.055, 0.15, INK);
      p.spot(0.1, 0.34, 0.045, 0.05, INK);
    });
    p.line('M-.3 .52Q0 .66 .3 .52');
  },
  말(p) {
    p.both(() => p.shape('M.2 -.7L.45 -1.15L.58 -.55Z', '#a45f35'));
    p.shape('M-.55 -.4C-.5 -.75 -.25 -.82 0 -.82S.5 -.75 .55 -.4L.42 .35C.5 .8 .25 .95 0 .95S-.5 .8 -.42 .35Z', '#b87040');
    p.patch('M0 -.5L.14 -.1L.1 .35H-.1L-.14 -.1Z', '#fff4e4');
    p.shape('M-.32 -.75C-.35 -1.15 .3 -1.2 .34 -.72C.3 -.5 .18 -.42 .1 -.3C.05 -.48 -.02 -.45 -.12 -.32C-.14 -.5 -.28 -.52 -.32 -.75Z', '#4a2a1b');
    p.eyes(0.36, -0.14);
    p.oval(0, 0.62, 0.45, 0.31, '#e3b793');
    p.both(() => p.spot(0.18, 0.55, 0.07, 0.1, '#6b3b25'));
    p.line('M-.18 .77Q0 .84 .18 .77');
  },
  양(p) {
    for (const [x, y] of [[-0.6, 0.35], [0.6, 0.35], [-0.72, -0.1], [0.72, -0.1], [-0.55, -0.5], [0.55, -0.5], [0, -0.68]]) {
      p.oval(x, y, 0.34, 0.34, '#fffaf0');
    }
    p.spot(0, -0.1, 0.72, 0.62, '#fffaf0');
    p.oval(0, 0.18, 0.5, 0.62, '#f3d3b4');
    p.both(() => p.oval(0.28, -0.42, 0.24, 0.2, '#fffaf0'));
    p.oval(0, -0.5, 0.25, 0.22, '#fffaf0');
    // 양쪽으로 말린 뿔
    p.both(() => {
      p.oval(0.78, -0.02, 0.33, 0.35, '#c79a5b');
      p.line('M.62 -.12C.8 -.3 1.02 -.05 .86 .1C.76 .18 .66 .06 .76 0', '#7d5527', 0.07);
    });
    p.eyes(0.22, 0.1, 0.1);
    p.patch('M-.1 .42H.1L0 .53Z', '#a35c52');
    p.line('M0 .53V.6M-.14 .62Q0 .7 .14 .62', INK, 0.055);
  },
  원숭이(p) {
    p.both(() => {
      p.oval(0.78, -0.05, 0.28, 0.3, '#8a5231');
      p.spot(0.79, -0.04, 0.16, 0.18, '#f5c9a3');
    });
    p.shape('M-.76 -.05C-.76 -.55 -.45 -.8 -.1 -.8L-.05 -1L.08 -.82C.45 -.8 .76 -.55 .76 -.05C.76 .5 .4 .8 0 .8S-.76 .5 -.76 -.05Z', '#8a5231');
    p.patch('M0 -.36C.15 -.6 .56 -.5 .56 -.12C.56 .05 .5 .15 .5 .3C.5 .6 .25 .72 0 .72S-.5 .6 -.5 .3C-.5 .15 -.56 .05 -.56 -.12C-.56 -.5 -.15 -.6 0 -.36Z', '#f5c9a3');
    p.eyes(0.26, -0.1);
    p.both(() => p.spot(0.07, 0.2, 0.04, 0.05, INK));
    p.line('M-.26 .4Q0 .62 .26 .4');
  },
  닭(p) {
    p.shape('M-.38 -.6C-.58 -.95 -.28 -1.1 -.16 -.92C-.16 -1.25 .16 -1.25 .16 -.92C.28 -1.1 .58 -.95 .38 -.6Z', '#e23b3b');
    p.oval(0, 0, 0.74, 0.76, '#fffdf6');
    p.both(() => {
      p.oval(0.13, 0.6, 0.14, 0.24, '#e23b3b');
      p.spot(0.48, 0.18, 0.13, 0.09, '#fbc0b2');
    });
    p.eyes(0.35, -0.1);
    p.shape('M-.28 .15Q0 -.18 .28 .15L0 .5Z', '#f8b125');
    p.line('M-.28 .15Q0 .26 .28 .15', INK, 0.055);
  },
  개(p) {
    p.oval(0, 0, 0.74, 0.76, '#f3d9b0');
    p.patch('M.08 -.7C.5 -.72 .72 -.35 .68 .02C.5 .2 .2 .15 .14 -.1Z', '#c08a50');
    p.both(() => p.shape('M.42 -.68C.8 -.8 1.05 -.4 .98 .1C.94 .4 .68 .4 .64 .1C.62 -.2 .55 -.4 .42 -.68Z', '#8f5b32'));
    p.eyes(0.31, -0.1);
    p.spot(0, 0.38, 0.36, 0.28, '#fffaf0');
    p.patch('M-.1 .5H.1V.64Q0 .8 -.1 .64Z', '#ee7488');
    p.line('M-.24 .44Q-.08 .56 0 .42Q.08 .56 .24 .44');
    p.spot(0, 0.24, 0.16, 0.12, INK);
  },
  돼지(p) {
    p.both(() => p.shape('M.28 -.68L.82 -.92Q.88 -.5 .66 -.3Z', '#ee8fa3'));
    p.oval(0, 0, 0.84, 0.76, '#f9b4c2');
    p.both(() => p.spot(0.58, 0.24, 0.14, 0.1, '#f28aa0'));
    p.eyes(0.4, -0.13);
    p.oval(0, 0.2, 0.32, 0.23, '#f28aa0');
    p.both(() => p.spot(0.12, 0.2, 0.06, 0.1, '#a33f58'));
    p.line('M-.18 .54Q0 .66 .18 .54');
  },
};

/** 현재 좌표의 원점에 얼굴을 그린다. */
export function drawHead(c: Context, animal: Animal): void {
  c.save();
  c.lineWidth = LINE;
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = INK;
  HEADS[animal](new Pen(c));
  c.restore();
}
