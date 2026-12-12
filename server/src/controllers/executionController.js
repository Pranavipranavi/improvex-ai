import { logActivity } from '../services/activityService.js';
import { generateBusinessReport } from '../services/ai/reportService.js';
import { db } from '../services/dataStore.js';
import { calculateMetricComparison } from '../services/metricsService.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import {
  metricCreateSchema,
  metricMeasurementSchema,
  taskCreateSchema,
  taskUpdateSchema,
} from '../validators/schemas.js';

export const listTasks = asyncHandler(async (req, res) => {
  const filter = { companyId: req.user.companyId };
  if (req.query.department && req.query.department !== 'all') {
    filter.department = String(req.query.department);
  }
  if (req.query.priority && req.query.priority !== 'all') {
    filter.priority = String(req.query.priority);
  }
  if (req.query.status && req.query.status !== 'all') {
    filter.status = String(req.query.status);
  }

  const tasks = await db.find('Task', filter, { sort: { deadline: 1 } });
  const now = Date.now();
  const enriched = tasks.map((t) => ({
    ...t,
    isOverdue: t.status !== 'completed' && new Date(t.deadline).getTime() < now,
  }));

  res.json({ tasks: enriched });
});

export const createTask = asyncHandler(async (req, res) => {
  const input = taskCreateSchema.parse(req.body);

  if (input.recommendationId) {
    const rec = await db.findOne('Recommendation', {
      _id: input.recommendationId,
      companyId: req.user.companyId,
    });
    if (!rec) {
      throw new AppError('Referenced recommendation not found for this company.', 404);
    }
    if (rec.status !== 'approved' && rec.status !== 'edited') {
      throw new AppError('Recommendation must be approved or edited before creating implementation tasks.', 400);
    }
  }

  const task = await db.create('Task', {
    companyId: req.user.companyId,
    recommendationId: input.recommendationId || null,
    findingId: input.findingId || null,
    title: input.title,
    description: input.description,
    department: input.department,
    ownerName: input.ownerName,
    deadline: new Date(input.deadline).toISOString(),
    priority: input.priority,
    status: input.status,
    progressNotes: [],
    isSample: false,
  });

  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'TASK_CREATED',
    entityType: 'Task',
    entityId: task._id,
    details: `Assigned "${task.title}" to ${task.ownerName}.`,
  });

  res.status(201).json({
    task: {
      ...task,
      isOverdue: task.status !== 'completed' && new Date(task.deadline).getTime() < Date.now(),
    },
  });
});

export const updateTask = asyncHandler(async (req, res) => {
  const input = taskUpdateSchema.parse(req.body);
  const existing = await db.findOne('Task', {
    _id: req.params.id,
    companyId: req.user.companyId,
  });
  if (!existing) {
    throw new AppError('Task not found.', 404);
  }

  const updates = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.description !== undefined) updates.description = input.description;
  if (input.department !== undefined) updates.department = input.department;
  if (input.ownerName !== undefined) updates.ownerName = input.ownerName;
  if (input.deadline !== undefined) updates.deadline = new Date(input.deadline).toISOString();
  if (input.priority !== undefined) updates.priority = input.priority;
  if (input.status !== undefined) updates.status = input.status;

  if (input.note) {
    updates.progressNotes = [
      ...(existing.progressNotes || []),
      {
        text: input.note,
        author: req.user.name,
        createdAt: new Date().toISOString(),
      },
    ];
  }

  const updated = await db.updateOne(
    'Task',
    { _id: existing._id, companyId: req.user.companyId },
    updates
  );

  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'TASK_UPDATED',
    entityType: 'Task',
    entityId: updated._id,
    details: `Updated "${updated.title}" (${updated.status.replace('_', ' ')}).`,
  });

  res.json({
    task: {
      ...updated,
      isOverdue: updated.status !== 'completed' && new Date(updated.deadline).getTime() < Date.now(),
    },
  });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const deleted = await db.deleteOne('Task', {
    _id: req.params.id,
    companyId: req.user.companyId,
  });
  if (!deleted) {
    throw new AppError('Task not found.', 404);
  }
  res.json({ deleted: true });
});

export const listMetrics = asyncHandler(async (req, res) => {
  const metrics = await db.find('Metric', { companyId: req.user.companyId }, { sort: { createdAt: 1 } });
  res.json({ metrics: metrics.map(calculateMetricComparison) });
});

export const createMetric = asyncHandler(async (req, res) => {
  const input = metricCreateSchema.parse(req.body);
  const currentVal = input.currentValue !== undefined ? input.currentValue : input.baselineValue;

  const metric = await db.create('Metric', {
    companyId: req.user.companyId,
    name: input.name,
    unit: input.unit,
    category: input.category,
    department: input.department,
    baselineValue: input.baselineValue,
    currentValue: currentVal,
    targetValue: input.targetValue ?? null,
    direction: input.direction,
    history: [
      {
        date: new Date().toISOString(),
        value: currentVal,
        note: 'Initial baseline recorded',
      },
    ],
    isSample: false,
  });

  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'METRIC_CREATED',
    entityType: 'Metric',
    entityId: metric._id,
    details: `Added KPI "${metric.name}" (baseline: ${metric.baselineValue} ${metric.unit}).`,
  });

  res.status(201).json({ metric: calculateMetricComparison(metric) });
});

export const recordMetricMeasurement = asyncHandler(async (req, res) => {
  const input = metricMeasurementSchema.parse(req.body);
  const existing = await db.findOne('Metric', {
    _id: req.params.id,
    companyId: req.user.companyId,
  });
  if (!existing) {
    throw new AppError('Metric not found.', 404);
  }

  const pointDate =
    input.date && !Number.isNaN(Date.parse(input.date))
      ? new Date(input.date).toISOString()
      : new Date().toISOString();

  const updatedHistory = [
    ...(existing.history || []),
    { date: pointDate, value: input.value, note: input.note || '' },
  ].sort((a, b) => new Date(a.date) - new Date(b.date));

  const latestValue = updatedHistory[updatedHistory.length - 1].value;

  const updated = await db.updateOne(
    'Metric',
    { _id: existing._id, companyId: req.user.companyId },
    {
      currentValue: latestValue,
      history: updatedHistory,
    }
  );

  await logActivity({
    companyId: req.user.companyId,
    userId: req.user._id,
    userName: req.user.name,
    action: 'METRIC_RECORDED',
    entityType: 'Metric',
    entityId: updated._id,
    details: `Recorded ${input.value} ${updated.unit} for ${updated.name}.`,
  });

  res.json({ metric: calculateMetricComparison(updated) });
});

export const deleteMetric = asyncHandler(async (req, res) => {
  const deleted = await db.deleteOne('Metric', {
    _id: req.params.id,
    companyId: req.user.companyId,
  });
  if (!deleted) {
    throw new AppError('Metric not found.', 404);
  }
  res.json({ deleted: true });
});

export const getReport = asyncHandler(async (req, res) => {
  const report = await generateBusinessReport(req.user.companyId);
  res.json({ report });
});
