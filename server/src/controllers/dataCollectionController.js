import crypto from 'node:crypto';
import { ensureDefaultQuestionnaire } from '../data/sampleData.js';
import { logActivity } from '../services/activityService.js';
import { db } from '../services/dataStore.js';
import {
  deleteStoredFileSafely,
  detectFileType,
  extractDocumentContent,
  sanitizeOriginalFilename,
  saveUploadedFileSafely,
} from '../services/documentService.js';
import { processQuestionnaireAnswers } from '../services/questionnaireService.js';
import {
  classifyReview,
  parseReviewsFromBuffer,
  summarizeReviewIntelligence,
} from '../services/reviewAnalysisService.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import {
  importReviewsSchema,
  questionnaireResponseSchema,
  singleReviewSchema,
} from '../validators/schemas.js';

export const listDocuments = asyncHandler(async (req, res) => {
  const documents = await db.find(
    'Document',
    { companyId: req.user.companyId },
    { sort: { createdAt: -1 } }
  );
  res.json({ documents });
});

export const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please select a PDF, CSV, or Excel file to upload.', 400);
  }

  const safeOriginalName = sanitizeOriginalFilename(req.file.originalname);
  const fileType = detectFileType(safeOriginalName, req.file.mimetype);
  const extracted = await extractDocumentContent(
    req.file.buffer,
    fileType,
    safeOriginalName
  );
  const storedName = saveUploadedFileSafely(req.file.buffer, fileType);

  const doc = await db.create('Document', {
    companyId: req.user.companyId,
    uploadedBy: req.user._id,
    originalName: safeOriginalName,
    storedName,
    mimeType: req.file.mimetype,
    fileType,
    category: req.body?.category || 'Operational Report',
    sizeBytes: req.file.size,
    status: 'processed',
    extractedText: extracted.extractedText,
    extractedSummary: extracted.extractedSummary,
    rowCount: extracted.rowCount,
    isSample: false,
  });

  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'DOCUMENT_UPLOADED',
    entityType: 'Document',
    entityId: doc._id,
    details: `Uploaded ${doc.originalName} (${doc.fileType.toUpperCase()})`,
  });

  res.status(201).json({ document: doc });
});

export const deleteDocument = asyncHandler(async (req, res) => {
  const existing = await db.findOne('Document', {
    _id: req.params.id,
    companyId: req.user.companyId,
  });
  if (!existing) {
    throw new AppError('Document not found.', 404);
  }
  deleteStoredFileSafely(existing.storedName);
  await db.deleteOne('Document', { _id: existing._id, companyId: req.user.companyId });

  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'DOCUMENT_DELETED',
    entityType: 'Document',
    entityId: existing._id,
    details: `Deleted ${existing.originalName}`,
  });

  res.json({ deleted: true });
});

export const getQuestionnaires = asyncHandler(async (req, res) => {
  const template = await ensureDefaultQuestionnaire();
  const companySpecific = await db.find('Questionnaire', { companyId: req.user.companyId });
  res.json({ questionnaires: [template, ...companySpecific] });
});

export const listQuestionnaireResponses = asyncHandler(async (req, res) => {
  const responses = await db.find(
    'QuestionnaireResponse',
    { companyId: req.user.companyId },
    { sort: { createdAt: -1 } }
  );
  res.json({ responses });
});

export const submitQuestionnaireResponse = asyncHandler(async (req, res) => {
  const input = questionnaireResponseSchema.parse(req.body);
  const template = await ensureDefaultQuestionnaire();

  const { sectionScores, overallScore } = processQuestionnaireAnswers(input.answers);

  const responseDoc = await db.create('QuestionnaireResponse', {
    companyId: req.user.companyId,
    questionnaireId: input.questionnaireId || template._id,
    submittedBy: req.user._id,
    respondentRole: input.respondentRole,
    answers: input.answers,
    sectionScores,
    overallScore,
    notes: input.notes,
    isSample: false,
  });

  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'QUESTIONNAIRE_SUBMITTED',
    entityType: 'QuestionnaireResponse',
    entityId: responseDoc._id,
    details: `Submitted assessment (${overallScore}/5 overall score).`,
  });

  res.status(201).json({ response: responseDoc });
});

