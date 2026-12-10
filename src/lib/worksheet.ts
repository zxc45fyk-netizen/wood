import { generateHeights, uid } from './grid';
import { LAYER_STYLE } from './textures';

/* =========================================================
 * 쌓기나무 학습지: 문제 생성 + A4 페이지 그리기 (Canvas 2D)
 * 좌표: x(오른쪽 아래로), z(왼쪽 아래로 = 앞), y(위)
 * 등각 투영으로 윗면·앞면(+z)·오른쪽면(+x) 세 면이 보임
 * ========================================================= */

export type WsKind = 'count' | 'topColor' | 'topNumber' | 'choose';
export type WsLevel = 1 | 2 | 3;

export interface WsItem {
  id: string;
  kind: WsKind;
  size: number;
  heights: number[];
  /** choose: 보기 3개(높이 배열)와 정답 번호 */
  choices?: number[][];
  answerIdx?: number;
}

export interface WsPage {
  title: string;
  items: WsItem[];
  answer: boolean;
  pageNo: number;
  pageTotal: number;
}

export const KIND_INFO: Record<WsKind, { name: string; emoji: string; desc: string }> = {
  count: { name: '개수 세기', emoji: '🔢', desc: '쌓기나무가 모두 몇 개인지 쓰기' },
  topColor: { name: '위에서 본 모양 색칠', emoji: '🖍️', desc: '쌓기나무가 있는 칸에 색칠하기' },
  topNumber: { name: '칸에 숫자 쓰기', emoji: '✍️', desc: '각 칸에 몇 개씩 있는지 숫자 쓰기' },
  choose: { name: '알맞은 모양 고르기', emoji: '⭕', desc: '바닥 숫자대로 쌓은 모양 고르기' },
};

export const LEVEL_INFO: Record<WsLevel, { name: string; desc: string }> = {
  1: { name: '쉬움', desc: '2~3칸, 2층까지' },
  2: { name: '보통', desc: '3칸, 3층까지' },
  3: { name: '어려움', desc: '3~4칸, 숨은 블록' },
};

/* ---------------- 보이는지 판단 ---------------- */

function occupied(h: number[], size: number, x: number, y: number, z: number) {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const cz = Math.floor(z);
  if (cx < 0 || cz < 0 || cx >= size || cz >= size || cy < 0) return false;
  return cy < h[cz * size + cx];
}

function pointVisible(h: number[], size: number, maxH: number, px: number, py: number, pz: number) {
  const far = size + maxH + 2;
  for (let t = 0.02; t < far; t += 0.05) if (occupied(h, size, px + t, py + t, pz + t)) return false;
  return true;
}

/** 이 그림 방향에서 한 군데도 보이지 않는 쌓기나무 개수 */
export function isoHiddenCount(h: number[], size: number) {
  const maxH = Math.max(1, ...h);
  const S = [0.15, 0.5, 0.85];
  let hidden = 0;
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++)
      for (let y = 0; y < h[z * size + x]; y++) {
        let vis = false;
        outer: for (const u of S)
          for (const v of S) {
            if (
              pointVisible(h, size, maxH, x + u, y + 1, z + v) ||
              pointVisible(h, size, maxH, x + 1, y + u, z + v) ||
              pointVisible(h, size, maxH, x + u, y + v, z + 1)
            ) {
              vis = true;
              break outer;
            }
          }
        if (!vis) hidden++;
      }
  return hidden;
}

export const totalBlocks = (h: number[]) => h.reduce((a, b) => a + b, 0);

/* ---------------- 문제 만들기 ---------------- */

const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

function levelParams(level: WsLevel) {
  if (level === 1) return { size: rnd(2, 3), maxH: 2, minB: 3, maxB: 6 };
  if (level === 2) return { size: 3, maxH: 3, minB: 5, maxB: 9 };
  return { size: rnd(3, 4), maxH: rnd(3, 4), minB: 7, maxB: 12 };
}

