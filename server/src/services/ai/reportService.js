import { db } from '../dataStore.js';
import { calculateMetricComparison } from '../metricsService.js';
import { summarizeReviewIntelligence } from '../reviewAnalysisService.js';

export async function generateBusinessReport(companyId) {
  const [
    company,
    departments,
    documents,
    questionnaireResponses,
    reviews,
    analyses,
    findings,
    recommendations,
    tasks,
    metrics,
  ] = await Promise.all([
    db.findById('Company', companyId),
    db.find('Department', { companyId }),
    db.find('Document', { companyId }, { sort: { createdAt: -1 } }),
    db.find('QuestionnaireResponse', { companyId }, { sort: { createdAt: -1 } }),
    db.find('Review', { companyId }, { sort: { reviewDate: -1 } }),
    db.find('Analysis', { companyId }, { sort: { createdAt: -1 }, limit: 1 }),
    db.find('Finding', { companyId }, { sort: { createdAt: -1 } }),
    db.find('Recommendation', { companyId }, { sort: { createdAt: -1 } }),
    db.find('Task', { companyId }, { sort: { deadline: 1 } }),
    db.find('Metric', { companyId }, { sort: { createdAt: 1 } }),
  ]);

  const latestAnalysis = analyses[0] || null;
  const scopedFindings = latestAnalysis
    ? findings.filter((f) => String(f.analysisId) === String(latestAnalysis._id))
    : findings;
  const scopedRecs = latestAnalysis
    ? recommendations.filter((r) => String(r.analysisId) === String(latestAnalysis._id))
    : recommendations;

  const now = Date.now();
  const taskSummary = {
    total: tasks.length,
    not_started: tasks.filter((t) => t.status === 'not_started').length,
    in_progress: tasks.filter((t) => t.status === 'in_progress').length,
    blocked: tasks.filter((t) => t.status === 'blocked').length,
    completed: tasks.filter((t) => t.status === 'completed').length,
    overdue: tasks.filter((t) => t.status !== 'completed' && new Date(t.deadline).getTime() < now).length,
  };

  const reviewIntel = summarizeReviewIntelligence(reviews);
  const metricComparisons = metrics.map(calculateMetricComparison);

  return {
    generatedAt: new Date().toISOString(),
    isDemoCompany: Boolean(company?.isDemo),
    disclaimer:
      'Report combines user-submitted records, AI-generated findings (which are hypotheses, not confirmed facts), manager-reviewed recommendations, and self-reported metrics. Metric changes reflect observed trends and do not automatically prove causality.',
    company,
    departments,
    dataSources: {
      documentsCount: documents.length,
      questionnairesCount: questionnaireResponses.length,
      reviewsCount: reviews.length,
      documents: documents.map((d) => ({
        _id: d._id,
        originalName: d.originalName,
        fileType: d.fileType,
        category: d.category,
        rowCount: d.rowCount,
        isSample: d.isSample,
        createdAt: d.createdAt,
      })),
    },
    latestAnalysis,
    findings: scopedFindings,
    recommendations: scopedRecs,
    taskSummary,
    tasks,
    reviewSummary: {
      totalReviews: reviewIntel.totalReviews,
      averageRating: reviewIntel.averageRating,
      sentimentCounts: reviewIntel.sentimentCounts,
      repeatedComplaints: reviewIntel.repeatedComplaints.slice(0, 5),
    },
    metrics: metricComparisons,
  };
}
