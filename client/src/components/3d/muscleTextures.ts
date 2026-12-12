import * as THREE from 'three';

let cachedFiberBumpMap: THREE.CanvasTexture | null = null;
let cachedFiberRoughnessMap: THREE.CanvasTexture | null = null;

/**
 * Generates seamless procedural anatomical muscle-fiber striation textures
 * completely offline using an in-memory HTML5 canvas.
 */
export function getMuscleFiberMaps(): {
  bumpMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') return { bumpMap: null, roughnessMap: null };

  if (!cachedFiberBumpMap) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);

      // Vertical & slightly organic muscle-fiber bundles
      for (let i = 0; i < 64; i++) {
        const x = (i / 64) * size;
        const width = 2 + (i % 3);
        const shade = 105 + Math.round(Math.sin(i * 1.7) * 32 + Math.cos(i * 0.6) * 18);
        const grad = ctx.createLinearGradient(x, 0, x + width, 0);
        grad.addColorStop(0, `rgb(${shade - 25},${shade - 25},${shade - 25})`);
        grad.addColorStop(0.5, `rgb(${shade + 24},${shade + 24},${shade + 24})`);
        grad.addColorStop(1, `rgb(${shade - 25},${shade - 25},${shade - 25})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, 0, width, size);
      }

      // Subtle cross-sarcomere micro-texture for realistic muscle sheen
      for (let y = 0; y < size; y += 6) {
        ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(0, y, size, 2);
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 2);
      tex.needsUpdate = true;
      cachedFiberBumpMap = tex;
    }
  }

  if (!cachedFiberRoughnessMap) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 64; i++) {
        const x = (i / 64) * size;
        const val = i % 2 === 0 ? 115 : 165;
        ctx.fillStyle = `rgb(${val},${val},${val})`;
        ctx.fillRect(x, 0, 2.5, size);
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 2);
      tex.needsUpdate = true;
      cachedFiberRoughnessMap = tex;
    }
  }

  return {
    bumpMap: cachedFiberBumpMap,
    roughnessMap: cachedFiberRoughnessMap,
  };
}

/**
 * Enhances loaded anatomical GLB meshes with procedural muscle-fiber bump/roughness
 * maps and clean PBR studio shading.
 */
export function enhanceAnatomicalMaterials(root: THREE.Object3D): void {
  const { bumpMap, roughnessMap } = getMuscleFiberMaps();

  root.traverse((obj: any) => {
    if (!(obj.isMesh || obj.isSkinnedMesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.frustumCulled = false;

    if (obj.geometry && typeof obj.geometry.computeBoundingSphere === 'function') {
      obj.geometry.computeBoundingSphere();
    }

    const mat = obj.material as THREE.MeshStandardMaterial | undefined;
    if (!mat) return;

    const matName = mat.name || '';
    const isMuscle = matName.startsWith('MuscleMat_') || matName === 'Anatomy_DeepCore';
    const isTendon = matName === 'Anatomy_TendonFascia';

    if (isMuscle && bumpMap && roughnessMap) {
      mat.bumpMap = bumpMap;
      mat.bumpScale = matName.includes('_Active') ? 0.014 : 0.011;
      mat.roughnessMap = roughnessMap;
      mat.envMapIntensity = 1.15;
    } else if (isTendon && bumpMap) {
      mat.bumpMap = bumpMap;
      mat.bumpScale = 0.003;
      mat.envMapIntensity = 1.05;
    } else {
      mat.envMapIntensity = 1.0;
    }
    mat.needsUpdate = true;
  });
}
