import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareQuote, ShieldAlert, Star, ThumbsDown, ThumbsUp } from 'lucide-react';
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

export default function ReviewIntelligencePage() {
  const { company } = useAuth();
  const { data, loading, error, reload } = useApiData(
    () => api.getReviewIntelligence(),
    [company?._id],
    { immediate: Boolean(company) }
  );

  useEffect(() => {
    const handler = () => {
      if (company) reload();
    };
    window.addEventListener('improvex:data-reset', handler);
    return () => window.removeEventListener('improvex:data-reset', handler);
  }, [reload, company]);

  if (!company) return <CompanyRequiredNotice pageName="Customer Review Analysis" />;
  if (loading) return <LoadingState message="Analyzing customer review intelligence..." />;
  if (error || !data) return <Card className="p-6 text-rose-700">{error || 'Unable to load review analysis.'}</Card>;

  if (data.totalReviews === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Customer Review Intelligence"
          subtitle="Sentiment breakdown, recurring service complaints, and rating trends."
        />
        <EmptyState
          icon={MessageSquareQuote}
          title="No customer reviews available"
          description="Paste reviews or import a CSV/Excel review export in the Data Collection Center to inspect sentiment and recurring themes."
          action={
            <Link
              to="/app/data-center"
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold"
            >
              Go to Data Collection
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Review Intelligence"
        subtitle="AI-assisted sentiment clustering, recurring service issues, and representative evidence."
        actions={
          <Link
            to="/app/analysis"
            className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
          >
            Connect to AI Analysis
          </Link>
        }
      />

      <DisclaimerBanner title="AI-Generated Classification" text={data.disclaimer} />

      {/* Summary Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="text-xs font-medium text-slate-500">Total Analyzed Reviews</div>
          <div className="text-2xl font-bold text-navy-900 mt-1">{data.totalReviews}</div>
          <div className="text-xs text-slate-500 mt-1">Imported & direct entries only (no scraping)</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-slate-500">Average Star Rating</div>
          <div className="text-2xl font-bold text-navy-900 mt-1 flex items-center gap-1.5">
            {data.averageRating}
            <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
          </div>
          <div className="text-xs text-slate-500 mt-1">Out of 5.0 stars</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-slate-500 flex items-center gap-1">
            <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" /> Positive Sentiment
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {data.sentimentCounts.positive}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {Math.round((data.sentimentCounts.positive / data.totalReviews) * 100)}% of reviews
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs font-medium text-slate-500 flex items-center gap-1">
            <ThumbsDown className="w-3.5 h-3.5 text-rose-600" /> Negative Sentiment
          </div>
          <div className="text-2xl font-bold text-rose-700 mt-1">
            {data.sentimentCounts.negative}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Neutral: {data.sentimentCounts.neutral}
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="font-semibold text-navy-900 mb-1">Rating Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Number of reviews per star rating</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.ratingDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="rating" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} name="Reviews" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-semibold text-navy-900 mb-1">Review Sentiment & Rating Trend</h2>
          <p className="text-xs text-slate-500 mb-4">Monthly review sentiment counts</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="positive" stroke="#10b981" strokeWidth={2} />
                <Line type="monotone" dataKey="neutral" stroke="#64748b" strokeWidth={2} />
                <Line type="monotone" dataKey="negative" stroke="#ef4444" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Repeated Service Complaints & Positive Themes */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-600" />
            <h2 className="font-semibold text-navy-900">Repeated Complaints & Evidence</h2>
          </div>

          {data.repeatedComplaints.length === 0 ? (
            <p className="text-sm text-slate-500">No recurring service problems detected yet.</p>
          ) : (
            <div className="space-y-4">
              {data.repeatedComplaints.map((c) => (
                <div key={c.issue} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="font-semibold text-navy-900">{c.issue}</span>
                    <Badge variant="red">
                      {c.count} mention(s) · {c.sharePercent}% of reviews
                    </Badge>
                  </div>
                  <div className="space-y-2 mt-2">
                    {c.examples.map((ex) => (
                      <blockquote
                        key={ex.id}
                        className="text-xs text-slate-700 bg-white border-l-2 border-rose-400 pl-3 py-2 rounded-r-lg"
                      >
                        “{ex.text}”
                        <div className="text-[11px] text-slate-400 mt-1">
                          {ex.rating}★ · {ex.source}
                        </div>
                      </blockquote>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 h-fit space-y-4">
          <h2 className="font-semibold text-navy-900">Positive Themes</h2>
          {data.positiveThemes.length === 0 ? (
            <p className="text-sm text-slate-500">No positive themes clustered yet.</p>
          ) : (
            <div className="space-y-2">
              {data.positiveThemes.map((t) => (
                <div
                  key={t.theme}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-sm"
                >
                  <span className="font-medium text-emerald-900">{t.theme}</span>
                  <Badge variant="green">{t.count}</Badge>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
            Future external review channels (Trustpilot, Google Business, Shopify, Zendesk) should be
            connected via authorized OAuth APIs rather than unauthorized scraping.
          </div>
        </Card>
      </div>
    </div>
  );
}
