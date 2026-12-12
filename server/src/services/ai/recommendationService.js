export function buildRecommendationRecord({ companyId, analysisId, findingId, recommendation, isSample }) {
  const reviewDays = recommendation.reviewInDays || 21;
  const suggestedReviewDate = new Date(Date.now() + reviewDays * 24 * 60 * 60 * 1000).toISOString();

  return {
    companyId,
    analysisId,
    findingId,
    department: recommendation.department,
    title: recommendation.title,
    recommendedSolution: recommendation.recommendedSolution,
    whyItMayHelp: recommendation.whyItMayHelp,
    implementationSteps: recommendation.implementationSteps,
    effort: recommendation.effort,
    priority: recommendation.priority,
    dependenciesAndRisks: recommendation.dependenciesAndRisks,
    suggestedMetric: recommendation.suggestedMetric,
    suggestedReviewDate,
    status: 'pending',
    managerNotes: '',
    reviewedBy: null,
    reviewedAt: null,
    isSample,
  };
}
