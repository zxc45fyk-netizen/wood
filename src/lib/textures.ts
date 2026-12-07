import * as THREE from 'three';
import type { BlockType } from '../types';

/**
 * 외부 이미지 없이 Canvas API로 16×16 픽셀 아트 텍스처를 절차적으로 생성한다.
 */

type RGB = [number, number, number];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const css = (c: RGB, a = 1) => `rgba(${clamp(c[0])},${clamp(c[1])},${clamp(c[2])},${a})`;
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

function canvas(size = 16) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, col: RGB, a = 1) {
  ctx.fillStyle = css(col, a);
  ctx.fillRect(x, y, 1, 1);
}

function noise(ctx: CanvasRenderingContext2D, base: RGB, variance: number, seed: number, y0 = 0, y1 = 16) {
  const r = mulberry32(seed);
  for (let y = y0; y < y1; y++)
    for (let x = 0; x < 16; x++) {
      const k = 1 + (r() - 0.5) * variance;
      px(ctx, x, y, shade(base, k));
    }
}

const draw: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
  planks(ctx) {
    const base: RGB = [184, 148, 95];
    noise(ctx, base, 0.12, 11);
    const r = mulberry32(7);
    for (let row = 0; row < 4; row++) {
      const y = row * 4 + 3;
      for (let x = 0; x < 16; x++) px(ctx, x, y, shade(base, 0.62));
      const seam = (row * 7 + 3) % 16;
      for (let yy = row * 4; yy < row * 4 + 3; yy++) px(ctx, seam, yy, shade(base, 0.7));
      for (let i = 0; i < 3; i++) px(ctx, Math.floor(r() * 16), row * 4 + Math.floor(r() * 3), shade(base, 0.82));
    }
  },
  stone(ctx) {
    const base: RGB = [128, 128, 128];
    noise(ctx, base, 0.2, 21);
    const r = mulberry32(5);
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(r() * 15);
      const y = Math.floor(r() * 15);
      px(ctx, x, y, shade(base, 0.72));
      px(ctx, x + 1, y, shade(base, 0.8));
    }
  },
  brick(ctx) {
    const brick: RGB = [160, 74, 58];
    const mortar: RGB = [200, 190, 178];
    noise(ctx, brick, 0.16, 31);
    for (let row = 0; row < 4; row++) {
      const y = row * 4 + 3;
      for (let x = 0; x < 16; x++) px(ctx, x, y, mortar);
      const off = row % 2 === 0 ? 0 : 4;
      for (let k = 0; k < 2; k++) {
        const sx = (off + k * 8) % 16;
        for (let yy = row * 4; yy < row * 4 + 3; yy++) px(ctx, sx, yy, mortar);
      }
    }
  },
  glass(ctx) {
    ctx.clearRect(0, 0, 16, 16);
    ctx.fillStyle = 'rgba(190,230,255,0.18)';
    ctx.fillRect(0, 0, 16, 16);
    const frame: RGB = [220, 245, 255];
    for (let i = 0; i < 16; i++) {
      px(ctx, i, 0, frame);
      px(ctx, i, 15, frame);
      px(ctx, 0, i, frame);
      px(ctx, 15, i, frame);
    }
    const hi: RGB = [255, 255, 255];
    [[3, 3], [4, 4], [5, 5], [3, 4], [10, 9], [11, 10]].forEach(([x, y]) => px(ctx, x, y, hi, 0.9));
  },
  grass_top(ctx) {
    noise(ctx, [106, 168, 79], 0.22, 41);
  },
  dirt(ctx) {
    noise(ctx, [134, 96, 62], 0.22, 51);
    const r = mulberry32(3);
    for (let i = 0; i < 8; i++) px(ctx, Math.floor(r() * 16), Math.floor(r() * 16), [100, 70, 45]);
  },
  grass_side(ctx) {
    draw.dirt(ctx);
    const r = mulberry32(61);
    for (let x = 0; x < 16; x++) {
      const depth = 3 + Math.floor(r() * 2.4);
      for (let y = 0; y < depth; y++) px(ctx, x, y, shade([106, 168, 79], 0.9 + r() * 0.2));
    }
  },
  log_side(ctx) {
    const base: RGB = [107, 79, 46];
    noise(ctx, base, 0.12, 71);
    for (let x = 1; x < 16; x += 3) for (let y = 0; y < 16; y++) px(ctx, x, y, shade(base, 0.72));
  },
  log_top(ctx) {
    noise(ctx, [184, 148, 95], 0.08, 81);
    ctx.strokeStyle = css([140, 105, 62]);
    ctx.lineWidth = 1;
    ctx.strokeRect(2.5, 2.5, 11, 11);
    ctx.strokeRect(5.5, 5.5, 5, 5);
    const bark: RGB = [107, 79, 46];
    for (let i = 0; i < 16; i++) {
      px(ctx, i, 0, bark);
      px(ctx, i, 15, bark);
      px(ctx, 0, i, bark);
      px(ctx, 15, i, bark);
    }
  },
  sand(ctx) {
    noise(ctx, [232, 214, 150], 0.1, 91);
    const r = mulberry32(9);
    for (let i = 0; i < 10; i++) px(ctx, Math.floor(r() * 16), Math.floor(r() * 16), [205, 185, 120]);
  },
  leaves(ctx) {
    noise(ctx, [62, 128, 48], 0.35, 101);
    const r = mulberry32(13);
    for (let i = 0; i < 12; i++) px(ctx, Math.floor(r() * 16), Math.floor(r() * 16), [120, 190, 80]);
  },
  gold(ctx) {
    const base: RGB = [246, 200, 66];
    noise(ctx, base, 0.12, 111);
    for (let i = 0; i < 16; i++) {
      px(ctx, i, 0, [255, 240, 160]);
      px(ctx, 0, i, [255, 240, 160]);
      px(ctx, i, 15, [190, 140, 30]);
      px(ctx, 15, i, [190, 140, 30]);
    }
    [[3, 3], [4, 3], [3, 4], [11, 7], [12, 7]].forEach(([x, y]) => px(ctx, x, y, [255, 255, 220]));
  },
  wool(ctx) {
    noise(ctx, [236, 236, 236], 0.08, 121);
    const r = mulberry32(17);
    for (let i = 0; i < 14; i++) px(ctx, Math.floor(r() * 16), Math.floor(r() * 16), [212, 212, 212]);
  },
  water(ctx) {
    noise(ctx, [63, 140, 220], 0.16, 131);
    for (let row = 2; row < 16; row += 5)
      for (let x = 0; x < 16; x++) if ((x + row) % 6 < 3) px(ctx, x, row + (x % 6 < 3 ? 0 : 1), [150, 210, 255]);
  },
  amethyst(ctx) {
    noise(ctx, [150, 92, 210], 0.2, 141);
    const r = mulberry32(19);
    for (let i = 0; i < 10; i++) px(ctx, Math.floor(r() * 16), Math.floor(r() * 16), [215, 170, 255]);
  },
  prismarine(ctx) {
    noise(ctx, [66, 150, 220], 0.18, 151);
    const r = mulberry32(23);
    for (let i = 0; i < 10; i++) px(ctx, Math.floor(r() * 16), Math.floor(r() * 16), [150, 220, 255]);
  },
  tile(ctx) {
    noise(ctx, [196, 196, 186], 0.08, 161);
    for (let i = 0; i < 16; i++) {
      px(ctx, i, 0, [160, 160, 150]);
      px(ctx, 0, i, [160, 160, 150]);
      px(ctx, i, 15, [140, 140, 130]);
      px(ctx, 15, i, [140, 140, 130]);
    }
  },
};

