import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MODELS_OUT = path.resolve(__dirname, '../../client/public/models');
fs.mkdirSync(MODELS_OUT, { recursive: true });

// ============================================================================
// Vector / Quaternion / Matrix Math Helpers
// ============================================================================
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const norm3 = (a) => {
  const l = len3(a);
  return l > 1e-8 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
};

function quatFromEulerXYZ(rx, ry, rz) {
  const cx = Math.cos(rx / 2), sx = Math.sin(rx / 2);
  const cy = Math.cos(ry / 2), sy = Math.sin(ry / 2);
  const cz = Math.cos(rz / 2), sz = Math.sin(rz / 2);
  return [
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz + sx * sy * cz,
    cx * cy * cz - sx * sy * sz,
  ];
}

function quatMul(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

function quatConj(q) {
  return [-q[0], -q[1], -q[2], q[3]];
}

function rotateVecByQuat(v, q) {
  const qv = [v[0], v[1], v[2], 0];
  const r = quatMul(quatMul(q, qv), quatConj(q));
  return [r[0], r[1], r[2]];
}

function quatFromBasis(xAxis, yAxis, zAxis) {
  const m00 = xAxis[0], m01 = yAxis[0], m02 = zAxis[0];
  const m10 = xAxis[1], m11 = yAxis[1], m12 = zAxis[1];
  const m20 = xAxis[2], m21 = yAxis[2], m22 = zAxis[2];
  const trace = m00 + m11 + m22;
  let x, y, z, w;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    w = 0.25 / s;
    x = (m21 - m12) * s;
    y = (m02 - m20) * s;
    z = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m00 - m11 - m22);
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m11 - m00 - m22);
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = 2.0 * Math.sqrt(1.0 + m22 - m00 - m11);
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  const l = Math.hypot(x, y, z, w) || 1;
  return [x / l, y / l, z / l, w / l];
}

function easeCos(t) {
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
}

// Analytical 2-bone IK in parent-local space (upper limb points along -Y in bind pose)
function solveTwoBoneArmIK(shoulderLocal, targetLocal, poleDirLocal, L1 = 0.28, L2 = 0.25) {
  const diff = sub3(targetLocal, shoulderLocal);
  const rawDist = len3(diff);
  const dist = Math.min(Math.max(rawDist, 0.06), L1 + L2 - 0.004);
  const dir = norm3(diff);

  const cosShoulder = Math.min(1, Math.max(-1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)));
  const angleShoulder = Math.acos(cosShoulder);

  const cosElbow = Math.min(1, Math.max(-1, (L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2)));
  const elbowFlex = Math.PI - Math.acos(cosElbow);

  let proj = sub3(poleDirLocal, scale3(dir, dot3(poleDirLocal, dir)));
  if (len3(proj) < 1e-5) proj = [0, 0, -1];
  const bendPlaneOut = norm3(proj);

  const upperDir = norm3(
    add3(scale3(dir, Math.cos(angleShoulder)), scale3(bendPlaneOut, Math.sin(angleShoulder)))
  );
  const yAxis = scale3(upperDir, -1);
  let xAxis = cross3(yAxis, scale3(bendPlaneOut, -1));
  if (len3(xAxis) < 1e-5) xAxis = [1, 0, 0];
  xAxis = norm3(xAxis);
  const zAxis = norm3(cross3(xAxis, yAxis));

  const shoulderQuat = quatFromBasis(xAxis, yAxis, zAxis);
  const elbowQuat = quatFromEulerXYZ(-elbowFlex, 0, 0);
  return { shoulderQuat, elbowQuat };
}

// ============================================================================
// Skeleton Definition (17 Joints — Smooth Skinned Human Rig)
// ============================================================================
const JOINTS = [
  { name: 'Hips', parent: -1, pos: [0, 0.96, 0] },            // 0
  { name: 'Spine', parent: 0, pos: [0, 0.12, 0] },            // 1 -> y=1.08
  { name: 'Chest', parent: 1, pos: [0, 0.19, 0] },            // 2 -> y=1.27
  { name: 'Neck', parent: 2, pos: [0, 0.22, 0] },             // 3 -> y=1.49
  { name: 'Head', parent: 3, pos: [0, 0.09, 0.01] },          // 4 -> y=1.58
  { name: 'LeftShoulder', parent: 2, pos: [0.21, 0.17, 0] },  // 5 -> (0.21, 1.44, 0)
  { name: 'LeftElbow', parent: 5, pos: [0, -0.28, 0] },       // 6 -> (0.21, 1.16, 0)
  { name: 'LeftWrist', parent: 6, pos: [0, -0.25, 0] },       // 7 -> (0.21, 0.91, 0)
  { name: 'RightShoulder', parent: 2, pos: [-0.21, 0.17, 0] },// 8 -> (-0.21, 1.44, 0)
  { name: 'RightElbow', parent: 8, pos: [0, -0.28, 0] },      // 9 -> (-0.21, 1.16, 0)
  { name: 'RightWrist', parent: 9, pos: [0, -0.25, 0] },      // 10 -> (-0.21, 0.91, 0)
  { name: 'LeftHip', parent: 0, pos: [0.102, -0.04, 0] },     // 11 -> (0.102, 0.92, 0)
  { name: 'LeftKnee', parent: 11, pos: [0, -0.43, 0] },       // 12 -> (0.102, 0.49, 0)
  { name: 'LeftAnkle', parent: 12, pos: [0, -0.42, 0] },      // 13 -> (0.102, 0.07, 0)
  { name: 'RightHip', parent: 0, pos: [-0.102, -0.04, 0] },   // 14 -> (-0.102, 0.92, 0)
  { name: 'RightKnee', parent: 14, pos: [0, -0.43, 0] },      // 15 -> (-0.102, 0.49, 0)
  { name: 'RightAnkle', parent: 15, pos: [0, -0.42, 0] },     // 16 -> (-0.102, 0.07, 0)
];

const J = Object.fromEntries(JOINTS.map((j, i) => [j.name, i]));

function getJointWorldBindPositions() {
  const world = [];
  for (let i = 0; i < JOINTS.length; i++) {
    const j = JOINTS[i];
    if (j.parent === -1) world.push([...j.pos]);
    else world.push(add3(world[j.parent], j.pos));
  }
  return world;
}
const WORLD_BIND = getJointWorldBindPositions();

// ============================================================================
// Skinned Primitive Mesh Collector (with UV Coordinates for Fiber Textures)
// ============================================================================
function createSkinnedPrimitiveBuilder(materialIndex) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const joints = [];
  const weights = [];

  function addVertex(pos, norm, uv = [0.5, 0.5], j4 = [0, 0, 0, 0], w4 = [1, 0, 0, 0]) {
    const idx = positions.length / 3;
    positions.push(pos[0], pos[1], pos[2]);
    const n = norm3(norm);
    normals.push(n[0], n[1], n[2]);
    uvs.push(uv[0], uv[1]);
    const sum = w4[0] + w4[1] + w4[2] + w4[3] || 1;
    joints.push(j4[0], j4[1], j4[2], j4[3]);
    weights.push(w4[0] / sum, w4[1] / sum, w4[2] / sum, w4[3] / sum);
    return idx;
  }

  function addTri(a, b, c) {
    indices.push(a, b, c);
  }

  function addQuad(a, b, c, d) {
    indices.push(a, b, c, a, c, d);
  }

  function addLoft(slices, segs = 28, capStart = true, capEnd = true) {
    const ringStarts = [];
    for (let sIdx = 0; sIdx < slices.length; sIdx++) {
      const sl = slices[sIdx];
      const vCoord = sIdx / Math.max(1, slices.length - 1);
      ringStarts.push(positions.length / 3);
      for (let i = 0; i <= segs; i++) {
        const uCoord = i / segs;
        const a = uCoord * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        let lx = sl.rx * ca;
        let lz = sl.rz * sa + (sl.zOffset || 0);
        let ly = 0;
        if (sl.deformFn) {
          const d = sl.deformFn(a, ca, sa);
          lx += d[0] || 0;
          ly += d[1] || 0;
          lz += d[2] || 0;
        }
        const px = sl.center[0] + lx;
        const py = sl.center[1] + ly;
        const pz = sl.center[2] + lz;
        const nx = ca / Math.max(sl.rx, 0.01);
        const nz = sa / Math.max(sl.rz, 0.01);
        addVertex(
          [px, py, pz],
          [nx, sl.nyBias || 0, nz],
          [uCoord * 2, vCoord * 2],
          sl.joints || [0, 0, 0, 0],
          sl.weights || [1, 0, 0, 0]
        );
      }
    }

    for (let sIdx = 0; sIdx < slices.length - 1; sIdx++) {
      const r0 = ringStarts[sIdx];
      const r1 = ringStarts[sIdx + 1];
      for (let i = 0; i < segs; i++) {
        addQuad(r0 + i, r0 + i + 1, r1 + i + 1, r1 + i);
      }
    }

    if (capStart) {
      const sl = slices[0];
      const cIdx = addVertex(
        [sl.center[0], sl.center[1], sl.center[2] + (sl.zOffset || 0)],
        [0, -1, 0],
        [0.5, 0],
        sl.joints || [0, 0, 0, 0],
        sl.weights || [1, 0, 0, 0]
      );
      const r0 = ringStarts[0];
      for (let i = 0; i < segs; i++) addTri(cIdx, r0 + i + 1, r0 + i);
    }
    if (capEnd) {
      const sl = slices[slices.length - 1];
      const cIdx = addVertex(
        [sl.center[0], sl.center[1], sl.center[2] + (sl.zOffset || 0)],
        [0, 1, 0],
        [0.5, 1],
        sl.joints || [0, 0, 0, 0],
        sl.weights || [1, 0, 0, 0]
      );
      const rN = ringStarts[slices.length - 1];
      for (let i = 0; i < segs; i++) addTri(cIdx, rN + i, rN + i + 1);
    }
  }

  function addSculptedEllipsoid(
    center,
    radii,
    jointIdx,
    latSegs = 14,
    lonSegs = 22,
    deformFn = null,
    secondaryJoint = null,
    weightFn = null
  ) {
    const start = positions.length / 3;
    for (let lat = 0; lat <= latSegs; lat++) {
      const vCoord = lat / latSegs;
      const theta = vCoord * Math.PI;
      const st = Math.sin(theta);
      const ct = Math.cos(theta);
      for (let lon = 0; lon <= lonSegs; lon++) {
        const uCoord = lon / lonSegs;
        const phi = uCoord * 2 * Math.PI;
        const sp = Math.sin(phi);
        const cp = Math.cos(phi);
        const nx = st * cp;
        const ny = ct;
        const nz = st * sp;
        let p = [center[0] + radii[0] * nx, center[1] + radii[1] * ny, center[2] + radii[2] * nz];
        if (deformFn) {
          p = deformFn(p, [nx, ny, nz], theta, phi);
        }
        let j4 = [jointIdx, 0, 0, 0];
        let w4 = [1, 0, 0, 0];
        if (secondaryJoint !== null && weightFn) {
          const w1 = weightFn(p, [nx, ny, nz], vCoord);
          j4 = [jointIdx, secondaryJoint, 0, 0];
          w4 = [w1, 1 - w1, 0, 0];
        }
        addVertex(p, [nx, ny, nz], [uCoord * 2, vCoord * 2], j4, w4);
      }
    }
    const stride = lonSegs + 1;
    for (let lat = 0; lat < latSegs; lat++) {
      for (let lon = 0; lon < lonSegs; lon++) {
        const a = start + lat * stride + lon;
        const b = a + stride;
        addTri(a, b, a + 1);
        addTri(a + 1, b, b + 1);
      }
    }
  }

  function addSkinnedCapsule(
    p0,
    p1,
    r0,
    r1,
    jointA,
    jointB,
    rings = 12,
    segs = 20,
    musclePeak = 0.16,
    deformRadialFn = null
  ) {
    const axis = sub3(p1, p0);
    const length = len3(axis);
    const dir = norm3(axis);
    const up = Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const side = norm3(cross3(up, dir));
    const fwd = norm3(cross3(dir, side));

    const ringStarts = [];
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      const center = add3(p0, scale3(dir, t * length));
      const belly = Math.exp(-0.5 * Math.pow((t - 0.38) / 0.30, 2)) * musclePeak;
      const rad = (r0 * (1 - t) + r1 * t) * (1 + belly);

      let wA = 1;
      let wB = 0;
      if (t < 0.25 && jointA !== jointB) {
        wA = 0.65 + (t / 0.25) * 0.35;
        wB = 1 - wA;
      } else if (t > 0.72 && jointA !== jointB) {
        const k = (t - 0.72) / 0.28;
        wA = 1 - k * 0.52;
        wB = k * 0.52;
      }

      ringStarts.push(positions.length / 3);
      for (let s = 0; s <= segs; s++) {
        const uCoord = s / segs;
        const a = uCoord * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const radial = add3(scale3(side, ca), scale3(fwd, sa));
        let localRad = rad;
        if (deformRadialFn) {
          localRad *= deformRadialFn(t, a, ca, sa);
        }
        const pos = add3(center, scale3(radial, localRad));
        addVertex(pos, radial, [uCoord * 2, t * 2], [jointA, jointB, 0, 0], [wA, wB, 0, 0]);
      }
    }

    for (let r = 0; r < rings; r++) {
      const row0 = ringStarts[r];
      const row1 = ringStarts[r + 1];
      for (let s = 0; s < segs; s++) {
        addQuad(row0 + s, row1 + s, row1 + s + 1, row0 + s + 1);
      }
    }
  }

  function recomputeSmoothNormals() {
    const acc = new Float32Array(positions.length);
    for (let i = 0; i < indices.length; i += 3) {
      const ia = indices[i] * 3;
      const ib = indices[i + 1] * 3;
      const ic = indices[i + 2] * 3;
      const ax = positions[ia], ay = positions[ia + 1], az = positions[ia + 2];
      const bx = positions[ib], by = positions[ib + 1], bz = positions[ib + 2];
      const cx = positions[ic], cy = positions[ic + 1], cz = positions[ic + 2];
      const abx = bx - ax, aby = by - ay, abz = bz - az;
      const acx = cx - ax, acy = cy - ay, acz = cz - az;
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      acc[ia] += nx; acc[ia + 1] += ny; acc[ia + 2] += nz;
      acc[ib] += nx; acc[ib + 1] += ny; acc[ib + 2] += nz;
      acc[ic] += nx; acc[ic + 1] += ny; acc[ic + 2] += nz;
    }
    for (let i = 0; i < acc.length; i += 3) {
      const l = Math.hypot(acc[i], acc[i + 1], acc[i + 2]) || 1;
      normals[i] = acc[i] / l;
      normals[i + 1] = acc[i + 1] / l;
      normals[i + 2] = acc[i + 2] / l;
    }
  }

  function build() {
    if (positions.length === 0) return null;
    recomputeSmoothNormals();
    return {
      material: materialIndex,
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      indices: new Uint16Array(indices),
      joints: new Uint8Array(joints),
      weights: new Float32Array(weights),
    };
  }

  return { addLoft, addSculptedEllipsoid, addSkinnedCapsule, build };
}

