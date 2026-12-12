import mongoose, { Schema, type Document } from 'mongoose';

export interface IFeedbackTicket extends Document {
  userId: mongoose.Types.ObjectId;
  category: string;
  subject: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved';
  adminReply?: string;
  repliedBy?: mongoose.Types.ObjectId;
  repliedAt?: Date;
}

const feedbackTicketSchema = new Schema<IFeedbackTicket>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, required: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['open', 'in_review', 'resolved'], default: 'open' },
    adminReply: String,
    repliedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    repliedAt: Date,
  },
  { timestamps: true }
);

export const FeedbackTicket = mongoose.model<IFeedbackTicket>(
  'FeedbackTicket',
  feedbackTicketSchema
);
