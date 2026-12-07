import * as THREE from 'three';
import type { Board, ViewState } from '../types';

/* ---------------- 좌표 ---------------- */

/** 칸 (x, z), 층 level → 블록 중심 월드 좌표 */
export function cellCenter(x: number, z: number, level: number, size: number): [number, number, number] {
  const o = (size - 1) / 2;
  return [x - o, level + 0.5, z - o];
}

export const heightsOf = (board: Board) => board.map((c) => c.length);
export const totalOf = (heights: number[]) => heights.reduce((a, b) => a + b, 0);

/* ---------------- 카메라 ---------------- */

export const ELEV_NORMAL = 30;
export const ELEV_TOP = 88;
export const ELEV_MIN = 8;
export const isTopView = (v: ViewState) => v.el >= 80;

export function cameraDirection(view: ViewState): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(view.az);
  const el = THREE.MathUtils.degToRad(view.el);
  return new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
}

/** 숨은 블록 판정용 대략적인 카메라 위치 */
export function approxCameraPos(view: ViewState, size: number, maxH: number) {
  const dist = size * 2.2 + maxH + 5;
  return cameraDirection(view).multiplyScalar(dist).add(new THREE.Vector3(0, isTopView(view) ? 0 : maxH * 0.35, 0));
}

/* ---------------- 레이 피킹 ---------------- */

export interface PickHit {
  x: number;
  z: number;
  /** 블록의 어느 면에 맞았는지 (지면이면 null) */
  normal: [number, number, number] | null;
}

function rayBox(o: THREE.Vector3, d: THREE.Vector3, min: number[], max: number[]): { t: number; axis: number; sign: number } | null {
  let tmin = -Infinity;
  let tmax = Infinity;
  let axis = -1;
  let sign = 0;
  const oa = [o.x, o.y, o.z];
  const da = [d.x, d.y, d.z];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(da[i]) < 1e-9) {
      if (oa[i] < min[i] || oa[i] > max[i]) return null;
      continue;
    }
    let t1 = (min[i] - oa[i]) / da[i];
    let t2 = (max[i] - oa[i]) / da[i];
    let s = -1;
    if (t1 > t2) {
      [t1, t2] = [t2, t1];
      s = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      axis = i;
      sign = s;
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (tmax < 0 || tmin < 0) return null;
  return { t: tmin, axis, sign };
}

/** 레이가 가장 먼저 닿는 블록(또는 바닥 칸)을 찾는다 */
export function pickCell(ray: THREE.Ray, heights: number[], size: number): PickHit | null {
  const o = ray.origin;
  const d = ray.direction;
  const off = (size - 1) / 2;
  let best: PickHit | null = null;
  let bestT = Infinity;
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const h = heights[z * size + x];
      if (!h) continue;
      // 기둥 전체 박스와 먼저 교차 검사 → 맞은 층 계산
      const hit = rayBox(o, d, [x - off - 0.5, 0, z - off - 0.5], [x - off + 0.5, h, z - off + 0.5]);
      if (hit && hit.t < bestT) {
        bestT = hit.t;
        const n: [number, number, number] = [0, 0, 0];
        n[hit.axis] = hit.sign;
        best = { x, z, normal: n };
      }
    }
  // 바닥 평면 y = 0
  if (d.y < -1e-6) {
    const t = -o.y / d.y;
    if (t < bestT) {
      const px = o.x + d.x * t + off + 0.5;
      const pz = o.z + d.z * t + off + 0.5;
      const cx = Math.floor(px);
      const cz = Math.floor(pz);
      if (cx >= 0 && cz >= 0 && cx < size && cz < size) {
        bestT = t;
        best = { x: cx, z: cz, normal: null };
      }
    }
  }
  return best;
}

/** 드래그로 놓을 칸: 옆면에 대면 그 옆 칸, 윗면이면 그 칸 */
export function dropCellFromHit(hit: PickHit, size: number): number {
  let { x, z } = hit;
  if (hit.normal && hit.normal[1] === 0) {
    const nx = x + hit.normal[0];
    const nz = z + hit.normal[2];
    if (nx >= 0 && nz >= 0 && nx < size && nz < size) {
      x = nx;
      z = nz;
    }
  }
  return z * size + x;
}

/* ---------------- 숨은 블록 판정 ---------------- */

const key = (x: number, l: number, z: number) => `${x},${l},${z}`;

/**
 * 카메라 위치에서 보이지 않는(가려진) 블록 목록을 계산.
 * 블록마다 카메라를 향한 노출면의 여러 점에서 카메라 쪽으로 광선을 쏘아
 * 모든 점이 다른 블록에 가려지면 '숨은 블록'.
 */
