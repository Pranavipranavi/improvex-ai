import { Component } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Building2, Info, Loader2, X } from 'lucide-react';

export function Card({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-slate-600 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const BADGE_VARIANTS = {
  navy: 'bg-navy-900 text-white',
  blue: 'bg-brand-50 text-brand-700 border border-brand-200',
  green: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border border-amber-200',
  red: 'bg-rose-50 text-rose-700 border border-rose-200',
  slate: 'bg-slate-100 text-slate-700 border border-slate-200',
};

export function Badge({ children, variant = 'slate', className = '' }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.slate
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function severityVariant(level) {
  if (level === 'high') return 'red';
  if (level === 'medium') return 'amber';
  return 'blue';
}

export function statusVariant(status) {
  if (status === 'approved' || status === 'completed') return 'green';
  if (status === 'rejected' || status === 'blocked') return 'red';
  if (status === 'edited' || status === 'in_progress') return 'blue';
  return 'amber';
}

export function LoadingState({ message = 'Loading workspace data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500">
      <Loader2 className="w-8 h-8 animate-spin text-brand-600 mb-3" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <Card className="p-10 text-center">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto mb-4">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-navy-900">{title}</h3>
      <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </Card>
  );
}

export function DisclaimerBanner({ title = 'AI Interpretation Notice', text, variant = 'info' }) {
  const isWarn = variant === 'warning';
  return (
    <div
      className={`rounded-xl border px-4 py-3 flex items-start gap-3 text-sm ${
        isWarn
          ? 'bg-amber-50 border-amber-200 text-amber-900'
          : 'bg-brand-50/70 border-brand-200 text-navy-900'
      }`}
    >
      {isWarn ? (
        <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />
      ) : (
        <Info className="w-4 h-4 mt-0.5 text-brand-600 shrink-0" />
      )}
      <div>
        <span className="font-semibold">{title}: </span>
        <span className="text-slate-700">{text}</span>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-2xl' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 backdrop-blur-xs p-4">
      <div className={`bg-white rounded-2xl shadow-xl border border-slate-200 w-full ${maxWidth} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-semibold text-navy-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function CompanyRequiredNotice({ pageName = 'this workspace view' }) {
  return (
    <EmptyState
      icon={Building2}
      title="Company Profile Required"
      description={`Create your company profile first to store and view records in ${pageName}.`}
      action={
        <Link
          to="/app/company-profile"
          className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
        >
          Set Up Company Profile
        </Link>
      }
    />
  );
}

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <Card className="p-8 text-center max-w-lg mx-auto my-8 border-rose-200">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-navy-900">Something went wrong on this page</h2>
          <p className="text-sm text-slate-600 mt-1.5">{this.state.errorMessage}</p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="px-4 py-2 rounded-xl bg-navy-900 text-white text-sm font-semibold"
            >
              Retry Page
            </button>
            <Link
              to="/app/dashboard"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
            >
              Back to Dashboard
            </Link>
          </div>
        </Card>
      );
    }
    return this.props.children;
  }
}
