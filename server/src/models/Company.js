import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    industry: { type: String, required: true, trim: true },
    size: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    goals: [{ type: String, trim: true }],
    challenges: [{ type: String, trim: true }],
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Company = mongoose.models.Company || mongoose.model('Company', companySchema);
