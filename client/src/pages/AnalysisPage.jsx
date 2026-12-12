import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BrainCircuit,
  FileSearch,
  Lightbulb,
  Loader2,
  Play,
  Quote,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import {
  Badge,
  Card,
  CompanyRequiredNotice,
  DisclaimerBanner,
  EmptyState,
  LoadingState,
  PageHeader,
  severityVariant,
} from '../components/ui.jsx';

export default function AnalysisPage() {
  const { company } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [focusNote, setFocusNote] = useState('');
  const [analyses, setAnalyses] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [activeDetail, setActiveDetail] = useState(null);

  const loadAnalyses = async (preferId = null) => {
    setLoading(true);
    try {
      const res = await api.listAnalyses();
      const list = res.analyses || [];
      setAnalyses(list);
      const targetId = preferId || list[0]?._id || '';
      setSelectedId(targetId);
      if (targetId) {
        const detail = await api.getAnalysis(targetId);
        setActiveDetail(detail);
      } else {
        setActiveDetail(null);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!company) {
      setLoading(false);
      return;
    }
    loadAnalyses();
    const handler = () => loadAnalyses();
    window.addEventListener('improvex:data-reset', handler);
    return () => window.removeEventListener('improvex:data-reset', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?._id]);

  const handleSelectAnalysis = async (id) => {
    setSelectedId(id);
    try {
      const detail = await api.getAnalysis(id);
      setActiveDetail(detail);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRunAnalysis = async (e) => {
    e.preventDefault();
    setRunning(true);
    try {
      const res = await api.runAnalysis({ focusNote });
      setFocusNote('');
      await loadAnalyses(res.analysis._id);
      if (res.analysis.status === 'insufficient_data') {
        toast.info('Insufficient data: upload documents, surveys, or reviews first.');
      } else {
        toast.success(
          `Analysis complete: ${res.findings.length} finding(s) and ${res.recommendations.length} recommendation(s) generated.`
        );
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRunning(false);
    }
  };

  if (!company) return <CompanyRequiredNotice pageName="AI Business Analysis" />;
  if (loading) return <LoadingState message="Loading AI business analyses..." />;

  const currentAnalysis = activeDetail?.analysis;
  const findings = activeDetail?.findings || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Business Analysis"
        subtitle="Cross-source analysis of documents, questionnaire responses, and customer reviews."
        actions={
          <Link
            to="/app/recommendations"
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-navy-900 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Lightbulb className="w-4 h-4 text-amber-500" />
            Review Solutions
          </Link>
        }
      />

      {/* Run Analysis Box */}
      <Card className="p-6 bg-gradient-to-r from-navy-900 to-navy-800 text-white border-navy-700">
        <form onSubmit={handleRunAnalysis} className="flex flex-col lg:flex-row lg:items-end gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 text-brand-200 text-xs font-semibold uppercase tracking-wider mb-1">
              <BrainCircuit className="w-4 h-4" />
              Provider-Independent Analysis Engine
            </div>
            <h2 className="text-lg font-bold">Run Cross-Source Diagnostic</h2>
            <p className="text-xs text-slate-300 mt-1 mb-3">
              Scans all uploaded documents, questionnaires, and customer reviews for your company.
            </p>
            <input
              type="text"
              value={focusNote}
              onChange={(e) => setFocusNote(e.target.value)}
              placeholder="Optional focus area (e.g., Support handoff delays or onboarding speed)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-navy-950/70 border border-navy-600 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <button
            type="submit"
            disabled={running}
            className="px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-60"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {running ? 'Analyzing...' : 'Run AI Analysis'}
          </button>
        </form>
      </Card>

      {analyses.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No analyses run yet"
          description="Collect operational documents, questionnaires, or customer reviews, then click Run AI Analysis above."
        />
      ) : (
        <>
          {/* Analysis Selector & Summary */}
          <Card className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-navy-900">Analysis Run:</span>
                <select
                  value={selectedId}
                  onChange={(e) => handleSelectAnalysis(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {analyses.map((a) => (
                    <option key={a._id} value={a._id}>
                      {new Date(a.createdAt).toLocaleString()} · {a.mode} ({a.provider})
                    </option>
                  ))}
                </select>
                {currentAnalysis?.isSample && <Badge variant="amber">Sample Demo Data</Badge>}
                <Badge variant={currentAnalysis?.mode === 'live-ai' ? 'green' : 'blue'}>
                  {currentAnalysis?.mode === 'live-ai'
                    ? `Live AI (${currentAnalysis.provider})`
                    : 'Deterministic Mock AI'}
                </Badge>
              </div>
              {currentAnalysis?.dataSnapshotCounts && (
                <div className="text-xs text-slate-500">
                  Sources: {currentAnalysis.dataSnapshotCounts.documents} docs ·{' '}
                  {currentAnalysis.dataSnapshotCounts.questionnaires} surveys ·{' '}
                  {currentAnalysis.dataSnapshotCounts.reviews} reviews
                </div>
              )}
            </div>

            {currentAnalysis && (
              <>
                <DisclaimerBanner
                  variant={currentAnalysis.isSample ? 'warning' : 'info'}
                  title="AI Limitations & Evidence Notice"
                  text={currentAnalysis.disclaimer}
                />

                <p className="text-sm text-slate-700 leading-relaxed">{currentAnalysis.summary}</p>

                {currentAnalysis.limitations?.length > 0 && (
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <div className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                      Known Limitations & Missing Information
                    </div>
                    <ul className="list-disc list-inside text-xs text-slate-600 space-y-1">
                      {currentAnalysis.limitations.map((lim, idx) => (
                        <li key={idx}>{lim}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </Card>

          {/* Findings List */}
          {findings.length === 0 ? (
            <EmptyState
              icon={AlertCircle}
              title="No findings generated for this run"
              description="Add operational documents, complete a questionnaire, or import customer reviews so ImproveX AI has verifiable evidence to inspect."
            />
          ) : (
            <div className="space-y-4">
              {findings.map((finding) => (
                <Card key={finding._id} className="p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <Badge variant="navy">{finding.department}</Badge>
                        <Badge variant="slate">{finding.category}</Badge>
                        <Badge variant={severityVariant(finding.severity)}>
                          Severity: {finding.severity}
                        </Badge>
                        <Badge variant="blue">
                          Confidence: {finding.confidence} ({finding.confidenceScore}%)
                        </Badge>
                      </div>
                      <h3 className="text-lg font-bold text-navy-900">{finding.title}</h3>
                    </div>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">{finding.description}</p>

                  {/* Source Evidence */}
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Supporting Source Evidence (Direct Quotes)
                    </div>
                    <div className="grid md:grid-cols-2 gap-3">
                      {finding.evidence.map((ev, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/90 text-xs"
                        >
                          <div className="flex items-center gap-1.5 font-semibold text-navy-900 mb-1">
                            <Quote className="w-3.5 h-3.5 text-brand-600" />
                            <span>{ev.sourceLabel}</span>
                            <span className="text-slate-400 font-normal">({ev.sourceType})</span>
                          </div>
                          <p className="text-slate-700 italic">“{ev.quote}”</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Interpretation & Gaps */}
                  <div className="grid md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
                    <div>
                      <div className="font-semibold text-slate-700 mb-1">Possible Root Cause (Hypothesis)</div>
                      <p className="text-slate-600 leading-relaxed">{finding.possibleRootCause}</p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-700 mb-1">Missing Information / Gaps</div>
                      <p className="text-slate-600 leading-relaxed">{finding.missingInformation}</p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-700 mb-1">Suggested Success Metric</div>
                      <p className="text-brand-700 font-medium leading-relaxed">
                        {finding.suggestedMetric}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
