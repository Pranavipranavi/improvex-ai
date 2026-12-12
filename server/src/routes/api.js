import express from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { getDatabaseState } from '../config/db.js';
import { authenticate, requireCompany, requireRole } from '../middleware/auth.js';
import { enterDemoMode, getMe, login, register, updateMe } from '../controllers/authController.js';
import {
  createDepartment,
  deleteDepartment,
  getDashboardSummary,
  getDepartments,
  getMyCompany,
  resetDemoData,
  upsertCompany,
} from '../controllers/companyController.js';
import {
  createReview,
  deleteDocument,
  deleteReview,
  getQuestionnaires,
  getReviewIntelligence,
  importReviews,
  listDocuments,
  listQuestionnaireResponses,
  listReviews,
  previewReviewImport,
  submitQuestionnaireResponse,
  uploadDocument,
} from '../controllers/dataCollectionController.js';
import {
  getAnalysisById,
  listAnalyses,
  listFindings,
  listRecommendations,
  reviewRecommendation,
  runAnalysis,
} from '../controllers/analysisController.js';
import {
  createMetric,
  createTask,
  deleteMetric,
  deleteTask,
  getReport,
  listMetrics,
  listTasks,
  recordMetricMeasurement,
  updateTask,
} from '../controllers/executionController.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxFileSizeMb * 1024 * 1024,
  },
});

// Health & runtime status
router.get('/health', (_req, res) => {
  const dbState = getDatabaseState();
  const hasLiveAi =
    (env.aiProvider === 'openai' && Boolean(env.openaiApiKey)) ||
    (env.aiProvider === 'gemini' && Boolean(env.geminiApiKey));

  res.json({
    ok: true,
    service: 'ImproveX AI API',
    databaseMode: dbState.mode,
    databaseReason: dbState.reason,
    aiMode: hasLiveAi ? `live (${env.aiProvider})` : 'mock (deterministic)',
    maxUploadMb: env.maxFileSizeMb,
  });
});

// Authentication
router.post('/auth/register', register);
router.post('/auth/login', login);
router.post('/auth/demo', enterDemoMode);
router.get('/auth/me', authenticate, getMe);
router.patch('/auth/me', authenticate, updateMe);

// Company onboarding & departments
router.get('/companies', authenticate, getMyCompany);
router.post('/companies', authenticate, upsertCompany);
router.put('/companies', authenticate, upsertCompany);
router.post('/companies/reset-demo', authenticate, requireCompany, resetDemoData);

router.get('/departments', authenticate, requireCompany, getDepartments);
router.post('/departments', authenticate, requireCompany, createDepartment);
router.delete('/departments/:id', authenticate, requireCompany, requireRole('owner', 'manager'), deleteDepartment);

// Dashboard
router.get('/dashboard', authenticate, requireCompany, getDashboardSummary);

// Data collection: Documents
router.get('/documents', authenticate, requireCompany, listDocuments);
router.post('/documents', authenticate, requireCompany, upload.single('file'), uploadDocument);
router.delete('/documents/:id', authenticate, requireCompany, requireRole('owner', 'manager'), deleteDocument);

// Data collection: Questionnaires
router.get('/questionnaires', authenticate, requireCompany, getQuestionnaires);
router.get('/questionnaire-responses', authenticate, requireCompany, listQuestionnaireResponses);
router.post('/questionnaire-responses', authenticate, requireCompany, submitQuestionnaireResponse);

// Data collection & intelligence: Reviews
router.get('/reviews', authenticate, requireCompany, listReviews);
router.post('/reviews', authenticate, requireCompany, createReview);
router.post('/reviews/import/preview', authenticate, requireCompany, upload.single('file'), previewReviewImport);
router.post('/reviews/import', authenticate, requireCompany, upload.single('file'), importReviews);
router.delete('/reviews/:id', authenticate, requireCompany, requireRole('owner', 'manager'), deleteReview);
router.get('/reviews/intelligence', authenticate, requireCompany, getReviewIntelligence);

// AI Analysis, Findings & Recommendations
router.post('/analysis/run', authenticate, requireCompany, runAnalysis);
router.get('/analysis', authenticate, requireCompany, listAnalyses);
router.get('/analysis/:id', authenticate, requireCompany, getAnalysisById);
router.get('/findings', authenticate, requireCompany, listFindings);
router.get('/recommendations', authenticate, requireCompany, listRecommendations);
router.patch(
  '/recommendations/:id',
  authenticate,
  requireCompany,
  requireRole('owner', 'manager'),
  reviewRecommendation
);

// Implementation Tasks
router.get('/tasks', authenticate, requireCompany, listTasks);
router.post('/tasks', authenticate, requireCompany, createTask);
router.patch('/tasks/:id', authenticate, requireCompany, updateTask);
router.delete('/tasks/:id', authenticate, requireCompany, requireRole('owner', 'manager'), deleteTask);

// Productivity Metrics
router.get('/metrics', authenticate, requireCompany, listMetrics);
router.post('/metrics', authenticate, requireCompany, createMetric);
router.post('/metrics/:id/measurements', authenticate, requireCompany, recordMetricMeasurement);
router.delete('/metrics/:id', authenticate, requireCompany, requireRole('owner', 'manager'), deleteMetric);

// Reports
router.get('/reports', authenticate, requireCompany, getReport);

export default router;
