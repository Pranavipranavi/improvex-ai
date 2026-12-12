import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileType: { type: String, enum: ['pdf', 'csv', 'xlsx'], required: true },
    category: { type: String, default: 'Operational Report' },
    sizeBytes: { type: Number, required: true },
    status: { type: String, enum: ['processed', 'failed'], default: 'processed' },
    extractedText: { type: String, default: '' },
    extractedSummary: { type: String, default: '' },
    rowCount: { type: Number, default: 0 },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

documentSchema.index({ companyId: 1, createdAt: -1 });

export const Document = mongoose.models.Document || mongoose.model('Document', documentSchema);