const canvasCache = new Map<string, HTMLCanvasElement>();
export function getPixelCanvas(name: string): HTMLCanvasElement {
  let c = canvasCache.get(name);
  if (!c) {
    const made = canvas(16);
    (draw[name] ?? draw.stone)(made.ctx);
    c = made.c;
    canvasCache.set(name, c);
  }
  return c;
}

const texCache = new Map<string, THREE.Texture>();
function toTexture(key: string, c: HTMLCanvasElement) {
  let t = texCache.get(key);
  if (!t) {
    t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestMipmapLinearFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, t);
  }
  return t;
}
export function pixelTexture(name: string) {
  return toTexture(name, getPixelCanvas(name));
}

/** 블록 종류별 [+x, -x, +y(위), -y(아래), +z, -z] 텍스처 이름 */
export function faceNames(type: BlockType): [string, string, string, string, string, string] {
  switch (type) {
    case 'grass':
      return ['grass_side', 'grass_side', 'grass_top', 'dirt', 'grass_side', 'grass_side'];
    case 'log':
      return ['log_side', 'log_side', 'log_top', 'log_top', 'log_side', 'log_side'];
    default:
      return [type, type, type, type, type, type];
  }
}

/** 층별 색깔: 1층 모래(노랑), 2층 잔디(초록), 3층 물결석(파랑), 4층 자수정(보라) */
export const LAYER_STYLE: { tex: string; color: string; name: string }[] = [
  { tex: 'sand', color: '#f2d64b', name: '노란색' },
  { tex: 'grass_top', color: '#5cc04a', name: '초록색' },
  { tex: 'prismarine', color: '#3d9be9', name: '파란색' },
  { tex: 'amethyst', color: '#a46ae0', name: '보라색' },
  { tex: 'gold', color: '#f6c842', name: '금색' },
  { tex: 'wool', color: '#eeeeee', name: '흰색' },
];