// ============================================================================
// Non-Skinned Static Geometry Builders (Realistic Hex Dumbbells, Barbells, Bench, Mat)
// ============================================================================
function createCylinderX(radius, length, cx = 0, cy = 0, cz = 0, segs = 24, angleOffset = 0) {
  const positions = [], normals = [], indices = [];
  const half = length / 2;
  for (let i = 0; i <= 1; i++) {
    const x = cx + (i === 0 ? -half : half);
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2 + angleOffset;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(x, cy + radius * ca, cz + radius * sa);
      normals.push(0, ca, sa);
    }
  }
  const stride = segs + 1;
  for (let s = 0; s < segs; s++) {
    indices.push(s, s + stride, s + 1, s + 1, s + stride, s + stride + 1);
  }
  const leftC = positions.length / 3;
  positions.push(cx - half, cy, cz); normals.push(-1, 0, 0);
  const rightC = positions.length / 3;
  positions.push(cx + half, cy, cz); normals.push(1, 0, 0);
  for (let s = 0; s < segs; s++) {
    indices.push(leftC, s + 1, s);
    indices.push(rightC, stride + s, stride + s + 1);
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

// Realistic 6-sided Beveled Hex Dumbbell Head (matches uploaded photo!)
function createHexBellHeadX(radius, width, cx = 0, cy = 0, cz = 0) {
  const positions = [], normals = [], indices = [];
  const hw = width / 2;
  const bevel = width * 0.22;
  const rings = [
    { x: cx - hw, r: radius * 0.84 },
    { x: cx - hw + bevel, r: radius },
    { x: cx + hw - bevel, r: radius },
    { x: cx + hw, r: radius * 0.84 },
  ];
  const segs = 6;
  const ringStarts = [];
  for (const ring of rings) {
    ringStarts.push(positions.length / 3);
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2 + Math.PI / 6;
      const ca = Math.cos(a), sa = Math.sin(a);
      positions.push(ring.x, cy + ring.r * ca, cz + ring.r * sa);
      normals.push(0, ca, sa);
    }
  }
  const stride = segs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = ringStarts[r];
    const r1 = ringStarts[r + 1];
    for (let s = 0; s < segs; s++) {
      indices.push(r0 + s, r1 + s, r0 + s + 1, r0 + s + 1, r1 + s, r1 + s + 1);
    }
  }
  const leftC = positions.length / 3;
  positions.push(cx - hw, cy, cz); normals.push(-1, 0, 0);
  for (let s = 0; s < segs; s++) {
    indices.push(leftC, ringStarts[0] + s + 1, ringStarts[0] + s);
  }
  const rightC = positions.length / 3;
  positions.push(cx + hw, cy, cz); normals.push(1, 0, 0);
  const lastR = ringStarts[rings.length - 1];
  for (let s = 0; s < segs; s++) {
    indices.push(rightC, lastR + s, lastR + s + 1);
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

function createRoundedBox(wx, hy, dz, cx = 0, cy = 0, cz = 0) {
  const hx = wx / 2, hhy = hy / 2, hz = dz / 2;
  const faces = [
    { n: [0, 0, 1], v: [[-hx, -hhy, hz], [hx, -hhy, hz], [hx, hhy, hz], [-hx, hhy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hhy, -hz], [-hx, -hhy, -hz], [-hx, hhy, -hz], [hx, hhy, -hz]] },
    { n: [0, 1, 0], v: [[-hx, hhy, hz], [hx, hhy, hz], [hx, hhy, -hz], [-hx, hhy, -hz]] },
    { n: [0, -1, 0], v: [[-hx, -hhy, -hz], [hx, -hhy, -hz], [hx, -hhy, hz], [-hx, -hhy, hz]] },
    { n: [1, 0, 0], v: [[hx, -hhy, hz], [hx, -hhy, -hz], [hx, hhy, -hz], [hx, hhy, hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hhy, -hz], [-hx, -hhy, hz], [-hx, hhy, hz], [-hx, hhy, -hz]] },
  ];
  const positions = [], normals = [], indices = [];
  faces.forEach((f, fi) => {
    const base = fi * 4;
    for (const [x, y, z] of f.v) {
      positions.push(x + cx, y + cy, z + cz);
      normals.push(...f.n);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint16Array(indices) };
}

// ============================================================================
// GLB 2.0 Binary Packager with Skinning + UVs + Emissive Support
// ============================================================================
class GlbBuilder {
  constructor() {
    this.chunks = [];
    this.byteOffset = 0;
    this.bufferViews = [];
    this.accessors = [];
    this.materials = [];
    this.meshes = [];
    this.nodes = [];
    this.skins = [];
    this.animations = [];
  }

  addBufferData(typedArray, target) {
    const raw = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const pad = (4 - (raw.length % 4)) % 4;
    const padded = pad ? Buffer.concat([raw, Buffer.alloc(pad)]) : raw;
    const bvIdx = this.bufferViews.length;
    const bv = { buffer: 0, byteOffset: this.byteOffset, byteLength: raw.length };
    if (target) bv.target = target;
    this.bufferViews.push(bv);
    this.chunks.push(padded);
    this.byteOffset += padded.length;
    return bvIdx;
  }

  addAccessor(typedArray, componentType, type, count, target, includeMinMax = false) {
    const bufferView = this.addBufferData(typedArray, target);
    const acc = { bufferView, componentType, count, type };
    if (includeMinMax && type === 'VEC3') {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < typedArray.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          if (typedArray[i + k] < min[k]) min[k] = typedArray[i + k];
          if (typedArray[i + k] > max[k]) max[k] = typedArray[i + k];
        }
      }
      acc.min = min;
      acc.max = max;
    } else if (includeMinMax && type === 'SCALAR') {
      let min = Infinity, max = -Infinity;
      for (let i = 0; i < typedArray.length; i++) {
        if (typedArray[i] < min) min = typedArray[i];
        if (typedArray[i] > max) max = typedArray[i];
      }
      acc.min = [min];
      acc.max = [max];
    }
    const idx = this.accessors.length;
    this.accessors.push(acc);
    return idx;
  }

  addMaterial(name, baseColorFactor, metallicFactor = 0.08, roughnessFactor = 0.45, emissiveFactor = null) {
    const idx = this.materials.length;
    const mat = {
      name,
      pbrMetallicRoughness: { baseColorFactor, metallicFactor, roughnessFactor },
    };
    if (emissiveFactor) mat.emissiveFactor = emissiveFactor;
    this.materials.push(mat);
    return idx;
  }

  addSkinnedMesh(name, primitives) {
    const gltfPrims = primitives.map((p) => {
      const posAcc = this.addAccessor(p.positions, 5126, 'VEC3', p.positions.length / 3, 34962, true);
      const normAcc = this.addAccessor(p.normals, 5126, 'VEC3', p.normals.length / 3, 34962, false);
      const uvAcc = this.addAccessor(p.uvs, 5126, 'VEC2', p.uvs.length / 2, 34962, false);
      const jointAcc = this.addAccessor(p.joints, 5121, 'VEC4', p.joints.length / 4, 34962, false);
      const weightAcc = this.addAccessor(p.weights, 5126, 'VEC4', p.weights.length / 4, 34962, false);
      const idxAcc = this.addAccessor(p.indices, 5123, 'SCALAR', p.indices.length, 34963, false);
      return {
        attributes: {
          POSITION: posAcc,
          NORMAL: normAcc,
          TEXCOORD_0: uvAcc,
          JOINTS_0: jointAcc,
          WEIGHTS_0: weightAcc,
        },
        indices: idxAcc,
        material: p.material,
      };
    });
    const idx = this.meshes.length;
    this.meshes.push({ name, primitives: gltfPrims });
    return idx;
  }

  addStaticMesh(name, primitives) {
    const gltfPrims = primitives.map(({ geo, material }) => {
      const posAcc = this.addAccessor(geo.positions, 5126, 'VEC3', geo.positions.length / 3, 34962, true);
      const normAcc = this.addAccessor(geo.normals, 5126, 'VEC3', geo.normals.length / 3, 34962, false);
      const idxAcc = this.addAccessor(geo.indices, 5123, 'SCALAR', geo.indices.length, 34963, false);
      return {
        attributes: { POSITION: posAcc, NORMAL: normAcc },
        indices: idxAcc,
        material,
      };
    });
    const idx = this.meshes.length;
    this.meshes.push({ name, primitives: gltfPrims });
    return idx;
  }

  addNode({ name, mesh, skin, translation, rotation, children }) {
    const idx = this.nodes.length;
    const node = { name };
    if (mesh !== undefined) node.mesh = mesh;
    if (skin !== undefined) node.skin = skin;
    if (translation) node.translation = translation;
    if (rotation) node.rotation = rotation;
    if (children && children.length) node.children = children;
    this.nodes.push(node);
    return idx;
  }

  addSkin(name, jointNodeIndices, worldBindPositions) {
    const ibm = new Float32Array(jointNodeIndices.length * 16);
    for (let i = 0; i < jointNodeIndices.length; i++) {
      const [wx, wy, wz] = worldBindPositions[i];
      const off = i * 16;
      ibm[off + 0] = 1; ibm[off + 5] = 1; ibm[off + 10] = 1; ibm[off + 15] = 1;
      ibm[off + 12] = -wx;
      ibm[off + 13] = -wy;
      ibm[off + 14] = -wz;
    }
    const ibmAcc = this.addAccessor(ibm, 5126, 'MAT4', jointNodeIndices.length, undefined, false);
    const idx = this.skins.length;
    this.skins.push({ name, inverseBindMatrices: ibmAcc, joints: jointNodeIndices });
    return idx;
  }

  addAnimation(name, tracks) {
    const samplers = [];
    const channels = [];
    for (const tr of tracks) {
      const inputAcc = this.addAccessor(new Float32Array(tr.times), 5126, 'SCALAR', tr.times.length, undefined, true);
      const outputAcc = this.addAccessor(
        new Float32Array(tr.values),
        5126,
        tr.path === 'rotation' ? 'VEC4' : 'VEC3',
        tr.times.length,
        undefined,
        false
      );
      const samplerIdx = samplers.length;
      samplers.push({ input: inputAcc, output: outputAcc, interpolation: 'LINEAR' });
      channels.push({ sampler: samplerIdx, target: { node: tr.node, path: tr.path } });
    }
    this.animations.push({ name, samplers, channels });
  }

  buildGlb(rootNodeIndices) {
    const binBuf = Buffer.concat(this.chunks);
    const gltf = {
      asset: { version: '2.0', generator: 'FitTrackPro-AnatomicalEcorche-RigBuilder' },
      scene: 0,
      scenes: [{ nodes: rootNodeIndices }],
      nodes: this.nodes,
      meshes: this.meshes,
      materials: this.materials,
      skins: this.skins,
      accessors: this.accessors,
      bufferViews: this.bufferViews,
      buffers: [{ byteLength: binBuf.length }],
      animations: this.animations,
    };
    const jsonRaw = Buffer.from(JSON.stringify(gltf), 'utf8');
    const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
    const jsonBuf = jsonPad ? Buffer.concat([jsonRaw, Buffer.from(' '.repeat(jsonPad), 'utf8')]) : jsonRaw;
    const totalLength = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
    const header = Buffer.alloc(12);
    header.write('glTF', 0, 4, 'ascii');
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(totalLength, 8);
    const jsonHeader = Buffer.alloc(8);
    jsonHeader.writeUInt32LE(jsonBuf.length, 0);
    jsonHeader.writeUInt32LE(0x4e4f534a, 4);
    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(binBuf.length, 0);
    binHeader.writeUInt32LE(0x004e4942, 4);
    return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]);
  }
}

