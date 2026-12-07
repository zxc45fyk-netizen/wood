import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Board, BlockType } from '../../types';
import { BUILDINGS, ISLAND_MAX, ISLAND_MIN, TOWN_LAYOUT, type Voxel } from '../../lib/buildings';
import { BOX_GEO, blockMaterials } from './materials';

const PLAZA = 4;
const SPAN = ISLAND_MAX - ISLAND_MIN + 1;
const tmp = new THREE.Object3D();

/** 같은 종류의 블록을 InstancedMesh 하나로 그려 성능 확보 */
function Voxels({ voxels, shadows = true }: { voxels: Voxel[]; shadows?: boolean }) {
  const groups = useMemo(() => {
    const m = new Map<BlockType, Voxel[]>();
    for (const v of voxels) {
      const arr = m.get(v.t) ?? [];
      arr.push(v);
      m.set(v.t, arr);
    }
    return [...m.entries()];
  }, [voxels]);
  return (
    <>
      {groups.map(([t, list]) => (
        <InstancedType key={t} type={t} list={list} shadows={shadows} />
      ))}
    </>
  );
}

function InstancedType({ type, list, shadows }: { type: BlockType; list: Voxel[]; shadows: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    list.forEach((v, i) => {
      tmp.position.set(v.p[0] + 0.5, v.p[1] + 0.5, v.p[2] + 0.5);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [list]);
  return (
    <instancedMesh
      ref={ref}
      args={[BOX_GEO, blockMaterials(type, null, 'normal'), list.length]}
      castShadow={shadows && type !== 'glass'}
      receiveShadow
    />
  );
}

function Island() {
  const { ground, path } = useMemo(() => {
    const g: Voxel[] = [];
    const half = SPAN / 2;
    for (let x = ISLAND_MIN; x <= ISLAND_MAX; x++)
      for (let z = ISLAND_MIN; z <= ISLAND_MAX; z++) {
        g.push({ p: [x, -1, z], t: 'grass' });
        // 아래로 갈수록 좁아지는 떠 있는 섬
        const r = Math.hypot(x + 0.5, z + 0.5);
        if (r < half * 0.95) g.push({ p: [x, -2, z], t: 'stone' });
        if (r < half * 0.7) g.push({ p: [x, -3, z], t: 'stone' });
        if (r < half * 0.4) g.push({ p: [x, -4, z], t: 'stone' });
      }
    const p: Voxel[] = [];
    for (let i = ISLAND_MIN; i <= ISLAND_MAX; i++) {
      if (i < -PLAZA || i > PLAZA) {
        p.push({ p: [i, 0, 0], t: 'sand' });
        p.push({ p: [0, 0, i], t: 'sand' });
      }
    }
    return { ground: g, path: p };
  }, []);
  return (
    <group>
      <Voxels voxels={ground} />
      {/* 길은 얇게 */}
      <group scale={[1, 0.08, 1]} position={[0, -0.02, 0]}>
        <Voxels voxels={path} shadows={false} />
      </group>
    </group>
  );
}

function Trees() {
  const voxels = useMemo(() => {
    const v: Voxel[] = [];
    TOWN_LAYOUT.trees.forEach(([x, z]) => {
      for (let y = 0; y < 3; y++) v.push({ p: [x, y, z], t: 'log' });
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) {
          v.push({ p: [x + dx, 3, z + dz], t: 'leaves' });
          if (Math.abs(dx) + Math.abs(dz) < 2) v.push({ p: [x + dx, 4, z + dz], t: 'leaves' });
        }
    });
    return v;
  }, []);
  return <Voxels voxels={voxels} />;
}

/** 다음에 지어질 건물 자리: 모래 터 + 둥실 떠 있는 금 블록 */
function NextLot({ id }: { id: string }) {
  const a = TOWN_LAYOUT.area.get(id);
  const marker = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const t = performance.now() / 1000;
    if (marker.current) {
      marker.current.rotation.y = t * 1.2;
      marker.current.position.y = 2.2 + Math.sin(t * 2.5) * 0.35;
    }
  });
  if (!a) return null;
  const cx = (a.x0 + a.x1 + 1) / 2;
  const cz = (a.z0 + a.z1 + 1) / 2;
  return (
    <group position={[cx, 0, cz]}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[a.x1 - a.x0 + 1, a.z1 - a.z0 + 1]} />
        <meshLambertMaterial color="#e8d79c" />
      </mesh>
      <mesh ref={marker} geometry={BOX_GEO} material={blockMaterials('gold', null, 'normal')} scale={0.9} castShadow />
    </group>
  );
}

