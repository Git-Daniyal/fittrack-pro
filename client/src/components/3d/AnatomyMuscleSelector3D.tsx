import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RotateCcw, Crosshair, Sparkles } from 'lucide-react';
import { enhanceAnatomicalMaterials, getMuscleFiberMaps } from './muscleTextures';

export const INTERACTIVE_MUSCLES = [
  'Chest',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Back',
  'Core',
  'Glutes',
  'Quads',
  'Hamstrings',
  'Calves',
] as const;

export type InteractiveMuscle = (typeof INTERACTIVE_MUSCLES)[number];

const BACK_FACING_MUSCLES = new Set<string>(['Back', 'Triceps', 'Glutes', 'Hamstrings', 'Calves']);

const MESH_TO_MUSCLE: Record<string, InteractiveMuscle> = {
  Muscle_Chest: 'Chest',
  Muscle_Shoulders: 'Shoulders',
  Muscle_Biceps: 'Biceps',
  Muscle_Triceps: 'Triceps',
  Muscle_Back: 'Back',
  Muscle_Core: 'Core',
  Muscle_Glutes: 'Glutes',
  Muscle_Quads: 'Quads',
  Muscle_Hamstrings: 'Hamstrings',
  Muscle_Calves: 'Calves',
};

type CameraPreset = 'front' | 'angle' | 'back';

const PRESET_POSITIONS: Record<CameraPreset, [number, number, number]> = {
  front: [0, 1.05, 2.55],
  angle: [1.55, 1.15, 2.15],
  back: [0, 1.05, -2.55],
};

interface InteractiveAnatomyProps {
  selectedMuscle: string;
  hoveredMuscle: InteractiveMuscle | null;
  cameraPreset: CameraPreset;
  presetNonce: number;
  onHoverMuscle: (muscle: InteractiveMuscle | null) => void;
  onSelectMuscle: (muscle: InteractiveMuscle) => void;
}

