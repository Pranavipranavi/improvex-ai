import { resetCompanySampleData } from '../data/sampleData.js';
import { signToken } from '../middleware/auth.js';
import { logActivity } from '../services/activityService.js';
import { db } from '../services/dataStore.js';
import { calculateMetricComparison } from '../services/metricsService.js';
import { summarizeReviewIntelligence } from '../services/reviewAnalysisService.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { companySchema, departmentSchema } from '../validators/schemas.js';

export const getMyCompany = asyncHandler(async (req, res) => {
  if (!req.user.companyId) {
    return res.json({ company: null, departments: [] });
  }
  const company = await db.findById('Company', req.user.companyId);
  if (!company) {
    throw new AppError('Company not found.', 404);
  }
  const departments = await db.find('Department', { companyId: company._id }, { sort: { name: 1 } });
  res.json({ company, departments });
});

export const upsertCompany = asyncHandler(async (req, res) => {
  const input = companySchema.parse(req.body);
  let company;

  if (req.user.companyId) {
    company = await db.updateOne(
      'Company',
      { _id: req.user.companyId },
      {
        name: input.name,
        industry: input.industry,
        size: input.size,
        description: input.description,
        goals: input.goals,
        challenges: input.challenges,
      }
    );
    if (!company) {
      throw new AppError('Company not found.', 404);
    }
    await logActivity({
      companyId: company._id,
      userId: req.user._id,
      userName: req.user.name,
      action: 'COMPANY_UPDATED',
      entityType: 'Company',
      entityId: company._id,
      details: `Updated company profile for ${company.name}.`,
    });
  } else {
    company = await db.create('Company', {
      name: input.name,
      industry: input.industry,
      size: input.size,
      description: input.description,
      goals: input.goals,
      challenges: input.challenges,
      ownerId: req.user._id,
      isDemo: Boolean(req.user.isDemo),
    });

    await db.updateOne('User', { _id: req.user._id }, { companyId: company._id });
    req.user.companyId = String(company._id);

    await logActivity({
      companyId: company._id,
      userId: req.user._id,
      userName: req.user.name,
      action: 'COMPANY_CREATED',
      entityType: 'Company',
      entityId: company._id,
      details: `Created company profile for ${company.name}.`,
    });
  }

  if (Array.isArray(input.departments)) {
    const existingDepts = await db.find('Department', { companyId: company._id });
    const existingNames = new Set(existingDepts.map((d) => d.name.toLowerCase()));
    for (const deptName of input.departments) {
      if (!existingNames.has(deptName.toLowerCase())) {
        await db.create('Department', {
          companyId: company._id,
          name: deptName,
          headName: '',
          description: '',
          isSample: false,
        });
      }
    }
  }

  const departments = await db.find('Department', { companyId: company._id }, { sort: { name: 1 } });
  const updatedUser = await db.findById('User', req.user._id);
  const refreshedToken = signToken(updatedUser);

  res.status(200).json({
    company,
    departments,
    token: refreshedToken,
  });
});

export const getDepartments = asyncHandler(async (req, res) => {
  const departments = await db.find(
    'Department',
    { companyId: req.user.companyId },
    { sort: { name: 1 } }
  );
  res.json({ departments });
});

export const createDepartment = asyncHandler(async (req, res) => {
  const input = departmentSchema.parse(req.body);
  const existing = await db.findOne('Department', {
    companyId: req.user.companyId,
    name: input.name,
  });
  if (existing) {
    throw new AppError(`Department "${input.name}" already exists.`, 409);
  }
  const department = await db.create('Department', {
    companyId: req.user.companyId,
    ...input,
    isSample: false,
  });
  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'DEPARTMENT_ADDED',
    entityType: 'Department',
    entityId: department._id,
    details: `Added department: ${department.name}`,
  });
  res.status(201).json({ department });
});

