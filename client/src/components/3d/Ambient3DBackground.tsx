import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const FloatingHexDumbbell: React.FC<{
  position: [number, number, number];
  speed: number;
  phase: number;
  scrollRef: React.MutableRefObject<number>;
}> = ({ position, speed, phase, scrollRef }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const scroll = scrollRef.current;
    if (!groupRef.current) return;
    groupRef.current.position.y = position[1] + Math.sin(t * speed + phase) * 0.45 + scroll * 2.2;
    groupRef.current.rotation.x = t * 0.25 * speed + scroll * 1.4;
    groupRef.current.rotation.y = t * 0.32 * speed + phase;
    groupRef.current.rotation.z = Math.cos(t * 0.2 + phase) * 0.35;
  });

  return (
    <group ref={groupRef} position={position} scale={0.55}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, 1.0, 12]} />
        <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} transparent opacity={0.45} />
      </mesh>
      <mesh position={[-0.45, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.24, 0.24, 0.22, 6]} />
        <meshStandardMaterial color="#34D399" metalness={0.4} roughness={0.4} wireframe transparent opacity={0.35} />
      </mesh>
      <mesh position={[0.45, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.24, 0.24, 0.22, 6]} />
        <meshStandardMaterial color="#f05824" metalness={0.4} roughness={0.4} wireframe transparent opacity={0.35} />
      </mesh>
    </group>
  );
};