const InteractiveAnatomyModel: React.FC<InteractiveAnatomyProps> = ({
  selectedMuscle,
  hoveredMuscle,
  cameraPreset,
  presetNonce,
  onHoverMuscle,
  onSelectMuscle,
}) => {
  const [sceneObj, setSceneObj] = useState<THREE.Object3D | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const controlsRef = useRef<any>(null);
  const targetCamPos = useRef<THREE.Vector3 | null>(null);
  const { camera, gl } = useThree();

  const muscleMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());

  const { neutralMat, hoverMat, selectedMat } = useMemo(() => {
    const { bumpMap, roughnessMap } = getMuscleFiberMaps();
    const neutral = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#aeb8c2'),
      roughness: 0.42,
      metalness: 0.12,
      bumpMap: bumpMap || undefined,
      bumpScale: 0.011,
      roughnessMap: roughnessMap || undefined,
    });
    const hover = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ff7a45'),
      emissive: new THREE.Color('#c2410c'),
      emissiveIntensity: 0.55,
      roughness: 0.36,
      metalness: 0.10,
      bumpMap: bumpMap || undefined,
      bumpScale: 0.014,
      roughnessMap: roughnessMap || undefined,
    });
    const selected = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f05824'),
      emissive: new THREE.Color('#ea580c'),
      emissiveIntensity: 0.72,
      roughness: 0.34,
      metalness: 0.08,
      bumpMap: bumpMap || undefined,
      bumpScale: 0.015,
      roughnessMap: roughnessMap || undefined,
    });
    return { neutralMat: neutral, hoverMat: hover, selectedMat: selected };
  }, []);

  useEffect(() => {
    let active = true;
    const loader = new GLTFLoader();
    loader.load('/models/standing-idle.glb', (gltf) => {
      if (!active) return;
      const root = gltf.scene;
      enhanceAnatomicalMaterials(root);

      const map = new Map<string, THREE.Mesh>();
      root.traverse((obj: any) => {
        if (obj.isMesh || obj.isSkinnedMesh) {
          const muscle = MESH_TO_MUSCLE[obj.name];
          if (muscle) {
            map.set(obj.name, obj);
          }
        }
      });
      muscleMeshesRef.current = map;
      setSceneObj(root);

      if (gltf.animations?.length) {
        const mixer = new THREE.AnimationMixer(root);
        mixer.clipAction(gltf.animations[0]).play();
        mixerRef.current = mixer;
      }
    });

    return () => {
      active = false;
      mixerRef.current?.stopAllAction();
    };
  }, []);

  // Update muscle material highlights whenever selection or hover changes
  useEffect(() => {
    muscleMeshesRef.current.forEach((mesh, meshName) => {
      const muscle = MESH_TO_MUSCLE[meshName];
      if (!muscle) return;
      if (selectedMuscle === muscle) {
        mesh.material = selectedMat;
      } else if (hoveredMuscle === muscle) {
        mesh.material = hoverMat;
      } else {
        mesh.material = neutralMat;
      }
    });
  }, [selectedMuscle, hoveredMuscle, sceneObj, neutralMat, hoverMat, selectedMat]);

  // Smooth camera transition when user toggles Front / Angle / Back or picks a back muscle
  useEffect(() => {
    const pos = PRESET_POSITIONS[cameraPreset];
    targetCamPos.current = new THREE.Vector3(pos[0], pos[1], pos[2]);
  }, [cameraPreset, presetNonce]);

  useEffect(() => {
    gl.domElement.style.cursor = hoveredMuscle ? 'pointer' : 'grab';
    return () => {
      gl.domElement.style.cursor = 'auto';
    };
  }, [hoveredMuscle, gl]);

  useFrame((_state, delta) => {
    mixerRef.current?.update(delta);
    if (targetCamPos.current && controlsRef.current) {
      camera.position.lerp(targetCamPos.current, 0.12);
      controlsRef.current.update();
      if (camera.position.distanceTo(targetCamPos.current) < 0.03) {
        targetCamPos.current = null;
      }
    }
  });

  const resolveMuscleFromEvent = (e: ThreeEvent<PointerEvent | MouseEvent>): InteractiveMuscle | null => {
    let curr: THREE.Object3D | null = e.object;
    while (curr) {
      if (curr.name && MESH_TO_MUSCLE[curr.name]) {
        return MESH_TO_MUSCLE[curr.name];
      }
      curr = curr.parent;
    }
    return null;
  };

  return (
    <>
      <ambientLight intensity={0.58} />
      <hemisphereLight args={['#f4f7fa', '#0b1610', 1.15]} />
      <directionalLight position={[3.2, 5.2, 4.4]} intensity={2.0} color="#fffaf5" castShadow />
      <directionalLight position={[-3.2, 2.2, 3.0]} intensity={0.85} color="#dbeafe" />
      <directionalLight position={[0, 2.8, -4.0]} intensity={1.4} color="#e2e8f0" />
      <directionalLight position={[-3.5, 2.5, -2.5]} intensity={0.9} color="#34D399" />

      {/* Studio Floor Pedestal */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.004, 0]}>
        <circleGeometry args={[1.35, 48]} />
        <meshStandardMaterial color="#0e1b14" roughness={0.75} metalness={0.15} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <ringGeometry args={[1.05, 1.09, 48]} />
        <meshBasicMaterial color="#34D399" transparent opacity={0.45} />
      </mesh>

      {sceneObj && (
        <primitive
          object={sceneObj}
          onPointerMove={(e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            const m = resolveMuscleFromEvent(e);
            if (m !== hoveredMuscle) onHoverMuscle(m);
          }}
          onPointerOut={() => onHoverMuscle(null)}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            if (e.delta > 6) return; // Ignore camera orbit drags
            e.stopPropagation();
            const m = resolveMuscleFromEvent(e);
            if (m) onSelectMuscle(m);
          }}
        />
      )}

      <OrbitControls
        ref={controlsRef}
        target={[0, 0.92, 0]}
        enableDamping
        dampingFactor={0.08}
        minDistance={1.5}
        maxDistance={4.0}
        maxPolarAngle={Math.PI / 2 - 0.03}
      />
    </>
  );
};

interface AnatomyMuscleSelector3DProps {
  selectedMuscle: string;
  onSelectMuscle: (muscle: string) => void;
  exerciseCounts?: Record<string, number>;
  compact?: boolean;
}

