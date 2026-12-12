import { parse as parseCsv } from 'csv-parse/sync';
import * as XLSX from 'xlsx';
import { AppError } from '../utils/AppError.js';

const NEGATIVE_KEYWORDS = [
  { term: 'late', theme: 'Delayed delivery', issue: 'Delivery delay' },
  { term: 'delay', theme: 'Delayed delivery', issue: 'Delivery delay' },
  { term: 'slow', theme: 'Slow turnaround', issue: 'Slow response or processing' },
  { term: 'wait', theme: 'Long wait times', issue: 'Slow support reply' },
  { term: 'rude', theme: 'Service tone issue', issue: 'Support communication issue' },
  { term: 'damaged', theme: 'Product/packaging damage', issue: 'Quality or handling damage' },
  { term: 'broken', theme: 'Product defect', issue: 'Quality defect' },
  { term: 'wrong', theme: 'Order/billing error', issue: 'Accuracy error' },
  { term: 'confus', theme: 'Unclear communication', issue: 'Confusing instructions or policy' },
  { term: 'inconsistent', theme: 'Inconsistent policy', issue: 'Inconsistent SOP' },
  { term: 'different', theme: 'Inconsistent policy', issue: 'Inconsistent SOP' },
  { term: 'tracking', theme: 'Tracking visibility', issue: 'Tracking delay' },
  { term: 'refund', theme: 'Refund friction', issue: 'Refund handling delay' },
  { term: 'bug', theme: 'Software reliability', issue: 'Technical defect' },
  { term: 'crash', theme: 'Software reliability', issue: 'Technical failure' },
  { term: 'never replied', theme: 'Unanswered inquiries', issue: 'Missed support follow-up' },
  { term: 'nobody notified', theme: 'Missing proactive updates', issue: 'No proactive alert' },
];

const POSITIVE_KEYWORDS = [
  { term: 'fast', theme: 'Fast turnaround' },
  { term: 'quick', theme: 'Quick resolution' },
  { term: 'friendly', theme: 'Helpful support' },
  { term: 'helpful', theme: 'Helpful support' },
  { term: 'clear', theme: 'Clear communication' },
  { term: 'smooth', theme: 'Smooth experience' },
  { term: 'on time', theme: 'On-time delivery' },
  { term: 'great', theme: 'High overall satisfaction' },
  { term: 'easy', theme: 'Ease of use' },
  { term: 'reliable', theme: 'Reliable execution' },
];

export function classifyReview(text, rating) {
  const lower = (text || '').toLowerCase();
  const themes = new Set();
  const serviceIssues = new Set();

  let negHits = 0;
  let posHits = 0;

  for (const item of NEGATIVE_KEYWORDS) {
    if (lower.includes(item.term)) {
      negHits += 1;
      themes.add(item.theme);
      serviceIssues.add(item.issue);
    }
  }

  for (const item of POSITIVE_KEYWORDS) {
    if (lower.includes(item.term)) {
      posHits += 1;
      themes.add(item.theme);
    }
  }

  const numRating = Number(rating);
  let sentiment = 'neutral';
  let sentimentScore = 0;

  if (numRating >= 4 && negHits <= posHits) {
    sentiment = 'positive';
    sentimentScore = Number(Math.min(1, 0.45 + (numRating - 3) * 0.25 + posHits * 0.05).toFixed(2));
  } else if (numRating <= 2 || (numRating === 3 && negHits > posHits + 1)) {
    sentiment = 'negative';
    sentimentScore = Number(Math.max(-1, -0.45 - (3 - Math.min(3, numRating)) * 0.25 - negHits * 0.05).toFixed(2));
  } else {
    sentiment = 'neutral';
    sentimentScore = Number(((posHits - negHits) * 0.1).toFixed(2));
  }

  return {
    sentiment,
    sentimentScore,
    themes: Array.from(themes),
    serviceIssues: Array.from(serviceIssues),
  };
}

