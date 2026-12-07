import type { LearningMode } from '../types';

/**
 * 스테이지 난이도 표
 * 모드마다 6구간 × 5단계 = 30 스테이지
 */
export const STAGES_PER_TIER = 5;

export interface Tier {
  name: string;
  emoji: string;
  size: number;
  maxH: number;
  /** 구간 첫 단계 → 마지막 단계의 블록 수 범위 */
  from: [number, number];
  to: [number, number];
}

const BUILD_TIERS: Tier[] = [
  { name: '입문', emoji: '🌱', size: 2, maxH: 2, from: [2, 3], to: [3, 5] },
  { name: '기초', emoji: '🌿', size: 3, maxH: 2, from: [3, 4], to: [5, 7] },
  { name: '쑥쑥', emoji: '🌳', size: 3, maxH: 3, from: [5, 6], to: [7, 9] },
  { name: '심화', emoji: '⛰️', size: 4, maxH: 3, from: [6, 8], to: [9, 12] },
  { name: '고수', emoji: '🔥', size: 4, maxH: 4, from: [8, 10], to: [12, 15] },
  { name: '도전', emoji: '👑', size: 5, maxH: 4, from: [10, 13], to: [15, 19] },
];

const COUNT_TIERS: Tier[] = [
  { name: '입문', emoji: '🌱', size: 2, maxH: 2, from: [2, 3], to: [4, 5] },
  { name: '기초', emoji: '🌿', size: 3, maxH: 2, from: [4, 5], to: [6, 8] },
  { name: '쑥쑥', emoji: '🌳', size: 3, maxH: 3, from: [6, 8], to: [9, 11] },
  { name: '심화', emoji: '⛰️', size: 4, maxH: 3, from: [8, 10], to: [12, 14] },
  { name: '고수', emoji: '🔥', size: 4, maxH: 4, from: [10, 13], to: [15, 18] },
  { name: '도전', emoji: '👑', size: 5, maxH: 4, from: [13, 16], to: [19, 23] },
];

export const tiersFor = (mode: LearningMode) => (mode === 2 ? COUNT_TIERS : BUILD_TIERS);
export const stageCount = (mode: LearningMode) => tiersFor(mode).length * STAGES_PER_TIER;

export interface StageParams {
  size: number;
  maxH: number;
  minBlocks: number;
  maxBlocks: number;
  /** 모드 2: 숨은 블록 최소 개수 */
  minHidden: number;
  tier: Tier;
  tierIndex: number;
}

export function stageParams(mode: LearningMode, stage: number): StageParams {
  const tiers = tiersFor(mode);
  const ti = Math.min(tiers.length - 1, Math.floor(stage / STAGES_PER_TIER));
  const t = tiers[ti];
  const k = (stage % STAGES_PER_TIER) / (STAGES_PER_TIER - 1);
  const lerp = (a: number, b: number) => Math.round(a + (b - a) * k);
  const minBlocks = lerp(t.from[0], t.to[0]);
  const maxBlocks = Math.max(minBlocks, lerp(t.from[1], t.to[1]));
  // 처음 몇 단계는 숨은 블록 없이 세기 연습 → 점점 숨은 블록 증가
  const minHidden = mode === 2 ? (stage < 3 ? 0 : stage < 10 ? 1 : stage < 20 ? 2 : 3) : 0;
  return { size: t.size, maxH: t.maxH, minBlocks, maxBlocks, minHidden, tier: t, tierIndex: ti };
}

/** 성공 횟수에 따른 별: 한 번에 3개, 두 번째 2개, 그 이후 1개 */
export const starsForAttempts = (attempts: number) => (attempts === 0 ? 3 : attempts === 1 ? 2 : 1);
