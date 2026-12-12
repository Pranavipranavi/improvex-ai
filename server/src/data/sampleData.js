import bcrypt from 'bcryptjs';
import { db } from '../services/dataStore.js';
import { DEFAULT_QUESTIONNAIRE } from './questionnaireTemplate.js';

export const DEMO_EMAIL = 'demo@improvex.local';

function daysAgo(n) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
}

function daysFromNow(n) {
  return new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString();
}

export async function ensureDefaultQuestionnaire() {
  const existing = await db.findOne('Questionnaire', { isTemplate: true, companyId: null });
  if (existing) return existing;
  return db.create('Questionnaire', {
    companyId: null,
    ...DEFAULT_QUESTIONNAIRE,
  });
}

export async function seedCompanySampleData(companyId, userId, userName = 'Demo Manager') {
  const questionnaire = await ensureDefaultQuestionnaire();

  const departmentNames = [
    { name: 'Operations', headName: 'Maya Chen (Fictional)', description: 'Order fulfillment, warehouse dispatch, and carrier coordination' },
    { name: 'Customer Support', headName: 'Jordan Patel (Fictional)', description: 'Ticket triage, live chat, refunds, and delivery inquiries' },
    { name: 'Product & Engineering', headName: 'Samir Rao (Fictional)', description: 'Tracking portal, warehouse integrations, and internal tooling' },
    { name: 'Sales & Onboarding', headName: 'Elena Brooks (Fictional)', description: 'Merchant onboarding and account expectations' },
  ];

  for (const dept of departmentNames) {
    const exists = await db.findOne('Department', { companyId, name: dept.name });
    if (!exists) {
      await db.create('Department', {
        companyId,
        ...dept,
        isSample: true,
      });
    }
  }

  const doc1 = await db.create('Document', {
    companyId,
    uploadedBy: userId,
    originalName: 'Q4_Fulfillment_Ops_Summary_SAMPLE.csv',
    storedName: 'sample-q4-fulfillment.csv',
    mimeType: 'text/csv',
    fileType: 'csv',
    category: 'Operational Report (Sample)',
    sizeBytes: 1840,
    status: 'processed',
    rowCount: 6,
    extractedText:
      'Week,Orders_Shipped,Delayed_Dispatch_Count,Avg_Dispatch_Hours,Manual_Address_Fixes,Support_Escalations\n' +
      '2026-10-05,1240,98,28.4,74,42\n' +
      '2026-10-12,1310,121,31.2,89,55\n' +
      '2026-10-19,1290,134,33.0,95,61\n' +
      '2026-10-26,1380,156,35.8,112,73\n' +
      '2026-11-02,1410,168,37.1,119,79\n' +
      '2026-11-09,1445,175,38.5,128,84',
    extractedSummary:
      '[SAMPLE DATA] 6 weekly rows showing delayed dispatch rising from 98 to 175 orders/week, average dispatch lag growing from 28.4h to 38.5h, and manual address fixes nearly doubling.',
    isSample: true,
  });

  const doc2 = await db.create('Document', {
    companyId,
    uploadedBy: userId,
    originalName: 'Support_Handoff_Audit_Notes_SAMPLE.pdf',
    storedName: 'sample-support-handoff.pdf',
    mimeType: 'application/pdf',
    fileType: 'pdf',
    category: 'Process Audit (Sample)',
    sizeBytes: 4210,
    status: 'processed',
    rowCount: 1,
    extractedText:
      'Fictional Internal Audit Note: Support agents currently lack live warehouse pick/pack status inside the helpdesk. Agents wait 4 to 8 hours for Slack replies from warehouse leads before updating customers on delayed parcels. Standard operating procedures for damaged-item replacements differ across morning and evening shifts because no single written SOP is maintained.',
    extractedSummary:
      '[SAMPLE DATA] Support agents lack real-time warehouse status visibility, wait 4-8 hours on Slack replies, and follow inconsistent shift replacement SOPs.',
    isSample: true,
  });

  const sampleAnswers = [
    { questionId: 'prod_1', section: 'Productivity', prompt: DEFAULT_QUESTIONNAIRE.questions[0].prompt, score: 2, textAnswer: '' },
    { questionId: 'prod_2', section: 'Productivity', prompt: DEFAULT_QUESTIONNAIRE.questions[1].prompt, score: 2, textAnswer: '' },
    { questionId: 'comm_1', section: 'Communication', prompt: DEFAULT_QUESTIONNAIRE.questions[2].prompt, score: 2, textAnswer: '' },
    { questionId: 'comm_2', section: 'Communication', prompt: DEFAULT_QUESTIONNAIRE.questions[3].prompt, score: 3, textAnswer: '' },
    { questionId: 'supp_1', section: 'Customer Support', prompt: DEFAULT_QUESTIONNAIRE.questions[4].prompt, score: 1, textAnswer: '' },
    { questionId: 'supp_2', section: 'Customer Support', prompt: DEFAULT_QUESTIONNAIRE.questions[5].prompt, score: 2, textAnswer: '' },
    { questionId: 'deliv_1', section: 'Project Delivery', prompt: DEFAULT_QUESTIONNAIRE.questions[6].prompt, score: 2, textAnswer: '' },
    { questionId: 'deliv_2', section: 'Project Delivery', prompt: DEFAULT_QUESTIONNAIRE.questions[7].prompt, score: 3, textAnswer: '' },
    { questionId: 'ops_1', section: 'Operational Processes', prompt: DEFAULT_QUESTIONNAIRE.questions[8].prompt, score: 2, textAnswer: '' },
    { questionId: 'ops_2', section: 'Operational Processes', prompt: DEFAULT_QUESTIONNAIRE.questions[9].prompt, score: 3, textAnswer: '' },
    {
      questionId: 'open_1',
      section: 'Operational Processes',
      prompt: DEFAULT_QUESTIONNAIRE.questions[10].prompt,
      score: null,
      textAnswer:
        'Manual address corrections at dispatch delay afternoon carrier pickups, and Support has to ping Operations on Slack for every tracking exception.',
    },
  ];

  await db.create('QuestionnaireResponse', {
    companyId,
    questionnaireId: questionnaire._id,
    submittedBy: userId,
    respondentRole: 'Operations Manager (Fictional Sample)',
    answers: sampleAnswers,
    sectionScores: {
      Productivity: 2.0,
      Communication: 2.5,
      'Customer Support': 1.5,
      'Project Delivery': 2.5,
      'Operational Processes': 2.5,
    },
    overallScore: 2.2,
    notes: '[SAMPLE DATA] Baseline operational self-assessment for Northstar Parcel & Fulfillment Co.',
    isSample: true,
  });

  const sampleReviews = [
    {
      text: 'Parcel arrived 4 days late and tracking stayed stuck on "Label Created" for 48 hours. Support took almost a full day to tell me where the box was.',
      rating: 2,
      source: 'Trustpilot (Sample)',
      reviewDate: daysAgo(28),
      sentiment: 'negative',
      sentimentScore: -0.75,
      themes: ['Delayed delivery', 'Tracking visibility', 'Slow support response'],
      serviceIssues: ['Tracking delay', 'Slow support reply'],
    },
    {
      text: 'Packaging was sturdy and the item arrived intact, though delivery missed the estimated window by one day.',
      rating: 3,
      source: 'Google Reviews (Sample)',
      reviewDate: daysAgo(24),
      sentiment: 'neutral',
      sentimentScore: 0.1,
      themes: ['Packaging quality', 'Delivery window miss'],
      serviceIssues: ['Minor delivery delay'],
    },
    {
      text: 'Fast pickup and super friendly agent when I needed to update my delivery instructions.',
      rating: 5,
      source: 'In-App Survey (Sample)',
      reviewDate: daysAgo(21),
      sentiment: 'positive',
      sentimentScore: 0.9,
      themes: ['Helpful support', 'Fast pickup'],
      serviceIssues: [],
    },
    {
      text: 'Had to contact support three times about a damaged corner box. Each agent gave me a different replacement policy.',
      rating: 1,
      source: 'Support CSAT (Sample)',
      reviewDate: daysAgo(18),
      sentiment: 'negative',
      sentimentScore: -0.9,
      themes: ['Inconsistent policy', 'Repeat contact', 'Damaged packaging'],
      serviceIssues: ['Inconsistent SOP', 'Repeat support contact'],
    },
    {
      text: 'Order arrived on time and in great condition. Checkout and confirmation emails were clear.',
      rating: 5,
      source: 'Trustpilot (Sample)',
      reviewDate: daysAgo(15),
      sentiment: 'positive',
      sentimentScore: 0.85,
      themes: ['On-time delivery', 'Clear communication'],
      serviceIssues: [],
    },
    {
      text: 'My shipment was held for an address verification issue, but nobody notified me for two days until I opened a ticket.',
      rating: 2,
      source: 'Email Feedback (Sample)',
      reviewDate: daysAgo(12),
      sentiment: 'negative',
      sentimentScore: -0.7,
      themes: ['Address hold', 'Missing proactive notification'],
      serviceIssues: ['Address verification delay', 'No proactive alert'],
    },
    {
      text: 'Overall okay service. Prices are fair, tracking link could update faster after dispatch.',
      rating: 3,
      source: 'Google Reviews (Sample)',
      reviewDate: daysAgo(9),
      sentiment: 'neutral',
      sentimentScore: 0.05,
      themes: ['Fair pricing', 'Tracking lag'],
      serviceIssues: ['Tracking delay'],
    },
    {
      text: 'Very responsive escalation team once my ticket reached a supervisor, resolved my refund in 10 minutes.',
      rating: 4,
      source: 'Support CSAT (Sample)',
      reviewDate: daysAgo(7),
      sentiment: 'positive',
      sentimentScore: 0.65,
      themes: ['Quick escalation resolution'],
      serviceIssues: [],
    },
    {
      text: 'Still waiting 18 hours for a reply on why my express parcel has not left the warehouse.',
      rating: 1,
      source: 'Support CSAT (Sample)',
      reviewDate: daysAgo(4),
      sentiment: 'negative',
      sentimentScore: -0.85,
      themes: ['Dispatch delay', 'Slow support response'],
      serviceIssues: ['Dispatch bottleneck', 'Slow support reply'],
    },
    {
      text: 'Smooth delivery for our weekly B2B replenishment order. Driver followed dock instructions perfectly.',
      rating: 5,
      source: 'B2B Survey (Sample)',
      reviewDate: daysAgo(2),
      sentiment: 'positive',
      sentimentScore: 0.92,
      themes: ['Reliable B2B delivery'],
      serviceIssues: [],
    },
  ];

  const createdReviews = await db.insertMany(
    'Review',
    sampleReviews.map((r) => ({ ...r, companyId, isSample: true }))
  );

  const analysis = await db.create('Analysis', {
    companyId,
    triggeredBy: userId,
    provider: 'mock',
    mode: 'mock',
    status: 'completed',
    disclaimer:
      'AI-GENERATED DEMO ANALYSIS (Fictional Sample Data): Findings below are generated from fictional Northstar Parcel sample data for demonstration. They are hypotheses requiring human verification, not confirmed facts.',
    summary:
      'Analysis of 2 sample operational documents, 1 assessment questionnaire, and 10 fictional customer reviews highlights four primary improvement areas: warehouse-to-support status visibility, manual address exception handling, inconsistent replacement SOPs, and dispatch SLA slippage.',
    limitations: [
      'Based on fictional demonstration data (6-week summary CSV, 1 audit note, 1 manager questionnaire, 10 customer reviews).',
      'No financial cost-per-ticket or carrier scan-level API logs are included yet.',
    ],
    dataSnapshotCounts: {
      documents: 2,
      questionnaires: 1,
      reviews: 10,
      sampleItems: 13,
    },
    isSample: true,
  });

  const finding1 = await db.create('Finding', {
    companyId,
    analysisId: analysis._id,
    title: 'Support lacks real-time warehouse status visibility, causing slow ticket replies',
    department: 'Customer Support',
    category: 'Communication Gap',
    description:
      'Customer Support agents cannot view live warehouse pick/pack or hold status directly in the helpdesk and rely on manual Slack follow-ups with warehouse leads.',
    evidence: [
      {
        sourceType: 'document',
        sourceId: doc2._id,
        sourceLabel: 'Support_Handoff_Audit_Notes_SAMPLE.pdf',
        quote: 'Agents wait 4 to 8 hours for Slack replies from warehouse leads before updating customers on delayed parcels.',
      },
      {
        sourceType: 'questionnaire',
        sourceId: 'supp_1',
        sourceLabel: 'Assessment Questionnaire (Customer Support)',
        quote: 'Real-time visibility into order/service status scored 1/5.',
      },
      {
        sourceType: 'review',
        sourceId: createdReviews[0]._id,
        sourceLabel: 'Trustpilot (Sample) - 2★',
        quote: 'Support took almost a full day to tell me where the box was.',
      },
    ],
    possibleRootCause:
      'Warehouse management status events are not synced into the customer support ticket view.',
    severity: 'high',
    confidence: 'high',
    confidenceScore: 88,
    missingInformation:
      'Exact percentage of total support tickets that require a warehouse Slack escalation is not logged.',
    suggestedMetric: 'First Response Time (hours) & % of tracking tickets resolved on first reply',
    isSample: true,
  });

  const finding2 = await db.create('Finding', {
    companyId,
    analysisId: analysis._id,
    title: 'Rising manual address corrections are delaying warehouse dispatch',
    department: 'Operations',
    category: 'Operational Bottleneck',
    description:
      'Weekly operational data shows manual address fixes increasing alongside average dispatch delay and delayed order counts.',
    evidence: [
      {
        sourceType: 'document',
        sourceId: doc1._id,
        sourceLabel: 'Q4_Fulfillment_Ops_Summary_SAMPLE.csv',
        quote: 'Manual_Address_Fixes rose from 74 to 128/week while Avg_Dispatch_Hours climbed from 28.4h to 38.5h.',
      },
      {
        sourceType: 'review',
        sourceId: createdReviews[5]._id,
        sourceLabel: 'Email Feedback (Sample) - 2★',
        quote: 'My shipment was held for an address verification issue, but nobody notified me for two days.',
      },
    ],
    possibleRootCause:
      'Checkout does not validate postal formatting before orders enter the warehouse queue, and held orders lack automated customer alerts.',
    severity: 'high',
    confidence: 'high',
    confidenceScore: 84,
    missingInformation:
      'Breakdown of address errors by sales channel (web checkout vs B2B CSV upload) is not present.',
    suggestedMetric: 'Manual address fixes per 1,000 orders & Average dispatch hours',
    isSample: true,
  });

  const finding3 = await db.create('Finding', {
    companyId,
    analysisId: analysis._id,
    title: 'Inconsistent damaged-item replacement rules across shifts',
    department: 'Customer Support',
    category: 'Missing Process Documentation',
    description:
      'Customers report receiving conflicting replacement policies, matching internal audit notes about undocumented shift differences.',
    evidence: [
      {
        sourceType: 'document',
        sourceId: doc2._id,
        sourceLabel: 'Support_Handoff_Audit_Notes_SAMPLE.pdf',
        quote: 'Standard operating procedures for damaged-item replacements differ across morning and evening shifts because no single written SOP is maintained.',
      },
      {
        sourceType: 'review',
        sourceId: createdReviews[3]._id,
        sourceLabel: 'Support CSAT (Sample) - 1★',
        quote: 'Had to contact support three times about a damaged corner box. Each agent gave me a different replacement policy.',
      },
    ],
    possibleRootCause:
      'No single canonical SOP repository or macro playbook exists for damaged-parcel claims.',
    severity: 'medium',
    confidence: 'medium',
    confidenceScore: 76,
    missingInformation: 'Repeat-contact rate specifically on damaged-parcel tickets is not isolated in the CSV.',
    suggestedMetric: 'Repeat contact rate (%) on damage/replacement tickets',
    isSample: true,
  });

  const rec1 = await db.create('Recommendation', {
    companyId,
    analysisId: analysis._id,
    findingId: finding1._id,
    department: 'Product & Engineering',
    title: 'Expose live warehouse order status and hold reason inside Support tickets',
    recommendedSolution:
      'Add a read-only warehouse status panel (Picked, Packed, Address Hold, Carrier Handover, Tracking URL) inside the helpdesk sidebar updated via webhook or 15-minute sync.',
    whyItMayHelp:
      'Eliminates 4-8 hour Slack wait times for routine "where is my order" inquiries and reduces manual interruptions for warehouse leads.',
    implementationSteps: [
      'Define the 6 warehouse order states and hold reason codes with Operations.',
      'Build a read-only internal API endpoint returning current order state by order ID.',
      'Embed the status card in the support helpdesk sidebar and train agents.',
    ],
    effort: 'medium',
    priority: 'high',
    dependenciesAndRisks:
      'Requires warehouse system API read access; stale cache (>30m) could still mislead agents if sync fails.',
    suggestedMetric: 'Median Support First Response Time (hours)',
    suggestedReviewDate: daysFromNow(21),
    status: 'approved',
    managerNotes: 'Approved by Ops & Support leads for Sprint 1.',
    reviewedBy: userId,
    reviewedAt: daysAgo(2),
    isSample: true,
  });

  const rec2 = await db.create('Recommendation', {
    companyId,
    analysisId: analysis._id,
    findingId: finding2._id,
    department: 'Operations',
    title: 'Add pre-dispatch address validation and automated 1-hour customer hold alert',
    recommendedSolution:
      'Validate postal codes and street lines at order ingestion and trigger an automated email/SMS confirmation link within 1 hour whenever an order enters Address Hold.',
    whyItMayHelp:
      'Cuts manual warehouse address repairs and prevents 48-hour silent holds before carrier pickup.',
    implementationSteps: [
      'Enable address normalization check on checkout and bulk order imports.',
      'Configure automated hold notification template with self-service address confirmation.',
      'Audit remaining manual holds weekly for top recurring street patterns.',
    ],
    effort: 'medium',
    priority: 'high',
    dependenciesAndRisks:
      'False-positive address flags could add friction if validation rules are overly strict.',
    suggestedMetric: 'Average Dispatch Time (hours)',
    suggestedReviewDate: daysFromNow(30),
    status: 'pending',
    isSample: true,
  });

  const rec3 = await db.create('Recommendation', {
    companyId,
    analysisId: analysis._id,
    findingId: finding3._id,
    department: 'Customer Support',
    title: 'Publish one unified damaged-item replacement SOP and helpdesk macro set',
    recommendedSolution:
      'Create a single decision tree (photo proof threshold, instant reship vs partial refund) and deploy standardized helpdesk macros across all shifts.',
    whyItMayHelp:
      'Stops conflicting answers across morning/evening shifts and reduces repeat customer contacts.',
    implementationSteps: [
      'Finalize replacement threshold rules with Operations and Finance.',
      'Publish one-page SOP in the shared handbook and archive outdated shift notes.',
      'Run a 20-minute calibration huddle across both shifts and review 10 sample tickets after 2 weeks.',
    ],
    effort: 'low',
    priority: 'medium',
    dependenciesAndRisks: 'Requires alignment on write-off dollar threshold before publishing.',
    suggestedMetric: 'Repeat contact rate (%)',
    suggestedReviewDate: daysFromNow(14),
    status: 'pending',
    isSample: true,
  });

  await db.insertMany('Task', [
    {
      companyId,
      recommendationId: rec1._id,
      findingId: finding1._id,
      title: 'Map warehouse order states & hold codes for Support widget',
      description: 'Agree on canonical status labels between Warehouse WMS and Support team.',
      department: 'Operations',
      ownerName: 'Maya Chen (Fictional)',
      deadline: daysAgo(1), // Intentionally overdue to demonstrate overdue indicator
      priority: 'high',
      status: 'in_progress',
      progressNotes: [
        {
          text: 'Drafted 6 core statuses; reviewing hold reason taxonomy with Support lead.',
          author: 'Maya Chen (Fictional)',
          createdAt: daysAgo(2),
        },
      ],
      isSample: true,
    },
    {
      companyId,
      recommendationId: rec1._id,
      findingId: finding1._id,
      title: 'Build read-only order status endpoint for helpdesk sidebar',
      description: 'Expose order state and carrier tracking timestamp via authenticated internal API.',
      department: 'Product & Engineering',
      ownerName: 'Samir Rao (Fictional)',
      deadline: daysFromNow(5),
      priority: 'high',
      status: 'not_started',
      progressNotes: [],
      isSample: true,
    },
    {
      companyId,
      recommendationId: rec3._id,
      findingId: finding3._id,
      title: 'Draft unified damaged-parcel replacement decision tree',
      description: 'Standardize morning and evening shift SOPs into one shared playbook.',
      department: 'Customer Support',
      ownerName: 'Jordan Patel (Fictional)',
      deadline: daysFromNow(3),
      priority: 'medium',
      status: 'completed',
      progressNotes: [
        {
          text: 'Published v1 SOP and shared macros with both shift leads.',
          author: 'Jordan Patel (Fictional)',
          createdAt: daysAgo(1),
        },
      ],
      isSample: true,
    },
    {
      companyId,
      recommendationId: rec2._id,
      findingId: finding2._id,
      title: 'Audit top 50 manual address correction tickets from October',
      description: 'Identify whether errors originate in web checkout or B2B CSV uploads.',
      department: 'Operations',
      ownerName: 'Elena Brooks (Fictional)',
      deadline: daysFromNow(7),
      priority: 'medium',
      status: 'blocked',
      progressNotes: [
        {
          text: 'Waiting on B2B portal export tag to separate CSV vs web checkout orders.',
          author: 'Elena Brooks (Fictional)',
          createdAt: daysAgo(1),
        },
      ],
      isSample: true,
    },
  ]);

  await db.insertMany('Metric', [
    {
      companyId,
      name: 'Support First Response Time',
      unit: 'hours',
      category: 'Customer Support',
      department: 'Customer Support',
      baselineValue: 14.5,
      currentValue: 9.8,
      targetValue: 4.0,
      direction: 'lower_is_better',
      history: [
        { date: daysAgo(28), value: 14.5, note: 'Baseline sample measurement' },
        { date: daysAgo(21), value: 13.8, note: 'Initial triage checklist' },
        { date: daysAgo(14), value: 11.4, note: 'Morning shift queue cleanup' },
        { date: daysAgo(7), value: 9.8, note: 'Latest sample reading' },
      ],
      isSample: true,
    },
    {
      companyId,
      name: 'Average Dispatch Time',
      unit: 'hours',
      category: 'Operations',
      department: 'Operations',
      baselineValue: 38.5,
      currentValue: 31.2,
      targetValue: 24.0,
      direction: 'lower_is_better',
      history: [
        { date: daysAgo(28), value: 38.5, note: 'Baseline sample reading' },
        { date: daysAgo(14), value: 34.0, note: 'Afternoon cutoff tweak' },
        { date: daysAgo(7), value: 31.2, note: 'Latest sample reading' },
      ],
      isSample: true,
    },
    {
      companyId,
      name: 'Customer Review Rating (Avg)',
      unit: 'stars',
      category: 'Customer Experience',
      department: 'Customer Support',
      baselineValue: 3.1,
      currentValue: 3.7,
      targetValue: 4.4,
      direction: 'higher_is_better',
      history: [
        { date: daysAgo(28), value: 3.1, note: 'Baseline sample' },
        { date: daysAgo(14), value: 3.4, note: 'Mid-period sample' },
        { date: daysAgo(3), value: 3.7, note: 'Latest sample' },
      ],
      isSample: true,
    },
    {
      companyId,
      name: 'Task Completion Rate',
      unit: '%',
      category: 'Productivity',
      department: 'Company-wide',
      baselineValue: 55,
      currentValue: 74,
      targetValue: 90,
      direction: 'higher_is_better',
      history: [
        { date: daysAgo(28), value: 55, note: 'Baseline sample' },
        { date: daysAgo(14), value: 66, note: 'Mid-sprint' },
        { date: daysAgo(5), value: 74, note: 'Latest sample' },
      ],
      isSample: true,
    },
  ]);

  await db.insertMany('ActivityLog', [
    {
      companyId,
      userId,
      userName,
      action: 'DEMO_SEEDED',
      entityType: 'Company',
      entityId: companyId,
      details: 'Loaded fictional sample workspace data for Northstar Parcel & Fulfillment Co.',
      isSample: true,
    },
    {
      companyId,
      userId,
      userName,
      action: 'ANALYSIS_COMPLETED',
      entityType: 'Analysis',
      entityId: analysis._id,
      details: 'Generated 3 sample findings and 3 recommendations (Mock AI / Demo Mode).',
      isSample: true,
    },
    {
      companyId,
      userId,
      userName,
      action: 'RECOMMENDATION_APPROVED',
      entityType: 'Recommendation',
      entityId: rec1._id,
      details: 'Approved: Expose live warehouse order status inside Support tickets.',
      isSample: true,
    },
  ]);
}

