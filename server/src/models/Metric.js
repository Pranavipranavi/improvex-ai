import mongoose from 'mongoose';

const metricPointSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    value: { type: Number, required: true },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const metricSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true },
    unit: { type: String, default: '' },
    category: { type: String, default: 'Operations' },
    department: { type: String, default: 'Company-wide' },
    baselineValue: { type: Number, required: true },
    currentValue: { type: Number, required: true },
    targetValue: { type: Number, default: null },
    direction: {
      type: String,
      enum: ['higher_is_better', 'lower_is_better'],
      default: 'higher_is_better',
    },
    history: [metricPointSchema],
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

metricSchema.index({ companyId: 1, category: 1 });

export const Metric = mongoose.models.Metric || mongoose.model('Metric', metricSchema);
