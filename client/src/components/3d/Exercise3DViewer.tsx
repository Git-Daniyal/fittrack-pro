import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Play, Pause, RotateCcw, Gauge, Eye, AlertTriangle } from 'lucide-react';
import { enhanceAnatomicalMaterials } from './muscleTextures';

function checkWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface LoadedModelProps {
  assetUrl: string;
  animationKey: string;
  playing: boolean;
  speed: number;
  replayNonce: number;
  onProgress: (pct: number) => void;
  onLoaded: (clips: string[]) => void;
  onError: (msg: string) => void;
}

const LoadedGlbModel: React.FC<LoadedModelProps> = ({
  assetUrl,
  animationKey,
  playing,
  speed,
  replayNonce,
  onProgress,
  onLoaded,
  onError,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const [sceneObj, setSceneObj] = useState<THREE.Object3D | null>(null);
  const [clips, setClips] = useState<THREE.AnimationClip[]>([]);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    onProgress(15);

    loader.load(
      assetUrl,
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.x, size.y, size.z, 0.01);
        if (maxDim > 3.2 || maxDim < 0.4) {
          const scaleFactor = 1.75 / maxDim;
          root.scale.setScalar(scaleFactor);
          box.setFromObject(root);
        }
        const center = new THREE.Vector3();
        box.getCenter(center);
        root.position.x -= center.x;
        root.position.z -= center.z;
        root.position.y -= box.min.y;

        enhanceAnatomicalMaterials(root);

        setSceneObj(root);
        setClips(gltf.animations || []);
        onProgress(100);
        onLoaded((gltf.animations || []).map((c) => c.name));
      },
      (evt) => {
        if (cancelled) return;
        if (evt.total > 0) {
          onProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 100)));
        }
      },
      (err) => {
        if (cancelled) return;
        onError(err instanceof Error ? err.message : 'Unable to load 3D model file.');
      }
    );

    return () => {
      cancelled = true;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
    };
  }, [assetUrl]);

  useEffect(() => {
    if (!sceneObj || clips.length === 0) return;
    const mixer = new THREE.AnimationMixer(sceneObj);
    mixerRef.current = mixer;

    const chosen =
      clips.find((c) => c.name.toLowerCase() === animationKey.toLowerCase()) || clips[0];
    const action = mixer.clipAction(chosen);
    action.reset();
    action.play();
    actionRef.current = action;

    return () => {
      mixer.stopAllAction();
    };
  }, [sceneObj, clips, animationKey, replayNonce]);

  useFrame((_state, delta) => {
    if (mixerRef.current && playing) {
      mixerRef.current.update(delta * speed);
    }
  });

  if (!sceneObj) return null;
  return (
    <group ref={groupRef}>
      <primitive object={sceneObj} />
    </group>
  );
};

interface Exercise3DViewerProps {
  assetUrl: string;
  animationKey: string;
  exerciseName: string;
  equipment: string;
  posterLabel?: string;
  compact?: boolean;
  isIdle?: boolean;
  onClipsDiscovered?: (clips: string[]) => void;
}

