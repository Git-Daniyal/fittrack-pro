import mongoose, { Schema, type Document } from 'mongoose';

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  type: 'reminder' | 'announcement' | 'system' | 'food_review' | 'goal';
  title: string;
  body: string;
  readAt?: Date;
  scheduledAt?: Date;
  isAnnouncement: boolean;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: ['reminder', 'announcement', 'system', 'food_review', 'goal'],
      default: 'system',
    },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    readAt: Date,
    scheduledAt: Date,
    isAnnouncement: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