export const listReviews = asyncHandler(async (req, res) => {
  const reviews = await db.find(
    'Review',
    { companyId: req.user.companyId },
    { sort: { reviewDate: -1 } }
  );
  res.json({ reviews });
});

export const createReview = asyncHandler(async (req, res) => {
  const input = singleReviewSchema.parse(req.body);
  const analysis = classifyReview(input.text, input.rating);
  const parsedDate = input.reviewDate && !Number.isNaN(Date.parse(input.reviewDate))
    ? new Date(input.reviewDate).toISOString()
    : new Date().toISOString();

  const review = await db.create('Review', {
    companyId: req.user.companyId,
    text: input.text,
    rating: input.rating,
    source: input.source,
    reviewDate: parsedDate,
    ...analysis,
    isSample: false,
  });

  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'REVIEW_ADDED',
    entityType: 'Review',
    entityId: review._id,
    details: `Added ${review.rating}★ review (${review.sentiment}).`,
  });

  res.status(201).json({ review });
});

export const previewReviewImport = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please upload a CSV or Excel file containing customer reviews.', 400);
  }
  const parsed = parseReviewsFromBuffer(req.file.buffer, req.file.originalname);
  res.json({
    fileName: req.file.originalname,
    totalRows: parsed.totalRows,
    validCount: parsed.validRows.length,
    invalidCount: parsed.invalidRows.length,
    validRows: parsed.validRows,
    invalidRows: parsed.invalidRows.slice(0, 20),
  });
});

export const importReviews = asyncHandler(async (req, res) => {
  let rowsToSave = [];

  if (req.file) {
    const parsed = parseReviewsFromBuffer(req.file.buffer, req.file.originalname);
    if (parsed.validRows.length === 0) {
      throw new AppError('No valid review rows found in the uploaded file.', 400, {
        invalidRows: parsed.invalidRows.slice(0, 10),
      });
    }
    rowsToSave = parsed.validRows;
  } else {
    const input = importReviewsSchema.parse(req.body);
    rowsToSave = input.reviews;
  }

  const batchId = crypto.randomUUID();
  const docs = rowsToSave.map((item) => {
    const analysis = classifyReview(item.text, item.rating);
    const parsedDate =
      item.reviewDate && !Number.isNaN(Date.parse(item.reviewDate))
        ? new Date(item.reviewDate).toISOString()
        : new Date().toISOString();
    return {
      companyId: req.user.companyId,
      text: item.text,
      rating: Math.round(Number(item.rating)),
      source: item.source || 'Imported File',
      reviewDate: parsedDate,
      ...analysis,
      importBatchId: batchId,
      isSample: false,
    };
  });

  const saved = await db.insertMany('Review', docs);

  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'REVIEWS_IMPORTED',
    entityType: 'Review',
    entityId: batchId,
    details: `Imported ${saved.length} customer review(s).`,
  });

  res.status(201).json({
    importedCount: saved.length,
    reviews: saved,
  });
});

export const deleteReview = asyncHandler(async (req, res) => {
  const deleted = await db.deleteOne('Review', {
    _id: req.params.id,
    companyId: req.user.companyId,
  });
  if (!deleted) {
    throw new AppError('Review not found.', 404);
  }
  res.json({ deleted: true });
});

export const getReviewIntelligence = asyncHandler(async (req, res) => {
  const reviews = await db.find(
    'Review',
    { companyId: req.user.companyId },
    { sort: { reviewDate: -1 } }
  );
  const summary = summarizeReviewIntelligence(reviews);
  res.json({
    ...summary,
    reviews: reviews.slice(0, 50),
  });
});
