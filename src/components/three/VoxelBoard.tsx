import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Board, BlockType, ViewState } from '../../types';
import {
  ELEV_TOP,
  approxCameraPos,
  blockKey,
  cellCenter,
  computeHidden,
  diffHeights,
  dropCellFromHit,
  heightsOf,
  pickCell,
} from '../../lib/grid';
import { registerBoard } from '../../lib/boardRegistry';
import { useDrag } from '../../dragStore';
import { useGame } from '../../store';
import { badgeTexture } from '../../lib/textures';
import { BOX_GEO, EDGE_GEO, HULL_GEO, blockMaterials, groundMaterials, makeOutline, pulsing, updatePulse, type Variant } from './materials';
import { Effects } from './Effects';

export interface VoxelBoardProps {
  id: string;
  board: Board;
  size: number;
  maxH: number;
  view: ViewState;
  interactive?: boolean;
  xray?: boolean;
  layerColors?: boolean;
  /** 모드 3: 바닥에 적힌 목표 층수 */
  floorNumbers?: number[] | null;
  /** 모드 3: 목표에 맞게 쌓인 칸 초록 표시 */
  showComplete?: boolean;
  /** 오답 피드백: 목표 높이와 비교해 부족/초과 표시 */
  feedbackTarget?: number[] | null;
  /** 오답노트 비교용: 정적 표시 (애니메이션 최소화) */
  staticMarks?: boolean;
  showEffects?: boolean;
  /** 카메라 거리 배율 */
  zoom?: number;
  /** 카메라가 화면에 맞출 높이 (기본: maxH) */
  fitH?: number;
}

/* ---------------- 카메라 ---------------- */

const fitCam = new THREE.PerspectiveCamera();
const ELEV_MIN_FIT = 10;
const fitCache = new Map<string, number>();

/** 모든 방향(15도 간격)에서 판 전체가 화면 안에 들어오는 카메라 거리 */
function fitDistance(fov: number, aspect: number, elDeg: number, size: number, fitH: number) {
  const key = `${fov}|${aspect.toFixed(3)}|${elDeg}|${size}|${fitH}`;
  const hit = fitCache.get(key);
  if (hit) return hit;
  const h = size / 2;
  const cy = (fitH - 1) / 2;
  const corners: THREE.Vector3[] = [];
  for (const x of [-h, h]) for (const y of [-1, fitH + 0.15]) for (const z of [-h, h]) corners.push(new THREE.Vector3(x, y, z));
  fitCam.fov = fov;
  fitCam.aspect = aspect;
  fitCam.near = 0.1;
  fitCam.far = 500;
  fitCam.updateProjectionMatrix();
  const el = THREE.MathUtils.degToRad(elDeg);
  const v = new THREE.Vector3();
  let best = 0;
  for (let a = 0; a < 360; a += 15) {
    const az = THREE.MathUtils.degToRad(a);
    let lo = 1;
    let hi = 120;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      fitCam.position.set(Math.cos(el) * Math.sin(az) * mid, cy + Math.sin(el) * mid, Math.cos(el) * Math.cos(az) * mid);
      fitCam.lookAt(0, cy, 0);
      fitCam.updateMatrixWorld();
      const ok = corners.every((c) => {
        v.copy(c).project(fitCam);
        return Math.abs(v.x) <= 0.92 && Math.abs(v.y) <= 0.84 && v.z < 1;
      });
      if (ok) hi = mid;
      else lo = mid;
    }
    best = Math.max(best, hi);
  }
  fitCache.set(key, best);
  return best;
}

