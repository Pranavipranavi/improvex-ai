import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Cpu,
  Database,
  Loader2,
  RotateCcw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { api } from '../services/api.js';
import { Badge, Card, PageHeader } from '../components/ui.jsx';

export default function SettingsPage() {
  const { user, company, isDemo, systemStatus, updateProfile, refreshSession, enterDemoMode, logout } =
    useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);
  const [switchingDemo, setSwitchingDemo] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({ name });
      toast.success('Account display name updated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResetDemo = async () => {
    setResettingDemo(true);
    try {
      await api.resetDemo();
      await refreshSession();
      toast.success('Fictional demo data has been reset.');
      window.dispatchEvent(new CustomEvent('improvex:data-reset'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResettingDemo(false);
    }
  };

  const handleSwitchDemo = async () => {
    setSwitchingDemo(true);
    try {
      await enterDemoMode();
      toast.success('Switched to Demo Mode workspace.');
      navigate('/app/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSwitchingDemo(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspace Settings"
        subtitle="Manage your user profile, inspect database and AI engine status, and review privacy safeguards."
      />

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Account Settings */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-navy-900 font-semibold">
            <UserCheck className="w-5 h-5 text-brand-600" />
            <span>Account Profile</span>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Email</div>
                <div className="font-semibold text-navy-900 mt-0.5 truncate">{user?.email}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Access Role</div>
                <div className="font-semibold text-navy-900 mt-0.5 capitalize">{user?.role}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
              >
                {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/auth');
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Switch Account
              </button>
            </div>
          </form>
        </Card>

        {/* System Diagnostics */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-navy-900 font-semibold">
            <Database className="w-5 h-5 text-brand-600" />
            <span>Database & AI Engine Status</span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold text-navy-900">Persistence Engine</div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {systemStatus?.databaseReason || 'Checking backend status...'}
                </div>
              </div>
              <Badge variant={systemStatus?.databaseMode === 'mongodb' ? 'green' : 'amber'}>
                {systemStatus?.databaseMode === 'mongodb' ? 'MongoDB' : 'Local Demo Mode'}
              </Badge>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold text-navy-900 flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-brand-600" />
                  AI Provider Mode
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Provider credentials remain strictly server-side in `.env`.
                </div>
              </div>
              <Badge variant="blue">{systemStatus?.aiMode || 'mock (deterministic)'}</Badge>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-600">Active Company Workspace</span>
              <span className="text-xs font-semibold text-navy-900">
                {company ? company.name : 'Not configured yet'}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Demo & Privacy Controls */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <h3 className="font-semibold text-navy-900">Workspace & Demo Controls</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {isDemo
              ? 'You are currently exploring the fictional Northstar Parcel & Fulfillment Co. demo company. Reset sample records at any time or edit your company profile.'
              : 'You are signed in with a dedicated company account. You can update your company details or switch to the demo workspace.'}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/app/company-profile"
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-navy-900 hover:bg-slate-50"
            >
              Edit Company Profile
            </Link>
            {isDemo ? (
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={resettingDemo}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
              >
                <RotateCcw className={`w-4 h-4 ${resettingDemo ? 'animate-spin' : ''}`} />
                Reset Sample Data
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSwitchDemo}
                disabled={switchingDemo}
                className="px-4 py-2 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-sm font-semibold inline-flex items-center gap-2"
              >
                {switchingDemo && <Loader2 className="w-4 h-4 animate-spin" />}
                Open Fictional Demo Workspace
              </button>
            )}
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex items-center gap-2 text-navy-900 font-semibold">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <span>Security, Privacy & AI Governance</span>
          </div>
          <ul className="text-xs text-slate-600 space-y-2 list-disc list-inside leading-relaxed">
            <li>All company records and uploaded files are isolated by company ID.</li>
            <li>Uploaded PDFs, CSVs, and Excel sheets are never served as public static URLs.</li>
            <li>ImproveX AI evaluates business processes and customer experience — never individual employee rankings.</li>
            <li>Recommendations require explicit manager approval before creating implementation tasks.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