// ============================================================================
// Realistic Anatomical Ecorche Sculptor (Named Muscle Groups + Fascia Base)
// Matches silver-grey anatomical muscle figure with glowing orange-red targets
// ============================================================================
function buildAnatomicalHumanParts(b, gripHands = false, primaryMuscles = [], secondaryMuscles = []) {
  // Base anatomical neutral silver-grey muscle, tendinous white fascia, & ember highlights
  const matTendon = b.addMaterial('Anatomy_TendonFascia', [0.83, 0.86, 0.89, 1], 0.06, 0.36);
  const matDeepBase = b.addMaterial('Anatomy_DeepCore', [0.56, 0.61, 0.66, 1], 0.10, 0.48);

  const primarySet = new Set(primaryMuscles);
  const secondarySet = new Set(secondaryMuscles);

  const makeMuscleMat = (muscleName) => {
    if (primarySet.has(muscleName)) {
      return b.addMaterial(
        `MuscleMat_${muscleName}_Active`,
        [0.94, 0.34, 0.14, 1],
        0.08,
        0.38,
        [0.24, 0.055, 0.012]
      );
    }
    if (secondarySet.has(muscleName)) {
      return b.addMaterial(
        `MuscleMat_${muscleName}_Secondary`,
        [0.78, 0.56, 0.48, 1],
        0.10,
        0.42,
        [0.06, 0.018, 0.008]
      );
    }
    return b.addMaterial(`MuscleMat_${muscleName}`, [0.68, 0.72, 0.76, 1], 0.12, 0.42);
  };

  // Named Muscle Builders (each becomes its own clickable SkinnedMesh node!)
  const baseTendon = createSkinnedPrimitiveBuilder(matTendon);
  const baseCore = createSkinnedPrimitiveBuilder(matDeepBase);

  const muscles = {
    Chest: createSkinnedPrimitiveBuilder(makeMuscleMat('Chest')),
    Shoulders: createSkinnedPrimitiveBuilder(makeMuscleMat('Shoulders')),
    Biceps: createSkinnedPrimitiveBuilder(makeMuscleMat('Biceps')),
    Triceps: createSkinnedPrimitiveBuilder(makeMuscleMat('Triceps')),
    Forearms: createSkinnedPrimitiveBuilder(makeMuscleMat('Forearms')),
    Core: createSkinnedPrimitiveBuilder(makeMuscleMat('Core')),
    Back: createSkinnedPrimitiveBuilder(makeMuscleMat('Back')),
    Glutes: createSkinnedPrimitiveBuilder(makeMuscleMat('Glutes')),
    Quads: createSkinnedPrimitiveBuilder(makeMuscleMat('Quads')),
    Hamstrings: createSkinnedPrimitiveBuilder(makeMuscleMat('Hamstrings')),
    Calves: createSkinnedPrimitiveBuilder(makeMuscleMat('Calves')),
  };

  // 1. INNER ANATOMICAL SKELETON/FASCIA CORE (Neck, Clavicle, Linea Alba, Pelvis Fascia)
  baseCore.addLoft(
    [
      { center: [0, 0.89, -0.004], rx: 0.146, rz: 0.100, joints: [J.Hips, 0, 0, 0], weights: [1, 0, 0, 0] },
      { center: [0, 0.99, 0], rx: 0.132, rz: 0.094, joints: [J.Hips, J.Spine, 0, 0], weights: [0.68, 0.32, 0, 0] },
      { center: [0, 1.09, 0.003], rx: 0.128, rz: 0.092, joints: [J.Spine, J.Hips, 0, 0], weights: [0.78, 0.22, 0, 0] },
      { center: [0, 1.20, 0.006], rx: 0.150, rz: 0.106, joints: [J.Spine, J.Chest, 0, 0], weights: [0.45, 0.55, 0, 0] },
      { center: [0, 1.32, 0.006], rx: 0.172, rz: 0.112, joints: [J.Chest, J.Spine, 0, 0], weights: [0.85, 0.15, 0, 0] },
      { center: [0, 1.43, 0.002], rx: 0.145, rz: 0.088, joints: [J.Chest, J.Neck, 0, 0], weights: [0.80, 0.20, 0, 0] },
      { center: [0, 1.485, 0.002], rx: 0.062, rz: 0.058, joints: [J.Neck, J.Chest, 0, 0], weights: [0.65, 0.35, 0, 0] },
    ],
    26,
    true,
    true
  );

  // Tendinous pelvic brief/iliac fascia & linea alba + sternum + spine fascia (like reference image!)
  baseTendon.addLoft(
    [
      { center: [0, 0.855, -0.003], rx: 0.105, rz: 0.086, joints: [J.Hips, 0, 0, 0], weights: [1, 0, 0, 0] },
      { center: [0, 0.945, 0.002], rx: 0.151, rz: 0.104, joints: [J.Hips, 0, 0, 0], weights: [1, 0, 0, 0],
        deformFn: (_a, ca, sa) => [0, sa < -0.1 ? 0.02 : (sa > 0.2 ? -0.015 * (1 - ca * ca) : 0.015 * ca * ca), 0] },
      { center: [0, 1.005, 0.002], rx: 0.136, rz: 0.097, joints: [J.Hips, J.Spine, 0, 0], weights: [0.75, 0.25, 0, 0] },
    ],
    24,
    true,
    true
  );
  // Sternum & Clavicle collar fascia + spinal tendinous seam
  for (const side of [1, -1]) {
    baseTendon.addSkinnedCapsule([side * 0.02, 1.455, 0.068], [side * 0.175, 1.462, 0.018], 0.013, 0.010, J.Chest, J.Chest, 6, 10, 0);
  }
  baseTendon.addSkinnedCapsule([0, 1.24, 0.108], [0, 1.44, 0.078], 0.013, 0.012, J.Chest, J.Chest, 6, 10, 0);
  baseTendon.addSkinnedCapsule([0, 1.01, -0.095], [0, 1.44, -0.086], 0.018, 0.014, J.Spine, J.Chest, 8, 10, 0);

  // 2. ANATOMICAL NECK & SCULPTED ECORCHE HEAD (Cranium, Brow, Cheekbones, Jaw, SCM, Ears)
  baseCore.addLoft(
    [
      { center: [0, 1.47, 0], rx: 0.062, rz: 0.060, joints: [J.Chest, J.Neck, 0, 0], weights: [0.40, 0.60, 0, 0] },
      { center: [0, 1.53, 0.004], rx: 0.053, rz: 0.055, joints: [J.Neck, J.Head, 0, 0], weights: [0.75, 0.25, 0, 0] },
      { center: [0, 1.59, 0.008], rx: 0.052, rz: 0.056, joints: [J.Head, J.Neck, 0, 0], weights: [0.75, 0.25, 0, 0] },
    ],
    20,
    true,
    true
  );
  // Twin Sternocleidomastoid (SCM) V-muscles on neck
  for (const side of [1, -1]) {
    baseTendon.addSkinnedCapsule([side * 0.014, 1.47, 0.056], [side * 0.054, 1.595, 0.008], 0.014, 0.012, J.Neck, J.Head, 6, 10, 0.12);
  }

  // Sculpted Anatomical Ecorche Head (pearl-silver muscle & bone contour, no cartoon hair/eyes)
  baseTendon.addSculptedEllipsoid(
    [0, 1.695, 0.012],
    [0.082, 0.107, 0.096],
    J.Head,
    20,
    28,
    (p, n) => {
      const [x, y, z] = p;
      const [nx, ny, nz] = n;
      let dx = 0, dy = 0, dz = 0;
      if (ny < -0.15) {
        const jawT = Math.min(1, (-ny - 0.15) / 0.85);
        dx -= x * 0.24 * jawT;
        if (nz > 0.2) dz += 0.014 * jawT;
      }
      // Supraorbital brow ridge
      if (ny > 0.05 && ny < 0.28 && nz > 0.62) {
        dz += 0.011 * Math.cos(nx * 2.4);
      }
      // Anatomical orbital socket recess
      if (ny > -0.13 && ny < 0.08 && nz > 0.58 && Math.abs(nx) > 0.14 && Math.abs(nx) < 0.56) {
        dz -= 0.010;
      }
      // Nasal bridge & tip
      if (ny > -0.35 && ny < 0.08 && nz > 0.76 && Math.abs(nx) < 0.16) {
        const noseShape = Math.cos((nx / 0.16) * (Math.PI / 2));
        const tip = Math.max(0, 1 - Math.abs(ny + 0.17) / 0.23);
        dz += 0.023 * noseShape * tip;
      }
      // Cheekbone (zygomatic) & masseter jaw muscle definition
      if (ny > -0.30 && ny < 0.02 && Math.abs(nx) > 0.35 && nz > 0.22) {
        dx += Math.sign(x) * 0.006;
        dz += 0.006;
      }
      // Cranial temporal ridge
      if (ny > 0.25 && Math.abs(nx) > 0.55) {
        dx -= Math.sign(x) * 0.004;
      }
      return [x + dx, y + dy, z + dz];
    }
  );
  // Subtle sculpted closed eyelids, lips & ears in anatomical tone
  for (const side of [1, -1]) {
    baseCore.addSculptedEllipsoid([side * 0.081, 1.688, 0.004], [0.012, 0.025, 0.017], J.Head, 8, 12);
    baseCore.addSculptedEllipsoid([side * 0.030, 1.696, 0.092], [0.013, 0.006, 0.006], J.Head, 6, 10);
    // Masseter jaw muscle pad
    baseCore.addSculptedEllipsoid([side * 0.058, 1.635, 0.032], [0.016, 0.026, 0.024], J.Head, 8, 12);
  }
  baseCore.addSculptedEllipsoid([0, 1.636, 0.095], [0.020, 0.005, 0.008], J.Head, 8, 12);

  // 3. CHEST — PECTORALIS MAJOR (Left & Right Fan-Shaped Sculpted Lobes)
  for (const side of [1, -1]) {
    muscles.Chest.addSculptedEllipsoid(
      [side * 0.092, 1.335, 0.082],
      [0.088, 0.082, 0.056],
      J.Chest,
      14,
      20,
      (p, n) => {
        const [x, y, z] = p;
        // Flatten medial sternum edge & fan laterally into shoulder
        const medial = Math.abs(x) < 0.022 ? 0.012 : 0;
        const lowerShelf = n[1] < -0.35 ? -0.010 : 0;
        return [x + side * medial * 0.2, y, z + lowerShelf];
      },
      J.Spine,
      () => 0.88
    );
  }

  // 4. CORE — 6-PACK RECTUS ABDOMINIS + EXTERNAL OBLIQUES + SERRATUS
  for (const side of [1, -1]) {
    // 4 pairs of segmented ab muscle bellies
    const abRows = [
      { y: 1.225, ry: 0.030, z: 0.105, jA: J.Chest, wA: 0.65 },
      { y: 1.158, ry: 0.030, z: 0.104, jA: J.Spine, wA: 0.80 },
      { y: 1.092, ry: 0.030, z: 0.101, jA: J.Spine, wA: 0.78 },
      { y: 1.022, ry: 0.036, z: 0.095, jA: J.Hips, wA: 0.65 },
    ];
    for (const row of abRows) {
      muscles.Core.addSculptedEllipsoid(
        [side * 0.036, row.y, row.z],
        [0.032, row.ry, 0.022],
        row.jA,
        8,
        12,
        null,
        J.Spine,
        () => row.wA
      );
    }
    // External Obliques (lateral waist sweep)
    muscles.Core.addSkinnedCapsule(
      [side * 0.125, 1.19, 0.038],
      [side * 0.128, 1.00, 0.026],
      0.036,
      0.042,
      J.Spine,
      J.Hips,
      8,
      14,
      0.16
    );
    // Serratus ribs
    for (let r = 0; r < 3; r++) {
      muscles.Core.addSkinnedCapsule(
        [side * 0.155, 1.26 - r * 0.028, 0.015],
        [side * 0.102, 1.24 - r * 0.028, 0.072],
        0.013,
        0.011,
        J.Chest,
        J.Spine,
        5,
        10,
        0.08
      );
    }
  }

  // 5. BACK — TRAPEZIUS, LATISSIMUS DORSI WINGS, ERECTOR SPINAE
  // Upper & Mid Trapezius diamond
  muscles.Back.addSculptedEllipsoid(
    [0, 1.425, -0.056],
    [0.125, 0.085, 0.055],
    J.Chest,
    12,
    18,
    (p, n) => [p[0], p[1] + (Math.abs(n[0]) < 0.35 ? 0.026 : 0), p[2]],
    J.Neck,
    (_p, n) => (n[1] > 0.35 ? 0.65 : 0.90)
  );
  for (const side of [1, -1]) {
    // Posterior Scapula / Rear Shoulder Plate
    muscles.Back.addSculptedEllipsoid(
      [side * 0.102, 1.345, -0.082],
      [0.078, 0.072, 0.046],
      J.Chest,
      10,
      16
    );
    // Latissimus Dorsi (broad V-taper wings!)
    muscles.Back.addSkinnedCapsule(
      [side * 0.158, 1.32, -0.056],
      [side * 0.082, 1.11, -0.076],
      0.068,
      0.042,
      J.Chest,
      J.Spine,
      10,
      16,
      0.18
    );
    // Erector Spinae twin lumbar columns
    muscles.Back.addSkinnedCapsule(
      [side * 0.042, 1.24, -0.084],
      [side * 0.040, 1.00, -0.082],
      0.036,
      0.034,
      J.Spine,
      J.Hips,
      8,
      14,
      0.14
    );
  }

  // 6. SHOULDERS — MULTI-HEAD SCULPTED DELTOIDS (Anterior, Lateral, Posterior)
  for (const side of [1, -1]) {
    const shJ = side === 1 ? J.LeftShoulder : J.RightShoulder;
    const xSh = side * 0.21;
    // Main sculpted Deltoid teardrop cap
    muscles.Shoulders.addSculptedEllipsoid(
      [xSh, 1.405, 0],
      [0.066, 0.084, 0.072],
      shJ,
      14,
      20,
      (p, n) => {
        const [x, y, z] = p;
        // Taper downward into deltoid insertion on humerus
        const lowerT = n[1] < -0.2 ? Math.min(1, (-n[1] - 0.2) / 0.8) : 0;
        const inset = lowerT * 0.018;
        return [x - side * inset * Math.sign(n[0]), y, z * (1 - lowerT * 0.22)];
      },
      J.Chest,
      (_p, n) => (n[0] * side < -0.3 && n[1] > 0.2 ? 0.60 : 0.92)
    );
  }

  // 7. ARMS — BICEPS, TRICEPS, FOREARMS & SCULPTED ANATOMICAL HANDS
  for (const side of [1, -1]) {
    const shJ = side === 1 ? J.LeftShoulder : J.RightShoulder;
    const elJ = side === 1 ? J.LeftElbow : J.RightElbow;
    const wrJ = side === 1 ? J.LeftWrist : J.RightWrist;
    const xA = side * 0.21;

    // Inner humeral shaft base
    baseCore.addSkinnedCapsule([xA, 1.38, 0], [xA, 1.16, 0], 0.038, 0.036, shJ, elJ, 8, 14, 0);

    // Biceps Brachii (Anterior upper-arm belly — matches orange highlight in user image!)
    muscles.Biceps.addSkinnedCapsule(
      [xA, 1.36, 0.022],
      [xA, 1.165, 0.016],
      0.036,
      0.030,
      shJ,
      elJ,
      12,
      18,
      0.34,
      (_t, _a, ca, sa) => (sa > 0 ? 1.15 : 0.85) * (1 - Math.abs(ca) * 0.08)
    );

    // Triceps Brachii (Posterior horseshoe belly)
    muscles.Triceps.addSkinnedCapsule(
      [xA, 1.37, -0.024],
      [xA, 1.165, -0.020],
      0.038,
      0.031,
      shJ,
      elJ,
      12,
      18,
      0.30,
      (_t, _a, _ca, sa) => (sa < 0 ? 1.16 : 0.82)
    );

    // Elbow tendon joint
    baseTendon.addSculptedEllipsoid([xA, 1.16, 0], [0.042, 0.042, 0.042], elJ, 10, 14);

    // Forearms (Brachioradialis + Flexor/Extensor mass tapering to tendon wrist)
    muscles.Forearms.addSkinnedCapsule(
      [xA, 1.155, 0.004],
      [xA, 0.94, 0.002],
      0.048,
      0.029,
      elJ,
      wrJ,
      10,
      18,
      0.22
    );

    // Wrist fascia & sculpted anatomical Hand (Palm + 4 Fingers + Opposable Thumb)
    baseTendon.addSculptedEllipsoid([xA, 0.91, 0], [0.030, 0.026, 0.026], wrJ, 8, 12);
    baseTendon.addSculptedEllipsoid([xA, 0.865, 0.005], [0.019, 0.042, 0.034], wrJ, 10, 14);
    if (gripHands) {
      for (let f = 0; f < 4; f++) {
        const zOff = -0.020 + f * 0.015;
        baseTendon.addSkinnedCapsule([xA, 0.835, zOff], [xA - side * 0.028, 0.818, zOff], 0.0085, 0.007, wrJ, wrJ, 4, 8, 0);
        baseTendon.addSkinnedCapsule([xA - side * 0.028, 0.818, zOff], [xA - side * 0.036, 0.842, zOff], 0.007, 0.006, wrJ, wrJ, 4, 8, 0);
      }
      baseTendon.addSkinnedCapsule([xA - side * 0.012, 0.875, 0.030], [xA - side * 0.034, 0.845, 0.026], 0.009, 0.0075, wrJ, wrJ, 4, 8, 0);
    } else {
      for (let f = 0; f < 4; f++) {
        const zOff = -0.022 + f * 0.015;
        const lenF = f === 1 || f === 2 ? 0.068 : 0.058;
        baseTendon.addSkinnedCapsule([xA, 0.832, zOff], [xA - side * 0.008, 0.832 - lenF, zOff], 0.0082, 0.0062, wrJ, wrJ, 4, 8, 0);
      }
      baseTendon.addSkinnedCapsule([xA - side * 0.006, 0.872, 0.028], [xA - side * 0.016, 0.832, 0.042], 0.0088, 0.0068, wrJ, wrJ, 4, 8, 0);
    }
  }

  // 8. GLUTES — SCULPTED GLUTEUS MAXIMUS & MEDIUS
  for (const side of [1, -1]) {
    const hipJ = side === 1 ? J.LeftHip : J.RightHip;
    muscles.Glutes.addSculptedEllipsoid(
      [side * 0.088, 0.905, -0.072],
      [0.082, 0.094, 0.068],
      J.Hips,
      14,
      20,
      null,
      hipJ,
      () => 0.72
    );
  }

  // 9. LEGS — QUADS, HAMSTRINGS, KNEECAPS, CALVES & ANATOMICAL SCULPTED FEET
  for (const side of [1, -1]) {
    const hipJ = side === 1 ? J.LeftHip : J.RightHip;
    const knJ = side === 1 ? J.LeftKnee : J.RightKnee;
    const anJ = side === 1 ? J.LeftAnkle : J.RightAnkle;
    const xL = side * 0.104;

    // Inner femur / IT band base
    baseCore.addSkinnedCapsule([xL, 0.92, 0], [xL, 0.49, 0], 0.066, 0.048, hipJ, knJ, 10, 16, 0.10);

    // Quadriceps (Rectus Femoris + Vastus Lateralis sweep + Vastus Medialis teardrop)
    muscles.Quads.addSkinnedCapsule(
      [xL + side * 0.008, 0.88, 0.028],
      [xL + side * 0.004, 0.53, 0.022],
      0.064,
      0.044,
      hipJ,
      knJ,
      12,
      20,
      0.28,
      (_t, _a, ca, sa) => (sa > -0.2 ? 1.12 : 0.75) * (1 + (ca * side > 0 ? 0.08 : 0))
    );
    // Vastus Medialis (VMO teardrop above knee)
    muscles.Quads.addSculptedEllipsoid(
      [xL - side * 0.028, 0.585, 0.032],
      [0.032, 0.065, 0.034],
      hipJ,
      10,
      14,
      null,
      knJ,
      () => 0.55
    );

    // Hamstrings (Posterior thigh Biceps Femoris + Semitendinosus)
    muscles.Hamstrings.addSkinnedCapsule(
      [xL, 0.86, -0.030],
      [xL, 0.53, -0.024],
      0.058,
      0.040,
      hipJ,
      knJ,
      12,
      18,
      0.24,
      (_t, _a, _ca, sa) => (sa < 0.2 ? 1.10 : 0.76)
    );

    // Anatomical Patella (Kneecap) & knee fascia
    baseTendon.addSculptedEllipsoid([xL, 0.49, 0.012], [0.050, 0.052, 0.052], knJ, 10, 16);

    // Shin (Tibialis Anterior + Achilles Tendon base)
    baseTendon.addSkinnedCapsule([xL, 0.48, 0.006], [xL, 0.07, 0.002], 0.044, 0.031, knJ, anJ, 10, 16, 0.06);

    // Calves (Sculpted Gastrocnemius medial + lateral diamond heads!)
    muscles.Calves.addSkinnedCapsule(
      [xL, 0.445, -0.020],
      [xL, 0.18, -0.016],
      0.048,
      0.024,
      knJ,
      anJ,
      12,
      18,
      0.38,
      (t, _a, _ca, sa) => (t < 0.65 && sa < 0.2 ? 1.18 : 0.80)
    );

    // Anatomical Ankle & Sculpted Barefoot (Heel, Arch, Instep, Toes — like reference image!)
    baseTendon.addSculptedEllipsoid([xL, 0.07, 0], [0.034, 0.034, 0.036], anJ, 8, 12);
    baseTendon.addSculptedEllipsoid(
      [xL, 0.028, 0.056],
      [0.041, 0.027, 0.108],
      anJ,
      12,
      18,
      (p, n) => {
        const [x, y, z] = p;
        const flatY = y < 0.004 ? 0.004 : y;
        // Sculpt anatomical foot taper & slight arch
        const toeTaper = n[2] > 0.35 ? 1 - (n[2] - 0.35) * 0.18 : 1;
        const topSlope = n[1] > 0 && n[2] > 0 ? Math.max(0.008, y - n[2] * 0.018) : flatY;
        return [xL + (x - xL) * toeTaper, Math.max(0.002, topSlope), z];
      }
    );
    // Subtle toe digits on anatomical foot
    for (let tIdx = 0; tIdx < 5; tIdx++) {
      const xOff = xL + side * (0.026 - tIdx * 0.013);
      const tLen = 0.024 - tIdx * 0.0025;
      baseTendon.addSculptedEllipsoid([xOff, 0.012, 0.158 + tLen * 0.35], [0.0068, 0.008, tLen * 0.55], anJ, 6, 8);
    }
  }

  // Build named mesh nodes (1 node per muscle group + base anatomy)
  const parts = [
    { nodeName: 'Anatomy_Tendons', builders: [baseTendon] },
    { nodeName: 'Anatomy_Base', builders: [baseCore] },
    { nodeName: 'Muscle_Chest', builders: [muscles.Chest] },
    { nodeName: 'Muscle_Shoulders', builders: [muscles.Shoulders] },
    { nodeName: 'Muscle_Biceps', builders: [muscles.Biceps] },
    { nodeName: 'Muscle_Triceps', builders: [muscles.Triceps] },
    { nodeName: 'Muscle_Forearms', builders: [muscles.Forearms] },
    { nodeName: 'Muscle_Core', builders: [muscles.Core] },
    { nodeName: 'Muscle_Back', builders: [muscles.Back] },
    { nodeName: 'Muscle_Glutes', builders: [muscles.Glutes] },
    { nodeName: 'Muscle_Quads', builders: [muscles.Quads] },
    { nodeName: 'Muscle_Hamstrings', builders: [muscles.Hamstrings] },
    { nodeName: 'Muscle_Calves', builders: [muscles.Calves] },
  ];

  return parts.map((part) => ({
    nodeName: part.nodeName,
    primitives: part.builders.map((builder) => builder.build()).filter(Boolean),
  }));
}

