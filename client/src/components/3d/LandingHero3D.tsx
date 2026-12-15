import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Dumbbell } from 'lucide-react';
import { enhanceAnatomicalMaterials } from './muscleTextures';

const HeroSceneInner: React.FC<{ pointer: { x: number; y: number } }> = ({ pointer }) => {
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const [model, setModel] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    let active = true;
    const loader = new GLTFLoader();
    loader.load('/models/hero-athlete.glb', (gltf) => {
      if (!active) return;
      enhanceAnatomicalMaterials(gltf.scene);
      setModel(gltf.scene);
      if (gltf.animations?.length) {
        const mixer = new THREE.AnimationMixer(gltf.scene);
        mixer.clipAction(gltf.animations[0]).play();
        mixerRef.current = mixer;
      }
    });
    return () => {
      active = false;
      mixerRef.current?.stopAllAction();
    };
  }, []);

  useFrame((state, delta) => {
    mixerRef.current?.update(delta);
    if (groupRef.current) {
      const targetRotY = pointer.x * 0.35 + Math.sin(state.clock.elapsedTime * 0.45) * 0.15;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY,
        0.05
      );
    }
  });

  return (
    <>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#f4f7fa', '#0b1610', 1.1]} />
      <directionalLight position={[2.8, 4.8, 4.0]} intensity={2.0} color="#fffaf5" castShadow />
      <directionalLight position={[-2.8, 2.2, 3.0]} intensity={0.85} color="#dbeafe" />
      <directionalLight position={[-3, 2, -2.5]} intensity={1.1} color="#34D399" />
      <directionalLight position={[2.5, 1.5, -2.8]} intensity={0.65} color="#f97316" />

      <group ref={groupRef} position={[0, -0.88, 0]}>
        {model && <primitive object={model} />}
        {/* Emerald Pedestal Ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
          <ringGeometry args={[0.72, 0.82, 48]} />
          <meshStandardMaterial color="#34D399" emissive="#1c6e44" emissiveIntensity={0.6} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <circleGeometry args={[0.72, 48]} />
          <meshStandardMaterial color="#13221a" roughness={0.8} />
        </mesh>
      </group>
    </>
  );
};

export const LandingHero3D: React.FC = () => {
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [hasWebGL, setHasWebGL] = useState(true);

  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }, []);

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      setHasWebGL(Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl')));
    } catch {
      setHasWebGL(false);
    }
  }, []);

  if (!hasWebGL || reducedMotion) {
    return (
      <div className="ft-card-elevated h-[340px] sm:h-[420px] flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#11241B] via-[#14231B] to-[#0D1712]">
        <div className="w-16 h-16 rounded-2xl bg-[#2E9D63]/20 border border-[#34D399]/40 flex items-center justify-center mb-4">
          <Dumbbell className="w-8 h-8 text-[#34D399]" />
        </div>
        <h3 className="text-lg font-bold text-[#F4F7F5]">Rigged 3D Exercise Biomechanics</h3>
        <p className="text-sm text-[#9BB3A4] mt-2 max-w-sm">
          Interactive 3D athlete demonstrations with dumbbells, barbells, and mats load inside your
          Exercise Library.
        </p>
      </div>
    );
  }

  return (
    <div
      className="ft-card-elevated relative h-[340px] sm:h-[430px] overflow-hidden bg-gradient-to-br from-[#112219] via-[#0F1B15] to-[#0B140F]"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        setPointer({ x, y });
      }}
    >
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 0.35, 2.75], fov: 40 }}>
        <HeroSceneInner pointer={pointer} />
      </Canvas>
      <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 rounded-xl bg-[#0D1712]/80 border border-[#233B2E] backdrop-blur text-[11px] sm:text-xs text-[#9BB3A4]">
        <span>Anatomical 3D Athlete Rig • Move cursor for parallax</span>
        <span className="text-[#34D399] font-semibold">Ecorche 3D</span>
      </div>
    </div>
  );
};