const sameHeights = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/** 보기용 오답 모양: 한두 칸 높이를 바꿈 (모두 보이는 모양만) */
function makeDistractors(h: number[], size: number, maxH: number): number[][] {
  const out: number[][] = [];
  let guard = 0;
  while (out.length < 2 && guard++ < 400) {
    const d = [...h];
    const changes = guard > 200 ? 2 : 1;
    for (let c = 0; c < changes; c++) {
      const filled = d.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
      const i = Math.random() < 0.7 && filled.length ? filled[rnd(0, filled.length - 1)] : rnd(0, d.length - 1);
      const delta = d[i] >= maxH ? -1 : d[i] === 0 ? 1 : Math.random() < 0.5 ? -1 : 1;
      d[i] += delta;
    }
    if (totalBlocks(d) === 0) continue;
    if (sameHeights(d, h) || out.some((o) => sameHeights(o, d))) continue;
    if (isoHiddenCount(d, size) > 0) continue;
    out.push(d);
  }
  return out;
}

export function withChoices(item: WsItem): WsItem {
  if (item.kind !== 'choose') return { ...item, choices: undefined, answerIdx: undefined };
  const maxH = Math.max(2, ...item.heights);
  const ds = makeDistractors(item.heights, item.size, Math.min(4, maxH + 1));
  const answerIdx = rnd(0, ds.length);
  const choices = [...ds];
  choices.splice(answerIdx, 0, item.heights);
  return { ...item, choices, answerIdx };
}

export function generateItem(kind: WsKind, level: WsLevel): WsItem {
  for (let tries = 0; tries < 200; tries++) {
    const p = levelParams(level);
    const h = generateHeights(p.size, p.maxH, p.minB, p.maxB);
    if (h.filter((v) => v > 0).length < 2) continue;
    const hidden = isoHiddenCount(h, p.size);
    if (kind === 'count') {
      if (level === 3 && hidden < 1 && tries < 150) continue;
      if (level < 3 && hidden > 0) continue;
    } else if (hidden > 0) continue;
    const item: WsItem = { id: uid(), kind, size: p.size, heights: h };
    if (kind === 'choose') {
      const c = withChoices(item);
      if ((c.choices?.length ?? 0) < 3) continue;
      return c;
    }
    return item;
  }
  const h = [1, 1, 0, 1];
  return withChoices({ id: uid(), kind, size: 2, heights: h });
}

/** 기본 학습지: 쪽마다 [종류, 난이도] — 점점 어려워지는 순서 */
const AUTO_PLAN: [WsKind, WsLevel][] = [
  ['count', 1],
  ['count', 2],
  ['topColor', 1],
  ['topNumber', 1],
  ['count', 3],
  ['topColor', 2],
  ['topNumber', 2],
  ['choose', 1],
  ['choose', 2],
  ['count', 3],
];

export interface BasicOptions {
  pages: number;
  level: WsLevel | 'auto';
  kinds: WsKind[];
}

export const itemsPerPage = (kind: WsKind) => (kind === 'choose' ? 2 : 4);

export function generateBasic(opts: BasicOptions): WsItem[][] {
  const kinds = opts.kinds.length ? opts.kinds : (['count'] as WsKind[]);
  let plan = AUTO_PLAN.filter(([k]) => kinds.includes(k));
  if (!plan.length) plan = kinds.map((k) => [k, 2] as [WsKind, WsLevel]);
  const pages: WsItem[][] = [];
  for (let p = 0; p < opts.pages; p++) {
    const [kind, autoLevel] = plan[Math.floor((p * plan.length) / opts.pages) % plan.length];
    // 쪽 수가 계획보다 많으면 뒤쪽은 한 단계 어렵게
    const lvl: WsLevel = opts.level === 'auto' ? autoLevel : opts.level;
    const n = itemsPerPage(kind);
    pages.push(Array.from({ length: n }, () => generateItem(kind, lvl)));
  }
  return pages;
}

