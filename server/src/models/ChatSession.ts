import mongoose, { Schema, type Document } from 'mongoose';

export interface IChatSession extends Document {
  userId: mongoose.Types.ObjectId;
  messages: Array<{
    role: 'user' | 'assistant';
    text: string;
    mode: 'offline_rules' | 'online_adapter';
    intent?: string;
    dataCard?: Record<string, unknown>;
    proposedMeal?: Record<string, unknown>;
    createdAt: Date;
  }>;
  minimalContextRefs: string[];
}

const chatSessionSchema = new Schema<IChatSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    messages: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        text: { type: String, required: true },
        mode: { type: String, enum: ['offline_rules', 'online_adapter'], default: 'offline_rules' },
        intent: String,
        dataCard: Schema.Types.Mixed,
        proposedMeal: Schema.Types.Mixed,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    minimalContextRefs: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const ChatSession = mongoose.model<IChatSession>('ChatSession', chatSessionSchema);
