import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { getDatabaseState } from '../config/db.js';
import * as Models from '../models/index.js';

const COLLECTION_NAMES = [
  'User',
  'Company',
  'Department',
  'Document',
  'Questionnaire',
  'QuestionnaireResponse',
  'Review',
  'Analysis',
  'Finding',
  'Recommendation',
  'Task',
  'Metric',
  'ActivityLog',
];

function createEmptyCollections() {
  const store = {};
  for (const name of COLLECTION_NAMES) {
    store[name] = [];
  }
  return store;
}

let memoryStore = createEmptyCollections();
let persistEnabled = !env.isTest;

export function configureLocalStore({ persist = !env.isTest, reset = false } = {}) {
  persistEnabled = persist;
  if (reset) {
    memoryStore = createEmptyCollections();
    return;
  }
  if (persistEnabled && fs.existsSync(env.dataFile)) {
    try {
      const raw = fs.readFileSync(env.dataFile, 'utf-8');
      const parsed = JSON.parse(raw);
      memoryStore = { ...createEmptyCollections(), ...parsed };
    } catch {
      memoryStore = createEmptyCollections();
    }
  }
}

function saveLocalStore() {
  if (!persistEnabled) return;
  const dir = path.dirname(env.dataFile);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(env.dataFile, JSON.stringify(memoryStore, null, 2), 'utf-8');
}

export function generateId() {
  return crypto.randomBytes(12).toString('hex');
}

function normalizeId(val) {
  if (val === null || val === undefined) return val;
  return String(val);
}

function matchesFilter(doc, filter = {}) {
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or' && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const docVal = doc[key];
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      if ('$in' in cond) {
        const list = cond.$in.map(normalizeId);
        if (!list.includes(normalizeId(docVal))) return false;
      }
      if ('$ne' in cond) {
        if (normalizeId(docVal) === normalizeId(cond.$ne)) return false;
      }
      if ('$gte' in cond) {
        if (new Date(docVal) < new Date(cond.$gte)) return false;
      }
      if ('$lte' in cond) {
        if (new Date(docVal) > new Date(cond.$lte)) return false;
      }
    } else {
      if (key === '_id' || key.endsWith('Id')) {
        if (normalizeId(docVal) !== normalizeId(cond)) return false;
      } else if (docVal !== cond) {
        return false;
      }
    }
  }
  return true;
}

function sortDocs(docs, sortObj) {
  if (!sortObj || Object.keys(sortObj).length === 0) return docs;
  const entries = Object.entries(sortObj);
  return [...docs].sort((a, b) => {
    for (const [field, dir] of entries) {
      const av = a[field];
      const bv = b[field];
      if (av === bv) continue;
      if (av === undefined || av === null) return 1;
      if (bv === undefined || bv === null) return -1;
      const cmp = av < bv ? -1 : 1;
      return dir < 0 ? -cmp : cmp;
    }
    return 0;
  });
}

function cloneDoc(doc) {
  if (!doc) return null;
  const plain = doc.toObject ? doc.toObject({ flattenMaps: true }) : structuredClone(doc);
  if (plain._id) plain._id = String(plain._id);
  for (const k of Object.keys(plain)) {
    if (k.endsWith('Id') && plain[k] && typeof plain[k] === 'object' && plain[k]._bsontype === 'ObjectId') {
      plain[k] = String(plain[k]);
    }
  }
  return plain;
}

function isMongo() {
  return getDatabaseState().mode === 'mongodb';
}

const OBJECT_ID_FIELDS = new Set([
  '_id',
  'companyId',
  'ownerId',
  'uploadedBy',
  'submittedBy',
  'questionnaireId',
  'triggeredBy',
  'analysisId',
  'findingId',
  'recommendationId',
  'reviewedBy',
  'userId',
]);

function hasInvalidObjectIdFilter(filter = {}) {
  for (const [key, val] of Object.entries(filter)) {
    if (OBJECT_ID_FIELDS.has(key) && typeof val === 'string') {
      if (!mongoose.isValidObjectId(val)) return true;
    }
  }
  return false;
}

