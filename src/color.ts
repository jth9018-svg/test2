export interface DieColors {
  body: string;
  pip: string;
}

type Rgb = [number, number, number];

function hslToRgb(h: number, s: number, l: number): Rgb {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [channel(0), channel(8), channel(4)];
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 명암비 (1~21). 클수록 잘 구분된다. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const MIN_CONTRAST = 4.5;
// 색감이 진한 것부터 시도한다. 마지막의 흰색과 검은색 중 하나는 어떤 몸통 색에서도 기준을 넘는다.
const PIP_LIGHTNESS = [0.9, 0.1, 0.95, 0.05, 1, 0];

/** 몸통은 임의의 색, 눈금은 명암비 기준을 넘는 보색 계열의 밝은 색 또는 어두운 색. */
export function pickColors(random: () => number = Math.random): { body: Rgb; pip: Rgb } {
  const hue = random() * 360;
  const body = hslToRgb(hue, 0.7, 0.35 + random() * 0.35);
  const pips = PIP_LIGHTNESS.map((lightness) => hslToRgb((hue + 180) % 360, 1, lightness));
  const pip = pips.find((color) => contrastRatio(body, color) >= MIN_CONTRAST)!;
  return { body, pip };
}

export function randomDieColors(): DieColors {
  const { body, pip } = pickColors();
  return { body: `rgb(${body.join(' ')})`, pip: `rgb(${pip.join(' ')})` };
}
