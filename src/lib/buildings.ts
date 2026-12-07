import type { BlockType } from '../types';

export interface Voxel {
  p: [number, number, number];
  t: BlockType;
  /** 풍차 날개처럼 따로 회전하는 부품 / 반짝이는 불빛 */
  part?: 'blade' | 'light';
}

export interface BuildingDef {
  id: string;
  name: string;
  emoji: string;
  stars: number;
  build: () => Voxel[];
  /** 회전 부품의 회전축 중심 (로컬 좌표) */
  pivot?: [number, number, number];
  /** 둥실둥실 떠다니는 장식 (열기구) */
  bob?: boolean;
}

type V3 = [number, number, number];

function box(out: Voxel[], x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: BlockType, hollow = false) {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++) {
        if (hollow && x > x0 && x < x1 && z > z0 && z < z1) continue;
        out.push({ p: [x, y, z], t });
      }
}

function remove(out: Voxel[], pred: (p: V3) => boolean) {
  for (let i = out.length - 1; i >= 0; i--) if (pred(out[i].p)) out.splice(i, 1);
}

/** 같은 자리에 이미 블록이 있으면 바꿔 끼우기 */
function put(out: Voxel[], x: number, y: number, z: number, t: BlockType, part?: Voxel['part']) {
  remove(out, (p) => p[0] === x && p[1] === y && p[2] === z);
  out.push({ p: [x, y, z], t, part });
}

/** 계단식 지붕 */
function roof(out: Voxel[], x0: number, z0: number, x1: number, z1: number, y: number, t: BlockType) {
  let k = 0;
  while (x0 + k <= x1 - k && z0 + k <= z1 - k) {
    box(out, x0 + k, y + k, z0 + k, x1 - k, y + k, z1 - k, t);
    k++;
  }
}