function CameraRig({ view, size, fitH, zoom = 1 }: { view: ViewState; size: number; fitH: number; zoom?: number }) {
  const { camera, size: vp } = useThree();
  const cur = useRef({ az: view.az, el: view.el, dist: 0, cy: (fitH - 1) / 2 });
  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const tEl = view.el;
    // 지금 각도(5도 단위)에 맞춰 판 전체가 들어오는 거리 — 부드럽게 따라가므로 출렁이지 않음
    const fitEl = Math.max(ELEV_MIN_FIT, Math.min(ELEV_TOP, Math.round(tEl / 5) * 5));
    const aspect = vp.width / Math.max(1, vp.height);
    const tDist = fitDistance(cam.fov, aspect, fitEl, size, fitH) * zoom;
    const first = cur.current.dist === 0;
    const k = first ? 1 : 1 - Math.exp(-dt * 7);
    const c = cur.current;
    c.az += (view.az - c.az) * k;
    c.el += (tEl - c.el) * k;
    c.dist += (tDist - c.dist) * k;
    c.cy += ((fitH - 1) / 2 - c.cy) * k;
    const az = THREE.MathUtils.degToRad(c.az);
    const el = THREE.MathUtils.degToRad(c.el);
    cam.position.set(Math.cos(el) * Math.sin(az) * c.dist, c.cy + Math.sin(el) * c.dist, Math.cos(el) * Math.cos(az) * c.dist);
    cam.up.set(0, 1, 0);
    cam.lookAt(0, c.cy, 0);
    updatePulse(performance.now() / 1000);
  });
  return null;
}

/* ---------------- 블록 ---------------- */

interface BlockProps {
  pos: [number, number, number];
  type: BlockType;
  layer: number | null;
  variant: Variant;
  hull?: THREE.Material | null;
  edges?: THREE.LineBasicMaterial | null;
  wiggle?: boolean;
  dropIn?: boolean;
  castShadow?: boolean;
  outline?: boolean;
}

function Block({ pos, type, layer, variant, hull, edges, wiggle, dropIn = true, castShadow = true, outline = false }: BlockProps) {
  const ref = useRef<THREE.Group>(null);
  const outlineObj = useMemo(() => (outline ? makeOutline() : null), [outline]);
  const born = useRef(performance.now());
  const mats = blockMaterials(type, layer, variant);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = (performance.now() - born.current) / 1000;
    if (dropIn && t < 0.6) {
      // 위에서 톡 떨어지며 통통 튀는 바운스
      const p = Math.min(1, t / 0.45);
      const bounce = p < 1 ? (1 - p) * (1 - p) * 0.9 : 0;
      const squash = t > 0.18 && t < 0.5 ? Math.sin(((t - 0.18) / 0.32) * Math.PI) * 0.12 : 0;
      g.position.set(pos[0], pos[1] + bounce, pos[2]);
      g.scale.set(1 + squash, 1 - squash, 1 + squash);
    } else {
      g.position.set(pos[0], pos[1], pos[2]);
      g.scale.set(1, 1, 1);
    }
    if (wiggle) {
      const w = Math.sin(performance.now() / 90) * 0.09;
      g.rotation.set(0, w, w * 0.6);
    } else if (g.rotation.y !== 0 || g.rotation.z !== 0) g.rotation.set(0, 0, 0);
  });
  const opaque = variant === 'normal' || variant === 'hidden';
  return (
    <group ref={ref} position={pos}>
      <mesh
        geometry={BOX_GEO}
        material={mats}
        castShadow={castShadow && opaque && type !== 'glass'}
        receiveShadow={opaque}
        renderOrder={opaque ? 0 : 2}
      />
      {hull && <mesh geometry={HULL_GEO} material={hull} renderOrder={1} />}
      {edges ? <lineSegments geometry={EDGE_GEO} material={edges} renderOrder={3} /> : outlineObj && <primitive object={outlineObj} />}
    </group>
  );
}

/* ---------------- 바닥 섬 ---------------- */

function Ground({ size, numbers }: { size: number; numbers?: number[] | null }) {
  const cells = [];
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const [px, , pz] = cellCenter(x, z, 0, size);
      const n = numbers?.[z * size + x] ?? null;
      cells.push(
        <mesh
          key={`${x},${z}`}
          geometry={BOX_GEO}
          material={groundMaterials(n && n > 0 ? n : null)}
          position={[px, -0.5, pz]}
          receiveShadow
        />,
      );
    }
  return <group>{cells}</group>;
}

/** 모드 3에서 목표만큼 쌓은 칸의 바닥 테두리를 초록빛으로 */
function DoneFrame({ x, z, size }: { x: number; z: number; size: number }) {
  const [px, , pz] = cellCenter(x, z, 0, size);
  const w = 0.1;
  return (
    <group position={[px, 0.03, pz]}>
      <mesh position={[0, 0, -0.5 + w / 2]} material={pulsing.floorGreen}>
        <boxGeometry args={[1, 0.06, w]} />
      </mesh>
      <mesh position={[0, 0, 0.5 - w / 2]} material={pulsing.floorGreen}>
        <boxGeometry args={[1, 0.06, w]} />
      </mesh>
      <mesh position={[-0.5 + w / 2, 0, 0]} material={pulsing.floorGreen}>
        <boxGeometry args={[w, 0.06, 1]} />
      </mesh>
      <mesh position={[0.5 - w / 2, 0, 0]} material={pulsing.floorGreen}>
        <boxGeometry args={[w, 0.06, 1]} />
      </mesh>
    </group>
  );
}

