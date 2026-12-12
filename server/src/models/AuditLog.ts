import mongoose, { Schema, type Document } from 'mongoose';

export interface IAuditLog extends Document {
  actorId?: mongoose.Types.ObjectId;
  actorRole: string;
  action: string;
  target: string;
  timestamp: Date;
  safeMetadata: Record<string, unknown>;
}

const auditLogSchema = new Schema<IAuditLog>({
  actorId: { type: Schema.Types.ObjectId, ref: 'User' },
  actorRole: { type: String, default: 'system' },
  action: { type: String, required: true, index: true },
  target: { type: String, required: true },
  timestamp: { type: Date, default: Date.now, index: true },
  safeMetadata: { type: Schema.Types.Mixed, default: {} },
});

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