export const BUILDINGS: BuildingDef[] = [
  {
    id: 'garden',
    name: '꽃밭',
    emoji: '🌷',
    stars: 3,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 2, 0, 2, 'leaves');
      [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]].forEach(([x, z], i) => v.push({ p: [x, 1, z], t: i % 2 ? 'gold' : 'brick' }));
      box(v, 4, 0, 1, 4, 2, 1, 'log');
      box(v, 3, 3, 0, 5, 3, 2, 'leaves');
      v.push({ p: [4, 4, 1], t: 'leaves' });
      return v;
    },
  },
  {
    id: 'farm',
    name: '텃밭',
    emoji: '🥕',
    stars: 6,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 6, 0, 4, 'log', true);
      for (let x = 1; x <= 5; x++)
        for (let z = 1; z <= 3; z++) {
          v.push({ p: [x, 0, z], t: z === 2 ? 'water' : 'sand' });
          if (z !== 2 && x % 2) v.push({ p: [x, 1, z], t: (x + z) % 4 === 0 ? 'gold' : 'leaves' });
        }
      return v;
    },
  },
  {
    id: 'mailbox',
    name: '우편함',
    emoji: '📮',
    stars: 9,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 0, 1, 0, 'log');
      box(v, 0, 2, 0, 1, 2, 0, 'brick');
      v.push({ p: [1, 3, 0], t: 'gold' });
      // 작은 화분
      v.push({ p: [2, 0, 1], t: 'brick' }, { p: [2, 1, 1], t: 'leaves' });
      return v;
    },
  },
  {
    id: 'hut',
    name: '오두막',
    emoji: '🛖',
    stars: 12,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 3, 2, 3, 'planks', true);
      [[0, 0], [3, 0], [0, 3], [3, 3]].forEach(([x, z]) => {
        remove(v, (p) => p[0] === x && p[2] === z);
        box(v, x, 0, z, x, 2, z, 'log');
      });
      remove(v, (p) => p[2] === 3 && p[0] === 1 && p[1] < 2);
      put(v, 0, 1, 1, 'glass');
      box(v, -1, 3, -1, 4, 3, 4, 'brick');
      box(v, 0, 4, 0, 3, 4, 3, 'brick');
      box(v, 1, 5, 1, 2, 5, 2, 'brick');
      return v;
    },
  },
  {
    id: 'campfire',
    name: '캠프파이어',
    emoji: '🔥',
    stars: 15,
    build: () => {
      const v: Voxel[] = [];
      box(v, 1, 0, 1, 3, 0, 3, 'stone', true);
      v.push({ p: [2, 0, 2], t: 'log' }, { p: [2, 1, 2], t: 'gold', part: 'light' });
      box(v, 0, 0, 0, 0, 0, 4, 'log');
      box(v, 4, 0, 0, 4, 0, 4, 'log');
      return v;
    },
  },
  {
    id: 'well',
    name: '우물',
    emoji: '🪣',
    stars: 19,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 2, 1, 2, 'stone', true);
      v.push({ p: [1, 0, 1], t: 'water' });
      [[0, 0], [2, 2], [0, 2], [2, 0]].forEach(([x, z]) => box(v, x, 2, z, x, 3, z, 'log'));
      box(v, 0, 4, 0, 2, 4, 2, 'planks');
      v.push({ p: [1, 5, 1], t: 'planks' });
      return v;
    },
  },
  {
    id: 'bench',
    name: '공원 벤치',
    emoji: '🪑',
    stars: 23,
    build: () => {
      const v: Voxel[] = [];
      v.push({ p: [0, 0, 0], t: 'log' }, { p: [3, 0, 0], t: 'log' });
      box(v, 0, 1, 0, 3, 1, 0, 'planks');
      box(v, 0, 2, -1, 3, 2, -1, 'planks');
      box(v, 0, 1, -1, 0, 1, -1, 'log');
      box(v, 3, 1, -1, 3, 1, -1, 'log');
      // 가로등 하나
      box(v, 5, 0, -1, 5, 3, -1, 'stone');
      v.push({ p: [5, 4, -1], t: 'gold', part: 'light' });
      return v;
    },
  },
  {
    id: 'pond',
    name: '오리 연못',
    emoji: '🦆',
    stars: 27,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 5, 0, 4, 'stone', true);
      box(v, 1, 0, 1, 4, 0, 3, 'water');
      // 오리
      v.push({ p: [2, 1, 2], t: 'wool' }, { p: [3, 1, 2], t: 'wool' }, { p: [3, 2, 2], t: 'wool' }, { p: [4, 2, 2], t: 'gold' });
      v.push({ p: [0, 1, 0], t: 'leaves' }, { p: [5, 1, 4], t: 'leaves' });
      return v;
    },
  },
  {
    id: 'lamps',
    name: '반짝 가로등',
    emoji: '🏮',
    stars: 31,
    build: () => {
      const v: Voxel[] = [];
      for (const x of [0, 4]) {
        box(v, x, 0, 0, x, 3, 0, 'stone');
        v.push({ p: [x, 4, 0], t: 'gold', part: 'light' });
        v.push({ p: [x, 5, 0], t: 'stone' });
      }
      box(v, 1, 0, 0, 3, 0, 0, 'brick');
      return v;
    },
  },
  {
    id: 'tent',
    name: '캠핑 텐트',
    emoji: '⛺',
    stars: 36,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 4, 0, 3, 'wool');
      box(v, 1, 1, 0, 3, 1, 3, 'wool');
      box(v, 2, 2, 0, 2, 2, 3, 'brick');
      remove(v, (p) => p[0] === 2 && p[2] === 3 && p[1] < 2);
      v.push({ p: [2, 3, 3], t: 'log' }, { p: [2, 4, 3], t: 'brick' });
      return v;
    },
  },
  {
    id: 'windmill',
    name: '풍차',
    emoji: '🌬️',
    stars: 41,
    pivot: [1, 5, 3],
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 2, 1, 2, 'stone');
      box(v, 0, 2, 0, 2, 5, 2, 'planks', true);
      box(v, 1, 2, 1, 1, 5, 1, 'wool');
      put(v, 1, 3, 2, 'glass');
      box(v, 0, 6, 0, 2, 6, 2, 'brick');
      v.push({ p: [1, 7, 1], t: 'brick' });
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
    id: 'arch',
    name: '꽃 아치',
    emoji: '🌸',
    stars: 46,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 0, 3, 0, 'leaves');
      box(v, 4, 0, 0, 4, 3, 0, 'leaves');
      box(v, 0, 4, 0, 4, 4, 0, 'leaves');
      box(v, 1, 5, 0, 3, 5, 0, 'leaves');
      [[0, 2], [4, 1], [2, 5], [1, 4], [3, 4], [0, 4], [4, 3]].forEach(([x, y], i) => put(v, x, y, 0, i % 2 ? 'gold' : 'brick'));
      return v;
    },
  },
  {
    id: 'sheep',
    name: '양 목장',
    emoji: '🐑',
    stars: 51,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 6, 0, 5, 'log', true);
      remove(v, (p) => p[0] === 3 && p[2] === 5);
      const sheep = (x: number, z: number) => {
        v.push({ p: [x, 0, z], t: 'log' }, { p: [x + 1, 0, z], t: 'log' });
        v.push({ p: [x, 1, z], t: 'wool' }, { p: [x + 1, 1, z], t: 'wool' }, { p: [x + 2, 1, z], t: 'stone' });
      };
      sheep(1, 1);
      sheep(2, 3);
      v.push({ p: [5, 0, 1], t: 'leaves' });
      return v;
    },
  },
  {
    id: 'bakery',
    name: '빵집',
    emoji: '🍞',
    stars: 57,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 4, 2, 4, 'brick', true);
      remove(v, (p) => p[2] === 4 && p[0] === 2 && p[1] < 2);
      put(v, 1, 1, 4, 'glass');
      put(v, 3, 1, 4, 'glass');
      put(v, 0, 1, 2, 'glass');
      put(v, 4, 1, 2, 'glass');
      roof(v, -1, -1, 5, 5, 3, 'planks');
      v.push({ p: [2, 3, 5], t: 'gold' });
      box(v, 3, 3, 1, 3, 6, 1, 'stone');
      return v;
    },
  },
  {
    id: 'lighthouse',
    name: '등대',
    emoji: '🗼',
    stars: 63,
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
    id: 'clock',
    name: '시계탑',
    emoji: '🕰️',
    stars: 69,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 2, 7, 2, 'stone', true);
      remove(v, (p) => p[2] === 2 && p[0] === 1 && p[1] < 2);
      put(v, 1, 6, 2, 'gold');
      put(v, 1, 6, 0, 'gold');
      put(v, 2, 6, 1, 'gold');
      put(v, 0, 6, 1, 'gold');
      roof(v, -1, -1, 3, 3, 8, 'brick');
      v.push({ p: [1, 11, 1], t: 'gold' });
      return v;
    },
  },
  {
    id: 'wall',
    name: '성벽',
    emoji: '🧱',
    stars: 75,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 1, 8, 2, 1, 'stone');
      for (let x = 0; x <= 8; x += 2) v.push({ p: [x, 3, 1], t: 'stone' });
      remove(v, (p) => p[0] === 4 && p[1] < 2);
      box(v, 0, 0, 0, 1, 4, 1, 'stone');
      box(v, 7, 0, 0, 8, 4, 1, 'stone');
      v.push({ p: [0, 5, 0], t: 'stone' }, { p: [8, 5, 0], t: 'stone' });
      return v;
    },
  },
  {
    id: 'fountain',
    name: '분수',
    emoji: '⛲',
    stars: 82,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 4, 1, 4, 'stone', true);
      box(v, 1, 0, 1, 3, 0, 3, 'water');
      box(v, 1, 1, 1, 3, 1, 3, 'water');
      box(v, 2, 1, 2, 2, 3, 2, 'stone');
      v.push({ p: [2, 4, 2], t: 'water' }, { p: [1, 3, 2], t: 'water' }, { p: [3, 3, 2], t: 'water' }, { p: [2, 3, 1], t: 'water' }, { p: [2, 3, 3], t: 'water' });
      return v;
    },
  },
  {
    id: 'playground',
    name: '놀이터',
    emoji: '🛝',
    stars: 89,
    build: () => {
      const v: Voxel[] = [];
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([x, z]) => box(v, x, 0, z, x, 2, z, 'log'));
      box(v, 0, 3, 0, 1, 3, 1, 'planks');
      for (let k = 0; k < 3; k++) v.push({ p: [2 + k, 2 - k, 0], t: 'gold' }, { p: [2 + k, 2 - k, 1], t: 'gold' });
      // 그네
      box(v, 0, 0, 3, 0, 3, 3, 'log');
      box(v, 4, 0, 3, 4, 3, 3, 'log');
      box(v, 0, 4, 3, 4, 4, 3, 'log');
      v.push({ p: [2, 1, 3], t: 'brick' });
      return v;
    },
  },
  {
    id: 'library',
    name: '도서관',
    emoji: '📚',
    stars: 96,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 6, 3, 4, 'planks', true);
      [[0, 0], [6, 0], [0, 4], [6, 4], [2, 4], [4, 4]].forEach(([x, z]) => {
        remove(v, (p) => p[0] === x && p[2] === z);
        box(v, x, 0, z, x, 3, z, 'log');
      });
      remove(v, (p) => p[2] === 4 && p[0] === 3 && p[1] < 2);
      [1, 5].forEach((x) => {
        put(v, x, 1, 4, 'glass');
        put(v, x, 2, 4, 'glass');
      });
      roof(v, -1, -1, 7, 5, 4, 'brick');
      box(v, 2, 4, 5, 4, 4, 5, 'wool');
      return v;
    },
  },
  {
    id: 'tower',
    name: '전망대',
    emoji: '🔭',
    stars: 104,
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
    id: 'pyramid',
    name: '피라미드',
    emoji: '🔺',
    stars: 112,
    build: () => {
      const v: Voxel[] = [];
      roof(v, 0, 0, 6, 6, 0, 'sand');
      v.push({ p: [3, 4, 3], t: 'gold' });
      remove(v, (p) => p[0] === 3 && p[2] === 6 && p[1] === 0);
      return v;
    },
  },
  {
    id: 'train',
    name: '꼬마 기차',
    emoji: '🚂',
    stars: 120,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 10, 0, 0, 'stone');
      box(v, 0, 0, 2, 10, 0, 2, 'stone');
      // 기관차
      box(v, 7, 1, 0, 9, 2, 2, 'brick');
      box(v, 7, 3, 0, 7, 3, 2, 'brick');
      put(v, 8, 2, 2, 'glass');
      box(v, 9, 3, 1, 9, 4, 1, 'stone');
      // 객차
      box(v, 3, 1, 0, 5, 2, 2, 'gold');
      put(v, 4, 2, 2, 'glass');
      box(v, 0, 1, 0, 1, 2, 2, 'water');
      return v;
    },
  },
  {
    id: 'balloon',
    name: '열기구',
    emoji: '🎈',
    stars: 129,
    bob: true,
    build: () => {
      const v: Voxel[] = [];
      box(v, 1, 2, 1, 2, 2, 2, 'planks');
      [[1, 1], [2, 2], [1, 2], [2, 1]].forEach(([x, z]) => box(v, x, 3, z, x, 4, z, 'log'));
      box(v, 1, 5, 1, 2, 5, 2, 'brick');
      box(v, 0, 6, 0, 3, 8, 3, 'brick');
      box(v, 0, 7, 0, 3, 7, 3, 'gold');
      box(v, 1, 9, 1, 2, 9, 2, 'brick');
      remove(v, (p) => p[1] >= 6 && p[1] <= 8 && (p[0] === 0 || p[0] === 3) && (p[2] === 0 || p[2] === 3));
      return v;
    },
  },
  {
    id: 'school',
    name: '학교',
    emoji: '🏫',
    stars: 138,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 8, 3, 5, 'brick', true);
      remove(v, (p) => p[2] === 5 && p[0] === 4 && p[1] < 2);
      for (const x of [1, 2, 6, 7]) for (const y of [1, 2]) put(v, x, y, 5, 'glass');
      box(v, -1, 4, -1, 9, 4, 6, 'wool');
      box(v, 3, 5, 2, 5, 6, 4, 'brick');
      put(v, 4, 6, 4, 'gold');
      box(v, 10, 0, 5, 10, 6, 5, 'log');
      box(v, 11, 5, 5, 12, 6, 5, 'brick');
      return v;
    },
  },
  {
    id: 'mine',
    name: '금광',
    emoji: '⛏️',
    stars: 147,
    build: () => {
      const v: Voxel[] = [];
      roof(v, 0, 0, 6, 5, 0, 'stone');
      box(v, 1, 3, 1, 5, 3, 4, 'stone');
      remove(v, (p) => p[0] === 3 && p[2] >= 3 && p[1] < 2);
      box(v, 2, 0, 5, 2, 2, 5, 'log');
      box(v, 4, 0, 5, 4, 2, 5, 'log');
      box(v, 2, 2, 5, 4, 2, 5, 'log');
      [[1, 1, 0], [5, 1, 1], [2, 2, 1], [4, 3, 2], [6, 0, 3], [0, 0, 4]].forEach(([x, y, z]) => put(v, x, y, z, 'gold'));
      return v;
    },
  },
  {
    id: 'treehouse',
    name: '나무 위 집',
    emoji: '🌳',
    stars: 157,
    build: () => {
      const v: Voxel[] = [];
      box(v, 2, 0, 2, 3, 6, 3, 'log');
      box(v, 0, 4, 0, 5, 4, 5, 'planks');
      box(v, 1, 5, 1, 4, 6, 4, 'planks', true);
      remove(v, (p) => p[1] >= 5 && p[1] <= 6 && (p[0] === 2 || p[0] === 3) && (p[2] === 2 || p[2] === 3));
      put(v, 1, 5, 2, 'glass');
      put(v, 4, 5, 3, 'glass');
      box(v, -1, 7, -1, 6, 7, 6, 'leaves');
      box(v, 0, 8, 0, 5, 8, 5, 'leaves');
      box(v, 1, 9, 1, 4, 9, 4, 'leaves');
      for (let y = 0; y < 4; y++) v.push({ p: [4, y, 6], t: 'log' });
      return v;
    },
  },
  {
    id: 'rainbow',
    name: '무지개',
    emoji: '🌈',
    stars: 167,
    build: () => {
      const v: Voxel[] = [];
      const bands: BlockType[] = ['brick', 'gold', 'leaves', 'water'];
      bands.forEach((t, i) => {
        const r = 6 - i;
        for (let x = -r; x <= r; x++) {
          const y = Math.round(Math.sqrt(Math.max(0, r * r - x * x)));
          v.push({ p: [x + 6, y, 0], t });
        }
      });
      box(v, 0, 0, -1, 1, 1, 1, 'wool');
      box(v, 11, 0, -1, 12, 1, 1, 'wool');
      return v;
    },
  },
  {
    id: 'castle',
    name: '튼튼한 성',
    emoji: '🏰',
    stars: 178,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 5, 3, 5, 'stone', true);
      remove(v, (p) => p[2] === 5 && (p[0] === 2 || p[0] === 3) && p[1] < 2);
      for (let x = 0; x <= 5; x += 2) v.push({ p: [x, 4, 0], t: 'stone' }, { p: [x, 4, 5], t: 'stone' });
      [[0, 0], [5, 0], [0, 5], [5, 5]].forEach(([x, z]) => {
        box(v, x, 4, z, x, 6, z, 'stone');
        v.push({ p: [x, 7, z], t: 'gold' });
      });
      box(v, 2, 4, 2, 3, 7, 3, 'brick');
      box(v, 2, 8, 2, 3, 8, 3, 'gold');
      put(v, 2, 2, 5, 'glass');
      return v;
    },
  },
  {
    id: 'rocket',
    name: '우주 로켓',
    emoji: '🚀',
    stars: 190,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 4, 0, 4, 'stone');
      box(v, 1, 1, 1, 3, 9, 3, 'wool');
      put(v, 2, 7, 3, 'glass');
      put(v, 2, 5, 3, 'glass');
      box(v, 2, 10, 2, 2, 11, 2, 'brick');
      [[0, 2], [4, 2], [2, 0], [2, 4]].forEach(([x, z]) => box(v, x, 1, z, x, 3, z, 'brick'));
      return v;
    },
  },
  {
    id: 'trophy',
    name: '황금 트로피',
    emoji: '🏆',
    stars: 205,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 4, 1, 4, 'stone');
      box(v, 1, 2, 1, 3, 2, 3, 'gold');
      v.push({ p: [2, 3, 2], t: 'gold' }, { p: [2, 4, 2], t: 'gold' });
      box(v, 1, 5, 1, 3, 7, 3, 'gold', true);
      v.push({ p: [0, 6, 2], t: 'gold' }, { p: [4, 6, 2], t: 'gold' }, { p: [2, 5, 2], t: 'gold' });
      return v;
    },
  },
  {
    id: 'palace',
    name: '전설의 왕궁',
    emoji: '👑',
    stars: 220,
    build: () => {
      const v: Voxel[] = [];
      box(v, 0, 0, 0, 10, 0, 10, 'stone');
      box(v, 1, 1, 1, 9, 4, 9, 'wool', true);
      remove(v, (p) => p[2] === 9 && p[0] >= 4 && p[0] <= 6 && p[1] >= 1 && p[1] <= 3);
      for (const x of [2, 8]) for (const y of [2, 3]) put(v, x, y, 9, 'glass');
      [[0, 0], [9, 0], [0, 9], [9, 9]].forEach(([x, z]) => {
        box(v, x, 1, z, x + 1, 7, z + 1, 'stone');
        roof(v, x, z, x + 1, z + 1, 8, 'brick');
        v.push({ p: [x, 9, z], t: 'gold' });
      });
      roof(v, 2, 2, 8, 8, 5, 'gold');
      box(v, 5, 9, 5, 5, 10, 5, 'brick');
      return v;
    },
  },
];