/** 픽셀 텍스처 위에 큼직한 숫자를 그린 64×64 텍스처 */
export function numberTexture(baseName: string, num: number, opts?: { color?: string; stroke?: string }) {
  const key = `num:${baseName}:${num}:${opts?.color ?? ''}`;
  const cached = texCache.get(key);
  if (cached) return cached;
  const { c, ctx } = canvas(64);
  ctx.drawImage(getPixelCanvas(baseName), 0, 0, 64, 64);
  ctx.font = '900 44px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 9;
  ctx.strokeStyle = opts?.stroke ?? 'rgba(20,20,20,0.95)';
  ctx.strokeText(String(num), 32, 35);
  ctx.fillStyle = opts?.color ?? '#ffffff';
  ctx.fillText(String(num), 32, 35);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

/** 둥근 배지 모양의 숫자 텍스처 (모드 3 기둥 위 숫자) */
export function badgeTexture(num: number, done: boolean) {
  const key = `badge:${num}:${done}`;
  const cached = texCache.get(key);
  if (cached) return cached;
  const { c, ctx } = canvas(128);
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.fillStyle = done ? '#34c759' : '#ffffff';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = done ? '#167a32' : '#333333';
  ctx.stroke();
  ctx.font = '900 76px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = done ? '#ffffff' : '#222222';
  ctx.fillText(done ? '✓' : String(num), 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

/* ------------------------------------------------------------------ */
/* 2D 아이소메트릭 그리기 (블록 아이콘, 오답노트 그림 카드)                */
/* ------------------------------------------------------------------ */

function drawFace(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
  dark: number,
) {
  ctx.save();
  ctx.setTransform(a / 16, b / 16, c / 16, d / 16, e, f);
  ctx.drawImage(img, 0, 0);
  if (dark > 0) {
    ctx.fillStyle = `rgba(0,0,0,${dark})`;
    ctx.fillRect(0, 0, 16, 16);
  }
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.strokeRect(0, 0, 16, 16);
  ctx.restore();
}

/** (cx, cy) = 큐브 윗면의 위쪽 꼭짓점, s = 한 변 크기 */
export function drawIsoCube(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  type: BlockType | { top: string; side: string },
  tint?: { color: string; alpha: number },
) {
  const names = typeof type === 'string' ? faceNames(type) : null;
  const top = getPixelCanvas(names ? names[2] : (type as { top: string }).top);
  const side = getPixelCanvas(names ? names[4] : (type as { side: string }).side);
  const hw = s * 0.866;
  const hh = s * 0.5;
  // 윗면
  drawFace(ctx, top, hw, hh, -hw, hh, cx, cy, 0);
  // 왼쪽 면
  drawFace(ctx, side, hw, hh, 0, s, cx - hw, cy + hh, 0.18);
  // 오른쪽 면
  drawFace(ctx, side, hw, -hh, 0, s, cx, cy + 2 * hh, 0.36);
  if (tint) {
    ctx.save();
    ctx.globalAlpha = tint.alpha;
    ctx.fillStyle = tint.color;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + hw, cy + hh);
    ctx.lineTo(cx + hw, cy + hh + s);
    ctx.lineTo(cx, cy + 2 * hh + s);
    ctx.lineTo(cx - hw, cy + hh + s);
    ctx.lineTo(cx - hw, cy + hh);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

const iconCache = new Map<string, string>();
export function blockIconURL(type: BlockType | 'layer', layer = 0): string {
  const key = `${type}:${layer}`;
  const hit = iconCache.get(key);
  if (hit) return hit;
  const { c, ctx } = canvas(96);
  ctx.imageSmoothingEnabled = false;
  if (type === 'layer') {
    const n = LAYER_STYLE[layer].tex;
    drawIsoCube(ctx, 48, 6, 42, { top: n, side: n });
  } else drawIsoCube(ctx, 48, 6, 42, type);
  const url = c.toDataURL();
  iconCache.set(key, url);
  return url;
}

/** 높이 지도를 아이소메트릭 그림 카드로 렌더링 (오답노트 카드용) */
export function isoThumbnail(
  heights: number[],
  size: number,
  opts?: { width?: number; height?: number; type?: BlockType; marks?: Record<string, 'missing' | 'extra'> },
): string {
  const W = opts?.width ?? 240;
  const H = opts?.height ?? 180;
  const { c, ctx } = canvas(W);
  c.height = H;
  ctx.imageSmoothingEnabled = false;
  const maxH = Math.max(1, ...heights);
  const s = Math.min(W / ((size * 2 + 0.5) * 0.866), H / (size + maxH + 1.2));
  const hw = s * 0.866;
  const hh = s * 0.5;
  // 화면에 맞도록 원점 계산: 셀 (x, z) 의 윗면 꼭짓점 = (ox + (x - z) * hw, oy + (x + z) * hh - level * s)
  const ox = W / 2;
  const totalH = (size * 2) * hh + maxH * s;
  const oy = (H - totalH) / 2 + maxH * s;
  // 바닥 격자
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const px0 = ox + (x - z) * hw;
      const py0 = oy + (x + z) * hh;
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px0 + hw, py0 + hh);
      ctx.lineTo(px0, py0 + 2 * hh);
      ctx.lineTo(px0 - hw, py0 + hh);
      ctx.closePath();
      ctx.fillStyle = (x + z) % 2 ? '#cfe8c0' : '#bfe0ad';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.15)';
      ctx.stroke();
    }
  // 뒤에서 앞으로 (x+z 작은 순), 아래에서 위로
  const order: [number, number][] = [];
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) order.push([x, z]);
  order.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  for (const [x, z] of order) {
    const h = heights[z * size + x];
    for (let l = 0; l < h; l++) {
      const mark = opts?.marks?.[`${x},${z},${l}`];
      drawIsoCube(
        ctx,
        ox + (x - z) * hw,
        oy + (x + z) * hh - (l + 1) * s,
        s,
        opts?.type ?? 'planks',
        mark === 'extra' ? { color: '#ff8a00', alpha: 0.55 } : undefined,
      );
    }
    // 부족한 블록은 파란 반투명으로
    for (let l = h; l < 8; l++) {
      const mark = opts?.marks?.[`${x},${z},${l}`];
      if (mark !== 'missing') continue;
      ctx.save();
      ctx.globalAlpha = 0.45;
      drawIsoCube(ctx, ox + (x - z) * hw, oy + (x + z) * hh - (l + 1) * s, s, { top: 'water', side: 'water' });
      ctx.restore();
    }
  }
  return c.toDataURL();
}
