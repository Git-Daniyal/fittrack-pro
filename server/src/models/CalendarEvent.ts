import mongoose, { Schema, type Document } from 'mongoose';

export interface ICalendarEvent extends Document {
  userId: mongoose.Types.ObjectId;
  clientId?: string;
  type: 'workout' | 'meal' | 'reminder' | 'challenge' | 'goal';
  title: string;
  start: string;
  end?: string;
  reminderMinutesBefore: number;
  status: 'scheduled' | 'completed' | 'missed';
  notes?: string;
  version: number;
}

const calendarEventSchema = new Schema<ICalendarEvent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientId: String,
    type: {
      type: String,
      enum: ['workout', 'meal', 'reminder', 'challenge', 'goal'],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    start: { type: String, required: true },
    end: String,
    reminderMinutesBefore: { type: Number, default: 30 },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'missed'],
      default: 'scheduled',
    },
    notes: String,
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

calendarEventSchema.index({ userId: 1, start: 1 });
calendarEventSchema.index({ userId: 1, clientId: 1 }, { sparse: true });

export const CalendarEvent = mongoose.model<ICalendarEvent>(
  'CalendarEvent',
  calendarEventSchema
);