// ============================================================================
// Equipment Builders (Realistic Hex Dumbbells + Knurled Olympic Barbell)
// ============================================================================
function buildHexDumbbellPrimitives(matSteel, matRubberHex, matEndCap) {
  return [
    // Knurled chrome handle
    { geo: createCylinderX(0.016, 0.25, 0, 0, 0, 16), material: matSteel },
    // Left beveled hexagonal rubber/iron head
    { geo: createHexBellHeadX(0.072, 0.068, -0.108, 0, 0), material: matRubberHex },
    { geo: createCylinderX(0.030, 0.070, -0.108, 0, 0, 12), material: matEndCap },
    // Right beveled hexagonal rubber/iron head
    { geo: createHexBellHeadX(0.072, 0.068, 0.108, 0, 0), material: matRubberHex },
    { geo: createCylinderX(0.030, 0.070, 0.108, 0, 0, 12), material: matEndCap },
  ];
}

function buildBarbellPrimitives(matSteel, matIron, matAccent) {
  return [
    { geo: createCylinderX(0.015, 1.96, 0, 0, 0, 20), material: matSteel },
    { geo: createCylinderX(0.026, 0.06, -0.62, 0, 0, 16), material: matSteel },
    { geo: createCylinderX(0.026, 0.06, 0.62, 0, 0, 16), material: matSteel },
    { geo: createCylinderX(0.20, 0.045, -0.71, 0, 0, 28), material: matIron },
    { geo: createCylinderX(0.16, 0.040, -0.78, 0, 0, 28), material: matIron },
    { geo: createCylinderX(0.202, 0.008, -0.71, 0, 0, 28), material: matAccent },
    { geo: createCylinderX(0.20, 0.045, 0.71, 0, 0, 28), material: matIron },
    { geo: createCylinderX(0.16, 0.040, 0.78, 0, 0, 28), material: matIron },
    { geo: createCylinderX(0.202, 0.008, 0.71, 0, 0, 28), material: matAccent },
  ];
}

