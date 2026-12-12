import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Scroll-triggered 3D perspective entrance wrapper for Landing Page sections.
 */
export const Scroll3DSection: React.FC<{
  children: React.ReactNode;
  className?: string;
  id?: string;
  delayMs?: number;
}> = ({ children, className = '', id, delayMs = 0 }) => {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <section
      ref={ref}
      id={id}
      style={{
        perspective: '1200px',
        transitionDelay: `${delayMs}ms`,
      }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        visible
          ? 'opacity-100 translate-y-0 [transform:perspective(1200px)_rotateX(0deg)_scale(1)]'
          : 'opacity-0 translate-y-8 [transform:perspective(1200px)_rotateX(8deg)_scale(0.97)]'
      } ${className}`}
    >
      {children}
    </section>
  );
};

/**
 * Interactive 3D mouse-tilt card with subtle specular light follow.
 */
export const Tilt3DCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}> = ({ children, className = '', intensity = 8 }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState('perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');
  const [glow, setGlow] = useState({ x: 50, y: 50, active: false });

  const reduced = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduced || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * intensity;
    const ry = (px - 0.5) * intensity;
    setTransform(`perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale3d(1.015,1.015,1.015)`);
    setGlow({ x: px * 100, y: py * 100, active: true });
  };

  const handleLeave = () => {
    setTransform('perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');
    setGlow((g) => ({ ...g, active: false }));
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform,
        transformStyle: 'preserve-3d',
        transition: glow.active ? 'transform 120ms ease-out' : 'transform 450ms ease-out',
      }}
      className={`relative overflow-hidden ${className}`}
    >
      {glow.active && !reduced && (
        <div
          className="pointer-events-none absolute inset-0 z-10 opacity-40 transition-opacity"
          style={{
            background: `radial-gradient(circle at ${glow.x}% ${glow.y}%, rgba(52, 211, 153, 0.22), transparent 55%)`,
          }}
        />
      )}
      {children}
    </div>
  );
};

const MacroOrbitScene: React.FC<{ protein: number; carbs: number; fat: number }> = ({
  protein,
  carbs,
  fat,
}) => {
  const coreRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const ring3Ref = useRef<THREE.Mesh>(null);

  const total = Math.max(1, protein + carbs + fat);
  const pScale = 0.78 + (protein / total) * 0.55;
  const cScale = 0.78 + (carbs / total) * 0.55;
  const fScale = 0.78 + (fat / total) * 0.55;

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (coreRef.current) {
      coreRef.current.rotation.y = t * 0.5;
      coreRef.current.rotation.x = Math.sin(t * 0.4) * 0.3;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * 0.65;
      ring1Ref.current.rotation.x = 1.05 + Math.sin(t * 0.35) * 0.2;
      ring1Ref.current.scale.setScalar(THREE.MathUtils.lerp(ring1Ref.current.scale.x, pScale, 0.08));
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -t * 0.52;
      ring2Ref.current.rotation.y = 0.9 + Math.cos(t * 0.3) * 0.25;
      ring2Ref.current.scale.setScalar(THREE.MathUtils.lerp(ring2Ref.current.scale.x, cScale, 0.08));
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.x = t * 0.58;
      ring3Ref.current.rotation.y = -t * 0.4;
      ring3Ref.current.scale.setScalar(THREE.MathUtils.lerp(ring3Ref.current.scale.x, fScale, 0.08));
    }
  });

  return (
    <>
      <ambientLight intensity={0.6} />
      <pointLight position={[2.5, 3, 3]} intensity={1.8} color="#34D399" />
      <pointLight position={[-2.5, -2, 2]} intensity={1.2} color="#f05824" />

      <mesh ref={coreRef}>
        <icosahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial
          color="#34D399"
          emissive="#10B981"
          emissiveIntensity={0.45}
          metalness={0.5}
          roughness={0.25}
          wireframe
        />
      </mesh>

      {/* Protein Ring (Emerald) */}
      <mesh ref={ring1Ref}>
        <torusGeometry args={[0.88, 0.036, 16, 64]} />
        <meshStandardMaterial color="#34D399" emissive="#10B981" emissiveIntensity={0.5} metalness={0.6} roughness={0.2} />
      </mesh>

      {/* Carbs Ring (Amber) */}
      <mesh ref={ring2Ref}>
        <torusGeometry args={[1.05, 0.032, 16, 64]} />
        <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.4} metalness={0.6} roughness={0.25} />
      </mesh>

      {/* Fat Ring (Anatomical Ember Orange) */}
      <mesh ref={ring3Ref}>
        <torusGeometry args={[1.22, 0.028, 16, 64]} />
        <meshStandardMaterial color="#f05824" emissive="#c2410c" emissiveIntensity={0.45} metalness={0.6} roughness={0.25} />
      </mesh>
    </>
  );
};

/**
 * Interactive 3D Macro Orbit visualizer that scales with live nutrient calculations.
 */
export const NutritionMacro3DOrb: React.FC<{
  protein: number;
  carbs: number;
  fat: number;
}> = ({ protein, carbs, fat }) => {
  const webglOk = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      const c = document.createElement('canvas');
      return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch {
      return false;
    }
  }, []);

  if (!webglOk) return null;

  return (
    <div className="relative h-44 w-full rounded-2xl bg-[#09130D]/90 border border-[#233B2E] overflow-hidden">
      <Canvas camera={{ position: [0, 0, 3.2], fov: 42 }} dpr={[1, 1.5]} gl={{ alpha: true, antialias: true }}>
        <MacroOrbitScene protein={protein} carbs={carbs} fat={fat} />
      </Canvas>
      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[10px] text-[#9BB3A4] pointer-events-none">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#34D399]" /> Protein</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Carbs</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#f05824]" /> Fat</span>
      </div>
    </div>
  );
};
