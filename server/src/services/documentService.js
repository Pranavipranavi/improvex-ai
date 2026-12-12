import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parse as parseCsv } from 'csv-parse/sync';
import * as XLSX from 'xlsx';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.csv', '.xlsx', '.xls']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/csv',
  'application/csv',
  'text/plain',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream', // Some browsers send octet-stream for CSV/XLSX; validated by extension + content parser
]);

export function ensureUploadDir() {
  fs.mkdirSync(env.uploadDir, { recursive: true });
}

export function detectFileType(originalName, mimeType) {
  const ext = path.extname(originalName || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new AppError(
      'Unsupported file type. Only PDF, CSV, and Excel (.xlsx, .xls) files are accepted.',
      400
    );
  }
  if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
    throw new AppError(`Unsupported MIME type (${mimeType}).`, 400);
  }
  if (ext === '.pdf') return 'pdf';
  if (ext === '.csv') return 'csv';
  return 'xlsx';
}

export async function extractDocumentContent(fileBuffer, fileType, originalName) {
  if (!fileBuffer || fileBuffer.length === 0) {
    throw new AppError('Uploaded file is empty.', 400);
  }

  if (fileType === 'pdf') {
    // Basic PDF magic header check
    const header = fileBuffer.subarray(0, 5).toString('ascii');
    if (!header.startsWith('%PDF-')) {
      throw new AppError('Invalid PDF file structure.', 400);
    }
    let parsed;
    try {
      // Copy into a zero-offset Uint8Array so pdf-parse/pdf.js does not read Node's Buffer pool slab at byteOffset != 0
      const pdfBytes = new Uint8Array(fileBuffer.length);
      pdfBytes.set(fileBuffer);
      parsed = await pdfParse(pdfBytes);
    } catch (err) {
      throw new AppError(`Failed to parse PDF file: ${err.message || 'Invalid PDF structure'}`, 400);
    }
    const text = (parsed.text || '').replace(/\r\n/g, '\n').trim();
    if (!text) {
      return {
        extractedText: '[No extractable text found in PDF; file may be scanned images.]',
        extractedSummary: `PDF "${originalName}" uploaded (${parsed.numpages || 1} page(s)), but no selectable text was extracted.`,
        rowCount: parsed.numpages || 1,
      };
    }
    const clipped = text.slice(0, 15000);
    const firstLines = clipped
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 3)
      .join(' ');
    return {
      extractedText: clipped,
      extractedSummary: `Extracted ${clipped.length} characters across ${parsed.numpages || 1} PDF page(s). Preview: ${firstLines.slice(0, 220)}`,
      rowCount: parsed.numpages || 1,
    };
  }

  if (fileType === 'csv') {
    if (fileBuffer.includes(0)) {
      throw new AppError('Invalid CSV file: binary data is not allowed.', 400);
    }
    const rawText = fileBuffer.toString('utf-8');
    let records;
    try {
      records = parseCsv(rawText, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
      });
    } catch (err) {
      throw new AppError(`Failed to parse CSV file: ${err.message}`, 400);
    }

    if (!records || records.length === 0) {
      throw new AppError('CSV file contains no data rows.', 400);
    }

    const headers = Object.keys(records[0]);
    const previewLines = [
      headers.join(','),
      ...records.slice(0, 40).map((row) => headers.map((h) => String(row[h] ?? '')).join(',')),
    ];
    return {
      extractedText: previewLines.join('\n').slice(0, 15000),
      extractedSummary: `CSV with ${records.length} row(s) and ${headers.length} column(s): ${headers.join(', ')}.`,
      rowCount: records.length,
    };
  }

  // xlsx / xls
  let workbook;
  try {
    workbook = XLSX.read(fileBuffer, { type: 'buffer' });
  } catch {
    throw new AppError('Failed to parse Excel spreadsheet.', 400);
  }
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new AppError('Excel file contains no sheets.', 400);
  }
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  if (!rows.length) {
    throw new AppError('First Excel sheet contains no data rows.', 400);
  }
  const headers = Object.keys(rows[0]);
  const csvPreview = XLSX.utils.sheet_to_csv(sheet).slice(0, 15000);
  return {
    extractedText: csvPreview,
    extractedSummary: `Excel sheet "${sheetName}" with ${rows.length} row(s) and columns: ${headers.join(', ')}.`,
    rowCount: rows.length,
  };
}

export function sanitizeOriginalFilename(originalName) {
  return path.basename(originalName || 'upload').replace(/[\r\n\0]/g, '').slice(0, 200) || 'upload';
}

export function saveUploadedFileSafely(fileBuffer, fileType) {
  ensureUploadDir();
  const safeName = `${crypto.randomUUID()}.${fileType}`;
  const fullPath = path.join(env.uploadDir, safeName);
  fs.writeFileSync(fullPath, fileBuffer);
  return safeName;
}

export function deleteStoredFileSafely(storedName) {
  if (!storedName || storedName.startsWith('sample-')) return;
  const basename = path.basename(storedName);
  const fullPath = path.join(env.uploadDir, basename);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}
