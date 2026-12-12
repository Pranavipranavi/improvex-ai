import { useEffect } from 'react';
import { Printer, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useApiData } from '../hooks/useApiData.js';
import {
  Badge,
  Card,
  CompanyRequiredNotice,
  DisclaimerBanner,
  LoadingState,
  PageHeader,
  severityVariant,
  statusVariant,
} from '../components/ui.jsx';

export default function ReportsPage() {
  const { company } = useAuth();
  const { data, loading, error, reload } = useApiData(() => api.getReport(), [company?._id], {
    immediate: Boolean(company),
  });

  useEffect(() => {
    const handler = () => {
      if (company) reload();
    };
    window.addEventListener('improvex:data-reset', handler);
    return () => window.removeEventListener('improvex:data-reset', handler);
  }, [reload, company]);

  if (!company) return <CompanyRequiredNotice pageName="Reports" />;
  if (loading) return <LoadingState message="Compiling business improvement report..." />;
  if (error || !data?.report) {
    return <Card className="p-6 text-rose-700">{error || 'Unable to generate report.'}</Card>;
  }

  const report = data.report;
  const metricChartData = (report.metrics || []).map((m) => ({
    name: m.name.length > 18 ? `${m.name.slice(0, 18)}…` : m.name,
    Baseline: m.baselineValue,
    Current: m.currentValue,
  }));

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Executive Improvement Report"
          subtitle="Printable summary of evidence-backed findings, approved solutions, task progress, and KPI changes."
          actions={
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
          }
        />
      </div>

      {/* Report Header */}
      <Card className="p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-navy-900 text-white flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-navy-900">
                ImproveX AI — Business Diagnostic & Progress Report
              </h2>
              <p className="text-xs text-slate-500">
                {report.company?.name} · {report.company?.industry} ({report.company?.size})
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-500 sm:text-right">
            <div>Generated: {new Date(report.generatedAt).toLocaleString()}</div>
            {report.isDemoCompany && <Badge variant="amber">Fictional Demo Data</Badge>}
          </div>
        </div>

        <DisclaimerBanner title="Report Methodology & Limitations" text={report.disclaimer} />

        <div className="grid sm:grid-cols-4 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Data Sources</div>
            <div className="text-lg font-bold text-navy-900 mt-0.5">
              {report.dataSources.documentsCount} docs · {report.dataSources.questionnairesCount} surveys ·{' '}
              {report.dataSources.reviewsCount} reviews
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Findings Identified</div>
            <div className="text-lg font-bold text-navy-900 mt-0.5">{report.findings.length}</div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Approved / Edited Solutions</div>
            <div className="text-lg font-bold text-navy-900 mt-0.5">
              {
                report.recommendations.filter(
                  (r) => r.status === 'approved' || r.status === 'edited'
                ).length
              }{' '}
              / {report.recommendations.length}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Implementation Tasks</div>
            <div className="text-lg font-bold text-navy-900 mt-0.5">
              {report.taskSummary.completed} / {report.taskSummary.total} done
              {report.taskSummary.overdue > 0 ? ` (${report.taskSummary.overdue} overdue)` : ''}
            </div>
          </div>
        </div>
      </Card>

      {/* Findings & Evidence */}
      <Card className="p-6 space-y-4">
        <h3 className="text-lg font-bold text-navy-900">1. Findings & Supporting Evidence</h3>
        {report.findings.length === 0 ? (
          <p className="text-sm text-slate-500">No findings recorded yet.</p>
        ) : (
          <div className="space-y-4">
            {report.findings.map((f, idx) => (
              <div key={f._id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-navy-900">
                    {idx + 1}. {f.title}
                  </span>
                  <Badge variant={severityVariant(f.severity)}>Severity: {f.severity}</Badge>
                  <Badge variant="blue">Confidence: {f.confidence}</Badge>
                </div>
                <p className="text-sm text-slate-700">{f.description}</p>
                <div className="text-xs text-slate-600">
                  <strong>Evidence:</strong>{' '}
                  {f.evidence.map((e) => `[${e.sourceLabel}] "${e.quote}"`).join(' · ')}
                </div>
                <div className="text-xs text-slate-500">
                  <strong>Missing Info:</strong> {f.missingInformation}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Recommendations & Task Progress */}
      <Card className="p-6 space-y-4">
        <h3 className="text-lg font-bold text-navy-900">2. Recommendations & Execution Status</h3>
        {report.recommendations.length === 0 ? (
          <p className="text-sm text-slate-500">No recommendations generated yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-3">Recommendation</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">Manager Status</th>
                  <th className="py-2.5 px-3">Success Metric</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.recommendations.map((r) => (
                  <tr key={r._id}>
                    <td className="py-2.5 px-3 font-medium text-navy-900">{r.title}</td>
                    <td className="py-2.5 px-3">{r.department}</td>
                    <td className="py-2.5 px-3 capitalize">{r.priority}</td>
                    <td className="py-2.5 px-3">
                      <Badge variant={statusVariant(r.status)} className="capitalize">
                        {r.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{r.suggestedMetric}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Metrics Comparison */}
      <Card className="p-6 space-y-4">
        <h3 className="text-lg font-bold text-navy-900">3. Baseline vs. Current Metrics</h3>
        {report.metrics.length === 0 ? (
          <p className="text-sm text-slate-500">No performance metrics defined yet.</p>
        ) : (
          <div className="grid lg:grid-cols-2 gap-6 items-center">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">Metric</th>
                    <th className="py-2.5 px-3">Baseline</th>
                    <th className="py-2.5 px-3">Current</th>
                    <th className="py-2.5 px-3">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.metrics.map((m) => (
                    <tr key={m._id}>
                      <td className="py-2.5 px-3 font-medium text-navy-900">
                        {m.name} ({m.unit})
                      </td>
                      <td className="py-2.5 px-3">{m.baselineValue}</td>
                      <td className="py-2.5 px-3 font-semibold">{m.currentValue}</td>
                      <td className="py-2.5 px-3">
                        <Badge
                          variant={
                            m.status === 'improved'
                              ? 'green'
                              : m.status === 'worsened'
                              ? 'red'
                              : 'slate'
                          }
                        >
                          {m.percentDisplay}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metricChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Current" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
