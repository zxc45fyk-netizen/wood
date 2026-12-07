import { useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Board, BlockType } from '../../types';
import { BUILDINGS, type Voxel } from '../../lib/buildings';
import { BOX_GEO, blockMaterials } from './materials';

const ISLAND_MIN = -12;
const ISLAND_MAX = 11;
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
  const voxels = useMemo(() => {
    const v: Voxel[] = [];
    for (let x = ISLAND_MIN; x <= ISLAND_MAX; x++)
      for (let z = ISLAND_MIN; z <= ISLAND_MAX; z++) {
        v.push({ p: [x, -1, z], t: 'grass' });
        // 둥근 섬 모양 아래층
        const r = Math.hypot(x + 0.5, z + 0.5);
        if (r < 10.5) v.push({ p: [x, -2, z], t: 'stone' });
        if (r < 7) v.push({ p: [x, -3, z], t: 'stone' });
      }
    // 가운데 십자 길
    for (let i = ISLAND_MIN; i <= ISLAND_MAX; i++) {
      if (i < -3 || i > 3) {
        v.push({ p: [i, -0.94, 0] as [number, number, number], t: 'sand' });
        v.push({ p: [0, -0.94, i] as [number, number, number], t: 'sand' });
      }
    }
    return v;
  }, []);
  // 길은 얇게 보이도록 살짝만 올린다
  return (
    <group>
      <Voxels voxels={voxels.filter((v) => v.t !== 'sand')} />
      <group scale={[1, 0.08, 1]} position={[0, -0.02, 0]}>
        <Voxels voxels={voxels.filter((v) => v.t === 'sand').map((v) => ({ ...v, p: [v.p[0], 0, v.p[2]] }))} shadows={false} />
      </group>
    </group>
  );
}

function Trees() {
  const voxels = useMemo(() => {
    const spots: [number, number][] = [
      [-12, 0], [10, 10], [-1, 10], [10, -3], [-5, 2], [2, 6], [11, -11], [-12, 11],
    ];
    const v: Voxel[] = [];
    spots.forEach(([x, z]) => {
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

/** 아직 짓지 않은 건물 자리 (모래 터) */
function Lot({ at }: { at: [number, number] }) {
  return (
    <mesh position={[at[0] + 1.5, 0.03, at[1] + 1.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[3, 3]} />
      <meshLambertMaterial color="#e8d79c" />
    </mesh>
  );
}

function Building({ id, grow }: { id: string; grow: boolean }) {
  const def = BUILDINGS.find((b) => b.id === id)!;
  const all = useMemo(() => def.build(), [def]);
  const still = useMemo(() => all.filter((v) => !v.part), [all]);
  const blades = useMemo(() => all.filter((v) => v.part === 'blade'), [all]);
  const light = all.find((v) => v.part === 'light');
  const group = useRef<THREE.Group>(null);
  const bladeRef = useRef<THREE.Group>(null);
  const beam = useRef<THREE.Mesh>(null);
  const born = useRef(performance.now());
  useFrame((_, dt) => {
    if (group.current) {
      const t = (performance.now() - born.current) / 1000 - 0.6;
      const k = grow ? Math.max(0.001, Math.min(1, t / 1.4)) : 1;
      const e = 1 - Math.pow(1 - k, 3);
      group.current.scale.set(1, e, 1);
    }
    if (bladeRef.current) bladeRef.current.rotation.z += dt * 0.9;
    if (beam.current) beam.current.rotation.y += dt * 1.2;
  });
  const pv = def.pivot ?? [0, 0, 0];
  return (
    <group ref={group} position={[def.at[0], 0, def.at[1]]}>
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
    <group position={[-0.5, -0.6, -0.5]} scale={[1, 1, 1]}>
      <Voxels voxels={voxels} />
    </group>
  );
}

function TownCamera() {
  useFrame(({ camera, size }) => {
    const t = performance.now() / 1000;
    const az = t * 0.05 + 0.6;
    const el = 0.6;
    // 화면이 좁으면 더 멀리서 보기
    const aspect = size.width / Math.max(1, size.height);
    const d = 52 * Math.max(1, 1.45 / aspect);
    camera.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
    // 아래쪽 카드 영역을 피해 섬이 화면 위쪽에 오도록 살짝 아래를 바라봄
    camera.lookAt(0, -3, 0);
  });
  return null;
}

export function TownScene({ built, growFrom, creation }: { built: string[]; growFrom: number; creation: Board | null }) {
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.75]}
      camera={{ fov: 32, position: [20, 20, 20], near: 0.5, far: 300 }}
      gl={{ antialias: true, alpha: true }}
      style={{ touchAction: 'none' }}
    >
      <TownCamera />
      <hemisphereLight args={['#e3f4ff', '#5a7d45', 0.9]} />
      <ambientLight intensity={0.5} />
      <directionalLight
        position={[18, 30, 12]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0006}
      />
      <Island />
      <Trees />
      <Plaza creation={creation} />
      {BUILDINGS.map((b) =>
        built.includes(b.id) ? (
          <Building key={b.id} id={b.id} grow={built.indexOf(b.id) >= growFrom} />
        ) : (
          <Lot key={b.id} at={b.at} />
        ),
      )}
    </Canvas>
  );
}
