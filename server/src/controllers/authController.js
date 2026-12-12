import bcrypt from 'bcryptjs';
import { ensureDemoAccountAndData } from '../data/sampleData.js';
import { signToken } from '../middleware/auth.js';
import { logActivity } from '../services/activityService.js';
import { db } from '../services/dataStore.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { loginSchema, profileUpdateSchema, registerSchema } from '../validators/schemas.js';

function sanitizeUser(user) {
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    companyId: user.companyId ? String(user.companyId) : null,
    isDemo: Boolean(user.isDemo),
  };
}

export const register = asyncHandler(async (req, res) => {
  const input = registerSchema.parse(req.body);
  const email = input.email.toLowerCase();

  const existing = await db.findOne('User', { email });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = await db.create('User', {
    name: input.name,
    email,
    passwordHash,
    role: input.role,
    companyId: null,
    isDemo: false,
  });

  const token = signToken(user);
  res.status(201).json({
    token,
    user: sanitizeUser(user),
    company: null,
  });
});

export const login = asyncHandler(async (req, res) => {
  const input = loginSchema.parse(req.body);
  const email = input.email.toLowerCase();

  const user = await db.findOne('User', { email });
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const company = user.companyId ? await db.findById('Company', user.companyId) : null;
  const token = signToken(user);

  res.json({
    token,
    user: sanitizeUser(user),
    company,
  });
});

export const enterDemoMode = asyncHandler(async (_req, res) => {
  const { user, company } = await ensureDemoAccountAndData();
  const token = signToken(user);

  await logActivity({
    companyId: company._id,
    userId: user._id,
    userName: user.name,
    action: 'DEMO_SESSION_STARTED',
    entityType: 'Company',
    entityId: company._id,
    details: 'Entered Local Demo Mode workspace.',
    isSample: true,
  });

  res.json({
    token,
    user: sanitizeUser(user),
    company,
    demoNotice:
      'You are viewing a clearly labelled fictional demo company (Northstar Parcel & Fulfillment Co.) with sample data.',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await db.findById('User', req.user._id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }
  const company = user.companyId ? await db.findById('Company', user.companyId) : null;
  res.json({
    user: sanitizeUser(user),
    company,
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  const input = profileUpdateSchema.parse(req.body);
  const updated = await db.updateOne('User', { _id: req.user._id }, { name: input.name });
  if (!updated) {
    throw new AppError('User not found.', 404);
  }
  const company = updated.companyId ? await db.findById('Company', updated.companyId) : null;
  res.json({
    user: sanitizeUser(updated),
    company,
  });
});
