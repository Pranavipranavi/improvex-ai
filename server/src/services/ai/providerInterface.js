import { env } from '../../config/env.js';
import { aiAnalysisOutputSchema } from '../../validators/schemas.js';
import { detectIssuesFromCompanyData } from './issueDetectionService.js';

function buildPromptPayload({ company, documents, questionnaireResponses, reviews, focusNote }) {
  const compactDocs = documents.slice(0, 6).map((d) => ({
    id: String(d._id),
    name: d.originalName,
    summary: d.extractedSummary,
    excerpt: (d.extractedText || '').slice(0, 1800),
  }));

  const compactQ = questionnaireResponses.slice(0, 3).map((q) => ({
    id: String(q._id),
    overallScore: q.overallScore,
    sectionScores: q.sectionScores,
    lowAnswers: (q.answers || []).filter((a) => (a.score && a.score <= 3) || a.textAnswer),
  }));

  const compactReviews = reviews.slice(0, 25).map((r) => ({
    id: String(r._id),
    rating: r.rating,
    sentiment: r.sentiment,
    source: r.source,
    text: r.text.slice(0, 300),
  }));

  return {
    company: {
      name: company.name,
      industry: company.industry,
      size: company.size,
      goals: company.goals,
      challenges: company.challenges,
    },
    focusNote: focusNote || '',
    documents: compactDocs,
    questionnaires: compactQ,
    reviews: compactReviews,
  };
}

const SYSTEM_INSTRUCTION = `You are ImproveX AI, a business operations and customer experience analyst.
Analyze ONLY the supplied company records. Never invent evidence, metrics, or quotes.
Every finding MUST cite verbatim quotes from the supplied documents, questionnaires, or reviews.
Do not evaluate or rank individual employees; evaluate business processes only.
Return ONLY valid JSON matching this structure:
{
  "summary": "string",
  "limitations": ["string"],
  "findings": [
    {
      "title": "string",
      "department": "string",
      "category": "string",
      "description": "string",
      "evidence": [{ "sourceType": "document|questionnaire|review|company_profile", "sourceId": "string", "sourceLabel": "string", "quote": "string" }],
      "possibleRootCause": "string",
      "severity": "low|medium|high",
      "confidence": "low|medium|high",
      "confidenceScore": 0-100,
      "missingInformation": "string",
      "suggestedMetric": "string",
      "recommendation": {
        "title": "string",
        "department": "string",
        "recommendedSolution": "string",
        "whyItMayHelp": "string",
        "implementationSteps": ["string"],
        "effort": "low|medium|high",
        "priority": "low|medium|high",
        "dependenciesAndRisks": "string",
        "suggestedMetric": "string",
        "reviewInDays": 21
      }
    }
  ]
}`;

function parseJsonResponse(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty response from AI provider');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

async function callOpenAI(payload, { apiKey, model, fetchImpl = fetch }) {
  const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      temperature: 0.2,
      messages: [
        { role: 'system', content: SYSTEM_INSTRUCTION },
        { role: 'user', content: JSON.stringify(payload) },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenAI API returned ${res.status}`);
  }
  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  return parseJsonResponse(content);
}

async function callGemini(payload, { apiKey, model, fetchImpl = fetch }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetchImpl(url, {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${SYSTEM_INSTRUCTION}\n\nINPUT DATA:\n${JSON.stringify(payload)}` }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini API returned ${res.status}`);
  }
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  return parseJsonResponse(text);
}

export async function runAiAnalysisEngine(context, options = {}) {
  const { documents, questionnaireResponses, reviews } = context;
  const activeProvider = (options.provider ?? env.aiProvider).toLowerCase();
  const openaiKey = options.openaiApiKey ?? env.openaiApiKey;
  const geminiKey = options.geminiApiKey ?? env.geminiApiKey;
  const fetchImpl = options.fetchImpl ?? fetch;

  // Guard empty dataset before calling any external LLM
  if (documents.length === 0 && questionnaireResponses.length === 0 && reviews.length === 0) {
    const emptyResult = detectIssuesFromCompanyData(context);
    const validated = aiAnalysisOutputSchema.parse({
      summary: emptyResult.summary,
      limitations: emptyResult.limitations,
      findings: [],
    });
    return {
      provider: 'mock',
      mode: 'mock',
      insufficientData: true,
      disclaimer:
        'No analysis findings generated because no documents, questionnaire responses, or customer reviews have been submitted.',
      output: validated,
    };
  }

  let providerUsed = 'mock';
  let modeUsed = 'mock';
  let rawOutput = null;
  let fallbackNote = '';

  const payload = buildPromptPayload(context);

  if (activeProvider === 'openai' && openaiKey) {
    try {
      rawOutput = await callOpenAI(payload, {
        apiKey: openaiKey,
        model: options.openaiModel ?? env.openaiModel,
        fetchImpl,
      });
      providerUsed = 'openai';
      modeUsed = 'live-ai';
    } catch (err) {
      fallbackNote = `Live OpenAI provider unavailable (${err.message}); fell back to deterministic mock analyzer.`;
    }
  } else if (activeProvider === 'gemini' && geminiKey) {
    try {
      rawOutput = await callGemini(payload, {
        apiKey: geminiKey,
        model: options.geminiModel ?? env.geminiModel,
        fetchImpl,
      });
      providerUsed = 'gemini';
      modeUsed = 'live-ai';
    } catch (err) {
      fallbackNote = `Live Gemini provider unavailable (${err.message}); fell back to deterministic mock analyzer.`;
    }
  }

  if (!rawOutput) {
    const mockResult = detectIssuesFromCompanyData(context);
    rawOutput = {
      summary: mockResult.summary,
      limitations: mockResult.limitations,
      findings: mockResult.findings,
    };
    providerUsed = 'mock';
    modeUsed = 'mock';
  }

  const validated = aiAnalysisOutputSchema.parse(rawOutput);
  if (fallbackNote) {
    validated.limitations.unshift(fallbackNote);
  }

  const hasSampleOnly =
    documents.every((d) => d.isSample) &&
    questionnaireResponses.every((q) => q.isSample) &&
    reviews.every((r) => r.isSample);

  const disclaimer =
    modeUsed === 'live-ai'
      ? 'AI-GENERATED ANALYSIS: Findings and recommendations are generated from your submitted records and require human verification before implementation.'
      : hasSampleOnly
      ? 'AI-GENERATED MOCK DEMO ANALYSIS (Sample Data): Generated deterministically from fictional demo data. These are illustrative hypotheses, not verified business facts.'
      : 'AI-GENERATED DETERMINISTIC MOCK ANALYSIS: Generated without an external LLM API key by scanning your actual submitted documents, questionnaire responses, and customer reviews. Verify evidence before acting.';

  return {
    provider: providerUsed,
    mode: modeUsed,
    insufficientData: false,
    disclaimer,
    output: validated,
  };
}