export async function ensureDemoAccountAndData() {
  await ensureDefaultQuestionnaire();
  let demoUser = await db.findOne('User', { email: DEMO_EMAIL });
  let demoCompany = null;

  if (demoUser && demoUser.companyId) {
    demoCompany = await db.findById('Company', demoUser.companyId);
  }

  if (!demoUser) {
    const passwordHash = await bcrypt.hash('DemoPass123!', 10);
    demoUser = await db.create('User', {
      name: 'Alex Morgan (Demo)',
      email: DEMO_EMAIL,
      passwordHash,
      role: 'owner',
      companyId: null,
      isDemo: true,
    });
  }

  if (!demoCompany) {
    demoCompany = await db.create('Company', {
      name: 'Northstar Parcel & Fulfillment Co. (Fictional Demo)',
      industry: 'Logistics & E-Commerce Fulfillment',
      size: '50-150 employees',
      description:
        'Fictional mid-sized fulfillment and regional parcel delivery company used to demonstrate ImproveX AI workflows. All records here are fictional sample data.',
      goals: [
        'Cut average support first-response time below 4 hours',
        'Reduce dispatch delays caused by manual address fixes',
        'Standardize damaged-item replacement policies across shifts',
      ],
      challenges: [
        'Support lacks live warehouse order visibility',
        'Increasing address validation holds before carrier pickup',
        'Inconsistent SOP execution between morning and evening shifts',
      ],
      ownerId: demoUser._id,
      isDemo: true,
    });

    demoUser = await db.updateOne('User', { _id: demoUser._id }, { companyId: demoCompany._id });
    await seedCompanySampleData(demoCompany._id, demoUser._id, demoUser.name);
  }

  return { user: demoUser, company: demoCompany };
}

export async function resetCompanySampleData(companyId, userId, userName) {
  const collectionsToClear = [
    'Department',
    'Document',
    'QuestionnaireResponse',
    'Review',
    'Analysis',
    'Finding',
    'Recommendation',
    'Task',
    'Metric',
    'ActivityLog',
  ];

  for (const col of collectionsToClear) {
    await db.deleteMany(col, { companyId });
  }

  await db.updateOne(
    'Company',
    { _id: companyId },
    {
      name: 'Northstar Parcel & Fulfillment Co. (Fictional Demo)',
      industry: 'Logistics & E-Commerce Fulfillment',
      size: '50-150 employees',
      description:
        'Fictional mid-sized fulfillment and regional parcel delivery company used to demonstrate ImproveX AI workflows. All records here are fictional sample data.',
      goals: [
        'Cut average support first-response time below 4 hours',
        'Reduce dispatch delays caused by manual address fixes',
        'Standardize damaged-item replacement policies across shifts',
      ],
      challenges: [
        'Support lacks live warehouse order visibility',
        'Increasing address validation holds before carrier pickup',
        'Inconsistent SOP execution between morning and evening shifts',
      ],
    }
  );

  await seedCompanySampleData(companyId, userId, userName);
}
