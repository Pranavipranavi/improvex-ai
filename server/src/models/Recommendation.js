import mongoose from 'mongoose';

const recommendationSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    analysisId: { type: mongoose.Schema.Types.ObjectId, ref: 'Analysis', required: true, index: true },
    findingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Finding', required: true, index: true },
    department: { type: String, required: true },
    title: { type: String, required: true },
    recommendedSolution: { type: String, required: true },
    whyItMayHelp: { type: String, required: true },
    implementationSteps: [{ type: String }],
    effort: { type: String, enum: ['low', 'medium', 'high'], required: true },
    priority: { type: String, enum: ['low', 'medium', 'high'], required: true },
    dependenciesAndRisks: { type: String, required: true },
    suggestedMetric: { type: String, required: true },
    suggestedReviewDate: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'edited'], default: 'pending' },
    managerNotes: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

recommendationSchema.index({ companyId: 1, status: 1 });

export const Recommendation =
  mongoose.models.Recommendation || mongoose.model('Recommendation', recommendationSchema);
