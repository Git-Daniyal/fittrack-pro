import type { Types } from 'mongoose';
import { AuditLog } from '../models/AuditLog.js';
import { redactObject, safeLog } from './logger.js';

export async function recordAudit(params: {
  actorId?: string | Types.ObjectId | null;
  actorRole?: string;
  action: string;
  target: string;
  safeMetadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await AuditLog.create({
      actorId: params.actorId || undefined,
      actorRole: params.actorRole || 'system',
      action: params.action,
      target: params.target,
      timestamp: new Date(),
      safeMetadata: (redactObject(params.safeMetadata || {}) as Record<string, unknown>) || {},
    });
  } catch (err) {
    safeLog('warn', 'Failed to persist audit log', {
      action: params.action,
      error: err instanceof Error ? err.message : 'unknown',
    });
  }
}
