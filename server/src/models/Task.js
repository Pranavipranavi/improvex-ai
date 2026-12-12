import mongoose from 'mongoose';

const progressNoteSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    author: { type: String, default: 'Team Member' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const taskSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    recommendationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recommendation', default: null },
    findingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Finding', default: null },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    department: { type: String, default: 'Operations' },
    ownerName: { type: String, required: true, trim: true },
    deadline: { type: Date, required: true },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'blocked', 'completed'],
      default: 'not_started',
    },
    progressNotes: [progressNoteSchema],
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

taskSchema.index({ companyId: 1, status: 1, department: 1 });

export const Task = mongoose.models.Task || mongoose.model('Task', taskSchema);
