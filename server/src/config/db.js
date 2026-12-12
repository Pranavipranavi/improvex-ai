import mongoose from 'mongoose';
import { env } from './env.js';

let dbState = {
  mode: 'local-demo',
  reason: 'MONGODB_URI not configured; running in Local Demo Mode.',
};

export async function connectDatabase() {
  if (!env.mongodbUri) {
    dbState = {
      mode: 'local-demo',
      reason: 'MONGODB_URI not configured; running in Local Demo Mode.',
    };
    return dbState;
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 3000,
    });
    dbState = {
      mode: 'mongodb',
      reason: 'Connected to MongoDB via Mongoose.',
    };
    return dbState;
  } catch (err) {
    const safeMsg = String(err.message || 'Connection error').replace(
      /mongodb(\+srv)?:\/\/[^@]+@/gi,
      'mongodb$1://***:***@'
    );
    dbState = {
      mode: 'local-demo',
      reason: `MongoDB connection failed (${safeMsg}); using Local Demo Mode.`,
    };
    return dbState;
  }
}

export function getDatabaseState() {
  return { ...dbState };
}

export function setDatabaseMode(mode, reason = '') {
  dbState = { mode, reason };
}
