import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Lightbulb,
  ListTodo,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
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
  EmptyState,
  LoadingState,
  PageHeader,
} from '../components/ui.jsx';

export default function DashboardPage() {
  const { company } = useAuth();
  const { data, loading, error, reload } = useApiData(() => api.getDashboard(), [company?._id], {
    immediate: Boolean(company),
  });

  useEffect(() => {
    const handler = () => {
      if (company) reload();
    };
    window.addEventListener('improvex:data-reset', handler);
    return () => window.removeEventListener('improvex:data-reset', handler);
  }, [reload, company]);

  if (!company) return <CompanyRequiredNotice pageName="Dashboard" />;
  if (loading) return <LoadingState message="Loading ImproveX dashboard..." />;
  if (error || !data) {
    return (
      <Card className="p-6 text-rose-700 bg-rose-50 border-rose-200">
        Failed to load dashboard: {error || 'No dashboard payload received.'}
      </Card>
    );
  }

  const {
    kpis,
    departmentInsights,
    reviewTrends,
    metrics,
    recentActivity,
    isDemoData,
    dataProvenance,
    latestAnalysis,
  } = data;

  const isSampleBadge = (sampleCount, totalCount) =>
    totalCount > 0 && sampleCount === totalCount ? 'Sample' : sampleCount > 0 ? 'Mixed' : null;

  const kpiCards = [
    {
      label: 'Analyzed Data Sources',
      value: kpis.analyzedDataSources,
      hint: `${kpis.documentsCount} docs · ${kpis.questionnairesCount} surveys · ${kpis.reviewsCount} reviews`,
      sampleLabel: isSampleBadge(
        (dataProvenance?.sampleCounts?.documents || 0) +
          (dataProvenance?.sampleCounts?.questionnaires || 0) +
          (dataProvenance?.sampleCounts?.reviews || 0),
        kpis.documentsCount + kpis.questionnairesCount + kpis.reviewsCount
      ),
      icon: Database,
      color: 'text-brand-600 bg-brand-50',
      to: '/app/data-center',
    },
    {
      label: 'Potential Issues Identified',
      value: kpis.issuesIdentified,
      hint: latestAnalysis
        ? `${latestAnalysis.mode === 'live-ai' ? 'Live AI' : 'Mock AI'} · evidence-linked`
        : 'Evidence-linked findings',
      sampleLabel: isSampleBadge(dataProvenance?.sampleCounts?.findings || 0, kpis.issuesIdentified),
      icon: AlertTriangle,
      color: 'text-amber-600 bg-amber-50',
      to: '/app/analysis',
    },
    {
      label: 'Awaiting Manager Approval',
      value: kpis.recommendationsAwaitingApproval,
      hint: 'AI recommendations pending review',
      sampleLabel: isSampleBadge(
        dataProvenance?.sampleCounts?.recommendations || 0,
        kpis.recommendationsAwaitingApproval
      ),
      icon: Lightbulb,
      color: 'text-navy-700 bg-slate-100',
      to: '/app/recommendations',
    },
    {
      label: 'Active Implementation Tasks',
      value: kpis.activeTasks,
      hint: kpis.overdueTasks > 0 ? `${kpis.overdueTasks} overdue task(s)` : 'On track',
      sampleLabel: isSampleBadge(dataProvenance?.sampleCounts?.tasks || 0, kpis.activeTasks + kpis.completedImprovements),
      icon: ListTodo,
      color: kpis.overdueTasks > 0 ? 'text-rose-600 bg-rose-50' : 'text-brand-600 bg-brand-50',
      to: '/app/tasks',
    },
    {
      label: 'Completed Improvements',
      value: kpis.completedImprovements,
      hint: 'Tasks marked completed',
      sampleLabel: isSampleBadge(dataProvenance?.sampleCounts?.tasks || 0, kpis.activeTasks + kpis.completedImprovements),
      icon: CheckCircle2,
      color: 'text-emerald-600 bg-emerald-50',
      to: '/app/tasks',
    },
  ];

  const metricChartData = metrics.map((m) => ({
    name: m.name.length > 18 ? `${m.name.slice(0, 18)}…` : m.name,
    Baseline: m.baselineValue,
    Current: m.currentValue,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Operations Dashboard"
        subtitle="Real-time view of submitted sources, AI findings, manager approvals, and execution progress."
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/app/data-center"
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Add Data
            </Link>
            <Link
              to="/app/analysis"
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 inline-flex items-center gap-1.5"
            >
              Run Analysis <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        }
      />

      {isDemoData && (
        <DisclaimerBanner
          variant="warning"
          title="Sample Demo Workspace Active"
          text={
            dataProvenance?.hasMixedSample
              ? `Showing ${dataProvenance.totalActualItems} actual stored item(s) alongside ${dataProvenance.totalSampleItems} fictional sample item(s) for Northstar Parcel & Fulfillment Co.`
              : 'You are viewing fictional sample data for Northstar Parcel & Fulfillment Co. None of these numbers represent a real company.'
          }
        />
      )}

      {/* KPI Strip */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} to={card.to} className="block group">
              <Card className="p-5 h-full hover:border-brand-300 hover:shadow-md transition">
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {card.sampleLabel && <Badge variant="amber">{card.sampleLabel}</Badge>}
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-brand-600 transition" />
                  </div>
                </div>
                <div className="text-2xl font-bold text-navy-900">{card.value}</div>
                <div className="text-sm font-medium text-slate-700 mt-0.5">{card.label}</div>
                <div className="text-xs text-slate-500 mt-1">{card.hint}</div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-navy-900">Productivity & KPI Comparison</h2>
              <p className="text-xs text-slate-500">Baseline vs. current self-reported values</p>
            </div>
            <Link to="/app/analytics" className="text-xs font-semibold text-brand-600 hover:underline">
              Manage KPIs
            </Link>
          </div>
          {metricChartData.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No KPIs recorded yet"
              description="Define baseline metrics in Productivity Analytics to track operational progress."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metricChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Baseline" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Current" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-navy-900">Customer Review Sentiment Trend</h2>
              <p className="text-xs text-slate-500">Positive vs. negative feedback over time</p>
            </div>
            <Link to="/app/reviews" className="text-xs font-semibold text-brand-600 hover:underline">
              View Intelligence
            </Link>
          </div>
          {reviewTrends.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No customer reviews imported"
              description="Import or paste customer reviews in the Data Collection Center to see sentiment trends."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={reviewTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="positive" stroke="#10b981" strokeWidth={2} name="Positive" />
                  <Line type="monotone" dataKey="neutral" stroke="#64748b" strokeWidth={2} name="Neutral" />
                  <Line type="monotone" dataKey="negative" stroke="#ef4444" strokeWidth={2} name="Negative" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Department Insights & Recent Activity */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2">
          <h2 className="font-semibold text-navy-900 mb-1">Department-Level Insights</h2>
          <p className="text-xs text-slate-500 mb-4">
            Breakdown of identified findings and implementation tasks by department.
          </p>
          {departmentInsights.length === 0 ? (
            <p className="text-sm text-slate-500">No departments configured yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <th className="py-2.5 pr-4">Department</th>
                    <th className="py-2.5 px-3">Issues Found</th>
                    <th className="py-2.5 px-3">High Severity</th>
                    <th className="py-2.5 px-3">Open Tasks</th>
                    <th className="py-2.5 pl-3">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departmentInsights.map((d) => (
                    <tr key={d.department}>
                      <td className="py-3 pr-4 font-medium text-navy-900">{d.department}</td>
                      <td className="py-3 px-3">{d.findingsCount}</td>
                      <td className="py-3 px-3">
                        {d.highSeverityCount > 0 ? (
                          <Badge variant="red">{d.highSeverityCount} high</Badge>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="py-3 px-3">{d.openTasksCount}</td>
                      <td className="py-3 pl-3">
                        <Badge variant="green">{d.completedTasksCount}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="font-semibold text-navy-900 mb-1">Recent Activity</h2>
          <p className="text-xs text-slate-500 mb-4">Audit log of actions in this workspace</p>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-slate-500">No activity logged yet.</p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {recentActivity.map((act) => (
                <div key={act._id} className="border-l-2 border-brand-500 pl-3 py-0.5">
                  <div className="text-xs font-semibold text-navy-900">{act.details}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {act.userName} · {new Date(act.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
