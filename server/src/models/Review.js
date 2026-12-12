import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    text: { type: String, required: true, trim: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    source: { type: String, default: 'Direct Import', trim: true },
    reviewDate: { type: Date, default: Date.now },
    sentiment: { type: String, enum: ['positive', 'neutral', 'negative'], required: true },
    sentimentScore: { type: Number, min: -1, max: 1, default: 0 },
    themes: [{ type: String }],
    serviceIssues: [{ type: String }],
    importBatchId: { type: String, default: '' },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

reviewSchema.index({ companyId: 1, reviewDate: -1 });
reviewSchema.index({ companyId: 1, sentiment: 1 });

export const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema);