export const Exercise3DViewer: React.FC<Exercise3DViewerProps> = ({
  assetUrl,
  animationKey,
  exerciseName,
  equipment,
  posterLabel,
  compact = false,
  isIdle = false,
  onClipsDiscovered,
}) => {
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [replayNonce, setReplayNonce] = useState(0);
  const [progress, setProgress] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [posterMode, setPosterMode] = useState(false);
  const controlsRef = useRef<any>(null);

  const webglOk = useMemo(() => checkWebGLAvailable(), []);
  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('reduced-motion')
    );
  }, []);

  useEffect(() => {
    setLoadError(null);
    setProgress(0);
    if (prefersReducedMotion) {
      setPlaying(false);
    }
  }, [assetUrl, prefersReducedMotion]);

  const handleResetCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.reset();
    }
  };

  const cycleSpeed = () => {
    const speeds = [0.25, 0.5, 1, 1.5];
    const nextIdx = (speeds.indexOf(speed) + 1) % speeds.length;
    setSpeed(speeds[nextIdx]);
  };

  const showFallbackPoster = !webglOk || posterMode || Boolean(loadError);

  const fallbackPanel = (
    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0F1E16] via-[#14231B] to-[#0A130E]">
      <div className="w-16 h-16 rounded-2xl bg-[#1A2C22] border border-[#2E9D63]/40 flex items-center justify-center mb-3">
        <Eye className="w-8 h-8 text-[#34D399]" />
      </div>
      <h4 className="text-base font-bold text-[#F4F7F5]">{exerciseName}</h4>
      <p className="text-xs text-[#9BB3A4] mt-1 max-w-xs">
        {loadError
          ? `3D asset preview unavailable (${loadError}).`
          : !webglOk
          ? 'WebGL is unavailable on this browser/device; showing accessible exercise poster.'
          : posterLabel || `Equipment: ${equipment} • Animation key: ${animationKey}`}
      </p>
      {webglOk && posterMode && (
        <button
          type="button"
          onClick={() => setPosterMode(false)}
          className="mt-4 ft-btn-primary text-xs px-3 py-2"
        >
          Resume Interactive 3D View
        </button>
      )}
    </div>
  );

  return (
    <div className="ft-card overflow-hidden flex flex-col border border-[#233B2E] shadow-xl">
      <div
        className={`relative w-full ${
          compact ? 'h-64' : 'h-72 sm:h-96'
        } bg-gradient-to-b from-[#09130D] via-[#0E1B14] to-[#12231A]`}
      >
        {showFallbackPoster ? (
          fallbackPanel
        ) : (
          <CanvasErrorBoundary fallback={fallbackPanel}>
            <Canvas
              shadows
              dpr={[1, 2]}
              camera={{ position: [1.85, 1.45, 2.35], fov: 42 }}
              gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
              onCreated={({ gl }) => {
                gl.toneMapping = THREE.ACESFilmicToneMapping;
                gl.toneMappingExposure = 1.15;
              }}
            >
              <color attach="background" args={['#09130e']} />
              <fog attach="fog" args={['#09130e', 4, 11]} />

              {/* Studio 3-Point Anatomical Lighting for Crisp Silver-Grey Muscle Striations & Orange Highlights */}
              <ambientLight intensity={0.55} />
              <hemisphereLight args={['#f4f7fa', '#0b1812', 1.1]} />
              <directionalLight
                position={[3.4, 5.4, 4.6]}
                intensity={2.05}
                color="#fffaf5"
                castShadow
                shadow-mapSize={[1024, 1024]}
                shadow-camera-near={0.5}
                shadow-camera-far={10}
                shadow-bias={-0.0005}
              />
              {/* Cool anatomical fill light for clear muscle separation */}
              <directionalLight position={[-3.4, 2.4, 3.2]} intensity={0.85} color="#dbeafe" />
              {/* Subtle rim lights for silhouette depth */}
              <directionalLight position={[-3.5, 3.2, -3.0]} intensity={1.1} color="#34D399" />
              <directionalLight position={[2.8, 1.8, -3.2]} intensity={0.65} color="#f97316" />

              {/* High-tech Gym Platform Floor */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.005, 0]}>
                <circleGeometry args={[2.4, 64]} />
                <meshStandardMaterial color="#0e1b14" roughness={0.7} metalness={0.15} />
              </mesh>
              {/* Glowing Outer Ring */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
                <ringGeometry args={[2.35, 2.39, 64]} />
                <meshBasicMaterial color="#34D399" transparent opacity={0.4} />
              </mesh>
              {/* Concentric Center Ring */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
                <ringGeometry args={[0.95, 0.98, 48]} />
                <meshBasicMaterial color="#2E9D63" transparent opacity={0.35} />
              </mesh>
              <gridHelper args={[4.4, 16, '#2E9D63', '#162b1e']} position={[0, 0.003, 0]} />

              <LoadedGlbModel
                assetUrl={assetUrl}
                animationKey={animationKey}
                playing={playing}
                speed={speed}
                replayNonce={replayNonce}
                onProgress={setProgress}
                onLoaded={(c) => onClipsDiscovered?.(c)}
                onError={(msg) => setLoadError(msg)}
              />

              <OrbitControls
                ref={controlsRef}
                target={[0, 0.9, 0]}
                enableDamping
                dampingFactor={0.08}
                minDistance={1.2}
                maxDistance={5.0}
                maxPolarAngle={Math.PI / 2 - 0.04}
              />
            </Canvas>

            {progress > 0 && progress < 100 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0D1712]/80 backdrop-blur-sm pointer-events-none">
                <div className="w-40 h-1.5 rounded-full bg-[#1A2C22] overflow-hidden">
                  <div
                    className="h-full bg-[#34D399] transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <span className="text-xs text-[#9BB3A4] mt-2">
                  Loading Realistic 3D Rig ({progress}%)
                </span>
              </div>
            )}
          </CanvasErrorBoundary>
        )}

        {/* Top Badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold backdrop-blur shadow-sm ${
                isIdle
                  ? 'bg-amber-500/20 border border-amber-500/40 text-amber-200'
                  : 'bg-[#0D1712]/85 border border-[#233B2E] text-[#34D399]'
              }`}
            >
              {isIdle ? 'Straight Neutral Stance' : `${equipment} • 3D Biomechanics`}
            </span>
            {isIdle && (
              <span className="hidden sm:inline px-2 py-0.5 rounded-md bg-[#0D1712]/70 border border-[#233B2E] text-[10px] text-[#9BB3A4]">
                No Exercise Selected
              </span>
            )}
          </div>
          {prefersReducedMotion && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-[11px] text-amber-200 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> Reduced Motion
            </span>
          )}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="px-3.5 py-2.5 bg-[#101D16] border-t border-[#233B2E] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            disabled={showFallbackPoster}
            className="min-h-[38px] px-3 rounded-lg bg-[#1A2C22] hover:bg-[#233B2E] text-xs font-semibold text-[#F4F7F5] flex items-center gap-1.5 disabled:opacity-40 transition"
            aria-label={playing ? 'Pause animation' : 'Play animation'}
          >
            {playing ? <Pause className="w-3.5 h-3.5 text-[#34D399]" /> : <Play className="w-3.5 h-3.5 text-[#34D399]" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => {
              setReplayNonce((n) => n + 1);
              setPlaying(true);
            }}
            disabled={showFallbackPoster}
            className="min-h-[38px] px-2.5 rounded-lg bg-[#1A2C22] hover:bg-[#233B2E] text-xs text-[#F4F7F5] flex items-center gap-1 disabled:opacity-40 transition"
            title="Replay from start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Replay
          </button>
          <button
            type="button"
            onClick={cycleSpeed}
            disabled={showFallbackPoster}
            className="min-h-[38px] px-2.5 rounded-lg bg-[#1A2C22] hover:bg-[#233B2E] text-xs text-[#9BB3A4] hover:text-white flex items-center gap-1 disabled:opacity-40 transition"
            title="Toggle playback speed"
          >
            <Gauge className="w-3.5 h-3.5 text-[#34D399]" />
            {speed}x
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetCamera}
            disabled={showFallbackPoster}
            className="min-h-[38px] px-2.5 rounded-lg bg-[#1A2C22] hover:bg-[#233B2E] text-xs text-[#9BB3A4] hover:text-white disabled:opacity-40 transition"
          >
            Reset Camera
          </button>
          <button
            type="button"
            onClick={() => setPosterMode((v) => !v)}
            className="min-h-[38px] px-2.5 rounded-lg bg-[#1A2C22] hover:bg-[#233B2E] text-xs text-[#9BB3A4] hover:text-white transition"
          >
            {posterMode ? 'Show 3D' : 'Poster'}
          </button>
        </div>
      </div>
    </div>
  );
};
