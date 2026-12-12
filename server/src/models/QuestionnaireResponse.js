import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    section: { type: String, required: true },
    prompt: { type: String, required: true },
    score: { type: Number, min: 1, max: 5, default: null },
    textAnswer: { type: String, default: '' },
  },
  { _id: false }
);

const questionnaireResponseSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    questionnaireId: { type: mongoose.Schema.Types.ObjectId, ref: 'Questionnaire' },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    respondentRole: { type: String, default: 'Manager' },
    answers: [answerSchema],
    sectionScores: { type: Map, of: Number, default: {} },
    overallScore: { type: Number, default: 0 },
    notes: { type: String, default: '' },
    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

questionnaireResponseSchema.index({ companyId: 1, createdAt: -1 });

export const QuestionnaireResponse =
  mongoose.models.QuestionnaireResponse ||
  mongoose.model('QuestionnaireResponse', questionnaireResponseSchema);
