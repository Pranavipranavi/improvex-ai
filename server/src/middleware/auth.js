import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { db } from '../services/dataStore.js';
import { AppError } from '../utils/AppError.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      role: user.role,
      companyId: user.companyId ? String(user.companyId) : null,
      isDemo: Boolean(user.isDemo),
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Please sign in.', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication token is missing.', 401);
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new AppError('Invalid or expired session token. Please sign in again.', 401);
    }

    const user = await db.findById('User', payload.sub);
    if (!user) {
      throw new AppError('User account no longer exists.', 401);
    }

    req.user = {
      _id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      companyId: user.companyId ? String(user.companyId) : null,
      isDemo: Boolean(user.isDemo),
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    next();
  };
}

export function requireCompany(req, _res, next) {
  if (!req.user?.companyId) {
    return next(
      new AppError('No company profile associated with your account yet. Complete onboarding first.', 400)
    );
  }
  next();
}