export function computeHidden(heights: number[], size: number, cam: THREE.Vector3): Set<string> {
  const off = (size - 1) / 2;
  const occ = new Set<string>();
  const boxes: { min: number[]; max: number[]; k: string }[] = [];
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++)
      for (let l = 0; l < heights[z * size + x]; l++) {
        occ.add(key(x, l, z));
        boxes.push({ min: [x - off - 0.5, l, z - off - 0.5], max: [x - off + 0.5, l + 1, z - off + 0.5], k: key(x, l, z) });
      }
  const hidden = new Set<string>();
  const faces: [number, number, number][] = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  const samples = [
    [0, 0],
    [0.38, 0.38],
    [-0.38, 0.38],
    [0.38, -0.38],
    [-0.38, -0.38],
  ];
  const o = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++)
      for (let l = 0; l < heights[z * size + x]; l++) {
        const c = new THREE.Vector3(x - off, l + 0.5, z - off);
        let visible = false;
        for (const n of faces) {
          if (occ.has(key(x + n[0], l + n[1], z + n[2]))) continue;
          const fc = c.clone().add(new THREE.Vector3(n[0] * 0.5, n[1] * 0.5, n[2] * 0.5));
          if (new THREE.Vector3().subVectors(cam, fc).dot(new THREE.Vector3(...n)) <= 0) continue;
          // 면 위의 두 접선 방향
          const u = n[0] !== 0 ? [0, 1, 0] : [1, 0, 0];
          const v = n[2] !== 0 ? [0, 1, 0] : [0, 0, 1];
          if (n[1] !== 0) {
            u.splice(0, 3, 1, 0, 0);
            v.splice(0, 3, 0, 0, 1);
          }
          for (const [su, sv] of samples) {
            o.set(
              fc.x + u[0] * su + v[0] * sv + n[0] * 0.002,
              fc.y + u[1] * su + v[1] * sv + n[1] * 0.002,
              fc.z + u[2] * su + v[2] * sv + n[2] * 0.002,
            );
            d.subVectors(cam, o);
            const dist = d.length();
            d.normalize();
            let blocked = false;
            for (const b of boxes) {
              if (b.k === key(x, l, z)) continue;
              const h = rayBox(o, d, b.min, b.max);
              if (h && h.t < dist) {
                blocked = true;
                break;
              }
            }
            if (!blocked) {
              visible = true;
              break;
            }
          }
          if (visible) break;
        }
        if (!visible) hidden.add(key(x, l, z));
      }
  return hidden;
}

/* ---------------- 문제 생성 ---------------- */

/**
 * 연결된(바닥이 이어진) 쌓기나무 모양을 무작위로 만든다.
 */
export function generateHeights(size: number, maxH: number, minB: number, maxB: number): number[] {
  const cap = size * size * maxH;
  const lo = Math.max(1, Math.min(minB, cap));
  const hi = Math.max(lo, Math.min(maxB, cap));
  const total = lo + Math.floor(Math.random() * (hi - lo + 1));
  const h = new Array(size * size).fill(0);
  const start = Math.floor(Math.random() * size * size);
  h[start] = 1;
  let count = 1;
  const neighbors = (i: number) => {
    const x = i % size;
    const z = Math.floor(i / size);
    const r: number[] = [];
    if (x > 0) r.push(i - 1);
    if (x < size - 1) r.push(i + 1);
    if (z > 0) r.push(i - size);
    if (z < size - 1) r.push(i + size);
    return r;
  };
  let guard = 0;
  while (count < total && guard++ < 5000) {
    const filled = h.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
    const stackable = filled.filter((i) => h[i] < maxH);
    const frontier = [...new Set(filled.flatMap(neighbors))].filter((i) => h[i] === 0);
    const stack = stackable.length > 0 && (frontier.length === 0 || Math.random() < 0.45);
    if (stack) {
      const i = stackable[Math.floor(Math.random() * stackable.length)];
      h[i]++;
    } else if (frontier.length) {
      h[frontier[Math.floor(Math.random() * frontier.length)]] = 1;
    } else break;
    count++;
  }
  return h;
}

export const DEFAULT_VIEW: ViewState = { az: 45, el: ELEV_NORMAL };

/** 모드 2: 가능하면 기본 시점에서 숨은 블록이 minHidden개 이상 있는 문제 */
export function generateCountProblem(size: number, maxH: number, minB: number, maxB: number, minHidden = 1): number[] {
  const hiB = Math.min(maxB, 25);
  const loB = Math.min(minB, hiB);
  const cam = approxCameraPos(DEFAULT_VIEW, size, maxH);
  let best = generateHeights(size, maxH, loB, hiB);
  let bestHidden = computeHidden(best, size, cam).size;
  for (let i = 0; i < 80 && bestHidden < minHidden; i++) {
    const h = generateHeights(size, maxH, loB, hiB);
    const n = computeHidden(h, size, cam).size;
    if (n > bestHidden) {
      best = h;
      bestHidden = n;
    }
  }
  return best;
}

export interface Diff {
  /** 부족해서 더 쌓아야 하는 위치 [x, level, z] */
  missing: [number, number, number][];
  /** 더 쌓아서 빼야 하는 블록 key 집합 */
  extra: Set<string>;
  ok: boolean;
}

export function diffHeights(current: number[], target: number[], size: number): Diff {
  const missing: [number, number, number][] = [];
  const extra = new Set<string>();
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const i = z * size + x;
      const c = current[i] ?? 0;
      const t = target[i] ?? 0;
      for (let l = c; l < t; l++) missing.push([x, l, z]);
      for (let l = t; l < c; l++) extra.add(key(x, l, z));
    }
  return { missing, extra, ok: missing.length === 0 && extra.size === 0 };
}

export const blockKey = key;

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