function Building({ id, grow }: { id: string; grow: boolean }) {
  const def = BUILDINGS.find((b) => b.id === id)!;
  const at = TOWN_LAYOUT.at.get(id) ?? [0, 0];
  const all = useMemo(() => def.build(), [def]);
  const still = useMemo(() => all.filter((v) => v.part !== 'blade'), [all]);
  const blades = useMemo(() => all.filter((v) => v.part === 'blade'), [all]);
  const isLighthouse = id === 'lighthouse';
  const light = isLighthouse ? all.find((v) => v.part === 'light') : undefined;
  const group = useRef<THREE.Group>(null);
  const bladeRef = useRef<THREE.Group>(null);
  const beam = useRef<THREE.Mesh>(null);
  const born = useRef(performance.now());
  useFrame((_, dt) => {
    const now = performance.now();
    if (group.current) {
      const t = (now - born.current) / 1000 - 0.6;
      const k = grow ? Math.max(0.001, Math.min(1, t / 1.4)) : 1;
      const e = 1 - Math.pow(1 - k, 3);
      group.current.scale.set(1, e, 1);
      group.current.position.y = def.bob ? Math.sin(now / 900) * 0.4 + 0.4 : 0;
    }
    if (bladeRef.current) bladeRef.current.rotation.z += dt * 0.9;
    if (beam.current) beam.current.rotation.y += dt * 1.2;
  });
  const pv = def.pivot ?? [0, 0, 0];
  return (
    <group position={[at[0], 0, at[1]]}>
      <group ref={group}>
        <Voxels voxels={still} />
        {blades.length > 0 && (
          <group position={[pv[0] + 0.5, pv[1] + 0.5, pv[2] + 0.5]}>
            <group ref={bladeRef}>
              <group position={[-(pv[0] + 0.5), -(pv[1] + 0.5), -(pv[2] + 0.5)]}>
                <Voxels voxels={blades} shadows={false} />
              </group>
            </group>
          </group>
        )}
        {light && (
          <group position={[light.p[0] + 0.5, light.p[1] + 0.5, light.p[2] + 0.5]}>
            <pointLight color="#ffd76a" intensity={6} distance={10} />
            <mesh ref={beam}>
              <boxGeometry args={[7, 0.25, 0.25]} />
              <meshBasicMaterial color="#fff3b0" transparent opacity={0.45} depthWrite={false} />
            </mesh>
          </group>
        )}
      </group>
    </group>
  );
}

/** 자유 건축 작품 전시 광장 */
function Plaza({ creation }: { creation: Board | null }) {
  const voxels = useMemo(() => {
    const v: Voxel[] = [];
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (Math.abs(x) === 3 || Math.abs(z) === 3) v.push({ p: [x, 0, z], t: 'stone' });
    if (creation) {
      const size = Math.round(Math.sqrt(creation.length));
      creation.forEach((col, i) => {
        const x = (i % size) - 2;
        const z = Math.floor(i / size) - 2;
        col.forEach((t, l) => v.push({ p: [x, l + 1, z], t }));
      });
      for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) v.push({ p: [x, 0, z], t: 'wool' });
    } else {
      for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) v.push({ p: [x, 0, z], t: 'sand' });
    }
    return v;
  }, [creation]);
  return (
    <group position={[-0.5, -0.6, -0.5]}>
      <Voxels voxels={voxels} />
    </group>
  );
}

