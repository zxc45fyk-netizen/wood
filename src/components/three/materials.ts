import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import type { BlockType } from '../../types';
import { LAYER_STYLE, faceNames, numberTexture, pixelTexture } from '../../lib/textures';

export type Variant = 'normal' | 'faded' | 'hidden' | 'ghost' | 'ghostBlocked' | 'missing';

export const BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
export const HULL_GEO = new THREE.BoxGeometry(1.1, 1.1, 1.1);
export const EDGE_GEO = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01));

/** 블록 윤곽선: 화면 크기와 상관없이 일정한 굵기(px)로 보이는 선 */
const OUTLINE_GEO = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)));
export const outlineMat = new LineMaterial({ color: 0x1a1a1a, linewidth: 2.2, transparent: true, opacity: 0.85 });
export function makeOutline() {
  const l = new LineSegments2(OUTLINE_GEO, outlineMat);
  l.renderOrder = 3;
  l.raycast = () => {};
  return l;
}

/** 펄스(반짝임) 애니메이션 대상 — 한 곳에서 시간에 따라 갱신 */
export const pulsing = {
  hidden: [] as THREE.MeshLambertMaterial[],
  hullGold: new THREE.MeshBasicMaterial({ color: '#ffcc00', side: THREE.BackSide, transparent: true, opacity: 0.9 }),
  hullOrange: new THREE.MeshBasicMaterial({ color: '#ff7a00', side: THREE.BackSide, transparent: true, opacity: 0.95 }),
  hullBlue: new THREE.MeshBasicMaterial({ color: '#2f8cff', side: THREE.BackSide, transparent: true, opacity: 0.8 }),
  hullGreen: new THREE.MeshBasicMaterial({ color: '#2ee66b', side: THREE.BackSide, transparent: true, opacity: 0.85 }),
  missing: new THREE.MeshLambertMaterial({
    color: '#4aa3ff',
    emissive: '#1f6fe0',
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  }),
  edgeGold: new THREE.LineBasicMaterial({ color: '#ffe066' }),
  edgeRed: new THREE.LineBasicMaterial({ color: '#ff3b30' }),
  floorGreen: new THREE.MeshBasicMaterial({ color: '#2ee66b', transparent: true, opacity: 0.9 }),
};

export const ghostMat = new THREE.MeshLambertMaterial({
  color: '#ffffff',
  emissive: '#7dffb0',
  emissiveIntensity: 0.5,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});
export const ghostBlockedMat = new THREE.MeshLambertMaterial({
  color: '#ff9b9b',
  emissive: '#ff4d4d',
  emissiveIntensity: 0.4,
  transparent: true,
  opacity: 0.45,
  depthWrite: false,
});

export function updatePulse(t: number) {
  const s = 0.5 + 0.5 * Math.sin(t * 5);
  for (const m of pulsing.hidden) m.emissiveIntensity = 0.35 + 0.45 * s;
  pulsing.hullGold.opacity = 0.55 + 0.45 * s;
  pulsing.hullOrange.opacity = 0.6 + 0.4 * s;
  pulsing.hullBlue.opacity = 0.35 + 0.5 * s;
  pulsing.missing.opacity = 0.25 + 0.4 * s;
  pulsing.hullGreen.opacity = 0.5 + 0.4 * s;
  pulsing.floorGreen.opacity = 0.55 + 0.4 * s;
  pulsing.edgeRed.color.setHSL(0.02 + 0.1 * s, 1, 0.55);
  ghostMat.opacity = 0.45 + 0.2 * s;
}

const cache = new Map<string, THREE.Material[]>();

/**
 * 블록 재질 배열 [+x, -x, +y, -y, +z, -z]
 * layer 가 숫자면 '층별 색깔 & 숫자' 모드
 */
export function blockMaterials(type: BlockType, layer: number | null, variant: Variant): THREE.Material[] {
  const k = `${type}|${layer}|${variant}`;
  const hit = cache.get(k);
  if (hit) return hit;
  let mats: THREE.Material[];
  if (variant === 'ghost' || variant === 'ghostBlocked') {
    const m = variant === 'ghost' ? ghostMat : ghostBlockedMat;
    mats = [m, m, m, m, m, m];
  } else if (variant === 'missing') {
    mats = Array(6).fill(pulsing.missing);
  } else {
    const names = faceNames(type);
    mats = names.map((n) => {
      let map: THREE.Texture;
      if (layer !== null) {
        const st = LAYER_STYLE[Math.min(layer, LAYER_STYLE.length - 1)];
        map = numberTexture(st.tex, layer + 1);
      } else map = pixelTexture(n);
      const glass = layer === null && (type === 'glass' || type === 'water');
      const m = new THREE.MeshLambertMaterial({
        map,
        transparent: glass || variant === 'faded',
        opacity: variant === 'faded' ? 0.25 : glass ? 0.85 : 1,
        depthWrite: variant !== 'faded' && !glass,
        alphaTest: glass ? 0.02 : 0,
      });
      if (variant === 'hidden') {
        m.emissive = new THREE.Color('#ffb300');
        m.emissiveIntensity = 0.6;
        pulsing.hidden.push(m);
      }
      if (type === 'gold' && layer === null) {
        m.emissive = new THREE.Color('#5a4200');
        m.emissiveIntensity = 0.4;
      }
      return m;
    });
  }
  cache.set(k, mats);
  return mats;
}

const groundCache = new Map<string, THREE.Material[]>();
/** 바닥 섬 블록 (윗면에 격자 타일 또는 목표 숫자) */
export function groundMaterials(num: number | null): THREE.Material[] {
  const k = `g${num}`;
  const hit = groundCache.get(k);
  if (hit) return hit;
  const side = new THREE.MeshLambertMaterial({ map: pixelTexture('grass_side') });
  const bottom = new THREE.MeshLambertMaterial({ map: pixelTexture('dirt') });
  const top = new THREE.MeshLambertMaterial({
    map: num === null ? pixelTexture('tile') : numberTexture('tile', num, { color: '#1d4ed8', stroke: '#ffffff' }),
  });
  const mats = [side, side, top, bottom, side, side];
  groundCache.set(k, mats);
  return mats;
}
