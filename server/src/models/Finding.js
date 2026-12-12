import mongoose from 'mongoose';

const evidenceSchema = new mongoose.Schema(
  {
    sourceType: { type: String, enum: ['document', 'questionnaire', 'review', 'company_profile'], required: true },
    sourceId: { type: String, default: '' },
    sourceLabel: { type: String, required: true },
    quote: { type: String, required: true },
  },
  { _id: false }
);

const findingSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    analysisId: { type: mongoose.Schema.Types.ObjectId, ref: 'Analysis', required: true, index: true },
    title: { type: String, required: true },
    department: { type: String, required: true },
    category: { type: String, default: 'Operational Bottleneck' },
    description: { type: String, required: true },
    evidence: [evidenceSchema],
    possibleRootCause: { type: String, required: true },
    severity: { type: String, enum: ['low', 'medium', 'high'], required: true },
    confidence: { type: String, enum: ['low', 'medium', 'high'], required: true },
    confidenceScore: { type: Number, min: 0, max: 100, default: 65 },
    missingInformation: { type: String, required: true },
    suggestedMetric: { type: String, required: true },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

findingSchema.index({ companyId: 1, analysisId: 1 });

export const Finding = mongoose.models.Finding || mongoose.model('Finding', findingSchema);
