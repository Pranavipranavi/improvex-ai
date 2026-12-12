import mongoose from 'mongoose';

const analysisSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    triggeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    provider: { type: String, default: 'mock' },
    mode: { type: String, enum: ['live-ai', 'mock'], default: 'mock' },
    status: { type: String, enum: ['completed', 'insufficient_data', 'failed'], default: 'completed' },
    disclaimer: { type: String, required: true },
    summary: { type: String, default: '' },
    limitations: [{ type: String }],
    dataSnapshotCounts: {
      documents: { type: Number, default: 0 },
      questionnaires: { type: Number, default: 0 },
      reviews: { type: Number, default: 0 },
      sampleItems: { type: Number, default: 0 },
    },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

analysisSchema.index({ companyId: 1, createdAt: -1 });

export const Analysis = mongoose.models.Analysis || mongoose.model('Analysis', analysisSchema);
