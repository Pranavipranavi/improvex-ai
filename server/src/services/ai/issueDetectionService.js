const PATTERNS = [
  {
    id: 'support_visibility',
    keywords: ['slack', 'visibility', 'wait', 'slow', 'reply', 'response', 'ticket', 'hours', 'status'],
    title: 'Support response delays linked to missing operational status visibility',
    department: 'Customer Support',
    category: 'Communication Gap',
    possibleRootCause:
      'Support teams appear to rely on manual follow-ups with other departments instead of a shared real-time status view.',
    missingInformation:
      'Ticket-level escalation timestamps and share of inquiries requiring cross-team lookup are not fully quantified.',
    suggestedMetric: 'Median Support First Response Time (hours)',
    recommendation: {
      title: 'Provide shared read-only operational status inside Support workflows',
      department: 'Customer Support',
      recommendedSolution:
        'Surface live order, fulfillment, or project milestone status directly inside the support tool and define SLA escalation rules.',
      whyItMayHelp:
        'Reduces internal back-and-forth before replying to customers and improves first-contact resolution.',
      implementationSteps: [
        'List the top 5 status questions agents ask Operations or Delivery each week.',
        'Create a shared read-only status lookup or webhook sync into the helpdesk.',
        'Pilot for 2 weeks and measure change in first-response time.',
      ],
      effort: 'medium',
      priority: 'high',
      dependenciesAndRisks:
        'Requires read access from upstream operational systems; stale sync data can confuse agents.',
      suggestedMetric: 'Median Support First Response Time (hours)',
      reviewInDays: 21,
    },
  },
  {
    id: 'process_bottleneck',
    keywords: ['manual', 'delay', 'late', 'dispatch', 'bottleneck', 'rework', 'address', 'backlog', 'overdue'],
    title: 'Manual workflow steps and handoffs are creating delivery bottlenecks',
    department: 'Operations',
    category: 'Operational Bottleneck',
    possibleRootCause:
      'Exception handling and manual data corrections appear to interrupt standard throughput without automated pre-checks.',
    missingInformation:
      'Time-motion breakdown per exception type and upstream error origin by channel are not fully documented.',
    suggestedMetric: 'Cycle Time / Average Dispatch or Delivery Hours',
    recommendation: {
      title: 'Introduce upstream validation checks and automate exception alerts',
      department: 'Operations',
      recommendedSolution:
        'Add automated validation at intake/checkout so incomplete records are caught before entering the operational queue, and alert customers automatically on holds.',
      whyItMayHelp:
        'Prevents manual rework queues from building up and shortens overall turnaround time.',
      implementationSteps: [
        'Categorize the top 3 recurring manual fixes from recent operational logs.',
        'Add automated input validation at the point of entry.',
        'Configure automated customer or internal notifications when an exception occurs.',
      ],
      effort: 'medium',
      priority: 'high',
      dependenciesAndRisks:
        'Overly strict intake rules may block valid edge-case submissions unless a clear override path exists.',
      suggestedMetric: 'Manual rework count per 100 orders/tasks',
      reviewInDays: 30,
    },
  },
  {
    id: 'missing_sop',
    keywords: ['sop', 'documented', 'inconsistent', 'different', 'shift', 'policy', 'damaged', 'training', 'onboarding'],
    title: 'Inconsistent process execution due to missing or fragmented documentation',
    department: 'Operations',
    category: 'Missing Process Documentation',
    possibleRootCause:
      'Standard operating procedures are either unwritten or maintained separately across shifts and teams.',
    missingInformation:
      'Audit of which customer-facing policies currently have an approved single source of truth.',
    suggestedMetric: 'Repeat contact rate (%) & QA error rate (%)',
    recommendation: {
      title: 'Standardize one canonical SOP and decision playbook across teams',
      department: 'Customer Support',
      recommendedSolution:
        'Consolidate shift-specific rules into one shared SOP handbook with standardized response templates and edge-case thresholds.',
      whyItMayHelp:
        'Ensures customers receive consistent answers and speeds up onboarding for new staff.',
      implementationSteps: [
        'Collect current shift or team guidelines into one review draft.',
        'Agree on clear approval thresholds with Operations and Finance.',
        'Publish the single playbook, archive conflicting docs, and calibrate in a 20-minute team walkthrough.',
      ],
      effort: 'low',
      priority: 'medium',
      dependenciesAndRisks:
        'SOPs drift again unless an owner is assigned a monthly review cadence.',
      suggestedMetric: 'Repeat contact rate (%) on policy/exception issues',
      reviewInDays: 14,
    },
  },
  {
    id: 'tracking_transparency',
    keywords: ['tracking', 'notified', 'update', 'communication', 'label created', 'confused', 'unclear'],
    title: 'Customers experience gaps in proactive status communication',
    department: 'Product & Engineering',
    category: 'Customer Experience Problem',
    possibleRootCause:
      'Milestone transitions and exception holds do not reliably trigger clear external customer updates.',
    missingInformation:
      'Delivery notification open rates and exact lag between physical handoff and portal scan updates.',
    suggestedMetric: 'Inbound "Where is my order/status?" ticket share (%)',
    recommendation: {
      title: 'Automate proactive milestone and delay notifications for customers',
      department: 'Product & Engineering',
      recommendedSolution:
        'Send clear status alerts when delays exceed SLA thresholds and show accurate last-updated timestamps in customer tracking views.',
      whyItMayHelp:
        'Reduces customer uncertainty and lowers avoidable inbound status tickets.',
      implementationSteps: [
        'Identify the top 2 customer journey points where updates stall.',
        'Add automated delay notifications with realistic revised ETAs.',
        'Track inbound status inquiry volume over the next 3 weeks.',
      ],
      effort: 'medium',
      priority: 'medium',
      dependenciesAndRisks:
        'Requires reliable trigger timestamps so notifications do not fire prematurely.',
      suggestedMetric: 'Customer Review Rating (stars) & status-inquiry ticket %',
      reviewInDays: 21,
    },
  },
];

