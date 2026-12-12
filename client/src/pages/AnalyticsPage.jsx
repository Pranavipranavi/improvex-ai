import { useEffect, useState } from 'react';
import { BarChart3, Loader2, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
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
import { useToast } from '../contexts/ToastContext.jsx';
import {
  Badge,
  Card,
  CompanyRequiredNotice,
  DisclaimerBanner,
  EmptyState,
  LoadingState,
  Modal,
  PageHeader,
} from '../components/ui.jsx';

export default function AnalyticsPage() {
  const { company } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState([]);
  const [selectedMetricId, setSelectedMetricId] = useState('');

  // New metric modal
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('hours');
  const [category, setCategory] = useState('Operations');
  const [department, setDepartment] = useState('Operations');
  const [baselineValue, setBaselineValue] = useState('');
  const [targetValue, setTargetValue] = useState('');
  const [direction, setDirection] = useState('lower_is_better');
  const [saving, setSaving] = useState(false);

  // Record measurement modal
  const [measureMetric, setMeasureMetric] = useState(null);
  const [measureValue, setMeasureValue] = useState('');
  const [measureNote, setMeasureNote] = useState('');
  const [recording, setRecording] = useState(false);

  const loadMetrics = async () => {
    setLoading(true);
    try {
      const res = await api.listMetrics();
      const list = res.metrics || [];
      setMetrics(list);
      if (list[0] && !selectedMetricId) {
        setSelectedMetricId(list[0]._id);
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
    loadMetrics();
    const handler = () => loadMetrics();
    window.addEventListener('improvex:data-reset', handler);
    return () => window.removeEventListener('improvex:data-reset', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?._id]);

  const handleCreateMetric = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.createMetric({
        name,
        unit,
        category,
        department,
        baselineValue: Number(baselineValue),
        targetValue: targetValue !== '' ? Number(targetValue) : null,
        direction,
      });
      setMetrics((prev) => [...prev, res.metric]);
      setSelectedMetricId(res.metric._id);
      setShowNew(false);
      setName('');
      setBaselineValue('');
      setTargetValue('');
      toast.success(`KPI "${res.metric.name}" created.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRecordMeasurement = async (e) => {
    e.preventDefault();
    if (!measureMetric) return;
    setRecording(true);
    try {
      const res = await api.recordMeasurement(measureMetric._id, {
        value: Number(measureValue),
        note: measureNote,
      });
      setMetrics((prev) => prev.map((m) => (m._id === measureMetric._id ? res.metric : m)));
      setMeasureMetric(null);
      setMeasureValue('');
      setMeasureNote('');
      toast.success('Measurement recorded.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRecording(false);
    }
  };

  const handleDeleteMetric = async (id) => {
    try {
      await api.deleteMetric(id);
      setMetrics((prev) => prev.filter((m) => m._id !== id));
      toast.info('KPI deleted.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!company) return <CompanyRequiredNotice pageName="Productivity Analytics" />;
  if (loading) return <LoadingState message="Loading productivity analytics..." />;

  const selectedMetric = metrics.find((m) => m._id === selectedMetricId) || metrics[0] || null;
  const trendData = (selectedMetric?.history || []).map((pt) => ({
    date: new Date(pt.date).toLocaleDateString(),
    value: pt.value,
    baseline: selectedMetric.baselineValue,
  }));

  const barComparisonData = metrics.map((m) => ({
    name: m.name.length > 20 ? `${m.name.slice(0, 20)}…` : m.name,
    Baseline: m.baselineValue,
    Current: m.currentValue,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Productivity Analytics"
        subtitle="Define baseline indicators, log measurements over time, and compare current performance."
        actions={
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Baseline Metric
          </button>
        }
      />

      <DisclaimerBanner
        title="Measurement Accuracy Note"
        text="Percentage changes compare observed current measurements against your defined baseline. Zero baselines display N/A instead of distorted percentages. Observed changes do not prove AI recommendations caused the shift without controlled validation."
      />

      {metrics.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No metrics defined yet"
          description="Add a baseline metric (such as Support Response Time, Customer Rating, or Task Completion Rate) to start tracking trends."
        />
      ) : (
        <>
          {/* Metric Cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {metrics.map((m) => {
              const improved = m.status === 'improved';
              const worsened = m.status === 'worsened';
              return (
                <Card
                  key={m._id}
                  className={`p-5 cursor-pointer transition ${
                    selectedMetric?._id === m._id
                      ? 'border-brand-500 ring-2 ring-brand-100'
                      : 'hover:border-slate-300'
                  }`}
                >
                  <div onClick={() => setSelectedMetricId(m._id)}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-500">{m.department}</span>
                      <Badge variant={improved ? 'green' : worsened ? 'red' : 'slate'}>
                        {m.percentDisplay}
                      </Badge>
                    </div>
                    <h3 className="font-semibold text-navy-900 mt-1 leading-snug">{m.name}</h3>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-navy-900">{m.currentValue}</span>
                      <span className="text-xs text-slate-500">{m.unit}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                      {improved ? (
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                      ) : worsened ? (
                        <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
                      ) : null}
                      <span>
                        Baseline: {m.baselineValue} {m.unit}
                        {m.targetValue !== null && m.targetValue !== undefined
                          ? ` · Target: ${m.targetValue}`
                          : ''}
                      </span>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setMeasureMetric(m);
                        setMeasureValue(String(m.currentValue));
                      }}
                      className="text-xs font-semibold text-brand-600 hover:underline"
                    >
                      + Log Reading
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMetric(m._id)}
                      className="text-slate-400 hover:text-rose-600"
                      title="Delete metric"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-semibold text-navy-900">
                    Trend: {selectedMetric?.name} ({selectedMetric?.unit})
                  </h2>
                  <p className="text-xs text-slate-500">Recorded measurements vs. baseline</p>
                </div>
                {selectedMetric && (
                  <Badge variant="blue">{selectedMetric.direction.replaceAll('_', ' ')}</Badge>
                )}
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#2563eb"
                      strokeWidth={2.5}
                      name="Recorded Value"
                    />
                    <Line
                      type="monotone"
                      dataKey="baseline"
                      stroke="#94a3b8"
                      strokeDasharray="5 5"
                      name="Baseline"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="font-semibold text-navy-900 mb-1">Baseline vs. Current Overview</h2>
              <p className="text-xs text-slate-500 mb-4">Side-by-side KPI comparison</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barComparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Baseline" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Current" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </>
      )}

      {/* New Metric Modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="Define Baseline Metric" maxWidth="max-w-lg">
        <form onSubmit={handleCreateMetric} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Metric Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Average Ticket Resolution Time"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="hours, %, stars..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Baseline Value</label>
              <input
                type="number"
                step="any"
                required
                value={baselineValue}
                onChange={(e) => setBaselineValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Value (optional)
              </label>
              <input
                type="number"
                step="any"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Improvement Direction</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="higher_is_better">Higher is better</option>
                <option value="lower_is_better">Lower is better</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold inline-flex items-center gap-1.5"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Metric
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Measurement Modal */}
      <Modal
        open={Boolean(measureMetric)}
        onClose={() => setMeasureMetric(null)}
        title={`Log Measurement: ${measureMetric?.name || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRecordMeasurement} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              New Value ({measureMetric?.unit})
            </label>
            <input
              type="number"
              step="any"
              required
              value={measureValue}
              onChange={(e) => setMeasureValue(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Note (optional)</label>
            <input
              type="text"
              value={measureNote}
              onChange={(e) => setMeasureNote(e.target.value)}
              placeholder="e.g., Week 3 measurement after SOP rollout"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMeasureMetric(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={recording}
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold inline-flex items-center gap-1.5"
            >
              {recording && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Reading
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