function buildBenchPrimitives(matBench, matSteel, matAccent) {
  return [
    { geo: createRoundedBox(0.32, 0.08, 1.18, 0, 0.44, 0.02), material: matBench },
    { geo: createRoundedBox(0.34, 0.018, 1.20, 0, 0.483, 0.02), material: matAccent },
    { geo: createRoundedBox(0.055, 0.43, 0.055, 0, 0.215, -0.46), material: matSteel },
    { geo: createRoundedBox(0.055, 0.43, 0.055, 0, 0.215, 0.46), material: matSteel },
    { geo: createRoundedBox(0.42, 0.04, 0.065, 0, 0.02, -0.46), material: matSteel },
    { geo: createRoundedBox(0.42, 0.04, 0.065, 0, 0.02, 0.46), material: matSteel },
  ];
}

function buildMatPrimitives(matMat, matAccent) {
  return [
    { geo: createRoundedBox(0.80, 0.014, 1.78, 0, 0.007, 0.10), material: matMat },
    { geo: createRoundedBox(0.82, 0.005, 1.80, 0, 0.0025, 0.10), material: matAccent },
  ];
}

// ============================================================================
// Assemble Skinned Anatomical Rig + Exercise Animation
// ============================================================================
function buildExerciseGlb({
  fileName,
  animationKey,
  equipment,
  primaryMuscles = [],
  secondaryMuscles = [],
  buildTracks,
}) {
  const b = new GlbBuilder();
  const gripHands = ['dumbbells', 'barbell_squat', 'bench_press', 'deadlift'].includes(equipment);
  const humanParts = buildAnatomicalHumanParts(b, gripHands, primaryMuscles, secondaryMuscles);

  const matSteel = b.addMaterial('BrushedSteel', [0.78, 0.81, 0.84, 1], 0.92, 0.22);
  const matIron = b.addMaterial('MatteRubberHex', [0.16, 0.18, 0.20, 1], 0.22, 0.56);
  const matAccent = b.addMaterial('EquipmentEmberAccent', [0.90, 0.34, 0.15, 1], 0.30, 0.40);
  const matBench = b.addMaterial('BenchLeather', [0.11, 0.13, 0.15, 1], 0.08, 0.62);
  const matMat = b.addMaterial('StudioMat', [0.10, 0.16, 0.14, 1], 0.04, 0.82);

  // Create joint nodes bottom-up
  const jointNodes = new Array(JOINTS.length);
  const childrenMap = Array.from({ length: JOINTS.length }, () => []);
  for (let i = 0; i < JOINTS.length; i++) {
    const p = JOINTS[i].parent;
    if (p >= 0) childrenMap[p].push(i);
  }

  function createJointRecursive(jIdx) {
    const childNodeIds = childrenMap[jIdx].map((c) => createJointRecursive(c));
    const jDef = JOINTS[jIdx];
    const nodeIdx = b.addNode({
      name: jDef.name,
      translation: jDef.pos,
      rotation: [0, 0, 0, 1],
      children: childNodeIds,
    });
    jointNodes[jIdx] = nodeIdx;
    return nodeIdx;
  }
  const hipsRootNode = createJointRecursive(0);
  const skinIdx = b.addSkin('AnatomicalSkin', jointNodes, WORLD_BIND);

  const sceneRoots = [hipsRootNode];
  for (const part of humanParts) {
    if (part.primitives.length === 0) continue;
    const meshIdx = b.addSkinnedMesh(part.nodeName, part.primitives);
    const meshNode = b.addNode({
      name: part.nodeName,
      mesh: meshIdx,
      skin: skinIdx,
    });
    sceneRoots.push(meshNode);
  }

  const extras = {};
  if (equipment === 'dumbbells') {
    const dbMesh = b.addStaticMesh('HexDumbbell', buildHexDumbbellPrimitives(matSteel, matIron, matSteel));
    const lDb = b.addNode({
      name: 'LeftDumbbell',
      mesh: dbMesh,
      translation: [-0.025, -0.078, 0.008],
      rotation: quatFromEulerXYZ(0, Math.PI / 2, 0),
    });
    const rDb = b.addNode({
      name: 'RightDumbbell',
      mesh: dbMesh,
      translation: [0.025, -0.078, 0.008],
      rotation: quatFromEulerXYZ(0, Math.PI / 2, 0),
    });
    b.nodes[jointNodes[J.LeftWrist]].children = [
      ...(b.nodes[jointNodes[J.LeftWrist]].children || []),
      lDb,
    ];
    b.nodes[jointNodes[J.RightWrist]].children = [
      ...(b.nodes[jointNodes[J.RightWrist]].children || []),
      rDb,
    ];
  } else if (equipment === 'barbell_squat') {
    const barMesh = b.addStaticMesh('OlympicBarbell', buildBarbellPrimitives(matSteel, matIron, matAccent));
    extras.Barbell = b.addNode({
      name: 'SquatBarbell',
      mesh: barMesh,
      translation: [0, 0.19, -0.088],
      rotation: [0, 0, 0, 1],
    });
    b.nodes[jointNodes[J.Chest]].children = [
      ...(b.nodes[jointNodes[J.Chest]].children || []),
      extras.Barbell,
    ];
  } else if (equipment === 'bench_press') {
    const benchMesh = b.addStaticMesh('GymBench', buildBenchPrimitives(matBench, matSteel, matAccent));
    const barMesh = b.addStaticMesh('OlympicBarbell', buildBarbellPrimitives(matSteel, matIron, matAccent));
    extras.Bench = b.addNode({ name: 'GymBench', mesh: benchMesh, translation: [0, 0, 0] });
    extras.Barbell = b.addNode({ name: 'PressBarbell', mesh: barMesh, translation: [0, 1.02, -0.05] });
    sceneRoots.push(extras.Bench, extras.Barbell);
  } else if (equipment === 'deadlift') {
    const barMesh = b.addStaticMesh('OlympicBarbell', buildBarbellPrimitives(matSteel, matIron, matAccent));
    extras.Barbell = b.addNode({ name: 'DeadliftBarbell', mesh: barMesh, translation: [0, 0.72, 0.22] });
    sceneRoots.push(extras.Barbell);
  } else if (equipment === 'mat') {
    const matMesh = b.addStaticMesh('ExerciseMat', buildMatPrimitives(matMat, matAccent));
    extras.Mat = b.addNode({ name: 'ExerciseMat', mesh: matMesh, translation: [0, 0, 0] });
    sceneRoots.push(extras.Mat);
  }

  const nMap = Object.fromEntries(JOINTS.map((j, i) => [j.name, jointNodes[i]]));
  const tracks = buildTracks(nMap, extras);
  b.addAnimation(animationKey, tracks);

  const glb = b.buildGlb(sceneRoots);
  fs.writeFileSync(path.join(MODELS_OUT, fileName), glb);
  console.log(`Generated ${fileName} (${(glb.length / 1024).toFixed(1)} KB) [${animationKey}]`);
}

