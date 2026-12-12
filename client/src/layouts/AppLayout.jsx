import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BrainCircuit,
  Building2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Database,
  FileText,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  MessageSquareQuote,
  RotateCcw,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';
import { api } from '../services/api.js';
import { Badge, ErrorBoundary } from '../components/ui.jsx';

const NAV_ITEMS = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/company-profile', label: 'Company Profile', icon: Building2 },
  { to: '/app/data-center', label: 'Data Collection', icon: Database },
  { to: '/app/reviews', label: 'Customer Review Analysis', icon: MessageSquareQuote },
  { to: '/app/analysis', label: 'AI Business Analysis', icon: BrainCircuit },
  { to: '/app/recommendations', label: 'Recommendations', icon: Lightbulb },
  { to: '/app/tasks', label: 'Implementation Tracker', icon: CheckSquare },
  { to: '/app/analytics', label: 'Productivity Analytics', icon: BarChart3 },
  { to: '/app/reports', label: 'Reports', icon: FileText },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const { user, company, isDemo, systemStatus, logout, refreshSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
    toast.info('Signed out of ImproveX AI.');
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await api.resetDemo();
      await refreshSession();
      toast.success('Fictional demo data has been reset to its initial state.');
      window.dispatchEvent(new CustomEvent('improvex:data-reset'));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResetting(false);
    }
  };

  const renderNavLinks = (isMobile = false) => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => isMobile && setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-200 hover:bg-navy-800 hover:text-white'
              }`
            }
            title={collapsed && !isMobile ? item.label : undefined}
          >
            <Icon className="w-5 h-5 shrink-0" />
            {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col bg-navy-900 text-white transition-all duration-200 shrink-0 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-navy-800">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <div className="font-bold text-base leading-tight tracking-tight">ImproveX AI</div>
                <div className="text-[11px] text-brand-200">Discover. Improve. Grow.</div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-navy-800 hover:text-white"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {renderNavLinks(false)}

        <div className="p-3 border-t border-navy-800">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-navy-800 hover:text-white"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-navy-900 text-white flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-navy-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="font-bold text-base leading-tight">ImproveX AI</div>
                  <div className="text-[11px] text-brand-200">Discover. Improve. Grow.</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-navy-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks(true)}
            <div className="p-3 border-t border-navy-800">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-navy-800 hover:text-white"
              >
                <LogOut className="w-5 h-5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-navy-900 truncate">
                {company ? company.name : 'Complete Company Onboarding'}
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-2 truncate">
                <span>{company ? `${company.industry} · ${company.size}` : 'Step 1: Company Setup'}</span>
                {systemStatus?.databaseMode === 'local-demo' && (
                  <span className="hidden sm:inline text-amber-700">· Local Storage Mode</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isDemo && (
              <>
                <Badge variant="amber">Fictional Demo Mode</Badge>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  disabled={resetting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Reset Sample Data</span>
                </button>
              </>
            )}
            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-navy-900 text-white text-xs font-semibold flex items-center justify-center">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="text-xs leading-tight">
                <div className="font-medium text-navy-900">{user?.name}</div>
                <div className="text-slate-500 capitalize">{user?.role}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto print-full">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