export function parseReviewsFromBuffer(fileBuffer, originalName) {
  const lowerName = (originalName || '').toLowerCase();
  let rows = [];

  if (lowerName.endsWith('.csv')) {
    try {
      rows = parseCsv(fileBuffer.toString('utf-8'), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true,
      });
    } catch (err) {
      throw new AppError(`Invalid CSV review file: ${err.message}`, 400);
    }
  } else if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    try {
      const wb = XLSX.read(fileBuffer, { type: 'buffer' });
      const first = wb.SheetNames[0];
      if (!first) throw new Error('No worksheets found');
      rows = XLSX.utils.sheet_to_json(wb.Sheets[first], { defval: '' });
    } catch (err) {
      throw new AppError(`Invalid Excel review file: ${err.message}`, 400);
    }
  } else {
    throw new AppError('Review import supports CSV or Excel (.xlsx, .xls) files only.', 400);
  }

  if (!rows.length) {
    throw new AppError('Imported file has no review rows.', 400);
  }

  const validRows = [];
  const invalidRows = [];

  rows.forEach((raw, idx) => {
    const normalized = {};
    for (const [k, v] of Object.entries(raw)) {
      normalized[k.trim().toLowerCase()] = v;
    }

    const text = String(
      normalized.review ||
        normalized.text ||
        normalized.review_text ||
        normalized.comment ||
        normalized.feedback ||
        ''
    ).trim();

    const ratingRaw =
      normalized.rating ?? normalized.stars ?? normalized.score ?? normalized.rate ?? '';
    const rating = Number(ratingRaw);
    const source = String(normalized.source || normalized.channel || normalized.platform || 'Imported File').trim();
    const rawDate = normalized.date || normalized.review_date || normalized.created_at || '';

    let reviewDate = new Date().toISOString();
    let dateValid = true;
    if (rawDate) {
      const parsedDate = Date.parse(String(rawDate));
      if (Number.isNaN(parsedDate)) {
        dateValid = false;
      } else {
        reviewDate = new Date(parsedDate).toISOString();
      }
    }

    const errors = [];
    if (text.length < 3) errors.push('Missing or too-short review text');
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) errors.push('Rating must be between 1 and 5');
    if (!dateValid) errors.push('Invalid review date');

    if (errors.length > 0) {
      invalidRows.push({ rowNumber: idx + 2, errors, raw });
    } else {
      validRows.push({
        text,
        rating: Math.round(rating),
        source: source || 'Imported File',
        reviewDate,
      });
    }
  });

  return {
    totalRows: rows.length,
    validRows,
    invalidRows,
  };
}

export function summarizeReviewIntelligence(reviews) {
  const total = reviews.length;
  const sentimentCounts = { positive: 0, neutral: 0, negative: 0 };
  const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const complaintCounts = new Map();
  const positiveThemeCounts = new Map();
  const issueExamples = new Map();
  const monthlyMap = new Map();

  let ratingSum = 0;

  for (const r of reviews) {
    sentimentCounts[r.sentiment] = (sentimentCounts[r.sentiment] || 0) + 1;
    const roundedRating = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 3)));
    ratingDistribution[roundedRating] += 1;
    ratingSum += Number(r.rating) || 0;

    if (r.sentiment === 'negative' || r.sentiment === 'neutral') {
      for (const issue of r.serviceIssues || []) {
        complaintCounts.set(issue, (complaintCounts.get(issue) || 0) + 1);
        if (!issueExamples.has(issue)) {
          issueExamples.set(issue, []);
        }
        const examples = issueExamples.get(issue);
        if (examples.length < 3) {
          examples.push({
            id: r._id,
            text: r.text,
            rating: r.rating,
            source: r.source,
            reviewDate: r.reviewDate,
          });
        }
      }
    }

    if (r.sentiment === 'positive') {
      for (const theme of r.themes || []) {
        positiveThemeCounts.set(theme, (positiveThemeCounts.get(theme) || 0) + 1);
      }
    }

    const d = new Date(r.reviewDate || r.createdAt || Date.now());
    const period = Number.isNaN(d.getTime())
      ? 'Unknown'
      : `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

    if (!monthlyMap.has(period)) {
      monthlyMap.set(period, { period, positive: 0, neutral: 0, negative: 0, ratingSum: 0, count: 0 });
    }
    const bucket = monthlyMap.get(period);
    bucket[r.sentiment] = (bucket[r.sentiment] || 0) + 1;
    bucket.ratingSum += Number(r.rating) || 0;
    bucket.count += 1;
  }

  const repeatedComplaints = Array.from(complaintCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([issue, count]) => ({
      issue,
      count,
      sharePercent: total > 0 ? Math.round((count / total) * 100) : 0,
      examples: issueExamples.get(issue) || [],
    }));

  const positiveThemes = Array.from(positiveThemeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([theme, count]) => ({ theme, count }));

  const trends = Array.from(monthlyMap.values())
    .sort((a, b) => a.period.localeCompare(b.period))
    .map((m) => ({
      period: m.period,
      positive: m.positive,
      neutral: m.neutral,
      negative: m.negative,
      averageRating: m.count > 0 ? Number((m.ratingSum / m.count).toFixed(2)) : 0,
      total: m.count,
    }));

  return {
    disclaimer:
      'AI-generated classification and theme clustering based on imported/entered review text. Verify representative customer quotes before acting.',
    totalReviews: total,
    averageRating: total > 0 ? Number((ratingSum / total).toFixed(2)) : 0,
    sentimentCounts,
    ratingDistribution: Object.entries(ratingDistribution).map(([rating, count]) => ({
      rating: `${rating}★`,
      stars: Number(rating),
      count,
    })),
    repeatedComplaints,
    positiveThemes,
    trends,
  };
}