/* ---------------- 마을 배치 (자동, 겹치지 않게) ---------------- */

export const ISLAND_MIN = -24;
export const ISLAND_MAX = 23;
const PLAZA = 4; // 가운데 광장 -4..4

export interface Bounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

function boundsOf(vox: Voxel[]): Bounds {
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (const { p } of vox) {
    x0 = Math.min(x0, p[0]);
    x1 = Math.max(x1, p[0]);
    z0 = Math.min(z0, p[2]);
    z1 = Math.max(z1, p[2]);
  }
  return { x0, x1, z0, z1 };
}

function computeLayout() {
  const taken = new Set<string>();
  const k = (x: number, z: number) => `${x},${z}`;
  // 광장과 십자 길
  for (let x = -PLAZA; x <= PLAZA; x++) for (let z = -PLAZA; z <= PLAZA; z++) taken.add(k(x, z));
  for (let i = ISLAND_MIN; i <= ISLAND_MAX; i++) {
    taken.add(k(i, 0));
    taken.add(k(0, i));
  }
  const at = new Map<string, [number, number]>();
  const areas = new Map<string, Bounds>();
  // 중심에서 가까운 후보부터
  const cands: [number, number][] = [];
  for (let x = ISLAND_MIN + 1; x <= ISLAND_MAX - 1; x++) for (let z = ISLAND_MIN + 1; z <= ISLAND_MAX - 1; z++) cands.push([x, z]);
  // 처음 10개는 열리는 순서대로 광장 가까이, 나머지는 큰 건물부터 빈자리에
  const EARLY = 10;
  const area = (bb: Bounds) => (bb.x1 - bb.x0 + 1) * (bb.z1 - bb.z0 + 1);
  const all = BUILDINGS.map((b, rank) => ({ b, rank, bb: boundsOf(b.build()) }));
  const order = [...all.slice(0, EARLY), ...all.slice(EARLY).sort((p, q) => area(q.bb) - area(p.bb))];
  for (const { b, bb } of order) {
    const w = bb.x1 - bb.x0;
    const d = bb.z1 - bb.z0;
    const sorted = cands
      .map(([x, z]) => ({ x, z, dist: Math.hypot(x + w / 2, z + d / 2) }))
      .sort((a, c) => a.dist - c.dist);
    for (const c of sorted) {
      const X0 = c.x;
      const Z0 = c.z;
      const X1 = X0 + w;
      const Z1 = Z0 + d;
      if (X0 < ISLAND_MIN + 1 || Z0 < ISLAND_MIN + 1 || X1 > ISLAND_MAX - 1 || Z1 > ISLAND_MAX - 1) continue;
      let ok = true;
      // 건물 사이 한 칸 여유
      for (let x = X0 - 1; x <= X1 + 1 && ok; x++) for (let z = Z0 - 1; z <= Z1 + 1 && ok; z++) if (taken.has(k(x, z))) ok = false;
      if (!ok) continue;
      for (let x = X0; x <= X1; x++) for (let z = Z0; z <= Z1; z++) taken.add(k(x, z));
      at.set(b.id, [X0 - bb.x0, Z0 - bb.z0]);
      areas.set(b.id, { x0: X0, x1: X1, z0: Z0, z1: Z1 });
      break;
    }
  }
  // 남은 빈자리에 나무 심기 (배경 장식)
  const trees: [number, number][] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1500 && trees.length < 26; i++) {
    const x = Math.floor(ISLAND_MIN + 2 + rnd() * (ISLAND_MAX - ISLAND_MIN - 4));
    const z = Math.floor(ISLAND_MIN + 2 + rnd() * (ISLAND_MAX - ISLAND_MIN - 4));
    let ok = true;
    for (let dx = -1; dx <= 1 && ok; dx++) for (let dz = -1; dz <= 1 && ok; dz++) if (taken.has(k(x + dx, z + dz))) ok = false;
    if (!ok) continue;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) taken.add(k(x + dx, z + dz));
    trees.push([x, z]);
  }
  return { at, area: areas, trees };
}

export const TOWN_LAYOUT = computeLayout();

/* ---------------- 칭호 ---------------- */

export const TITLES = [
  { name: '견습 빌더', stars: 0, emoji: '🪓' },
  { name: '꼬마 목수', stars: 20, emoji: '🔨' },
  { name: '마을 건축가', stars: 50, emoji: '🏗️' },
  { name: '숙련 장인', stars: 95, emoji: '⚒️' },
  { name: '마스터 크래프터', stars: 150, emoji: '💎' },
  { name: '전설의 건축왕', stars: 210, emoji: '👑' },
];

export function titleFor(stars: number) {
  let t = TITLES[0];
  for (const x of TITLES) if (stars >= x.stars) t = x;
  return t;
}

export function nextBuilding(stars: number) {
  return BUILDINGS.find((b) => b.stars > stars) ?? null;
}
