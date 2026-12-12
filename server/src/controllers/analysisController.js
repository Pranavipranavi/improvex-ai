import { logActivity } from '../services/activityService.js';
import { runAiAnalysisEngine } from '../services/ai/providerInterface.js';
import { buildRecommendationRecord } from '../services/ai/recommendationService.js';
import { db } from '../services/dataStore.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { analysisRunSchema, recommendationReviewSchema } from '../validators/schemas.js';

export const runAnalysis = asyncHandler(async (req, res) => {
  const { focusNote } = analysisRunSchema.parse(req.body || {});
  const companyId = req.user.companyId;

  const [company, documents, questionnaireResponses, reviews] = await Promise.all([
    db.findById('Company', companyId),
    db.find('Document', { companyId }, { sort: { createdAt: -1 } }),
    db.find('QuestionnaireResponse', { companyId }, { sort: { createdAt: -1 } }),
    db.find('Review', { companyId }, { sort: { reviewDate: -1 } }),
  ]);

  if (!company) {
    throw new AppError('Company profile not found.', 404);
  }

  const engineResult = await runAiAnalysisEngine({
    company,
    documents,
    questionnaireResponses,
    reviews,
    focusNote,
  });

  const sampleItems =
    documents.filter((d) => d.isSample).length +
    questionnaireResponses.filter((q) => q.isSample).length +
    reviews.filter((r) => r.isSample).length;

  const isSampleAnalysis =
    documents.length + questionnaireResponses.length + reviews.length > 0 &&
    sampleItems === documents.length + questionnaireResponses.length + reviews.length;

  const analysis = await db.create('Analysis', {
    companyId,
    triggeredBy: req.user._id,
    provider: engineResult.provider,
    mode: engineResult.mode,
    status: engineResult.insufficientData ? 'insufficient_data' : 'completed',
    disclaimer: engineResult.disclaimer,
    summary: engineResult.output.summary,
    limitations: engineResult.output.limitations,
    dataSnapshotCounts: {
      documents: documents.length,
      questionnaires: questionnaireResponses.length,
      reviews: reviews.length,
      sampleItems,
    },
    isSample: isSampleAnalysis,
  });

  const createdFindings = [];
  const createdRecommendations = [];

  for (const item of engineResult.output.findings) {
    const finding = await db.create('Finding', {
      companyId,
      analysisId: analysis._id,
      title: item.title,
      department: item.department,
      category: item.category,
      description: item.description,
      evidence: item.evidence,
      possibleRootCause: item.possibleRootCause,
      severity: item.severity,
      confidence: item.confidence,
      confidenceScore: item.confidenceScore,
      missingInformation: item.missingInformation,
      suggestedMetric: item.suggestedMetric,
      isSample: isSampleAnalysis,
    });
    createdFindings.push(finding);

    const recPayload = buildRecommendationRecord({
      companyId,
      analysisId: analysis._id,
      findingId: finding._id,
      recommendation: item.recommendation,
      isSample: isSampleAnalysis,
    });
    const rec = await db.create('Recommendation', recPayload);
    createdRecommendations.push(rec);
  }

  await logActivity({
    companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'ANALYSIS_RUN',
    entityType: 'Analysis',
    entityId: analysis._id,
    details: `Ran ${engineResult.mode} analysis: ${createdFindings.length} finding(s), ${createdRecommendations.length} recommendation(s).`,
    isSample: isSampleAnalysis,
  });

  res.status(201).json({
    analysis,
    findings: createdFindings,
    recommendations: createdRecommendations,
  });
});

export const listAnalyses = asyncHandler(async (req, res) => {
  const analyses = await db.find(
    'Analysis',
    { companyId: req.user.companyId },
    { sort: { createdAt: -1 } }
  );
  res.json({ analyses });
});

export const getAnalysisById = asyncHandler(async (req, res) => {
  const analysis = await db.findOne('Analysis', {
    _id: req.params.id,
    companyId: req.user.companyId,
  });
  if (!analysis) {
    throw new AppError('Analysis not found.', 404);
  }
  const [findings, recommendations] = await Promise.all([
    db.find('Finding', { companyId: req.user.companyId, analysisId: analysis._id }),
    db.find('Recommendation', { companyId: req.user.companyId, analysisId: analysis._id }),
  ]);

  res.json({ analysis, findings, recommendations });
});

export const listFindings = asyncHandler(async (req, res) => {
  const filter = { companyId: req.user.companyId };
  if (req.query.analysisId) filter.analysisId = String(req.query.analysisId);
  if (req.query.severity) filter.severity = String(req.query.severity);
  if (req.query.department) filter.department = String(req.query.department);

  const findings = await db.find('Finding', filter, { sort: { createdAt: -1 } });
  res.json({ findings });
});

export const listRecommendations = asyncHandler(async (req, res) => {
  const filter = { companyId: req.user.companyId };
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.analysisId) filter.analysisId = String(req.query.analysisId);

  const recommendations = await db.find('Recommendation', filter, { sort: { createdAt: -1 } });
  res.json({ recommendations });
});

export const reviewRecommendation = asyncHandler(async (req, res) => {
  const input = recommendationReviewSchema.parse(req.body);

  const existing = await db.findOne('Recommendation', {
    _id: req.params.id,
    companyId: req.user.companyId,
  });
  if (!existing) {
    throw new AppError('Recommendation not found.', 404);
  }

  const updates = {
    status: input.status,
    reviewedBy: req.user._id,
    reviewedAt: new Date().toISOString(),
  };

  if (input.managerNotes !== undefined) updates.managerNotes = input.managerNotes;
  if (input.title !== undefined) updates.title = input.title;
  if (input.recommendedSolution !== undefined) updates.recommendedSolution = input.recommendedSolution;
  if (input.implementationSteps !== undefined) updates.implementationSteps = input.implementationSteps;
  if (input.priority !== undefined) updates.priority = input.priority;
  if (input.effort !== undefined) updates.effort = input.effort;
  if (input.suggestedReviewDate !== undefined && !Number.isNaN(Date.parse(input.suggestedReviewDate))) {
    updates.suggestedReviewDate = new Date(input.suggestedReviewDate).toISOString();
  }

  const updated = await db.updateOne(
    'Recommendation',
    { _id: existing._id, companyId: req.user.companyId },
    updates
  );

  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: `RECOMMENDATION_${input.status.toUpperCase()}`,
    entityType: 'Recommendation',
    entityId: updated._id,
    details: `${input.status}: ${updated.title}`,
  });

  res.json({ recommendation: updated });
});
