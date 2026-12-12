import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Columns3,
  Loader2,
  MessageSquare,
  Plus,
  Table2,
  Trash2,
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

const STATUS_COLUMNS = [
  { id: 'not_started', label: 'Not Started' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'blocked', label: 'Blocked' },
  { id: 'completed', label: 'Completed' },
];

export default function TasksPage() {
  const { user, company } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [viewMode, setViewMode] = useState('kanban');

  const [filterDept, setFilterDept] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Create task modal
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDept, setNewDept] = useState('Operations');
  const [newOwner, setNewOwner] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newPriority, setNewPriority] = useState('medium');
  const [savingTask, setSavingTask] = useState(false);

  // Progress note modal
  const [noteTask, setNoteTask] = useState(null);
  const [noteText, setNoteText] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [taskRes, deptRes] = await Promise.all([api.listTasks(), api.getDepartments()]);
      setTasks(taskRes.tasks || []);
      const deptNames = (deptRes.departments || []).map((d) => d.name);
      setDepartments(deptNames);
      if (deptNames[0]) setNewDept(deptNames[0]);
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
    loadData();
    const handler = () => loadData();
    window.addEventListener('improvex:data-reset', handler);
    return () => window.removeEventListener('improvex:data-reset', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?._id]);

  const handleStatusChange = async (taskId, status) => {
    try {
      const res = await api.updateTask(taskId, { status });
      setTasks((prev) => prev.map((t) => (t._id === taskId ? res.task : t)));
      toast.success(`Task moved to ${status.replace('_', ' ')}.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setSavingTask(true);
    try {
      const res = await api.createTask({
        title: newTitle,
        description: newDesc,
        department: newDept,
        ownerName: newOwner || user?.name || 'Operations Lead',
        deadline: newDeadline,
        priority: newPriority,
      });
      setTasks((prev) => [...prev, res.task]);
      setShowCreate(false);
      setNewTitle('');
      setNewDesc('');
      toast.success('Task added to tracker.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingTask(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteTask || !noteText.trim()) return;
    try {
      const res = await api.updateTask(noteTask._id, { note: noteText.trim() });
      setTasks((prev) => prev.map((t) => (t._id === noteTask._id ? res.task : t)));
      setNoteTask(res.task);
      setNoteText('');
      toast.success('Progress note added.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteTask = async (id) => {
    try {
      await api.deleteTask(id);
      setTasks((prev) => prev.filter((t) => t._id !== id));
      toast.info('Task deleted.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!company) return <CompanyRequiredNotice pageName="Implementation Tracker" />;
  if (loading) return <LoadingState message="Loading implementation tracker..." />;

  const filteredTasks = tasks.filter((t) => {
    if (filterDept !== 'all' && t.department !== filterDept) return false;
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
    if (filterStatus !== 'all' && t.status !== filterStatus) return false;
    return true;
  });

  const deptChoices = Array.from(new Set([...departments, ...tasks.map((t) => t.department)]));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Implementation Tracker"
        subtitle="Assign owners, track deadlines, add progress notes, and monitor overdue work."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                  viewMode === 'kanban' ? 'bg-navy-900 text-white' : 'text-slate-600'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                Kanban
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                  viewMode === 'table' ? 'bg-navy-900 text-white' : 'text-slate-600'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                Table
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setNewOwner(user?.name || '');
                setNewDeadline(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
                setShowCreate(true);
              }}
              className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              New Task
            </button>
          </div>
        }
      />

      {/* Filters */}
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <select
          value={filterDept}
          onChange={(e) => setFilterDept(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
        >
          <option value="all">All Departments</option>
          {deptChoices.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
        >
          <option value="all">All Priorities</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
        >
          <option value="all">All Statuses</option>
          {STATUS_COLUMNS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        <span className="text-xs text-slate-500 ml-auto">
          Showing {filteredTasks.length} of {tasks.length} task(s)
        </span>
      </Card>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks match these filters"
          description="Create a task directly or approve a recommendation in the Solution Engine to convert it into actionable work."
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            return (
              <div key={col.id} className="bg-slate-100/80 rounded-2xl p-3.5 border border-slate-200">
                <div className="flex items-center justify-between mb-3 px-1">
                  <span className="text-sm font-bold text-navy-900">{col.label}</span>
                  <Badge variant="slate">{colTasks.length}</Badge>
                </div>
                <div className="space-y-3">
                  {colTasks.map((task) => (
                    <Card
                      key={task._id}
                      className={`p-4 space-y-2.5 ${
                        task.isOverdue ? 'border-rose-300 ring-1 ring-rose-200' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <Badge variant={severityVariant(task.priority)}>{task.priority}</Badge>
                        {task.isOverdue && (
                          <Badge variant="red" className="gap-1">
                            <AlertTriangle className="w-3 h-3" /> Overdue
                          </Badge>
                        )}
                      </div>
                      <h4 className="font-semibold text-sm text-navy-900 leading-snug">
                        {task.title}
                      </h4>
                      <div className="text-xs text-slate-500 space-y-0.5">
                        <div>Dept: {task.department}</div>
                        <div>Owner: {task.ownerName}</div>
                        <div className={task.isOverdue ? 'text-rose-600 font-semibold' : ''}>
                          Due: {new Date(task.deadline).toLocaleDateString()}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <select
                          value={task.status}
                          onChange={(e) => handleStatusChange(task._id, e.target.value)}
                          className="text-xs px-2 py-1 rounded-lg border border-slate-300 bg-white"
                        >
                          {STATUS_COLUMNS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setNoteTask(task)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 inline-flex items-center gap-1 text-xs"
                            title="Progress notes"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>{task.progressNotes?.length || 0}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task._id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                            title="Delete task"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 px-4">Task</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Owner</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Deadline</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTasks.map((task) => (
                <tr key={task._id} className={task.isOverdue ? 'bg-rose-50/40' : ''}>
                  <td className="py-3 px-4 font-medium text-navy-900">
                    {task.title}
                    {task.isOverdue && (
                      <Badge variant="red" className="ml-2">
                        Overdue
                      </Badge>
                    )}
                  </td>
                  <td className="py-3 px-3 text-slate-600">{task.department}</td>
                  <td className="py-3 px-3 text-slate-600">{task.ownerName}</td>
                  <td className="py-3 px-3">
                    <Badge variant={severityVariant(task.priority)}>{task.priority}</Badge>
                  </td>
                  <td className="py-3 px-3 text-xs">
                    <span className={task.isOverdue ? 'text-rose-600 font-semibold' : 'text-slate-600'}>
                      {new Date(task.deadline).toLocaleDateString()}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <Badge variant={statusVariant(task.status)}>
                      {task.status.replace('_', ' ')}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <select
                        value={task.status}
                        onChange={(e) => handleStatusChange(task._id, e.target.value)}
                        className="text-xs px-2 py-1 rounded-lg border border-slate-300 bg-white"
                      >
                        {STATUS_COLUMNS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setNoteTask(task)}
                        className="px-2 py-1 rounded-lg border border-slate-200 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        Notes ({task.progressNotes?.length || 0})
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Create Task Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Create Implementation Task"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Task Title</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Standardize customer refund response macro"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
              <input
                type="text"
                required
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Owner</label>
              <input
                type="text"
                required
                value={newOwner}
                onChange={(e) => setNewOwner(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Deadline</label>
              <input
                type="date"
                required
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingTask}
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold inline-flex items-center gap-1.5"
            >
              {savingTask && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Task
            </button>
          </div>
        </form>
      </Modal>

      {/* Progress Notes Modal */}
      <Modal
        open={Boolean(noteTask)}
        onClose={() => setNoteTask(null)}
        title={`Progress Notes: ${noteTask?.title || ''}`}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {(noteTask?.progressNotes || []).length === 0 ? (
              <p className="text-xs text-slate-500">No progress notes added yet.</p>
            ) : (
              noteTask.progressNotes.map((n, i) => (
                <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <p className="text-slate-800">{n.text}</p>
                  <div className="text-slate-400 mt-1">
                    {n.author} · {new Date(n.createdAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleAddNote} className="flex gap-2">
            <input
              type="text"
              required
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Add an implementation update..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
            >
              Add Note
            </button>
          </form>
        </div>
      </Modal>
    </div>
  );
}