const ScrollReactiveField: React.FC<{ count?: number }> = ({ count = 110 }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const ring1Ref = useRef<THREE.Group>(null);
  const ring2Ref = useRef<THREE.Group>(null);
  const ring3Ref = useRef<THREE.Group>(null);
  const helixRef = useRef<THREE.Group>(null);
  const scrollRef = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollRef.current = window.scrollY / maxScroll;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const [positions, colors] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const color1 = new THREE.Color('#34D399');
    const color2 = new THREE.Color('#10B981');
    const color3 = new THREE.Color('#f05824');

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      pos[idx] = (Math.random() - 0.5) * 18;
      pos[idx + 1] = (Math.random() - 0.5) * 14;
      pos[idx + 2] = (Math.random() - 0.5) * 10 - 2.5;

      const c = i % 5 === 0 ? color3 : i % 2 === 0 ? color1 : color2;
      col[idx] = c.r;
      col[idx + 1] = c.g;
      col[idx + 2] = c.b;
    }
    return [pos, col];
  }, [count]);

  const helixNodes = useMemo(() => {
    const nodes: Array<{ pos: [number, number, number]; color: string }> = [];
    for (let i = 0; i < 20; i++) {
      const t = (i / 20) * Math.PI * 2.5;
      const y = (i - 10) * 0.42;
      nodes.push({ pos: [Math.cos(t) * 1.1, y, Math.sin(t) * 1.1], color: '#34D399' });
      nodes.push({ pos: [Math.cos(t + Math.PI) * 1.1, y, Math.sin(t + Math.PI) * 1.1], color: '#f05824' });
    }
    return nodes;
  }, []);

  useFrame((state) => {
    const time = state.clock.getElapsedTime();
    const scroll = scrollRef.current;

    // Smooth camera parallax reacting to scroll
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, -scroll * 2.2, 0.06);
    state.camera.rotation.z = THREE.MathUtils.lerp(state.camera.rotation.z, scroll * 0.08, 0.05);

    if (pointsRef.current) {
      pointsRef.current.rotation.y = time * 0.03 + scroll * 0.8;
      pointsRef.current.rotation.x = Math.sin(time * 0.02) * 0.08 + scroll * 0.3;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = time * 0.08 + scroll * 1.5;
      ring1Ref.current.rotation.x = 1.05 + Math.sin(time * 0.05) * 0.18;
      ring1Ref.current.position.y = 1.4 - scroll * 3.0;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -time * 0.06 - scroll * 1.2;
      ring2Ref.current.rotation.y = 0.6 + Math.cos(time * 0.04) * 0.15;
      ring2Ref.current.position.y = -1.6 + scroll * 2.4;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.x = time * 0.07 + scroll * 2.0;
      ring3Ref.current.rotation.y = time * 0.09;
    }
    if (helixRef.current) {
      helixRef.current.rotation.y = time * 0.16 + scroll * 2.6;
      helixRef.current.position.y = -0.5 + Math.sin(time * 0.25) * 0.2;
    }
  });

  return (
    <>
      <ambientLight intensity={0.45} />
      <pointLight position={[4, 4, 4]} intensity={1.2} color="#34D399" />
      <pointLight position={[-4, -2, 2]} intensity={0.9} color="#f05824" />

      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.07}
          vertexColors
          transparent
          opacity={0.72}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Orbital Kinetic Gyroscope Rings */}
      <group ref={ring1Ref} position={[3.8, 1.4, -4.5]}>
        <mesh>
          <torusGeometry args={[2.5, 0.016, 12, 72]} />
          <meshBasicMaterial color="#34D399" transparent opacity={0.28} wireframe />
        </mesh>
        <mesh rotation={[0.6, 0.4, 0]}>
          <torusGeometry args={[1.9, 0.012, 10, 64]} />
          <meshBasicMaterial color="#f05824" transparent opacity={0.22} wireframe />
        </mesh>
      </group>

      <group ref={ring2Ref} position={[-4.2, -1.6, -5.2]}>
        <mesh>
          <torusGeometry args={[3.2, 0.018, 12, 72]} />
          <meshBasicMaterial color="#10B981" transparent opacity={0.22} wireframe />
        </mesh>
      </group>

      <group ref={ring3Ref} position={[0, -3.5, -6.5]}>
        <mesh>
          <icosahedronGeometry args={[1.65, 1]} />
          <meshBasicMaterial color="#34D399" transparent opacity={0.14} wireframe />
        </mesh>
      </group>

      {/* Biomechanical Double Helix */}
      <group ref={helixRef} position={[-4.8, 0.2, -6.2]}>
        {helixNodes.map((n, i) => (
          <mesh key={i} position={n.pos}>
            <sphereGeometry args={[0.065, 8, 8]} />
            <meshBasicMaterial color={n.color} transparent opacity={0.38} />
          </mesh>
        ))}
      </group>

      {/* Floating 3D Hex Dumbbells in Background Space */}
      <FloatingHexDumbbell position={[4.5, -1.2, -4.0]} speed={0.55} phase={0.4} scrollRef={scrollRef} />
      <FloatingHexDumbbell position={[-3.8, 2.2, -4.8]} speed={0.42} phase={2.1} scrollRef={scrollRef} />
      <FloatingHexDumbbell position={[2.2, -3.8, -5.4]} speed={0.5} phase={4.0} scrollRef={scrollRef} />
    </>
  );
};

export const Ambient3DBackground: React.FC<{ density?: number }> = ({ density = 110 }) => {
  const isReduced = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('reduced-motion')
    );
  }, []);

  if (isReduced) {
    return (
      <div
        className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#132A1F]/35 via-[#0B1510] to-[#070D0A]"
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-gradient-to-b from-[#08120D] via-[#0B1611] to-[#070D0A] opacity-95" />
      <div className="absolute top-0 left-1/4 w-[520px] h-[520px] bg-[#2E9D63]/12 rounded-full blur-[140px]" />
      <div className="absolute top-1/2 right-1/5 w-[440px] h-[440px] bg-[#f05824]/8 rounded-full blur-[150px]" />
      <div className="absolute bottom-10 right-1/4 w-[600px] h-[600px] bg-[#10B981]/10 rounded-full blur-[160px]" />

      <Canvas
        camera={{ position: [0, 0, 5.5], fov: 58 }}
        gl={{ alpha: true, antialias: false, powerPreference: 'low-power' }}
        style={{ position: 'absolute', inset: 0 }}
      >
        <ScrollReactiveField count={density} />
      </Canvas>
    </div>
  );
};
