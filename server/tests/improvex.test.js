import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import * as XLSX from 'xlsx';

process.env.NODE_ENV = 'test';

import { createApp } from '../src/app.js';
import { setDatabaseMode } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { runAiAnalysisEngine } from '../src/services/ai/providerInterface.js';
import { configureLocalStore } from '../src/services/dataStore.js';
import { calculateMetricComparison } from '../src/services/metricsService.js';
import { aiAnalysisOutputSchema } from '../src/validators/schemas.js';

function buildMinimalPdfBuffer(text) {
  const escaped = text.replace(/([()\\])/g, '\\$1');
  const stream = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
  const objs = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f\r\n`;
  for (let i = 1; i <= objs.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n\r\n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf-8');
}

const app = createApp();

describe('ImproveX AI Backend & End-to-End Tests', () => {
  beforeEach(() => {
    setDatabaseMode('local-demo', 'Test in-memory store');
    configureLocalStore({ persist: false, reset: true });
  });

  after(() => {
    if (fs.existsSync(env.uploadDir)) {
      fs.rmSync(env.uploadDir, { recursive: true, force: true });
    }
  });

  it('rejects unauthenticated requests to protected routes', async () => {
    const res = await request(app).get('/api/dashboard');
    assert.equal(res.status, 401);

    const docsRes = await request(app).get('/api/documents');
    assert.equal(docsRes.status, 401);
  });

  it('supports registration, login, invalid login rejection, and demo mode', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Taylor Owner',
      email: 'taylor@acme.test',
      password: 'Password123!',
      role: 'owner',
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.token);
    assert.equal(reg.body.user.email, 'taylor@acme.test');

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'taylor@acme.test',
      password: 'WrongPassword',
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: 'taylor@acme.test',
      password: 'Password123!',
    });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.body.token);

    const profileUpdate = await request(app)
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${goodLogin.body.token}`)
      .send({ name: 'Taylor Updated' });
    assert.equal(profileUpdate.status, 200);
    assert.equal(profileUpdate.body.user.name, 'Taylor Updated');

    const demo = await request(app).post('/api/auth/demo');
    assert.equal(demo.status, 200);
    assert.equal(demo.body.user.isDemo, true);
    assert.equal(demo.body.company.isDemo, true);
  });

  it('enforces strict company data isolation and role-based authorization', async () => {
    // Company A
    const regA = await request(app).post('/api/auth/register').send({
      name: 'Owner A',
      email: 'a@companya.test',
      password: 'Password123!',
    });
    const compA = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${regA.body.token}`)
      .send({ name: 'Company A', industry: 'SaaS', size: '11-50 employees' });
    const tokenA = compA.body.token;

    const revA = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ text: 'Delivery was slow and tracking stalled.', rating: 2, source: 'Survey' });
    assert.equal(revA.status, 201);

    // Company B
    const regB = await request(app).post('/api/auth/register').send({
      name: 'Owner B',
      email: 'b@companyb.test',
      password: 'Password123!',
    });
    const compB = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${regB.body.token}`)
      .send({ name: 'Company B', industry: 'Retail', size: '1-10 employees' });
    const tokenB = compB.body.token;

    // Company B cannot see or delete Company A's review
    const listB = await request(app)
      .get('/api/reviews')
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(listB.status, 200);
    assert.equal(listB.body.reviews.length, 0);

    const delAttempt = await request(app)
      .delete(`/api/reviews/${revA.body.review._id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(delAttempt.status, 404);

    // Role check: member cannot approve recommendations
    const memberReg = await request(app).post('/api/auth/register').send({
      name: 'Team Member',
      email: 'member@test.io',
      password: 'Password123!',
      role: 'member',
    });
    const memberComp = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${memberReg.body.token}`)
      .send({ name: 'Member Co', industry: 'SaaS', size: '1-10 employees' });

    const forbidden = await request(app)
      .patch('/api/recommendations/fakeid')
      .set('Authorization', `Bearer ${memberComp.body.token}`)
      .send({ status: 'approved' });
    assert.equal(forbidden.status, 403);
  });

  it('validates document uploads and extracts CSV & Excel data safely', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Doc Tester',
      email: 'docs@test.io',
      password: 'Password123!',
    });
    const comp = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({ name: 'Doc Co', industry: 'SaaS', size: '11-50 employees' });
    const token = comp.body.token;

    // Reject unsupported extension
    const badFile = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('malware'), {
        filename: 'script.exe',
        contentType: 'application/octet-stream',
      });
    assert.equal(badFile.status, 400);

    // Reject empty CSV
    const emptyFile = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from(''), { filename: 'empty.csv', contentType: 'text/csv' });
    assert.equal(emptyFile.status, 400);

    // Accept valid CSV
    const csvBuffer = Buffer.from(
      'Area,Weekly_Tickets,Wait_Hours\nSupport,120,6.5\nOperations,80,12.0\n'
    );
    const okCsv = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', csvBuffer, { filename: 'ops.csv', contentType: 'text/csv' });
    assert.equal(okCsv.status, 201);
    assert.equal(okCsv.body.document.fileType, 'csv');
    assert.equal(okCsv.body.document.rowCount, 2);

    // Accept valid XLSX
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([{ Team: 'Support', Backlog: 42 }]);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const okXlsx = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', xlsxBuf, {
        filename: 'backlog.xlsx',
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    assert.equal(okXlsx.status, 201);
    assert.equal(okXlsx.body.document.fileType, 'xlsx');
    assert.equal(okXlsx.body.document.rowCount, 1);

    // Reject spoofed PDF without %PDF- header
    const badPdf = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('NOT A REAL PDF'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(badPdf.status, 400);
  });

  it('previews and imports reviews and computes sentiment intelligence', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Rev Tester',
      email: 'rev@test.io',
      password: 'Password123!',
    });
    const comp = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({ name: 'Rev Co', industry: 'Retail', size: '11-50 employees' });
    const token = comp.body.token;

    const csv = Buffer.from(
      'text,rating,source,date\n' +
        '"Parcel arrived late and support was slow to reply",1,Trustpilot,2026-11-01\n' +
        '"Great fast delivery and friendly support agent",5,Google,2026-11-02\n' +
        '"Bad row",9,Google,2026-11-02\n'
    );

    const preview = await request(app)
      .post('/api/reviews/import/preview')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', csv, { filename: 'reviews.csv', contentType: 'text/csv' });

    assert.equal(preview.status, 200);
    assert.equal(preview.body.validCount, 2);
    assert.equal(preview.body.invalidCount, 1);

    const saved = await request(app)
      .post('/api/reviews/import')
      .set('Authorization', `Bearer ${token}`)
      .send({ reviews: preview.body.validRows });
    assert.equal(saved.status, 201);
    assert.equal(saved.body.importedCount, 2);

    const intel = await request(app)
      .get('/api/reviews/intelligence')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(intel.status, 200);
    assert.equal(intel.body.totalReviews, 2);
    assert.equal(intel.body.sentimentCounts.negative, 1);
    assert.equal(intel.body.sentimentCounts.positive, 1);
    assert.equal(intel.body.averageRating, 3);
  });

  it('handles zero baselines and direction logic safely in metric calculations', () => {
    const zeroBase = calculateMetricComparison({
      baselineValue: 0,
      currentValue: 12,
      direction: 'higher_is_better',
    });
    assert.equal(zeroBase.percentChange, null);
    assert.equal(zeroBase.percentDisplay, 'N/A (zero baseline)');
    assert.equal(zeroBase.status, 'improved');

    const lowerBetter = calculateMetricComparison({
      baselineValue: 20,
      currentValue: 15,
      direction: 'lower_is_better',
    });
    assert.equal(lowerBetter.percentChange, -25);
    assert.equal(lowerBetter.percentDisplay, '-25%');
    assert.equal(lowerBetter.status, 'improved');
  });

  it('validates AI schema, handles empty data honestly, and runs full onboarding-to-report workflow', async () => {
    // Validate schema rejection on malformed AI output
    assert.throws(() => {
      aiAnalysisOutputSchema.parse({ summary: 'bad', limitations: [], findings: [] });
    });

    // 1. Register & Onboard
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Workflow Founder',
      email: 'founder@workflow.test',
      password: 'Password123!',
    });
    const comp = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({
        name: 'Workflow Labs',
        industry: 'SaaS & Technology',
        size: '11-50 employees',
        departments: ['Operations', 'Customer Support'],
        goals: ['Faster ticket replies'],
      });
    const token = comp.body.token;

    // 2. Empty data state analysis should NOT invent findings
    const emptyAnalysis = await request(app)
      .post('/api/analysis/run')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(emptyAnalysis.status, 201);
    assert.equal(emptyAnalysis.body.analysis.status, 'insufficient_data');
    assert.equal(emptyAnalysis.body.findings.length, 0);

    // 3. Upload document, submit questionnaire, add review
    const docCsv = Buffer.from(
      'Area,Note\nSupport,"Agents wait 6 hours on Slack for warehouse status updates because no SOP exists."\n'
    );
    await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', docCsv, { filename: 'audit.csv', contentType: 'text/csv' });

    await request(app)
      .post('/api/questionnaire-responses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        respondentRole: 'Support Lead',
        answers: [
          {
            questionId: 'supp_1',
            section: 'Customer Support',
            prompt: 'Customer support agents have real-time visibility into status.',
            score: 1,
          },
          {
            questionId: 'ops_1',
            section: 'Operational Processes',
            prompt: 'SOPs are written and up to date.',
            score: 2,
          },
        ],
      });

    await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${token}`)
      .send({
        text: 'Tracking stayed stuck and support reply took way too long to wait.',
        rating: 2,
        source: 'CSAT',
      });

    // 4. Run AI analysis on real submitted data
    const analysisRes = await request(app)
      .post('/api/analysis/run')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(analysisRes.status, 201);
    assert.equal(analysisRes.body.analysis.status, 'completed');
    assert.ok(analysisRes.body.findings.length >= 1);
    assert.ok(analysisRes.body.recommendations.length >= 1);

    const rec = analysisRes.body.recommendations[0];

    // 5. Cannot create task before recommendation is approved
    const blockedTask = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        recommendationId: rec._id,
        title: 'Build shared status view',
        ownerName: 'Workflow Founder',
        deadline: '2026-12-30',
      });
    assert.equal(blockedTask.status, 400);

    // 6. Approve recommendation & create task
    const approveRes = await request(app)
      .patch(`/api/recommendations/${rec._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'approved', managerNotes: 'Approved for sprint' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.recommendation.status, 'approved');

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        recommendationId: rec._id,
        findingId: rec.findingId,
        title: 'Build shared status view',
        department: 'Customer Support',
        ownerName: 'Workflow Founder',
        deadline: '2026-12-30',
        priority: 'high',
      });
    assert.equal(taskRes.status, 201);

    // 7. Update task status + progress note
    const taskUpdate = await request(app)
      .patch(`/api/tasks/${taskRes.body.task._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed', note: 'Rolled out live status card' });
    assert.equal(taskUpdate.status, 200);
    assert.equal(taskUpdate.body.task.status, 'completed');
    assert.equal(taskUpdate.body.task.progressNotes.length, 1);

    // 8. Define metric & record measurement
    const metricRes = await request(app)
      .post('/api/metrics')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'First Response Time',
        unit: 'hours',
        baselineValue: 10,
        direction: 'lower_is_better',
      });
    assert.equal(metricRes.status, 201);

    const measureRes = await request(app)
      .post(`/api/metrics/${metricRes.body.metric._id}/measurements`)
      .set('Authorization', `Bearer ${token}`)
      .send({ value: 5, note: 'Post-rollout check' });
    assert.equal(measureRes.status, 200);
    assert.equal(measureRes.body.metric.percentChange, -50);
    assert.equal(measureRes.body.metric.status, 'improved');

    // 9. Generate full report
    const reportRes = await request(app)
      .get('/api/reports')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(reportRes.status, 200);
    assert.equal(reportRes.body.report.company.name, 'Workflow Labs');
    assert.equal(reportRes.body.report.taskSummary.completed, 1);
    assert.equal(reportRes.body.report.metrics[0].percentChange, -50);
  });

  it('allows resetting demo sample data only for demo companies', async () => {
    const demo = await request(app).post('/api/auth/demo');
    const resetRes = await request(app)
      .post('/api/companies/reset-demo')
      .set('Authorization', `Bearer ${demo.body.token}`);
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.body.reset, true);
  });

  it('extracts text from valid PDFs and blocks path traversal / binary CSV uploads', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'PDF Tester',
      email: 'pdf@test.io',
      password: 'Password123!',
    });
    assert.equal(reg.body.user.passwordHash, undefined);

    const comp = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({ name: 'PDF Co', industry: 'SaaS', size: '1-10 employees' });
    const token = comp.body.token;

    // Binary null-byte CSV rejected
    const binCsv = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from([0x61, 0x00, 0x62]), {
        filename: 'binary.csv',
        contentType: 'text/csv',
      });
    assert.equal(binCsv.status, 400);

    // Valid PDF extracted and traversal filename sanitized
    const pdfBuf = buildMinimalPdfBuffer('Warehouse dispatch audit shows manual delays.');
    const okPdf = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', pdfBuf, {
        filename: '../../etc/audit_report.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(okPdf.status, 201);
    assert.equal(okPdf.body.document.fileType, 'pdf');
    assert.equal(okPdf.body.document.originalName, 'audit_report.pdf');
    assert.ok(okPdf.body.document.extractedText.includes('Warehouse dispatch audit'));
  });

  it('labels demo dashboard provenance accurately and runs review intelligence on sample data', async () => {
    const demo = await request(app).post('/api/auth/demo');
    const token = demo.body.token;

    const dash = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(dash.status, 200);
    assert.equal(dash.body.isDemoData, true);
    assert.equal(dash.body.dataProvenance.allSample, true);
    assert.equal(dash.body.kpis.documentsCount, 2);
    assert.equal(dash.body.kpis.reviewsCount, 10);

    const intel = await request(app)
      .get('/api/reviews/intelligence')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(intel.status, 200);
    assert.equal(intel.body.totalReviews, 10);
    assert.ok(intel.body.repeatedComplaints.length >= 1);
    assert.ok(intel.body.disclaimer.includes('AI-generated'));
  });

  it('parses live AI provider JSON (OpenAI & Gemini) via stubbed fetch and falls back cleanly on error', async () => {
    const sampleAiJson = JSON.stringify({
      summary: 'Analyzed live test records.',
      limitations: ['Stubbed unit test dataset.'],
      findings: [
        {
          title: 'Ticket handoff lag',
          department: 'Customer Support',
          category: 'Communication Gap',
          description: 'Support waits on warehouse replies before answering customers.',
          evidence: [
            {
              sourceType: 'review',
              sourceId: 'rev1',
              sourceLabel: 'CSAT 2★',
              quote: 'Waited 18 hours for a reply.',
            },
          ],
          possibleRootCause: 'No shared status feed.',
          severity: 'high',
          confidence: 'medium',
          confidenceScore: 72,
          missingInformation: 'Escalation timestamps missing.',
          suggestedMetric: 'First Response Time (hours)',
          recommendation: {
            title: 'Sync warehouse status into helpdesk',
            department: 'Product & Engineering',
            recommendedSolution: 'Expose read-only order status in support tickets.',
            whyItMayHelp: 'Cuts Slack back-and-forth.',
            implementationSteps: ['Define status codes', 'Build sidebar card'],
            effort: 'medium',
            priority: 'high',
            dependenciesAndRisks: 'Needs WMS read endpoint.',
            suggestedMetric: 'First Response Time (hours)',
            reviewInDays: 21,
          },
        },
      ],
    });

    const context = {
      company: { name: 'Live Test Co', industry: 'SaaS', size: '11-50', goals: [], challenges: [] },
      documents: [],
      questionnaireResponses: [],
      reviews: [{ _id: 'rev1', rating: 2, sentiment: 'negative', source: 'CSAT', text: 'Waited 18 hours for a reply.', isSample: false }],
      focusNote: '',
    };

    // OpenAI stubbed path (with markdown fence stripping)
    const openaiRes = await runAiAnalysisEngine(context, {
      provider: 'openai',
      openaiApiKey: 'test-key',
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ choices: [{ message: { content: `\`\`\`json\n${sampleAiJson}\n\`\`\`` } }] }),
      }),
    });
    assert.equal(openaiRes.mode, 'live-ai');
    assert.equal(openaiRes.provider, 'openai');
    assert.equal(openaiRes.output.findings.length, 1);

    // Gemini stubbed path
    const geminiRes = await runAiAnalysisEngine(context, {
      provider: 'gemini',
      geminiApiKey: 'test-key',
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: sampleAiJson }] } }] }),
      }),
    });
    assert.equal(geminiRes.mode, 'live-ai');
    assert.equal(geminiRes.provider, 'gemini');

    // Error fallback to deterministic mock
    const fallbackRes = await runAiAnalysisEngine(context, {
      provider: 'openai',
      openaiApiKey: 'test-key',
      fetchImpl: async () => ({ ok: false, status: 503 }),
    });
    assert.equal(fallbackRes.mode, 'mock');
    assert.equal(fallbackRes.provider, 'mock');
    assert.ok(fallbackRes.output.limitations[0].includes('503'));
  });
});