export const db = {
  async find(modelName, filter = {}, { sort = null, limit = 0 } = {}) {
    if (isMongo()) {
      if (hasInvalidObjectIdFilter(filter)) return [];
      let query = Models[modelName].find(filter);
      if (sort) query = query.sort(sort);
      if (limit > 0) query = query.limit(limit);
      const rows = await query.exec();
      return rows.map(cloneDoc);
    }
    let rows = (memoryStore[modelName] || []).filter((d) => matchesFilter(d, filter));
    if (sort) rows = sortDocs(rows, sort);
    if (limit > 0) rows = rows.slice(0, limit);
    return rows.map((r) => cloneDoc(r));
  },

  async findOne(modelName, filter = {}) {
    if (isMongo()) {
      if (hasInvalidObjectIdFilter(filter)) return null;
      const doc = await Models[modelName].findOne(filter).exec();
      return cloneDoc(doc);
    }
    const found = (memoryStore[modelName] || []).find((d) => matchesFilter(d, filter));
    return cloneDoc(found);
  },

  async findById(modelName, id) {
    if (!id) return null;
    if (isMongo()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await Models[modelName].findById(id).exec();
      return cloneDoc(doc);
    }
    const found = (memoryStore[modelName] || []).find((d) => String(d._id) === String(id));
    return cloneDoc(found);
  },

  async create(modelName, data) {
    if (isMongo()) {
      const created = await Models[modelName].create(data);
      return cloneDoc(created);
    }
    const now = new Date().toISOString();
    const doc = {
      ...structuredClone(data),
      _id: data._id ? String(data._id) : generateId(),
      createdAt: data.createdAt || now,
      updatedAt: data.updatedAt || now,
    };
    memoryStore[modelName].push(doc);
    saveLocalStore();
    return cloneDoc(doc);
  },

  async insertMany(modelName, items) {
    if (!items.length) return [];
    if (isMongo()) {
      const created = await Models[modelName].insertMany(items);
      return created.map(cloneDoc);
    }
    const now = new Date().toISOString();
    const inserted = items.map((item) => ({
      ...structuredClone(item),
      _id: item._id ? String(item._id) : generateId(),
      createdAt: item.createdAt || now,
      updatedAt: item.updatedAt || now,
    }));
    memoryStore[modelName].push(...inserted);
    saveLocalStore();
    return inserted.map(cloneDoc);
  },

  async updateOne(modelName, filter, updates) {
    if (isMongo()) {
      if (hasInvalidObjectIdFilter(filter)) return null;
      const updated = await Models[modelName]
        .findOneAndUpdate(filter, { $set: updates }, { new: true, runValidators: true })
        .exec();
      return cloneDoc(updated);
    }
    const idx = (memoryStore[modelName] || []).findIndex((d) => matchesFilter(d, filter));
    if (idx === -1) return null;
    const updated = {
      ...memoryStore[modelName][idx],
      ...structuredClone(updates),
      updatedAt: new Date().toISOString(),
    };
    memoryStore[modelName][idx] = updated;
    saveLocalStore();
    return cloneDoc(updated);
  },

  async deleteOne(modelName, filter) {
    if (isMongo()) {
      if (hasInvalidObjectIdFilter(filter)) return false;
      const res = await Models[modelName].deleteOne(filter).exec();
      return res.deletedCount > 0;
    }
    const idx = (memoryStore[modelName] || []).findIndex((d) => matchesFilter(d, filter));
    if (idx === -1) return false;
    memoryStore[modelName].splice(idx, 1);
    saveLocalStore();
    return true;
  },

  async deleteMany(modelName, filter = {}) {
    if (isMongo()) {
      const res = await Models[modelName].deleteMany(filter).exec();
      return res.deletedCount || 0;
    }
    const before = memoryStore[modelName].length;
    memoryStore[modelName] = memoryStore[modelName].filter((d) => !matchesFilter(d, filter));
    const removed = before - memoryStore[modelName].length;
    if (removed > 0) saveLocalStore();
    return removed;
  },

  async count(modelName, filter = {}) {
    if (isMongo()) {
      return Models[modelName].countDocuments(filter).exec();
    }
    return (memoryStore[modelName] || []).filter((d) => matchesFilter(d, filter)).length;
  },
};