/**
 * 마을 카메라: 손가락(마우스)으로 끌어서 돌리기, 두 손가락(휠)으로 확대·축소.
 * 가만히 두면 천천히 혼자 돌아감.
 */
function TownCamera() {
  const { gl, size } = useThree();
  const st = useRef({ az: 0.6, el: 0.62, zoom: 1, last: -1e9 });
  const cur = useRef({ az: 0.6, el: 0.62, zoom: 1 });

  useEffect(() => {
    const el = gl.domElement;
    const pts = new Map<number, { x: number; y: number }>();
    let pinch0 = 0;
    let zoom0 = 1;
    const onDown = (e: PointerEvent) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* 무시 */
      }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
        zoom0 = st.current.zoom;
      }
      st.current.last = performance.now();
    };
    const onMove = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      const p = { x: e.clientX, y: e.clientY };
      pts.set(e.pointerId, p);
      const s = st.current;
      s.last = performance.now();
      if (pts.size === 1) {
        s.az -= (p.x - prev.x) * 0.006;
        s.el = Math.max(0.2, Math.min(1.4, s.el + (p.y - prev.y) * 0.005));
      } else if (pts.size === 2 && pinch0 > 0) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        s.zoom = Math.max(0.35, Math.min(1.4, zoom0 * (pinch0 / d)));
      }
    };
    const onUp = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      pinch0 = 0;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const s = st.current;
      s.zoom = Math.max(0.35, Math.min(1.4, s.zoom * (1 + e.deltaY * 0.001)));
      s.last = performance.now();
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
    };
  }, [gl]);

  useFrame(({ camera }, dt) => {
    const s = st.current;
    // 5초 동안 안 만지면 천천히 자동 회전
    if (performance.now() - s.last > 5000) s.az += dt * 0.05;
    const c = cur.current;
    const k = 1 - Math.exp(-dt * 8);
    c.az += (s.az - c.az) * k;
    c.el += (s.el - c.el) * k;
    c.zoom += (s.zoom - c.zoom) * k;
    const aspect = size.width / Math.max(1, size.height);
    const d = SPAN * 2.05 * Math.max(1, 1.45 / aspect) * c.zoom;
    camera.position.set(Math.sin(c.az) * Math.cos(c.el) * d, Math.sin(c.el) * d, Math.cos(c.az) * Math.cos(c.el) * d);
    // 아래쪽 카드 영역을 피해 섬이 화면 위쪽에 오도록 살짝 아래를 바라봄
    camera.lookAt(0, -SPAN * 0.12 * c.zoom, 0);
  });
  return null;
}

export function TownScene({ built, growFrom, creation, nextId }: { built: string[]; growFrom: number; creation: Board | null; nextId?: string }) {
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.75]}
      camera={{ fov: 32, position: [40, 40, 40], near: 0.5, far: 600 }}
      gl={{ antialias: true, alpha: true }}
      style={{ touchAction: 'none', cursor: 'grab' }}
    >
      <TownCamera />
      <hemisphereLight args={['#e3f4ff', '#5a7d45', 0.9]} />
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[30, 50, 20]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-SPAN * 0.75}
        shadow-camera-right={SPAN * 0.75}
        shadow-camera-top={SPAN * 0.75}
        shadow-camera-bottom={-SPAN * 0.75}
        shadow-camera-far={200}
        shadow-bias={-0.0006}
      />
      <Island />
      <Trees />
      <Plaza creation={creation} />
      {BUILDINGS.filter((b) => built.includes(b.id)).map((b) => (
        <Building key={b.id} id={b.id} grow={built.indexOf(b.id) >= growFrom} />
      ))}
      {nextId && <NextLot id={nextId} />}
    </Canvas>
  );
}
