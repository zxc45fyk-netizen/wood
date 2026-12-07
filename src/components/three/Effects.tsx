import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../../store';
import type { Effect } from '../../types';

const PARTICLE_GEO = new THREE.BoxGeometry(0.12, 0.12, 0.12);
const SHELL_GEO = new THREE.BoxGeometry(1, 1, 1);

/** 블록을 놓을 때 먼지 파티클 / 뺄 때 '뽁' 팝 효과 */
function Burst({ e }: { e: Effect }) {
  const group = useRef<THREE.Group>(null);
  const shell = useRef<THREE.Mesh>(null);
  const born = useRef(performance.now());
  const count = e.kind === 'dust' ? 14 : 10;
  const parts = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const sp = e.kind === 'dust' ? 1.6 + Math.random() * 1.2 : 2 + Math.random() * 1.5;
        return {
          v: new THREE.Vector3(Math.cos(a) * sp, e.kind === 'dust' ? 0.8 + Math.random() * 1.2 : 2 + Math.random() * 2, Math.sin(a) * sp),
          s: 0.6 + Math.random() * 0.8,
        };
      }),
    [count, e.kind],
  );
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: e.kind === 'dust' ? '#f3ead8' : e.color, transparent: true }),
    [e.kind, e.color],
  );
  const shellMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }),
    [],
  );
  useFrame(() => {
    const t = (performance.now() - born.current) / 1000;
    const g = group.current;
    if (!g) return;
    const life = e.kind === 'dust' ? 0.8 : 0.6;
    const k = Math.min(1, t / life);
    g.children.forEach((c, i) => {
      if (c === shell.current) return;
      const p = parts[i];
      if (!p) return;
      c.position.set(p.v.x * t, p.v.y * t - 4.5 * t * t, p.v.z * t);
      const sc = p.s * (1 - k);
      c.scale.setScalar(Math.max(0.001, sc));
    });
    mat.opacity = 1 - k;
    if (shell.current) {
      const s = 1 + k * 0.6;
      shell.current.scale.setScalar(s);
      shellMat.opacity = 0.7 * (1 - k);
    }
  });
  return (
    <group ref={group} position={e.pos}>
      {parts.map((_, i) => (
        <mesh key={i} geometry={PARTICLE_GEO} material={mat} />
      ))}
      {e.kind === 'pop' && <mesh ref={shell} geometry={SHELL_GEO} material={shellMat} />}
    </group>
  );
}

export function Effects() {
  const effects = useGame((s) => s.effects);
  return (
    <>
      {effects.map((e) => (
        <Burst key={e.id} e={e} />
      ))}
    </>
  );
}