function Badge({ pos, num, done }: { pos: [number, number, number]; num: number; done: boolean }) {
  const tex = badgeTexture(num, done);
  return (
    <sprite position={pos} scale={[0.6, 0.6, 0.6]} renderOrder={5}>
      <spriteMaterial map={tex} depthTest={false} transparent />
    </sprite>
  );
}

/* ---------------- 드래그 고스트 ---------------- */

function Ghost({ id, board, size, maxH }: { id: string; board: Board; size: number; maxH: number }) {
  const ghost = useDrag((s) => s.ghost);
  const type = useDrag((s) => s.type);
  if (!ghost || ghost.boardId !== id || !type) return null;
  const x = ghost.cell % size;
  const z = Math.floor(ghost.cell / size);
  const h = board[ghost.cell]?.length ?? 0;
  const level = Math.min(h, maxH - 1);
  const pos = cellCenter(x, z, ghost.blocked ? level + 0.15 : level, size);
  return (
    <group>
      <Block
        pos={pos}
        type={type}
        layer={null}
        variant={ghost.blocked ? 'ghostBlocked' : 'ghost'}
        edges={ghost.blocked ? pulsing.edgeRed : pulsing.edgeGold}
        dropIn={false}
        castShadow={false}
      />
      {/* 바닥까지 떨어지는 위치 안내선 */}
      {!ghost.blocked && (
        <mesh position={[pos[0], 0.02, pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.96, 0.96]} />
          <meshBasicMaterial color="#7dffb0" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/* ---------------- 상호작용 (레이캐스트) ---------------- */

function Interaction({ id, size, heights }: { id: string; size: number; heights: number[] }) {
  const { camera, gl } = useThree();
  const heightsRef = useRef<number[]>(heights);
  heightsRef.current = heights;

  useEffect(() => {
    const el = gl.domElement;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const rayAt = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return pickCell(raycaster.ray, heightsRef.current, size);
    };
    const unregister = registerBoard(id, {
      el,
      pickDrop: (cx, cy) => {
        const hit = rayAt(cx, cy);
        return hit ? dropCellFromHit(hit, size) : null;
      },
    });

    // 톡 탭해서 맨 위 블록 빼기
    let down: { x: number; y: number; t: number; id: number } | null = null;
    let activePointers = 0;
    const onDown = (e: PointerEvent) => {
      activePointers++;
      down = activePointers === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId } : null;
    };
    const onUp = (e: PointerEvent) => {
      activePointers = Math.max(0, activePointers - 1);
      if (!down || down.id !== e.pointerId) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const dt = performance.now() - down.t;
      down = null;
      if (moved > DRAG_THRESHOLD || dt > 700) return;
      const hit = rayAt(e.clientX, e.clientY);
      if (hit && hit.normal) useGame.getState().removeTop(hit.z * size + hit.x);
    };
    const onCancel = () => {
      activePointers = 0;
      down = null;
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onCancel);
    return () => {
      unregister();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onCancel);
    };
  }, [camera, gl, id, size]);
  return null;
}

/* ---------------- 손가락으로 끌어서 각도 바꾸기 ---------------- */

export const DRAG_THRESHOLD = 12;

function DragRotate() {
  const { gl } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    let start: { x: number; y: number; az: number; el: number; id: number } | null = null;
    let rotating = false;
    let pointers = 0;
    const onDown = (e: PointerEvent) => {
      pointers++;
      const g = useGame.getState();
      if (!g.settings.dragRotate || pointers > 1) {
        start = null;
        return;
      }
      start = { x: e.clientX, y: e.clientY, az: g.view.az, el: g.view.el, id: e.pointerId };
      rotating = false;
    };
    const onMove = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!rotating && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      if (!rotating) {
        rotating = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* 무시 */
        }
      }
      // 오른쪽으로 끌면 물체가 오른쪽으로 돌아가도록
      useGame.getState().setView({ az: start.az - dx * 0.4, el: start.el + dy * 0.3 });
    };
    const onEnd = (e: PointerEvent) => {
      pointers = Math.max(0, pointers - 1);
      if (start && e.pointerId === start.id) start = null;
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onEnd);
    el.addEventListener('pointercancel', onEnd);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onEnd);
      el.removeEventListener('pointercancel', onEnd);
    };
  }, [gl]);
  return null;
}