/** 나만의 학습지: 문제 목록을 쪽으로 나누기 (고르기 문제는 한 줄을 다 씀) */
export function paginate(items: WsItem[]): WsItem[][] {
  const rows: WsItem[][] = [];
  let half: WsItem | null = null;
  for (const it of items) {
    if (it.kind === 'choose') {
      if (half) {
        rows.push([half]);
        half = null;
      }
      rows.push([it]);
    } else if (half) {
      rows.push([half, it]);
      half = null;
    } else half = it;
  }
  if (half) rows.push([half]);
  const pages: WsItem[][] = [];
  for (let i = 0; i < rows.length; i += 2) pages.push(rows.slice(i, i + 2).flat());
  return pages;
}

/* ---------------- 그리기 ---------------- */

export const PAGE_W = 1240;
export const PAGE_H = 1754;
const FONT = 'Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif';
const font = (w: number, px: number) => `${w} ${px}px ${FONT}`;
const RED = '#e5322d';

export interface Palette {
  top: string;
  left: string;
  right: string;
  line: string;
}
export const COLOR_PALETTE: Palette = { top: '#fff3c4', left: '#f5c451', right: '#d99a2b', line: '#2b2116' };
export const MONO_PALETTE: Palette = { top: '#ffffff', left: '#dedede', right: '#b3b3b3', line: '#111111' };

const C30 = Math.cos(Math.PI / 6);

/** 등각 투영 쌓기나무 그림을 (bx,by,bw,bh) 상자 가운데에 그림 */
export function drawIso(
  ctx: CanvasRenderingContext2D,
  h: number[],
  size: number,
  box: { x: number; y: number; w: number; h: number },
  opts: { palette: Palette; front?: boolean; maxL?: number; floor?: boolean },
) {
  const maxH = Math.max(2, ...h);
  const pad = opts.front ? 0.9 : 0.3;
  const L = Math.min(box.w / (2 * C30 * size + pad), box.h / (size + maxH + pad), opts.maxL ?? 90);
  const c = L * C30;
  const s = L * 0.5;
  // 투영 범위: X ∈ [-size c, size c], Y ∈ [-maxH L, size L]
  const ox = box.x + box.w / 2;
  const oy = box.y + (box.h - (size + maxH) * L) / 2 + maxH * L - (opts.front ? L * 0.25 : 0);
  const P = (x: number, y: number, z: number): [number, number] => [ox + (x - z) * c, oy + (x + z) * s - y * L];
  const poly = (pts: [number, number][], fill: string | null, stroke: string, lw: number) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = 'round';
  // 바닥 격자 (연하게)
  if (opts.floor !== false) {
    for (let z = 0; z < size; z++)
      for (let x = 0; x < size; x++) poly([P(x, 0, z), P(x + 1, 0, z), P(x + 1, 0, z + 1), P(x, 0, z + 1)], '#f4f4f4', '#c9c9c9', Math.max(1, L * 0.02));
  }
  const cubes: [number, number, number][] = [];
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) for (let y = 0; y < h[z * size + x]; y++) cubes.push([x, y, z]);
  cubes.sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
  const lw = Math.max(1.5, L * 0.045);
  for (const [x, y, z] of cubes) {
    poly([P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)], opts.palette.top, opts.palette.line, lw);
    poly([P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)], opts.palette.left, opts.palette.line, lw);
    poly([P(x + 1, y, z), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x + 1, y + 1, z)], opts.palette.right, opts.palette.line, lw);
  }
  if (opts.front) {
    // '앞' 표시: 앞면(+z) 바닥 모서리 가운데에서 바깥쪽으로 화살표
    const [mx, my] = P(size / 2, 0, size);
    const dx = -0.5;
    const dy = C30;
    const ax = mx + dx * L * 0.75;
    const ay = my + dy * L * 0.75;
    ctx.strokeStyle = '#555';
    ctx.fillStyle = '#555';
    ctx.lineWidth = Math.max(2, L * 0.05);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(mx + dx * L * 0.18, my + dy * L * 0.18);
    ctx.stroke();
    const hx = mx + dx * L * 0.12;
    const hy = my + dy * L * 0.12;
    const k = L * 0.13;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + dx * k * 1.6 - dy * k * 0.8, hy + dy * k * 1.6 + dx * k * 0.8);
    ctx.lineTo(hx + dx * k * 1.6 + dy * k * 0.8, hy + dy * k * 1.6 - dx * k * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.font = font(800, Math.max(22, L * 0.4));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('앞', ax + dx * L * 0.25, ay + dy * L * 0.25);
  }
  ctx.restore();
}

