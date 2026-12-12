import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads/models');
fs.mkdirSync(UPLOADS_ROOT, { recursive: true });

const ALLOWED_EXTENSIONS = new Set(['.glb', '.gltf']);
const MAX_MODEL_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB max for 3D GLB/GLTF models

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
    cb(null, UPLOADS_ROOT);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const randomName = `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${ext}`;
    cb(null, randomName);
  },
});

export const modelUpload = multer({
  storage,
  limits: {
    fileSize: MAX_MODEL_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Only .glb or .gltf 3D model files are permitted.'));
      return;
    }
    cb(null, true);
  },
});

/**
 * Verifies uploaded .glb magic bytes ("glTF") or valid JSON structure for .gltf
 * to prevent executable/script masquerading.
 */
export function validateUploaded3DFile(filePath: string): { valid: boolean; reason?: string } {
  try {
    const ext = path.extname(filePath).toLowerCase();
    const fd = fs.openSync(filePath, 'r');
    try {
      const header = Buffer.alloc(12);
      const bytesRead = fs.readSync(fd, header, 0, 12, 0);
      if (ext === '.glb') {
        if (bytesRead < 12 || header.toString('ascii', 0, 4) !== 'glTF') {
          return { valid: false, reason: 'Invalid GLB binary header (expected glTF magic bytes).' };
        }
        const version = header.readUInt32LE(4);
        if (version !== 2) {
          return { valid: false, reason: `Unsupported GLB version ${version}; glTF 2.0 required.` };
        }
        return { valid: true };
      }
      if (ext === '.gltf') {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (!parsed || typeof parsed !== 'object' || !('asset' in parsed)) {
          return { valid: false, reason: 'Invalid GLTF JSON: missing asset metadata.' };
        }
        return { valid: true };
      }
      return { valid: false, reason: 'Unsupported file extension.' };
    } finally {
      fs.closeSync(fd);
    }
  } catch (err) {
    return {
      valid: false,
      reason: err instanceof Error ? err.message : 'Unable to validate 3D model file.',
    };
  }
}
