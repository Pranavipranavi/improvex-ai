import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Check, Loader2, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { api } from '../services/api.js';
import { Card, LoadingState, PageHeader } from '../components/ui.jsx';

const INDUSTRIES = [
  'SaaS & Technology',
  'Logistics & E-Commerce Fulfillment',
  'Retail & Direct-to-Consumer',
  'Healthcare Services',
  'Financial & Professional Services',
  'Hospitality & Travel',
  'Manufacturing & Supply Chain',
  'Education & Training',
];

const SIZES = ['1-10 employees', '11-50 employees', '50-150 employees', '151-500 employees', '500+ employees'];

const SUGGESTED_DEPARTMENTS = [
  'Operations',
  'Customer Support',
  'Product & Engineering',
  'Sales & Onboarding',
  'Finance & Billing',
  'Human Resources',
  'Marketing',
];

export default function OnboardingPage() {
  const { company, setCompanyContext } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [description, setDescription] = useState('');
  const [selectedDepartments, setSelectedDepartments] = useState(['Operations', 'Customer Support']);
  const [newDeptName, setNewDeptName] = useState('');
  const [departmentsList, setDepartmentsList] = useState([]);
  const [goals, setGoals] = useState([]);
  const [goalInput, setGoalInput] = useState('');
  const [challenges, setChallenges] = useState([]);
  const [challengeInput, setChallengeInput] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await api.getCompany();
        if (res.company) {
          setName(res.company.name || '');
          setIndustry(res.company.industry || INDUSTRIES[0]);
          setSize(res.company.size || SIZES[1]);
          setDescription(res.company.description || '');
          setGoals(res.company.goals || []);
          setChallenges(res.company.challenges || []);
          setDepartmentsList(res.departments || []);
          setSelectedDepartments((res.departments || []).map((d) => d.name));
        }
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleDept = (dept) => {
    setSelectedDepartments((prev) =>
      prev.includes(dept) ? prev.filter((d) => d !== dept) : [...prev, dept]
    );
  };

  const handleAddCustomDept = async () => {
    const trimmed = newDeptName.trim();
    if (!trimmed) return;
    if (!selectedDepartments.includes(trimmed)) {
      setSelectedDepartments((prev) => [...prev, trimmed]);
    }
    if (company) {
      try {
        const res = await api.createDepartment({ name: trimmed });
        setDepartmentsList((prev) => [...prev, res.department]);
        toast.success(`Department "${trimmed}" added.`);
      } catch (err) {
        toast.error(err.message);
      }
    }
    setNewDeptName('');
  };

  const handleDeleteSavedDept = async (id, deptName) => {
    try {
      await api.deleteDepartment(id);
      setDepartmentsList((prev) => prev.filter((d) => d._id !== id));
      setSelectedDepartments((prev) => prev.filter((n) => n !== deptName));
      toast.info(`Removed department "${deptName}".`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const addItem = (value, setter, list, setList) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (!list.includes(trimmed)) {
      setList([...list, trimmed]);
    }
    setter('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.saveCompany({
        name,
        industry,
        size,
        description,
        goals,
        challenges,
        departments: selectedDepartments,
      });
      setCompanyContext(res.company, res.token);
      setDepartmentsList(res.departments || []);
      toast.success('Company profile saved.');
      if (!company) {
        navigate('/app/data-center');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Loading company profile..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={company ? 'Company Profile & Departments' : 'Company Onboarding'}
        subtitle="Define your organization profile, active departments, operational goals, and known challenges."
      />

      <form onSubmit={handleSave} className="grid lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2 space-y-5">
          <div className="flex items-center gap-2 text-navy-900 font-semibold">
            <Building2 className="w-5 h-5 text-brand-600" />
            <span>Organization Details</span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Company Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Acme Logistics Inc."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Industry</label>
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Company Size</label>
              <select
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Business Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe your products/services, customers, and core workflow..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          {/* Goals */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Business Goals</label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addItem(goalInput, setGoalInput, goals, setGoals);
                  }
                }}
                placeholder="e.g., Reduce support first-response time under 4 hours"
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="button"
                onClick={() => addItem(goalInput, setGoalInput, goals, setGoals)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {goals.map((g) => (
                <span
                  key={g}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-700 text-xs font-medium border border-brand-200"
                >
                  {g}
                  <button
                    type="button"
                    onClick={() => setGoals(goals.filter((item) => item !== g))}
                    className="hover:text-navy-900"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Challenges */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Known Operational Challenges
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={challengeInput}
                onChange={(e) => setChallengeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addItem(challengeInput, setChallengeInput, challenges, setChallenges);
                  }
                }}
                placeholder="e.g., Manual handoffs between Sales and Delivery"
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="button"
                onClick={() => addItem(challengeInput, setChallengeInput, challenges, setChallenges)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {challenges.map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-medium border border-amber-200"
                >
                  {c}
                  <button
                    type="button"
                    onClick={() => setChallenges(challenges.filter((item) => item !== c))}
                    className="hover:text-amber-950"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {company ? 'Save Company Changes' : 'Save & Continue to Data Collection'}
            </button>
          </div>
        </Card>

        {/* Departments Card */}
        <Card className="p-6 space-y-4 h-fit">
          <h3 className="font-semibold text-navy-900">Departments</h3>
          <p className="text-xs text-slate-500">
            Select the departments active in your organization to organize findings and tasks.
          </p>

          <div className="flex flex-wrap gap-2">
            {Array.from(new Set([...SUGGESTED_DEPARTMENTS, ...selectedDepartments])).map((dept) => {
              const active = selectedDepartments.includes(dept);
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => toggleDept(dept)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                    active
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                  {dept}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Add Custom Department
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="e.g., Quality Assurance"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <button
                type="button"
                onClick={handleAddCustomDept}
                className="px-3 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          {departmentsList.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Saved Departments</div>
              {departmentsList.map((d) => (
                <div
                  key={d._id}
                  className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-lg"
                >
                  <span className="font-medium text-slate-800">{d.name}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedDept(d._id, d.name)}
                    className="text-slate-400 hover:text-rose-600"
                    title="Delete department"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </form>
    </div>
  );
}
