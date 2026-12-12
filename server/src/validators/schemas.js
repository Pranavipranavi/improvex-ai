import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  role: z.enum(['owner', 'manager', 'member']).optional().default('owner'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(1, 'Password is required'),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
});

export const companySchema = z.object({
  name: z.string().trim().min(2, 'Company name is required').max(120),
  industry: z.string().trim().min(2, 'Industry is required').max(80),
  size: z.string().trim().min(1, 'Company size is required').max(60),
  description: z.string().trim().max(2000).optional().default(''),
  goals: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  challenges: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  departments: z.array(z.string().trim().min(1)).max(25).optional(),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name is required').max(80),
  headName: z.string().trim().max(80).optional().default(''),
  description: z.string().trim().max(400).optional().default(''),
});

export const questionnaireResponseSchema = z.object({
  questionnaireId: z.string().optional(),
  respondentRole: z.string().trim().min(2).max(80).optional().default('Manager'),
  notes: z.string().trim().max(1000).optional().default(''),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        section: z.string().min(1),
        prompt: z.string().min(1),
        score: z.number().min(1).max(5).nullable().optional(),
        textAnswer: z.string().max(2000).optional().default(''),
      })
    )
    .min(1, 'At least one questionnaire answer is required'),
});

export const singleReviewSchema = z.object({
  text: z.string().trim().min(5, 'Review text must be at least 5 characters').max(4000),
  rating: z.coerce.number().int().min(1).max(5),
  source: z.string().trim().max(80).optional().default('Manual Entry'),
  reviewDate: z.string().optional(),
});

export const importReviewsSchema = z.object({
  reviews: z
    .array(
      z.object({
        text: z.string().trim().min(3, 'Review text is required').max(4000),
        rating: z.coerce.number().min(1).max(5),
        source: z.string().trim().max(80).optional().default('Imported File'),
        reviewDate: z.string().optional(),
      })
    )
    .min(1, 'At least one valid review row is required')
    .max(500, 'Maximum 500 reviews per import batch'),
});

export const analysisRunSchema = z.object({
  focusNote: z.string().trim().max(500).optional().default(''),
});

export const recommendationReviewSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'edited']),
  managerNotes: z.string().trim().max(1000).optional(),
  title: z.string().trim().min(3).max(200).optional(),
  recommendedSolution: z.string().trim().min(5).max(3000).optional(),
  implementationSteps: z.array(z.string().trim().min(1)).max(15).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  effort: z.enum(['low', 'medium', 'high']).optional(),
  suggestedReviewDate: z.string().optional(),
});

export const taskCreateSchema = z.object({
  recommendationId: z.string().nullable().optional(),
  findingId: z.string().nullable().optional(),
  title: z.string().trim().min(3, 'Task title is required').max(200),
  description: z.string().trim().max(2000).optional().default(''),
  department: z.string().trim().min(1).max(80).optional().default('Operations'),
  ownerName: z.string().trim().min(2, 'Task owner is required').max(80),
  deadline: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid deadline date is required'),
  priority: z.enum(['low', 'medium', 'high']).optional().default('medium'),
  status: z.enum(['not_started', 'in_progress', 'blocked', 'completed']).optional().default('not_started'),
});

export const taskUpdateSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  department: z.string().trim().min(1).max(80).optional(),
  ownerName: z.string().trim().min(2).max(80).optional(),
  deadline: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid deadline date is required').optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  status: z.enum(['not_started', 'in_progress', 'blocked', 'completed']).optional(),
  note: z.string().trim().min(1).max(1000).optional(),
});

export const metricCreateSchema = z.object({
  name: z.string().trim().min(2, 'Metric name is required').max(100),
  unit: z.string().trim().max(30).optional().default(''),
  category: z.string().trim().max(60).optional().default('Operations'),
  department: z.string().trim().max(80).optional().default('Company-wide'),
  baselineValue: z.coerce.number().finite('Baseline must be a finite number'),
  currentValue: z.coerce.number().finite().optional(),
  targetValue: z.coerce.number().finite().nullable().optional(),
  direction: z.enum(['higher_is_better', 'lower_is_better']).optional().default('higher_is_better'),
});

export const metricMeasurementSchema = z.object({
  value: z.coerce.number().finite('Measurement value must be a finite number'),
  date: z.string().optional(),
  note: z.string().trim().max(300).optional().default(''),
});

// Structured AI output validation schema (used for both live LLM & mock AI outputs)
export const aiEvidenceSchema = z.object({
  sourceType: z.enum(['document', 'questionnaire', 'review', 'company_profile']),
  sourceId: z.string().optional().default(''),
  sourceLabel: z.string().min(1),
  quote: z.string().min(1),
});

export const aiFindingSchema = z.object({
  title: z.string().min(3),
  department: z.string().min(1),
  category: z.string().min(1),
  description: z.string().min(10),
  evidence: z.array(aiEvidenceSchema).min(1),
  possibleRootCause: z.string().min(5),
  severity: z.enum(['low', 'medium', 'high']),
  confidence: z.enum(['low', 'medium', 'high']),
  confidenceScore: z.number().min(0).max(100),
  missingInformation: z.string().min(3),
  suggestedMetric: z.string().min(3),
  recommendation: z.object({
    title: z.string().min(3),
    department: z.string().min(1),
    recommendedSolution: z.string().min(10),
    whyItMayHelp: z.string().min(5),
    implementationSteps: z.array(z.string().min(3)).min(1),
    effort: z.enum(['low', 'medium', 'high']),
    priority: z.enum(['low', 'medium', 'high']),
    dependenciesAndRisks: z.string().min(5),
    suggestedMetric: z.string().min(3),
    reviewInDays: z.number().int().min(3).max(180).default(21),
  }),
});

export const aiAnalysisOutputSchema = z.object({
  summary: z.string().min(10),
  limitations: z.array(z.string().min(3)).min(1),
  findings: z.array(aiFindingSchema),
});