// ============================================================================
// Track Helpers
// ============================================================================
function qTrack(node, keyframes) {
  return {
    node,
    path: 'rotation',
    times: keyframes.map((k) => k[0]),
    values: keyframes.flatMap((k) => (k.length === 5 ? k.slice(1) : quatFromEulerXYZ(k[1], k[2], k[3]))),
  };
}

function tTrack(node, keyframes) {
  return {
    node,
    path: 'translation',
    times: keyframes.map((k) => k[0]),
    values: keyframes.flatMap((k) => [k[1], k[2], k[3]]),
  };
}

function sampleLoop(duration, steps, fn) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * duration;
    const phase = (i / steps) * 2;
    const p = phase <= 1 ? easeCos(phase) : easeCos(2 - phase);
    out.push({ t, p });
  }
  return out.map(fn);
}

console.log('Generating realistic anatomical ecorche 3D models...');

// 0. Neutral Anatomical Standing Model (Used by Interactive Muscle Selector + Idle)
buildExerciseGlb({
  fileName: 'standing-idle.glb',
  animationKey: 'standing_idle',
  equipment: 'none',
  primaryMuscles: [],
  secondaryMuscles: [],
  buildTracks: (n) => [
    tTrack(n.Hips, [[0, 0, 0.96, 0], [2.0, 0, 0.964, 0], [4.0, 0, 0.96, 0]]),
    qTrack(n.Spine, [[0, 0.01, 0, 0], [2.0, 0.02, 0, 0], [4.0, 0.01, 0, 0]]),
    qTrack(n.Chest, [[0, 0.01, 0, 0], [2.0, 0.025, 0, 0], [4.0, 0.01, 0, 0]]),
    qTrack(n.LeftShoulder, [[0, -0.02, 0, 0.11], [2.0, -0.03, 0, 0.12], [4.0, -0.02, 0, 0.11]]),
    qTrack(n.RightShoulder, [[0, -0.02, 0, -0.11], [2.0, -0.03, 0, -0.12], [4.0, -0.02, 0, -0.11]]),
    qTrack(n.LeftElbow, [[0, -0.12, 0, 0], [2.0, -0.14, 0, 0], [4.0, -0.12, 0, 0]]),
    qTrack(n.RightElbow, [[0, -0.12, 0, 0], [2.0, -0.14, 0, 0], [4.0, -0.12, 0, 0]]),
    qTrack(n.LeftHip, [[0, 0, 0, 0.04], [4.0, 0, 0, 0.04]]),
    qTrack(n.RightHip, [[0, 0, 0, -0.04], [4.0, 0, 0, -0.04]]),
  ],
});

// 1. Dumbbell Bicep Curl (Glowing Orange Biceps + Hex Dumbbells — matches reference image!)
buildExerciseGlb({
  fileName: 'dumbbell-bicep-curl.glb',
  animationKey: 'bicep_curl',
  equipment: 'dumbbells',
  primaryMuscles: ['Biceps'],
  secondaryMuscles: ['Forearms'],
  buildTracks: (n) => {
    const samples = sampleLoop(2.2, 16, ({ t, p }) => ({ t, p }));
    return [
      qTrack(n.LeftShoulder, samples.map(({ t, p }) => [t, -0.05 - p * 0.06, 0, 0.10])),
      qTrack(n.RightShoulder, samples.map(({ t, p }) => [t, -0.05 - p * 0.06, 0, -0.10])),
      qTrack(n.LeftElbow, samples.map(({ t, p }) => [t, -0.22 - p * 1.95, 0, 0])),
      qTrack(n.RightElbow, samples.map(({ t, p }) => [t, -0.22 - p * 1.95, 0, 0])),
      qTrack(n.LeftWrist, samples.map(({ t, p }) => [t, 0, -p * 0.45, 0])),
      qTrack(n.RightWrist, samples.map(({ t, p }) => [t, 0, p * 0.45, 0])),
      qTrack(n.Spine, samples.map(({ t, p }) => [t, 0.02 + p * 0.035, 0, 0])),
      qTrack(n.LeftHip, [[0, 0, 0, 0.05], [2.2, 0, 0, 0.05]]),
      qTrack(n.RightHip, [[0, 0, 0, -0.05], [2.2, 0, 0, -0.05]]),
    ];
  },
});

// 2. Barbell Back Squat (Quads & Glutes Highlighted)
buildExerciseGlb({
  fileName: 'barbell-squat.glb',
  animationKey: 'barbell_squat',
  equipment: 'barbell_squat',
  primaryMuscles: ['Quads', 'Glutes'],
  secondaryMuscles: ['Hamstrings', 'Core'],
  buildTracks: (n) => {
    const dur = 2.6;
    const samples = sampleLoop(dur, 16, ({ t, p }) => ({ t, p }));
    const lIK = solveTwoBoneArmIK([0.21, 0.17, 0], [0.35, 0.19, -0.088], [0.35, -0.25, -0.6], 0.28, 0.25);
    const rIK = solveTwoBoneArmIK([-0.21, 0.17, 0], [-0.35, 0.19, -0.088], [-0.35, -0.25, -0.6], 0.28, 0.25);

    return [
      tTrack(n.Hips, samples.map(({ t, p }) => [t, 0, 0.96 - p * 0.34, -p * 0.14])),
      qTrack(n.Spine, samples.map(({ t, p }) => [t, 0.03 + p * 0.22, 0, 0])),
      qTrack(n.Chest, samples.map(({ t, p }) => [t, 0.03 + p * 0.20, 0, 0])),
      qTrack(n.Head, samples.map(({ t, p }) => [t, -p * 0.28, 0, 0])),
      qTrack(n.LeftHip, samples.map(({ t, p }) => [t, -0.06 - p * 1.38, 0, 0.10 + p * 0.08])),
      qTrack(n.RightHip, samples.map(({ t, p }) => [t, -0.06 - p * 1.38, 0, -0.10 - p * 0.08])),
      qTrack(n.LeftKnee, samples.map(({ t, p }) => [t, 0.08 + p * 1.62, 0, 0])),
      qTrack(n.RightKnee, samples.map(({ t, p }) => [t, 0.08 + p * 1.62, 0, 0])),
      qTrack(n.LeftAnkle, samples.map(({ t, p }) => [t, -0.02 - p * 0.36, 0, 0])),
      qTrack(n.RightAnkle, samples.map(({ t, p }) => [t, -0.02 - p * 0.36, 0, 0])),
      qTrack(n.LeftShoulder, [[0, ...lIK.shoulderQuat], [dur, ...lIK.shoulderQuat]]),
      qTrack(n.LeftElbow, [[0, ...lIK.elbowQuat], [dur, ...lIK.elbowQuat]]),
      qTrack(n.RightShoulder, [[0, ...rIK.shoulderQuat], [dur, ...rIK.shoulderQuat]]),
      qTrack(n.RightElbow, [[0, ...rIK.elbowQuat], [dur, ...rIK.elbowQuat]]),
    ];
  },
});