export const deleteDepartment = asyncHandler(async (req, res) => {
  const deleted = await db.deleteOne('Department', {
    _id: req.params.id,
    companyId: req.user.companyId,
  });
  if (!deleted) {
    throw new AppError('Department not found.', 404);
  }
  res.json({ deleted: true });
});

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const companyId = req.user.companyId;
  const [
    company,
    departments,
    documents,
    questionnaireResponses,
    reviews,
    findings,
    recommendations,
    tasks,
    metrics,
    activities,
    analyses,
  ] = await Promise.all([
    db.findById('Company', companyId),
    db.find('Department', { companyId }),
    db.find('Document', { companyId }),
    db.find('QuestionnaireResponse', { companyId }),
    db.find('Review', { companyId }, { sort: { reviewDate: -1 } }),
    db.find('Finding', { companyId }),
    db.find('Recommendation', { companyId }),
    db.find('Task', { companyId }),
    db.find('Metric', { companyId }),
    db.find('ActivityLog', { companyId }, { sort: { createdAt: -1 }, limit: 12 }),
    db.find('Analysis', { companyId }, { sort: { createdAt: -1 }, limit: 1 }),
  ]);

  const latestAnalysis = analyses[0] || null;
  const activeFindings = latestAnalysis
    ? findings.filter((f) => String(f.analysisId) === String(latestAnalysis._id))
    : findings;
  const activeRecommendations = latestAnalysis
    ? recommendations.filter((r) => String(r.analysisId) === String(latestAnalysis._id))
    : recommendations;

  const now = Date.now();
  const activeTasks = tasks.filter((t) => t.status !== 'completed');
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  const overdueTasks = activeTasks.filter((t) => new Date(t.deadline).getTime() < now);

  // Department-level insights computed strictly from real records
  const deptMap = new Map();
  for (const d of departments) {
    deptMap.set(d.name, {
      department: d.name,
      findingsCount: 0,
      highSeverityCount: 0,
      openTasksCount: 0,
      completedTasksCount: 0,
    });
  }
  for (const f of activeFindings) {
    const key = f.department || 'Operations';
    if (!deptMap.has(key)) {
      deptMap.set(key, {
        department: key,
        findingsCount: 0,
        highSeverityCount: 0,
        openTasksCount: 0,
        completedTasksCount: 0,
      });
    }
    const entry = deptMap.get(key);
    entry.findingsCount += 1;
    if (f.severity === 'high') entry.highSeverityCount += 1;
  }
  for (const t of tasks) {
    const key = t.department || 'Operations';
    if (!deptMap.has(key)) {
      deptMap.set(key, {
        department: key,
        findingsCount: 0,
        highSeverityCount: 0,
        openTasksCount: 0,
        completedTasksCount: 0,
      });
    }
    const entry = deptMap.get(key);
    if (t.status === 'completed') entry.completedTasksCount += 1;
    else entry.openTasksCount += 1;
  }

  const reviewIntel = summarizeReviewIntelligence(reviews);
  const metricComparisons = metrics.map(calculateMetricComparison);

  const countSample = (arr) => arr.filter((item) => item.isSample).length;
  const sampleCounts = {
    documents: countSample(documents),
    questionnaires: countSample(questionnaireResponses),
    reviews: countSample(reviews),
    findings: countSample(activeFindings),
    recommendations: countSample(activeRecommendations),
    tasks: countSample(tasks),
    metrics: countSample(metrics),
  };
  const totalItems =
    documents.length +
    questionnaireResponses.length +
    reviews.length +
    activeFindings.length +
    activeRecommendations.length +
    tasks.length +
    metrics.length;
  const totalSampleItems = Object.values(sampleCounts).reduce((a, b) => a + b, 0);

  res.json({
    company,
    isDemoData: Boolean(company?.isDemo),
    dataProvenance: {
      totalItems,
      totalSampleItems,
      totalActualItems: totalItems - totalSampleItems,
      allSample: totalItems > 0 && totalSampleItems === totalItems,
      hasMixedSample: totalSampleItems > 0 && totalSampleItems < totalItems,
      sampleCounts,
    },
    kpis: {
      analyzedDataSources: documents.length + questionnaireResponses.length + (reviews.length > 0 ? 1 : 0),
      documentsCount: documents.length,
      questionnairesCount: questionnaireResponses.length,
      reviewsCount: reviews.length,
      issuesIdentified: activeFindings.length,
      recommendationsAwaitingApproval: activeRecommendations.filter((r) => r.status === 'pending').length,
      activeTasks: activeTasks.length,
      overdueTasks: overdueTasks.length,
      completedImprovements: completedTasks.length,
    },
    departmentInsights: Array.from(deptMap.values()),
    reviewTrends: reviewIntel.trends,
    sentimentCounts: reviewIntel.sentimentCounts,
    averageRating: reviewIntel.averageRating,
    metrics: metricComparisons,
    latestAnalysis,
    recentActivity: activities,
  });
});

export const resetDemoData = asyncHandler(async (req, res) => {
  const company = await db.findById('Company', req.user.companyId);
  if (!company) {
    throw new AppError('Company not found.', 404);
  }
  if (!req.user.isDemo && !company.isDemo) {
    throw new AppError('Sample data reset is only permitted for demo workspaces.', 403);
  }

  await resetCompanySampleData(company._id, req.user._id, req.user.name);
  const updatedCompany = await db.findById('Company', company._id);
  res.json({
    reset: true,
    company: updatedCompany,
    message: 'Fictional sample data has been reset to its initial state.',
  });
});
