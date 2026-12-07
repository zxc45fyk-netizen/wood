import type { BlockType } from '../types';

export interface Voxel {
  p: [number, number, number];
  t: BlockType;
  /** 풍차 날개처럼 따로 회전하는 부품 */
  part?: 'blade' | 'light';
}

export interface BuildingDef {
  id: string;
  name: string;
  emoji: string;
  stars: number;
  /** 마을 위의 위치 (그리드 좌표) */
  at: [number, number];
  build: () => Voxel[];
  /** 회전 부품의 회전축 중심 (로컬 좌표) */
  pivot?: [number, number, number];
}

function box(
  out: Voxel[],
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  t: BlockType,
  hollow = false,
) {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++) {
        if (hollow && x > x0 && x < x1 && z > z0 && z < z1) continue;
        out.push({ p: [x, y, z], t });
      }
}

function remove(out: Voxel[], pred: (p: [number, number, number]) => boolean) {
  for (let i = out.length - 1; i >= 0; i--) if (pred(out[i].p)) out.splice(i, 1);
}

export const BUILDINGS: BuildingDef[] = [
  {
    id: 'garden',
    name: '꽃밭',
    emoji: '🌷',
    stars: 2,
    at: [-10, 4],
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 2, 0, 2, 'leaves');
      [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]].forEach(([x, z], i) =>
        v.push({ p: [x, 1, z], t: i % 2 ? 'gold' : 'brick' }),
      );
      // 작은 나무
      v.push({ p: [4, 0, 1], t: 'log' }, { p: [4, 1, 1], t: 'log' }, { p: [4, 2, 1], t: 'log' });
      box(v, 3, 3, 0, 5, 3, 2, 'leaves');
      v.push({ p: [4, 4, 1], t: 'leaves' });
      return v;
    },
  },
  {
    id: 'hut',
    name: '오두막',
    emoji: '🛖',
    stars: 5,
    at: [5, 4],
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 3, 2, 3, 'planks', true);
      [[0, 0], [3, 0], [0, 3], [3, 3]].forEach(([x, z]) => {
        remove(v, (p) => p[0] === x && p[2] === z);
        box(v, x, 0, z, x, 2, z, 'log');
      });
      remove(v, (p) => p[2] === 3 && p[0] === 1 && p[1] < 2); // 문
      remove(v, (p) => p[0] === 0 && p[2] === 1 && p[1] === 1); // 창문 자리
      v.push({ p: [0, 1, 1], t: 'glass' });
      box(v, -1, 3, -1, 4, 3, 4, 'brick');
      box(v, 0, 4, 0, 3, 4, 3, 'brick');
      box(v, 1, 5, 1, 2, 5, 2, 'brick');
      return v;
    },
  },
  {
    id: 'well',
    name: '우물',
    emoji: '🪣',
    stars: 10,
    at: [6, -1],
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 2, 1, 2, 'stone', true);
      v.push({ p: [1, 0, 1], t: 'water' });
      box(v, 0, 2, 0, 0, 3, 0, 'log');
      box(v, 2, 2, 2, 2, 3, 2, 'log');
      box(v, 0, 2, 2, 0, 3, 2, 'log');
      box(v, 2, 2, 0, 2, 3, 0, 'log');
      box(v, 0, 4, 0, 2, 4, 2, 'planks');
      v.push({ p: [1, 5, 1], t: 'planks' });
      return v;
    },
  },
  {
    id: 'windmill',
    name: '풍차',
    emoji: '🌬️',
    stars: 16,
    at: [-9, -2],
    pivot: [1, 5, 2.6],
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 2, 1, 2, 'stone');
      box(v, 0, 2, 0, 2, 5, 2, 'planks', true);
      box(v, 1, 2, 1, 1, 5, 1, 'wool');
      v.push({ p: [1, 3, 2], t: 'glass' });
      box(v, 0, 6, 0, 2, 6, 2, 'brick');
      v.push({ p: [1, 7, 1], t: 'brick' });
      // 날개 (중심 1,5,3)
      v.push({ p: [1, 5, 3], t: 'log', part: 'blade' });
      for (let k = 1; k <= 3; k++) {
        v.push({ p: [1, 5 + k, 3], t: 'wool', part: 'blade' });
        v.push({ p: [1, 5 - k, 3], t: 'wool', part: 'blade' });
        v.push({ p: [1 + k, 5, 3], t: 'wool', part: 'blade' });
        v.push({ p: [1 - k, 5, 3], t: 'wool', part: 'blade' });
      }
      return v;
    },
  },
  {
    id: 'lighthouse',
    name: '등대',
    emoji: '🗼',
    stars: 24,
    at: [-10, -9],
    build: () => {
      const v: Voxel[] = [];
      box(v, -1, 0, -1, 3, 0, 3, 'stone');
      for (let y = 1; y <= 8; y++) box(v, 0, y, 0, 2, y, 2, Math.floor((y - 1) / 2) % 2 ? 'wool' : 'brick', true);
      box(v, -1, 9, -1, 3, 9, 3, 'stone');
      box(v, 0, 10, 0, 2, 10, 2, 'glass', true);
      v.push({ p: [1, 10, 1], t: 'gold', part: 'light' });
      box(v, 0, 11, 0, 2, 11, 2, 'brick');
      v.push({ p: [1, 12, 1], t: 'gold' });
      return v;
    },
  },
  {
    id: 'wall',
    name: '성벽',
    emoji: '🧱',
    stars: 32,
    at: [-6, 9],
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 8, 2, 0, 'stone');
      for (let x = 0; x <= 8; x += 2) v.push({ p: [x, 3, 0], t: 'stone' });
      remove(v, (p) => p[0] === 4 && p[1] < 2);
      box(v, 0, 0, -1, 1, 4, 0, 'stone');
      box(v, 7, 0, -1, 8, 4, 0, 'stone');
      v.push({ p: [0, 5, -1], t: 'stone' }, { p: [8, 5, -1], t: 'stone' });
      return v;
    },
  },
  {
    id: 'tower',
    name: '전망대',
    emoji: '🔭',
    stars: 42,
    at: [5, -9],
    build: () => {
      const v: Voxel[] = [];
      [[0, 0], [3, 0], [0, 3], [3, 3]].forEach(([x, z]) => box(v, x, 0, z, x, 6, z, 'log'));
      box(v, 0, 3, 0, 3, 3, 3, 'planks');
      remove(v, (p) => p[1] === 3 && p[0] > 0 && p[0] < 3 && p[2] > 0 && p[2] < 3);
      box(v, -1, 7, -1, 4, 7, 4, 'planks');
      box(v, -1, 8, -1, 4, 8, 4, 'glass', true);
      box(v, -1, 9, -1, 4, 9, 4, 'brick');
      box(v, 0, 10, 0, 3, 10, 3, 'brick');
      box(v, 1, 11, 1, 2, 11, 2, 'gold');
      return v;
    },
  },
  {
    id: 'castle',
    name: '마스터의 성',
    emoji: '🏰',
    stars: 55,
    at: [-3, -9],
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 5, 3, 5, 'stone', true);
      remove(v, (p) => p[2] === 5 && (p[0] === 2 || p[0] === 3) && p[1] < 2);
      for (let x = 0; x <= 5; x += 1) if (x % 2 === 0) v.push({ p: [x, 4, 0], t: 'stone' }, { p: [x, 4, 5], t: 'stone' });
      [[0, 0], [5, 0], [0, 5], [5, 5]].forEach(([x, z]) => {
        box(v, x, 4, z, x, 6, z, 'stone');
        v.push({ p: [x, 7, z], t: 'gold' });
      });
      box(v, 2, 4, 2, 3, 7, 3, 'brick');
      box(v, 2, 8, 2, 3, 8, 3, 'gold');
      v.push({ p: [2, 2, 5], t: 'glass' });
      return v;
    },
  },
];

export const TITLES = [
  { name: '견습 빌더', stars: 0, emoji: '🪓' },
  { name: '마을 건축가', stars: 16, emoji: '🏗️' },
  { name: '마스터 크래프터', stars: 42, emoji: '👑' },
];

export function titleFor(stars: number) {
  let t = TITLES[0];
  for (const x of TITLES) if (stars >= x.stars) t = x;
  return t;
}

export function nextBuilding(stars: number) {
  return BUILDINGS.find((b) => b.stars > stars) ?? null;
}