// 3. Barbell Bench Press (Chest Highlighted, Shoulders & Triceps Secondary)
buildExerciseGlb({
  fileName: 'bench-press.glb',
  animationKey: 'bench_press',
  equipment: 'bench_press',
  primaryMuscles: ['Chest'],
  secondaryMuscles: ['Shoulders', 'Triceps'],
  buildTracks: (n, extras) => {
    const dur = 2.4;
    const hipsPos = [0, 0.56, 0.18];
    const hipsQuat = quatFromEulerXYZ(-Math.PI / 2, 0, 0);
    const chestWorld = add3(hipsPos, rotateVecByQuat([0, 0.31, 0], hipsQuat));

    const lShKeys = [], lElKeys = [], rShKeys = [], rElKeys = [], barKeys = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * dur;
      const phase = (i / steps) * 2;
      const p = phase <= 1 ? easeCos(phase) : easeCos(2 - phase);

      const barY = 1.06 - p * 0.33;
      const barZ = -0.24 - p * 0.04;
      barKeys.push([t, 0, barY, barZ]);

      const invChest = quatConj(hipsQuat);
      const lTargetLocal = rotateVecByQuat(sub3([0.34, barY - 0.03, barZ], chestWorld), invChest);
      const rTargetLocal = rotateVecByQuat(sub3([-0.34, barY - 0.03, barZ], chestWorld), invChest);

      const lIK = solveTwoBoneArmIK([0.21, 0.17, 0], lTargetLocal, [0.45, -0.55, -0.55], 0.28, 0.25);
      const rIK = solveTwoBoneArmIK([-0.21, 0.17, 0], rTargetLocal, [-0.45, -0.55, -0.55], 0.28, 0.25);

      lShKeys.push([t, ...lIK.shoulderQuat]);
      lElKeys.push([t, ...lIK.elbowQuat]);
      rShKeys.push([t, ...rIK.shoulderQuat]);
      rElKeys.push([t, ...rIK.elbowQuat]);
    }

    return [
      tTrack(n.Hips, [[0, ...hipsPos], [dur, ...hipsPos]]),
      qTrack(n.Hips, [[0, ...hipsQuat], [dur, ...hipsQuat]]),
      qTrack(n.LeftHip, [[0, -1.25, 0, 0.14], [dur, -1.25, 0, 0.14]]),
      qTrack(n.RightHip, [[0, -1.25, 0, -0.14], [dur, -1.25, 0, -0.14]]),
      qTrack(n.LeftKnee, [[0, 1.50, 0, 0], [dur, 1.50, 0, 0]]),
      qTrack(n.RightKnee, [[0, 1.50, 0, 0], [dur, 1.50, 0, 0]]),
      qTrack(n.LeftShoulder, lShKeys),
      qTrack(n.LeftElbow, lElKeys),
      qTrack(n.RightShoulder, rShKeys),
      qTrack(n.RightElbow, rElKeys),
      tTrack(extras.Barbell, barKeys),
    ];
  },
});

// 4. Standard Push-Up (Chest & Triceps Highlighted)
buildExerciseGlb({
  fileName: 'pushup.glb',
  animationKey: 'pushup',
  equipment: 'mat',
  primaryMuscles: ['Chest', 'Triceps'],
  secondaryMuscles: ['Shoulders', 'Core'],
  buildTracks: (n) => {
    const dur = 2.2;
    const steps = 16;
    const hipsPosKeys = [], hipsRotKeys = [], lShKeys = [], lElKeys = [], rShKeys = [], rElKeys = [];

    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * dur;
      const phase = (i / steps) * 2;
      const p = phase <= 1 ? easeCos(phase) : easeCos(2 - phase);

      const plankTilt = (18 - p * 12) * (Math.PI / 180);
      const hipsQuat = quatFromEulerXYZ(Math.PI / 2 - plankTilt, 0, 0);
      const hipsY = 0.06 + Math.sin(plankTilt) * 0.88;
      const hipsZ = -0.78 + Math.cos(plankTilt) * 0.88;
      const hipsPos = [0, hipsY, hipsZ];

      const chestWorld = add3(hipsPos, rotateVecByQuat([0, 0.31, 0], hipsQuat));
      const invChest = quatConj(hipsQuat);

      const lTargetLocal = rotateVecByQuat(sub3([0.24, 0.085, 0.38], chestWorld), invChest);
      const rTargetLocal = rotateVecByQuat(sub3([-0.24, 0.085, 0.38], chestWorld), invChest);

      const lIK = solveTwoBoneArmIK([0.21, 0.17, 0], lTargetLocal, [0.45, -0.55, -0.45], 0.28, 0.25);
      const rIK = solveTwoBoneArmIK([-0.21, 0.17, 0], rTargetLocal, [-0.45, -0.55, -0.45], 0.28, 0.25);

      hipsPosKeys.push([t, ...hipsPos]);
      hipsRotKeys.push([t, ...hipsQuat]);
      lShKeys.push([t, ...lIK.shoulderQuat]);
      lElKeys.push([t, ...lIK.elbowQuat]);
      rShKeys.push([t, ...rIK.shoulderQuat]);
      rElKeys.push([t, ...rIK.elbowQuat]);
    }

    return [
      tTrack(n.Hips, hipsPosKeys),
      qTrack(n.Hips, hipsRotKeys),
      qTrack(n.Head, [[0, -0.35, 0, 0], [dur, -0.35, 0, 0]]),
      qTrack(n.LeftAnkle, [[0, -0.95, 0, 0], [dur, -0.95, 0, 0]]),
      qTrack(n.RightAnkle, [[0, -0.95, 0, 0], [dur, -0.95, 0, 0]]),
      qTrack(n.LeftShoulder, lShKeys),
      qTrack(n.LeftElbow, lElKeys),
      qTrack(n.RightShoulder, rShKeys),
      qTrack(n.RightElbow, rElKeys),
    ];
  },
});

// 5. Forearm Plank Hold (Core Highlighted)
buildExerciseGlb({
  fileName: 'plank.glb',
  animationKey: 'plank',
  equipment: 'mat',
  primaryMuscles: ['Core'],
  secondaryMuscles: ['Shoulders', 'Glutes'],
  buildTracks: (n) => {
    const dur = 3.0;
    const hipsQuat = quatFromEulerXYZ(1.42, 0, 0);
    return [
      tTrack(n.Hips, [[0, 0, 0.27, -0.05], [1.5, 0, 0.282, -0.05], [3.0, 0, 0.27, -0.05]]),
      qTrack(n.Hips, [[0, ...hipsQuat], [dur, ...hipsQuat]]),
      qTrack(n.Head, [[0, -0.35, 0, 0], [dur, -0.35, 0, 0]]),
      qTrack(n.LeftShoulder, [[0, -1.32, 0, 0.04], [dur, -1.32, 0, 0.04]]),
      qTrack(n.RightShoulder, [[0, -1.32, 0, -0.04], [dur, -1.32, 0, -0.04]]),
      qTrack(n.LeftElbow, [[0, -1.52, 0, 0], [dur, -1.52, 0, 0]]),
      qTrack(n.RightElbow, [[0, -1.52, 0, 0], [dur, -1.52, 0, 0]]),
      qTrack(n.LeftAnkle, [[0, -1.0, 0, 0], [dur, -1.0, 0, 0]]),
      qTrack(n.RightAnkle, [[0, -1.0, 0, 0], [dur, -1.0, 0, 0]]),
    ];
  },
});

// 6. Dumbbell Overhead Shoulder Press (Shoulders Highlighted)
buildExerciseGlb({
  fileName: 'shoulder-press.glb',
  animationKey: 'shoulder_press',
  equipment: 'dumbbells',
  primaryMuscles: ['Shoulders'],
  secondaryMuscles: ['Triceps', 'Core'],
  buildTracks: (n) => {
    const dur = 2.4;
    const samples = sampleLoop(dur, 16, ({ t, p }) => ({ t, p }));
    return [
      qTrack(n.LeftShoulder, samples.map(({ t, p }) => [t, -1.15 - p * 1.70, 0, 0.65 - p * 0.45])),
      qTrack(n.RightShoulder, samples.map(({ t, p }) => [t, -1.15 - p * 1.70, 0, -0.65 + p * 0.45])),
      qTrack(n.LeftElbow, samples.map(({ t, p }) => [t, -1.65 + p * 1.48, 0, 0])),
      qTrack(n.RightElbow, samples.map(({ t, p }) => [t, -1.65 + p * 1.48, 0, 0])),
      qTrack(n.Spine, samples.map(({ t, p }) => [t, 0.02 + p * 0.03, 0, 0])),
      qTrack(n.LeftHip, [[0, 0, 0, 0.05], [dur, 0, 0, 0.05]]),
      qTrack(n.RightHip, [[0, 0, 0, -0.05], [dur, 0, 0, -0.05]]),
    ];
  },
});