export const AnatomyMuscleSelector3D: React.FC<AnatomyMuscleSelector3DProps> = ({
  selectedMuscle,
  onSelectMuscle,
  exerciseCounts = {},
  compact = false,
}) => {
  const [hoveredMuscle, setHoveredMuscle] = useState<InteractiveMuscle | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('angle');
  const [presetNonce, setPresetNonce] = useState(0);

  const webglOk = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      const c = document.createElement('canvas');
      return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch {
      return false;
    }
  }, []);

  const handleMusclePick = (muscle: InteractiveMuscle) => {
    if (selectedMuscle === muscle) {
      onSelectMuscle('all');
    } else {
      onSelectMuscle(muscle);
      if (BACK_FACING_MUSCLES.has(muscle)) {
        setCameraPreset('back');
        setPresetNonce((n) => n + 1);
      } else if (cameraPreset === 'back') {
        setCameraPreset('front');
        setPresetNonce((n) => n + 1);
      }
    }
  };

  const activeLabel = hoveredMuscle || (selectedMuscle !== 'all' ? selectedMuscle : null);
  const activeCount = activeLabel ? exerciseCounts[activeLabel] ?? 0 : null;

  return (
    <div className="ft-card overflow-hidden border border-[#233B2E] flex flex-col">
      {/* Header Bar */}
      <div className="px-4 py-3 bg-[#101D16] border-b border-[#233B2E] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#f05824]/20 border border-[#f05824]/40 flex items-center justify-center">
            <Crosshair className="w-4 h-4 text-[#ff7a45]" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-[#F4F7F5]">
              Interactive 3D Muscle Selector
            </h3>
            <p className="text-[11px] text-[#9BB3A4]">
              Click any muscle on the 3D anatomy model to view its exercises
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {(['front', 'angle', 'back'] as CameraPreset[]).map((view) => (
            <button
              key={view}
              type="button"
              onClick={() => {
                setCameraPreset(view);
                setPresetNonce((n) => n + 1);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition ${
                cameraPreset === view
                  ? 'bg-[#2E9D63] text-white'
                  : 'bg-[#1A2C22] text-[#9BB3A4] hover:text-white'
              }`}
            >
              {view === 'angle' ? '3/4' : view}
            </button>
          ))}
          {selectedMuscle !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectMuscle('all')}
              className="px-2.5 py-1 rounded-lg bg-[#f05824]/20 border border-[#f05824]/40 text-[11px] font-semibold text-[#ff936b] hover:bg-[#f05824]/30 flex items-center gap-1 transition"
            >
              <RotateCcw className="w-3 h-3" /> All
            </button>
          )}
        </div>
      </div>

      {/* Interactive 3D Viewport */}
      <div
        className={`relative w-full ${
          compact ? 'h-72' : 'h-80 sm:h-[360px]'
        } bg-gradient-to-b from-[#09130D] via-[#0E1B14] to-[#12231A]`}
      >
        {webglOk ? (
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: PRESET_POSITIONS.angle, fov: 40 }}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = 1.15;
            }}
          >
            <color attach="background" args={['#09130e']} />
            <fog attach="fog" args={['#09130e', 4.5, 11]} />
            <InteractiveAnatomyModel
              selectedMuscle={selectedMuscle}
              hoveredMuscle={hoveredMuscle}
              cameraPreset={cameraPreset}
              presetNonce={presetNonce}
              onHoverMuscle={setHoveredMuscle}
              onSelectMuscle={handleMusclePick}
            />
          </Canvas>
        ) : (
          <div className="w-full h-full flex items-center justify-center p-4 text-xs text-[#9BB3A4]">
            WebGL unavailable — use the muscle buttons below to filter exercises.
          </div>
        )}

        {/* Live Floating Muscle Tooltip */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <span className="px-2.5 py-1 rounded-lg bg-[#0D1712]/85 border border-[#233B2E] text-[11px] text-[#9BB3A4] backdrop-blur">
            Drag to rotate • Click muscle
          </span>
          {activeLabel && (
            <span className="px-3 py-1 rounded-lg bg-[#f05824]/90 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 backdrop-blur">
              <Sparkles className="w-3.5 h-3.5" />
              {activeLabel}
              {activeCount !== null && (
                <span className="text-[10px] bg-black/25 px-1.5 py-0.5 rounded">
                  {activeCount} {activeCount === 1 ? 'exercise' : 'exercises'}
                </span>
              )}
            </span>
          )}
        </div>
      </div>

      {/* Quick Accessible Muscle Chips (Synced with 3D model & dropdown) */}
      <div className="p-3 bg-[#0E1913] border-t border-[#233B2E] flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onSelectMuscle('all')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
            selectedMuscle === 'all'
              ? 'bg-[#2E9D63] border-[#34D399] text-white'
              : 'bg-[#14231B] border-[#233B2E] text-[#9BB3A4] hover:text-white'
          }`}
        >
          All Muscles
        </button>
        {INTERACTIVE_MUSCLES.map((m) => {
          const active = selectedMuscle === m;
          const count = exerciseCounts[m] ?? 0;
          return (
            <button
              key={m}
              type="button"
              onClick={() => handleMusclePick(m)}
              onMouseEnter={() => setHoveredMuscle(m)}
              onMouseLeave={() => setHoveredMuscle(null)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition flex items-center gap-1 ${
                active
                  ? 'bg-[#f05824] border-[#ff7a45] text-white shadow-[0_0_12px_rgba(240,88,36,0.35)]'
                  : 'bg-[#14231B] border-[#233B2E] text-[#C6D6CC] hover:border-[#f05824]/60 hover:text-white'
              }`}
            >
              <span>{m}</span>
              {count > 0 && (
                <span className={`text-[10px] ${active ? 'text-white/90' : 'text-[#9BB3A4]'}`}>
                  ({count})
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