/** 위에서 본 모양 격자 (아래쪽이 '앞') */
export function drawGrid(
  ctx: CanvasRenderingContext2D,
  size: number,
  box: { x: number; y: number; w: number; h: number },
  opts: { fills?: boolean[]; numbers?: (number | null)[]; numberColor?: string; maxCell?: number; fillColor?: string },
) {
  const labelH = 34;
  const cell = Math.min((box.w - 4) / size, (box.h - labelH) / size, opts.maxCell ?? 90);
  const gw = cell * size;
  const gx = box.x + (box.w - gw) / 2;
  const gy = box.y + (box.h - labelH - gw) / 2;
  ctx.save();
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const i = z * size + x;
      const px = gx + x * cell;
      const py = gy + z * cell;
      ctx.fillStyle = opts.fills?.[i] ? (opts.fillColor ?? '#ffb3ae') : '#ffffff';
      ctx.fillRect(px, py, cell, cell);
      const n = opts.numbers?.[i];
      if (n !== null && n !== undefined) {
        ctx.fillStyle = opts.numberColor ?? '#1d4ed8';
        ctx.font = font(800, cell * 0.55);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(n), px + cell / 2, py + cell / 2 + cell * 0.03);
      }
    }
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 2;
  for (let k = 0; k <= size; k++) {
    ctx.beginPath();
    ctx.moveTo(gx + k * cell, gy);
    ctx.lineTo(gx + k * cell, gy + gw);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, gy + k * cell);
    ctx.lineTo(gx + gw, gy + k * cell);
    ctx.stroke();
  }
  ctx.lineWidth = 3.5;
  ctx.strokeRect(gx, gy, gw, gw);
  ctx.fillStyle = '#555';
  ctx.font = font(800, 22);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲ 앞', gx + gw / 2, gy + gw + labelH / 2 + 2);
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circledNumber(ctx: CanvasRenderingContext2D, n: number, cx: number, cy: number, r: number, fill = '#3c9a2a') {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = font(900, r * 1.2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), cx, cy + r * 0.06);
  ctx.restore();
}

/** 줄바꿈 글쓰기 */
function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = w;
      yy += lineH;
    } else line = t;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lineH;
}

function instruction(item: WsItem) {
  switch (item.kind) {
    case 'count':
      return '쌓기나무는 모두 몇 개일까요?';
    case 'topColor':
      return '위에서 본 모양대로 쌓기나무가 있는 칸에 색칠해 보세요.';
    case 'topNumber':
      return '칸마다 쌓기나무가 몇 개인지 숫자를 써 보세요.';
    case 'choose':
      return '바닥에 쓴 숫자만큼 쌓은 모양을 찾아 ○표 해 보세요.';
  }
}