// 7. Barbell Romanian Deadlift (Hamstrings, Glutes & Back Highlighted)
buildExerciseGlb({
  fileName: 'deadlift.glb',
  animationKey: 'deadlift',
  equipment: 'deadlift',
  primaryMuscles: ['Hamstrings', 'Glutes', 'Back'],
  secondaryMuscles: ['Core', 'Forearms'],
  buildTracks: (n, extras) => {
    const dur = 2.6;
    const steps = 16;
    const hipsPosKeys = [], spineKeys = [], chestKeys = [], headKeys = [];
    const lHipKeys = [], rHipKeys = [], lKneeKeys = [], rKneeKeys = [];
    const lShKeys = [], lElKeys = [], rShKeys = [], rElKeys = [], barKeys = [];

    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * dur;
      const phase = (i / steps) * 2;
      const p = phase <= 1 ? easeCos(phase) : easeCos(2 - phase);

      const hipsPos = [0, 0.96 - p * 0.16, -p * 0.18];
      const spineAngle = 0.03 + p * 0.65;
      const chestAngle = 0.03 + p * 0.58;
      const torsoPitch = spineAngle + chestAngle;
      const chestQuat = quatFromEulerXYZ(torsoPitch, 0, 0);

      const spineWorld = add3(hipsPos, [0, 0.12, 0]);
      const chestWorld = add3(spineWorld, rotateVecByQuat([0, 0.19, 0], quatFromEulerXYZ(spineAngle, 0, 0)));

      const barY = 0.87 - p * 0.31;
      const barZ = 0.16 + p * 0.05;
      barKeys.push([t, 0, barY, barZ]);

      const invChest = quatConj(chestQuat);
      const lTargetLocal = rotateVecByQuat(sub3([0.26, barY + 0.06, barZ], chestWorld), invChest);
      const rTargetLocal = rotateVecByQuat(sub3([-0.26, barY + 0.06, barZ], chestWorld), invChest);

      const lIK = solveTwoBoneArmIK([0.21, 0.17, 0], lTargetLocal, [0.22, -0.2, -0.8], 0.28, 0.25);
      const rIK = solveTwoBoneArmIK([-0.21, 0.17, 0], rTargetLocal, [-0.22, -0.2, -0.8], 0.28, 0.25);

      hipsPosKeys.push([t, ...hipsPos]);
      spineKeys.push([t, spineAngle, 0, 0]);
      chestKeys.push([t, chestAngle, 0, 0]);
      headKeys.push([t, -torsoPitch * 0.45, 0, 0]);
      lHipKeys.push([t, -0.05 - p * 0.36, 0, 0.04]);
      rHipKeys.push([t, -0.05 - p * 0.36, 0, -0.04]);
      lKneeKeys.push([t, 0.08 + p * 0.34, 0, 0]);
      rKneeKeys.push([t, 0.08 + p * 0.34, 0, 0]);
      lShKeys.push([t, ...lIK.shoulderQuat]);
      lElKeys.push([t, ...lIK.elbowQuat]);
      rShKeys.push([t, ...rIK.shoulderQuat]);
      rElKeys.push([t, ...rIK.elbowQuat]);
    }

    return [
      tTrack(n.Hips, hipsPosKeys),
      qTrack(n.Spine, spineKeys),
      qTrack(n.Chest, chestKeys),
      qTrack(n.Head, headKeys),
      qTrack(n.LeftHip, lHipKeys),
      qTrack(n.RightHip, rHipKeys),
      qTrack(n.LeftKnee, lKneeKeys),
      qTrack(n.RightKnee, rKneeKeys),
      qTrack(n.LeftShoulder, lShKeys),
      qTrack(n.LeftElbow, lElKeys),
      qTrack(n.RightShoulder, rShKeys),
      qTrack(n.RightElbow, rElKeys),
      tTrack(extras.Barbell, barKeys),
    ];
  },
});

// 8. Alternating Forward Lunge (Quads & Glutes Highlighted)
buildExerciseGlb({
  fileName: 'lunge.glb',
  animationKey: 'lunge',
  equipment: 'none',
  primaryMuscles: ['Quads', 'Glutes'],
  secondaryMuscles: ['Hamstrings', 'Calves'],
  buildTracks: (n) => {
    const dur = 2.6;
    const samples = sampleLoop(dur, 16, ({ t, p }) => ({ t, p }));
    return [
      tTrack(n.Hips, samples.map(({ t, p }) => [t, 0, 0.96 - p * 0.25, p * 0.14])),
      qTrack(n.Spine, samples.map(({ t, p }) => [t, 0.02 + p * 0.08, 0, 0])),
      qTrack(n.LeftHip, samples.map(({ t, p }) => [t, -p * 1.35, 0, 0.05])),
      qTrack(n.LeftKnee, samples.map(({ t, p }) => [t, 0.05 + p * 1.42, 0, 0])),
      qTrack(n.RightHip, samples.map(({ t, p }) => [t, p * 0.55, 0, -0.05])),
      qTrack(n.RightKnee, samples.map(({ t, p }) => [t, 0.05 + p * 1.18, 0, 0])),
      qTrack(n.LeftShoulder, samples.map(({ t, p }) => [t, p * 0.25, 0, 0.10])),
      qTrack(n.RightShoulder, samples.map(({ t, p }) => [t, -p * 0.28, 0, -0.10])),
      qTrack(n.LeftElbow, samples.map(({ t, p }) => [t, -0.35 - p * 0.45, 0, 0])),
      qTrack(n.RightElbow, samples.map(({ t, p }) => [t, -0.35 - p * 0.45, 0, 0])),
    ];
  },
});

// 9. Dumbbell Bent-Over Row (Back Highlighted — Lats & Upper Back!)
buildExerciseGlb({
  fileName: 'bent-over-row.glb',
  animationKey: 'bent_over_row',
  equipment: 'dumbbells',
  primaryMuscles: ['Back'],
  secondaryMuscles: ['Biceps', 'Shoulders'],
  buildTracks: (n) => {
    const dur = 2.4;
    const samples = sampleLoop(dur, 16, ({ t, p }) => ({ t, p }));
    return [
      tTrack(n.Hips, [[0, 0, 0.91, -0.12], [dur, 0, 0.91, -0.12]]),
      qTrack(n.Spine, [[0, 0.46, 0, 0], [dur, 0.46, 0, 0]]),
      qTrack(n.Chest, [[0, 0.36, 0, 0], [dur, 0.36, 0, 0]]),
      qTrack(n.Head, [[0, -0.45, 0, 0], [dur, -0.45, 0, 0]]),
      qTrack(n.LeftHip, [[0, -0.36, 0, 0.05], [dur, -0.36, 0, 0.05]]),
      qTrack(n.RightHip, [[0, -0.36, 0, -0.05], [dur, -0.36, 0, -0.05]]),
      qTrack(n.LeftKnee, [[0, 0.42, 0, 0], [dur, 0.42, 0, 0]]),
      qTrack(n.RightKnee, [[0, 0.42, 0, 0], [dur, 0.42, 0, 0]]),
      // Pull elbows back/up along torso
      qTrack(n.LeftShoulder, samples.map(({ t, p }) => [t, -0.82 + p * 0.95, 0, 0.08])),
      qTrack(n.RightShoulder, samples.map(({ t, p }) => [t, -0.82 + p * 0.95, 0, -0.08])),
      qTrack(n.LeftElbow, samples.map(({ t, p }) => [t, -0.15 - p * 1.48, 0, 0])),
      qTrack(n.RightElbow, samples.map(({ t, p }) => [t, -0.15 - p * 1.48, 0, 0])),
    ];
  },
});

// 10. Dumbbell Overhead Tricep Extension (Triceps Highlighted!)
buildExerciseGlb({
  fileName: 'tricep-extension.glb',
  animationKey: 'tricep_extension',
  equipment: 'dumbbells',
  primaryMuscles: ['Triceps'],
  secondaryMuscles: ['Shoulders'],
  buildTracks: (n) => {
    const dur = 2.2;
    const samples = sampleLoop(dur, 16, ({ t, p }) => ({ t, p }));
    return [
      qTrack(n.LeftShoulder, [[0, -2.92, 0, 0.14], [dur, -2.92, 0, 0.14]]),
      qTrack(n.RightShoulder, [[0, -2.92, 0, -0.14], [dur, -2.92, 0, -0.14]]),
      qTrack(n.LeftElbow, samples.map(({ t, p }) => [t, -2.05 + p * 1.85, 0, 0])),
      qTrack(n.RightElbow, samples.map(({ t, p }) => [t, -2.05 + p * 1.85, 0, 0])),
      qTrack(n.LeftHip, [[0, 0, 0, 0.04], [dur, 0, 0, 0.04]]),
      qTrack(n.RightHip, [[0, 0, 0, -0.04], [dur, 0, 0, -0.04]]),
    ];
  },
});

// 11. Standing Dumbbell Calf Raise (Calves Highlighted!)
buildExerciseGlb({
  fileName: 'calf-raise.glb',
  animationKey: 'calf_raise',
  equipment: 'dumbbells',
  primaryMuscles: ['Calves'],
  secondaryMuscles: [],
  buildTracks: (n) => {
    const dur = 2.0;
    const samples = sampleLoop(dur, 16, ({ t, p }) => ({ t, p }));
    return [
      tTrack(n.Hips, samples.map(({ t, p }) => [t, 0, 0.96 + p * 0.075, 0])),
      qTrack(n.LeftAnkle, samples.map(({ t, p }) => [t, -p * 0.48, 0, 0])),
      qTrack(n.RightAnkle, samples.map(({ t, p }) => [t, -p * 0.48, 0, 0])),
      qTrack(n.LeftShoulder, [[0, -0.03, 0, 0.10], [dur, -0.03, 0, 0.10]]),
      qTrack(n.RightShoulder, [[0, -0.03, 0, -0.10], [dur, -0.03, 0, -0.10]]),
      qTrack(n.LeftElbow, [[0, -0.15, 0, 0], [dur, -0.15, 0, 0]]),
      qTrack(n.RightElbow, [[0, -0.15, 0, 0], [dur, -0.15, 0, 0]]),
    ];
  },
});

// 12. Hero Anatomical Athlete (Landing Hero Showcase — Dual Hex Dumbbells & Highlighted Arms/Shoulders)
buildExerciseGlb({
  fileName: 'hero-athlete.glb',
  animationKey: 'hero_idle',
  equipment: 'dumbbells',
  primaryMuscles: ['Biceps', 'Shoulders'],
  secondaryMuscles: ['Chest', 'Core'],
  buildTracks: (n) => {
    const dur = 4.0;
    const samples = sampleLoop(dur, 20, ({ t, p }) => ({ t, p }));
    return [
      qTrack(n.Hips, samples.map(({ t, p }) => [t, 0, -0.16 + p * 0.32, 0])),
      qTrack(n.Spine, samples.map(({ t, p }) => [t, 0.02 + p * 0.03, 0, 0])),
      qTrack(n.LeftShoulder, samples.map(({ t, p }) => [t, -0.08 - p * 0.12, 0, 0.11])),
      qTrack(n.RightShoulder, samples.map(({ t, p }) => [t, -0.08 - (1 - p) * 0.12, 0, -0.11])),
      qTrack(n.LeftElbow, samples.map(({ t, p }) => [t, -0.45 - p * 1.35, 0, 0])),
      qTrack(n.RightElbow, samples.map(({ t, p }) => [t, -1.75 + p * 1.25, 0, 0])),
      qTrack(n.LeftHip, [[0, 0, 0, 0.05], [dur, 0, 0, 0.05]]),
      qTrack(n.RightHip, [[0, 0, 0, -0.05], [dur, 0, 0, -0.05]]),
    ];
  },
});

console.log('All 13 realistic anatomical ecorche 3D models generated successfully.');