function extractQuoteSnippet(text, keywords) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const sentences = clean.split(/(?<=[.!?])\s+|\n/);
  for (const s of sentences) {
    const lower = s.toLowerCase();
    if (keywords.some((k) => lower.includes(k))) {
      return s.slice(0, 220);
    }
  }
  return clean.slice(0, 200);
}

export function detectIssuesFromCompanyData({
  company,
  documents,
  questionnaireResponses,
  reviews,
}) {
  const docCount = documents.length;
  const qCount = questionnaireResponses.length;
  const revCount = reviews.length;

  if (docCount === 0 && qCount === 0 && revCount === 0) {
    return {
      insufficientData: true,
      summary:
        'Insufficient submitted data to run a business analysis. Upload at least one document, complete a questionnaire, or import customer reviews first.',
      limitations: [
        'No documents, questionnaire responses, or customer reviews have been submitted for this company yet.',
        'ImproveX AI does not invent findings without source evidence.',
      ],
      findings: [],
    };
  }

  const findings = [];
  const negativeAndNeutralReviews = reviews.filter((r) => r.sentiment !== 'positive');

  for (const pattern of PATTERNS) {
    const evidence = [];

    // 1. Check documents for direct text matches
    for (const doc of documents) {
      const haystack = `${doc.extractedSummary || ''} ${doc.extractedText || ''}`.toLowerCase();
      const hitCount = pattern.keywords.filter((k) => haystack.includes(k)).length;
      if (hitCount >= 2) {
        evidence.push({
          sourceType: 'document',
          sourceId: String(doc._id),
          sourceLabel: doc.originalName,
          quote: extractQuoteSnippet(doc.extractedText || doc.extractedSummary, pattern.keywords),
        });
      }
    }

    // 2. Check questionnaire answers (low scores <= 2.5 or matching open text)
    for (const qr of questionnaireResponses) {
      for (const ans of qr.answers || []) {
        const promptAndText = `${ans.section} ${ans.prompt} ${ans.textAnswer || ''}`.toLowerCase();
        const matchesKeyword = pattern.keywords.some((k) => promptAndText.includes(k));
        if (ans.score && ans.score <= 2 && matchesKeyword) {
          evidence.push({
            sourceType: 'questionnaire',
            sourceId: ans.questionId,
            sourceLabel: `Questionnaire (${ans.section})`,
            quote: `"${ans.prompt}" scored ${ans.score}/5.`,
          });
          break;
        }
        if (ans.textAnswer && pattern.keywords.some((k) => ans.textAnswer.toLowerCase().includes(k))) {
          evidence.push({
            sourceType: 'questionnaire',
            sourceId: ans.questionId,
            sourceLabel: `Questionnaire Open Response`,
            quote: ans.textAnswer.slice(0, 220),
          });
          break;
        }
      }
      if (evidence.filter((e) => e.sourceType === 'questionnaire').length >= 2) break;
    }

    // 3. Check reviews
    for (const rev of negativeAndNeutralReviews) {
      const lower = (rev.text || '').toLowerCase();
      if (pattern.keywords.some((k) => lower.includes(k))) {
        evidence.push({
          sourceType: 'review',
          sourceId: String(rev._id),
          sourceLabel: `${rev.source} (${rev.rating}★)`,
          quote: rev.text.slice(0, 220),
        });
      }
      if (evidence.filter((e) => e.sourceType === 'review').length >= 2) break;
    }

    if (evidence.length > 0) {
      const uniqueTypes = new Set(evidence.map((e) => e.sourceType));
      const confidence =
        uniqueTypes.size >= 3 || evidence.length >= 4
          ? 'high'
          : uniqueTypes.size >= 2 || evidence.length >= 2
          ? 'medium'
          : 'low';
      const confidenceScore = confidence === 'high' ? 85 : confidence === 'medium' ? 68 : 48;
      const severity =
        evidence.length >= 3 || negativeAndNeutralReviews.length >= 3 ? 'high' : evidence.length >= 2 ? 'medium' : 'low';

      findings.push({
        title: pattern.title,
        department: pattern.department,
        category: pattern.category,
        description: `Detected across ${evidence.length} submitted evidence item(s) (${Array.from(uniqueTypes).join(', ')}) for ${company.name}.`,
        evidence: evidence.slice(0, 4),
        possibleRootCause: pattern.possibleRootCause,
        severity,
        confidence,
        confidenceScore,
        missingInformation: pattern.missingInformation,
        suggestedMetric: pattern.suggestedMetric,
        recommendation: pattern.recommendation,
      });
    }
  }

  // Fallback: If user submitted data that didn't trigger specific keyword patterns, create a grounded low-confidence finding referencing actual submitted data without inventing claims.
  if (findings.length === 0) {
    const fallbackEvidence = [];
    if (documents[0]) {
      fallbackEvidence.push({
        sourceType: 'document',
        sourceId: String(documents[0]._id),
        sourceLabel: documents[0].originalName,
        quote: (documents[0].extractedSummary || documents[0].extractedText || 'Uploaded document').slice(0, 200),
      });
    }
    if (questionnaireResponses[0]) {
      fallbackEvidence.push({
        sourceType: 'questionnaire',
        sourceId: String(questionnaireResponses[0]._id),
        sourceLabel: 'Assessment Questionnaire',
        quote: `Overall self-assessment score: ${questionnaireResponses[0].overallScore}/5.`,
      });
    }
    if (reviews[0]) {
      fallbackEvidence.push({
        sourceType: 'review',
        sourceId: String(reviews[0]._id),
        sourceLabel: `${reviews[0].source} (${reviews[0].rating}★)`,
        quote: reviews[0].text.slice(0, 200),
      });
    }

    findings.push({
      title: 'Baseline operational review recommended based on initial submitted records',
      department: 'Operations',
      category: 'Productivity Opportunity',
      description:
        'Submitted data was scanned in deterministic mode, but did not contain strong recurring bottleneck keywords. A targeted baseline review is suggested before committing major changes.',
      evidence: fallbackEvidence,
      possibleRootCause:
        'Submitted dataset is small or uses domain terms not matched by standard heuristic patterns.',
      severity: 'low',
      confidence: 'low',
      confidenceScore: 42,
      missingInformation:
        'More granular operational logs, additional customer reviews, or an external LLM key would improve signal depth.',
      suggestedMetric: 'Baseline cycle time & customer satisfaction score',
      recommendation: {
        title: 'Collect 2 weeks of baseline process timing and additional customer feedback',
        department: 'Operations',
        recommendedSolution:
          'Standardize weekly operational metrics and gather at least 15-20 customer reviews before prioritizing workflow redesigns.',
        whyItMayHelp:
          'Establishes reliable baseline indicators so future improvements can be measured accurately.',
        implementationSteps: [
          'Define 2-3 core operational metrics in Productivity Analytics.',
          'Import recent customer reviews or support tickets via CSV/Excel.',
          'Re-run analysis once additional evidence is uploaded.',
        ],
        effort: 'low',
        priority: 'medium',
        dependenciesAndRisks:
          'Making major workflow changes without baseline numbers risks optimizing the wrong step.',
        suggestedMetric: 'Baseline metric coverage count',
        reviewInDays: 14,
      },
    });
  }

  const limitations = [
    'Analysis is generated from submitted documents, questionnaire responses, and imported reviews only; unsubmitted operational channels are not reflected.',
  ];
  if (docCount === 0) limitations.push('No operational documents were uploaded; operational root causes are lower confidence.');
  if (qCount === 0) limitations.push('No assessment questionnaire has been completed yet.');
  if (revCount < 5) limitations.push('Fewer than 5 customer reviews are available; customer trend signals are limited.');

  return {
    insufficientData: false,
    summary: `Analyzed ${docCount} document(s), ${qCount} questionnaire response(s), and ${revCount} customer review(s) for ${company.name}. Identified ${findings.length} evidence-grounded improvement area(s).`,
    limitations,
    findings,
  };
}