function drawItem(
  ctx: CanvasRenderingContext2D,
  item: WsItem,
  num: number,
  box: { x: number; y: number; w: number; h: number },
  answer: boolean,
  palette: Palette,
) {
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#b9b1a0';
  ctx.lineWidth = 3;
  ctx.stroke();

  const pad = 26;
  circledNumber(ctx, num, box.x + pad + 22, box.y + pad + 22, 24);
  ctx.fillStyle = '#222';
  ctx.font = font(800, 26);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let ty = wrapText(ctx, instruction(item), box.x + pad + 60, box.y + pad + 22, box.w - pad * 2 - 64, 36);
  const hidden = item.kind === 'count' ? isoHiddenCount(item.heights, item.size) : 0;
  if (hidden > 0) {
    ctx.fillStyle = '#8a6d00';
    ctx.font = font(700, 21);
    ctx.fillText('※ 뒤에 숨어서 안 보이는 쌓기나무도 있어요.', box.x + pad + 60, ty - 6);
    ty += 22;
  }
  const top = Math.max(ty, box.y + pad + 60) + 4;
  const inner = { x: box.x + pad, y: top, w: box.w - pad * 2, h: box.y + box.h - pad - top };
  const total = totalBlocks(item.heights);

  if (item.kind === 'count') {
    const ansH = 80;
    drawIso(ctx, item.heights, item.size, { x: inner.x, y: inner.y, w: inner.w, h: inner.h - ansH }, { palette, maxL: 88 });
    ctx.fillStyle = '#222';
    ctx.font = font(800, 36);
    ctx.textBaseline = 'middle';
    const cy = inner.y + inner.h - ansH / 2;
    const bx = inner.x + inner.w / 2 - 24;
    ctx.textAlign = 'center';
    ctx.fillText('(', bx - 80, cy);
    ctx.fillText(')', bx + 80, cy);
    ctx.textAlign = 'left';
    ctx.fillText('개', bx + 100, cy);
    if (answer) {
      ctx.fillStyle = RED;
      ctx.font = font(900, 46);
      ctx.textAlign = 'center';
      ctx.fillText(String(total), bx, cy + 2);
    }
  } else if (item.kind === 'topColor' || item.kind === 'topNumber') {
    const isoH = inner.h * 0.6;
    drawIso(ctx, item.heights, item.size, { x: inner.x, y: inner.y, w: inner.w, h: isoH }, { palette, front: true, maxL: 80 });
    const g = { x: inner.x, y: inner.y + isoH + 8, w: inner.w, h: inner.h - isoH - 8 };
    if (item.kind === 'topColor') {
      drawGrid(ctx, item.size, g, { fills: answer ? item.heights.map((v) => v > 0) : undefined, maxCell: 58 });
    } else {
      drawGrid(ctx, item.size, g, {
        numbers: answer ? item.heights.map((v) => (v > 0 ? v : null)) : undefined,
        numberColor: RED,
        maxCell: 58,
      });
    }
  } else if (item.kind === 'choose' && item.choices) {
    const gridH = Math.min(230, inner.h * 0.36);
    drawGrid(ctx, item.size, { x: inner.x, y: inner.y, w: inner.w, h: gridH }, {
      numbers: item.heights.map((v) => (v > 0 ? v : null)),
      maxCell: 60,
      fills: item.heights.map((v) => v > 0),
      fillColor: '#fff6cf',
    });
    const cy0 = inner.y + gridH + 12;
    const cw = inner.w / item.choices.length;
    item.choices.forEach((ch, k) => {
      const cb = { x: inner.x + k * cw + 8, y: cy0, w: cw - 16, h: inner.y + inner.h - cy0 };
      roundRect(ctx, cb.x, cb.y, cb.w, cb.h, 16);
      ctx.strokeStyle = '#d9d2c3';
      ctx.lineWidth = 2;
      ctx.stroke();
      circledNumber(ctx, k + 1, cb.x + 28, cb.y + 28, 20, '#7a6a52');
      drawIso(ctx, ch, item.size, { x: cb.x + 10, y: cb.y + 40, w: cb.w - 20, h: cb.h - 46 }, { palette, front: true, maxL: 80 });
      if (answer && k === item.answerIdx) {
        ctx.strokeStyle = RED;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(cb.x + cb.w / 2, cb.y + cb.h / 2, cb.w / 2 - 4, cb.h / 2 - 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }
  ctx.restore();
}

/** A4 한 쪽 그리기 (1240×1754, 150dpi) */
export function renderPage(ctx: CanvasRenderingContext2D, page: WsPage, palette: Palette, startNum = 1) {
  const W = PAGE_W;
  const H = PAGE_H;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  const M = 70;

  // 머리말
  ctx.fillStyle = '#3c9a2a';
  roundRect(ctx, M, M - 10, 22, 70, 6);
  ctx.fill();
  ctx.fillStyle = '#1f2a1a';
  ctx.font = font(900, 50);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(page.title, M + 40, M + 25);
  // 블록 장식
  const deco = 26;
  const dx = M + 50 + ctx.measureText(page.title).width;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = LAYER_STYLE[i].color;
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2.5;
    ctx.fillRect(dx + i * (deco + 6), M + 12, deco, deco);
    ctx.strokeRect(dx + i * (deco + 6), M + 12, deco, deco);
  }
  if (page.answer) {
    ctx.save();
    ctx.translate(W - M - 110, M + 26);
    ctx.rotate(-0.12);
    ctx.strokeStyle = RED;
    ctx.lineWidth = 6;
    roundRect(ctx, -95, -38, 190, 76, 14);
    ctx.stroke();
    ctx.fillStyle = RED;
    ctx.font = font(900, 44);
    ctx.textAlign = 'center';
    ctx.fillText('정 답', 0, 3);
    ctx.restore();
  } else {
    ctx.fillStyle = '#333';
    ctx.font = font(700, 28);
    ctx.textAlign = 'right';
    ctx.fillText('이름 : ____________', W - M, M + 8);
    ctx.fillText('날짜 :      월      일', W - M, M + 50);
  }
  ctx.strokeStyle = '#3c9a2a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(M, M + 100);
  ctx.lineTo(W - M, M + 100);
  ctx.stroke();

  // 문제 배치: 고르기 문제는 한 줄 전체, 나머지는 반 줄
  const top = M + 130;
  const bottom = H - M - 50;
  const gap = 30;
  const rows: WsItem[][] = [];
  let half: WsItem[] = [];
  for (const it of page.items) {
    if (it.kind === 'choose') {
      if (half.length) rows.push(half), (half = []);
      rows.push([it]);
    } else {
      half.push(it);
      if (half.length === 2) rows.push(half), (half = []);
    }
  }
  if (half.length) rows.push(half);
  const nRows = Math.max(2, rows.length);
  const rowH = (bottom - top - gap * (nRows - 1)) / nRows;
  let n = startNum;
  rows.forEach((row, r) => {
    const y = top + r * (rowH + gap);
    if (row.length === 1 && row[0].kind === 'choose') {
      drawItem(ctx, row[0], n++, { x: M, y, w: W - M * 2, h: rowH }, page.answer, palette);
    } else {
      const w = (W - M * 2 - gap) / 2;
      row.forEach((it, k) => drawItem(ctx, it, n++, { x: M + k * (w + gap), y, w, h: rowH }, page.answer, palette));
    }
  });

  // 꼬리말
  ctx.fillStyle = '#888';
  ctx.font = font(700, 22);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`- ${page.pageNo} / ${page.pageTotal} -`, W / 2, H - M + 10);
  ctx.textAlign = 'right';
  ctx.fillText('복셀 빌더즈 쌓기나무', W - M, H - M + 10);
  ctx.restore();
}

/** 문제 쪽 + (선택) 정답 쪽 목록 */
export function buildPages(title: string, pages: WsItem[][], withAnswers: boolean): { page: WsPage; startNum: number }[] {
  const total = pages.length * (withAnswers ? 2 : 1);
  const out: { page: WsPage; startNum: number }[] = [];
  let num = 1;
  const starts: number[] = [];
  pages.forEach((items, i) => {
    starts.push(num);
    out.push({ page: { title, items, answer: false, pageNo: i + 1, pageTotal: total }, startNum: num });
    num += items.length;
  });
  if (withAnswers)
    pages.forEach((items, i) =>
      out.push({ page: { title: `${title} 정답`, items, answer: true, pageNo: pages.length + i + 1, pageTotal: total }, startNum: starts[i] }),
    );
  return out;
}

export function pageCanvas(page: WsPage, palette: Palette, startNum: number, scale = 1) {
  const c = document.createElement('canvas');
  c.width = Math.round(PAGE_W * scale);
  c.height = Math.round(PAGE_H * scale);
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  renderPage(ctx, page, palette, startNum);
  return c;
}

/** PDF 파일로 내려받기 */
export async function downloadPdf(fileName: string, list: { page: WsPage; startNum: number }[], palette: Palette) {
  if (document.fonts?.ready) await document.fonts.ready;
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  list.forEach(({ page, startNum }, i) => {
    if (i > 0) pdf.addPage();
    const c = pageCanvas(page, palette, startNum);
    pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });
  const blob = pdf.output('blob');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
