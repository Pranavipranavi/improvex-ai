import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    section: { type: String, required: true },
    prompt: { type: String, required: true },
    type: { type: String, enum: ['scale', 'text'], default: 'scale' },
  },
  { _id: false }
);

const questionnaireSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true, default: null },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    isTemplate: { type: Boolean, default: true },
    questions: [questionSchema],
  },
  { timestamps: true }
);

export const Questionnaire =
  mongoose.models.Questionnaire || mongoose.model('Questionnaire', questionnaireSchema);
