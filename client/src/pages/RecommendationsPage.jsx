import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  Edit3,
  Lightbulb,
  Loader2,
  PlusSquare,
  X,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import {
  Badge,
  Card,
  CompanyRequiredNotice,
  EmptyState,
  LoadingState,
  Modal,
  PageHeader,
  severityVariant,
  statusVariant,
} from '../components/ui.jsx';

export default function RecommendationsPage() {
  const { user, company } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [recommendations, setRecommendations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState('');

  // Edit recommendation modal
  const [editingRec, setEditingRec] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSolution, setEditSolution] = useState('');
  const [editSteps, setEditSteps] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Convert to task modal
  const [taskRec, setTaskRec] = useState(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskOwner, setTaskOwner] = useState('');
  const [taskDeadline, setTaskDeadline] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);

  const canManage = user?.role === 'owner' || user?.role === 'manager';

  const loadRecs = async () => {
    setLoading(true);
    try {
      const res = await api.listRecommendations();
      setRecommendations(res.recommendations || []);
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
    loadRecs();
    const handler = () => loadRecs();
    window.addEventListener('improvex:data-reset', handler);
    return () => window.removeEventListener('improvex:data-reset', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?._id]);

  const handleStatusChange = async (id, status) => {
    setBusyId(id);
    try {
      const res = await api.reviewRecommendation(id, { status });
      setRecommendations((prev) => prev.map((r) => (r._id === id ? res.recommendation : r)));
      toast.success(`Recommendation marked as ${status}.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId('');
    }
  };

  const openEdit = (rec) => {
    setEditingRec(rec);
    setEditTitle(rec.title);
    setEditSolution(rec.recommendedSolution);
    setEditSteps((rec.implementationSteps || []).join('\n'));
    setEditNotes(rec.managerNotes || '');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingRec) return;
    setBusyId(editingRec._id);
    try {
      const res = await api.reviewRecommendation(editingRec._id, {
        status: 'edited',
        title: editTitle,
        recommendedSolution: editSolution,
        implementationSteps: editSteps
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        managerNotes: editNotes,
      });
      setRecommendations((prev) =>
        prev.map((r) => (r._id === editingRec._id ? res.recommendation : r))
      );
      setEditingRec(null);
      toast.success('Recommendation updated and approved with edits.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId('');
    }
  };

  const openTaskCreator = (rec) => {
    setTaskRec(rec);
    setTaskTitle(rec.title);
    setTaskOwner(user?.name || '');
    const defaultDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    setTaskDeadline(defaultDate);
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!taskRec) return;
    setCreatingTask(true);
    try {
      await api.createTask({
        recommendationId: taskRec._id,
        findingId: taskRec.findingId,
        title: taskTitle,
        description: taskRec.recommendedSolution,
        department: taskRec.department,
        ownerName: taskOwner,
        deadline: taskDeadline,
        priority: taskRec.priority,
      });
      toast.success('Implementation task created.');
      setTaskRec(null);
      navigate('/app/tasks');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreatingTask(false);
    }
  };

  if (!company) return <CompanyRequiredNotice pageName="Recommendations" />;
  if (loading) return <LoadingState message="Loading AI Solution Engine..." />;

  const filtered =
    statusFilter === 'all'
      ? recommendations
      : recommendations.filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Solution Engine"
        subtitle="Managers review, edit, approve, or reject AI-proposed solutions before creating tasks."
        actions={
          <div className="flex flex-wrap gap-1.5">
            {['all', 'pending', 'approved', 'edited', 'rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize border ${
                  statusFilter === st
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="No recommendations in this view"
          description="Run an AI Business Analysis to generate practical recommendations tied to your findings."
          action={
            <Link
              to="/app/analysis"
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold"
            >
              Go to AI Analysis
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((rec) => {
            const approvedForTask = rec.status === 'approved' || rec.status === 'edited';
            return (
              <Card key={rec._id} className="p-6 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <Badge variant={statusVariant(rec.status)} className="capitalize">
                        {rec.status}
                      </Badge>
                      <Badge variant="navy">{rec.department}</Badge>
                      <Badge variant={severityVariant(rec.priority)}>Priority: {rec.priority}</Badge>
                      <Badge variant="slate">Effort: {rec.effort}</Badge>
                    </div>
                    <h3 className="text-lg font-bold text-navy-900">{rec.title}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canManage && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === rec._id}
                          onClick={() => handleStatusChange(rec._id, 'approved')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === rec._id}
                          onClick={() => openEdit(rec)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busyId === rec._id}
                          onClick={() => handleStatusChange(rec._id, 'rejected')}
                          className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </>
                    )}
                    {approvedForTask && (
                      <button
                        type="button"
                        onClick={() => openTaskCreator(rec)}
                        className="px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <PlusSquare className="w-3.5 h-3.5" />
                        Create Task
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4 text-sm">
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80">
                    <div className="text-xs font-semibold text-slate-500 uppercase mb-1">
                      Recommended Solution
                    </div>
                    <p className="text-slate-800 leading-relaxed">{rec.recommendedSolution}</p>
                    <div className="text-xs font-semibold text-slate-500 uppercase mt-3 mb-1">
                      Why It May Help
                    </div>
                    <p className="text-slate-700 leading-relaxed">{rec.whyItMayHelp}</p>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80">
                    <div className="text-xs font-semibold text-slate-500 uppercase mb-2">
                      Implementation Steps
                    </div>
                    <ol className="list-decimal list-inside space-y-1.5 text-slate-800">
                      {(rec.implementationSteps || []).map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <span className="font-semibold text-slate-700">Dependencies & Risks: </span>
                    <span className="text-slate-600">{rec.dependenciesAndRisks}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700">Suggested Metric: </span>
                    <span className="text-brand-700 font-medium">{rec.suggestedMetric}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700">Suggested Review Date: </span>
                    <span className="text-slate-600">
                      {new Date(rec.suggestedReviewDate).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {rec.managerNotes && (
                  <div className="text-xs bg-brand-50 text-navy-900 px-3.5 py-2 rounded-lg border border-brand-200">
                    <strong>Manager Notes:</strong> {rec.managerNotes}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      <Modal
        open={Boolean(editingRec)}
        onClose={() => setEditingRec(null)}
        title="Edit & Approve Recommendation"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Recommended Solution
            </label>
            <textarea
              rows={3}
              required
              value={editSolution}
              onChange={(e) => setEditSolution(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Implementation Steps (one per line)
            </label>
            <textarea
              rows={4}
              value={editSteps}
              onChange={(e) => setEditSteps(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Manager Notes</label>
            <input
              type="text"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Scope adjustments or owner guidance..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingRec(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyId === editingRec?._id}
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold inline-flex items-center gap-1.5"
            >
              {busyId === editingRec?._id && <Loader2 className="w-4 h-4 animate-spin" />}
              Save & Approve
            </button>
          </div>
        </form>
      </Modal>

      {/* Convert to Task Modal */}
      <Modal
        open={Boolean(taskRec)}
        onClose={() => setTaskRec(null)}
        title="Create Implementation Task"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Task Title</label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Owner Name</label>
              <input
                type="text"
                required
                value={taskOwner}
                onChange={(e) => setTaskOwner(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Deadline</label>
              <input
                type="date"
                required
                value={taskDeadline}
                onChange={(e) => setTaskDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTaskRec(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingTask}
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold inline-flex items-center gap-1.5"
            >
              {creatingTask && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