/* ---------------- 장면 ---------------- */

function Scene(p: VoxelBoardProps) {
  const outline = useGame((s) => s.settings.blockOutline);
  const { board, size, maxH, view, xray, layerColors, feedbackTarget, floorNumbers, showComplete } = p;
  const heights = useMemo(() => heightsOf(board), [board]);
  const hKey = heights.join(',');
  // 드래그로 돌릴 때 숨은 블록 계산을 5도 단위로만 다시 함
  const azKey = Math.round(view.az / 5);
  const elKey = Math.round(view.el / 5);

  const hidden = useMemo(
    () => (xray ? computeHidden(heights, size, approxCameraPos({ az: azKey * 5, el: elKey * 5 }, size, maxH)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [xray, hKey, size, maxH, azKey, elKey],
  );
  const diff = useMemo(
    () => (feedbackTarget ? diffHeights(heights, feedbackTarget, size) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [feedbackTarget, hKey, size],
  );

  const blocks: ReactNode[] = [];
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const col = board[z * size + x] ?? [];
      col.forEach((type, l) => {
        const k = blockKey(x, l, z);
        const isHidden = hidden?.has(k) ?? false;
        const isExtra = diff?.extra.has(k) ?? false;
        let variant: Variant = 'normal';
        if (xray) variant = isHidden ? 'hidden' : 'faded';
        blocks.push(
          <Block
            key={k}
            pos={cellCenter(x, z, l, size)}
            type={type}
            layer={layerColors ? l : null}
            variant={variant}
            hull={isExtra ? pulsing.hullOrange : isHidden ? pulsing.hullGold : null}
            edges={isHidden ? pulsing.edgeGold : null}
            wiggle={isExtra && !p.staticMarks}
            dropIn={!p.staticMarks}
            outline={outline}
          />,
        );
      });
    }

  const missing =
    diff?.missing.map(([x, l, z]) => (
      <Block
        key={`m${x},${l},${z}`}
        pos={cellCenter(x, z, l, size)}
        type="planks"
        layer={null}
        variant="missing"
        hull={pulsing.hullBlue}
        dropIn={false}
        castShadow={false}
      />
    )) ?? null;

  const extras: ReactNode[] = [];
  if (floorNumbers) {
    for (let z = 0; z < size; z++)
      for (let x = 0; x < size; x++) {
        const i = z * size + x;
        const t = floorNumbers[i];
        const h = heights[i];
        const done = t > 0 && h === t;
        if (showComplete && done) extras.push(<DoneFrame key={`d${i}`} x={x} z={z} size={size} />);
        if (t > 0 && h > 0) {
          const c = cellCenter(x, z, h, size);
          extras.push(
            <Badge key={`b${i}`} pos={[c[0], h + 0.45, c[2]]} num={t} done={!!showComplete && done} />,
          );
        }
      }
  }

  return (
    <>
      <CameraRig view={view} size={size} fitH={(p.fitH ?? maxH) + (floorNumbers ? 0.6 : 0)} zoom={p.zoom} />
      <hemisphereLight args={['#dff3ff', '#6b8f4e', 0.9]} />
      <ambientLight intensity={0.55} />
      <directionalLight
        position={[5, 10, 7]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0005}
      />
      <Ground size={size} numbers={floorNumbers} />
      {blocks}
      {missing}
      {extras}
      {p.interactive && <Ghost id={p.id} board={board} size={size} maxH={maxH} />}
      {p.interactive && <Interaction id={p.id} size={size} heights={heights} />}
      <DragRotate />
      {p.showEffects && <Effects />}
    </>
  );
}

export function VoxelBoard(props: VoxelBoardProps) {
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 2]}
      camera={{ fov: 35, position: [6, 6, 6], near: 0.1, far: 200 }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false }}
      style={{ touchAction: 'none' }}
      className="select-none"
    >
      <Scene {...props} />
    </Canvas>
  );
}
