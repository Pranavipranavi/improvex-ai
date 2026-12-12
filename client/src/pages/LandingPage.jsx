import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  Lightbulb,
  MessageSquareQuote,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useToast } from '../contexts/ToastContext.jsx';

export default function LandingPage() {
  const [enteringDemo, setEnteringDemo] = useState(false);
  const { enterDemoMode, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleDemo = async () => {
    setEnteringDemo(true);
    try {
      await enterDemoMode();
      toast.success('Entered ImproveX AI Demo Mode with fictional sample data.');
      navigate('/app/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEnteringDemo(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-xs sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-navy-900 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-brand-200" />
            </div>
            <div>
              <span className="font-bold text-lg text-navy-900 tracking-tight">ImproveX AI</span>
              <span className="hidden sm:inline text-xs text-slate-500 ml-2">Discover. Improve. Grow.</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/app/dashboard"
                className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
              >
                Open Workspace
              </Link>
            ) : (
              <>
                <Link
                  to="/auth"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-navy-900 hover:bg-slate-100"
                >
                  Sign In
                </Link>
                <button
                  type="button"
                  onClick={handleDemo}
                  disabled={enteringDemo}
                  className="px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-60"
                >
                  {enteringDemo ? 'Loading Demo...' : 'Try Live Demo'}
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-navy-900 via-navy-900 to-navy-800 text-white py-20 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-navy-800 border border-navy-700 text-brand-200 text-xs font-medium mb-6">
            <ShieldCheck className="w-4 h-4" />
            Evidence-Grounded Operational Intelligence · Human-Approved Actions
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
            Turn scattered company data into clear operational improvements.
          </h1>
          <p className="text-lg sm:text-xl text-slate-300 mt-6 max-w-3xl mx-auto leading-relaxed">
            <strong className="text-white">ImproveX AI</strong> helps startups, SMBs, and growing teams
            uncover workflow bottlenecks and customer experience gaps across documents, team
            questionnaires, and customer reviews — with zero black-box claims.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              type="button"
              onClick={handleDemo}
              disabled={enteringDemo}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold shadow-lg transition"
            >
              {enteringDemo ? 'Launching Demo...' : 'Explore Demo Mode (No Sign-Up)'}
              <ArrowRight className="w-4 h-4" />
            </button>
            <Link
              to="/auth?mode=register"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold transition"
            >
              Create Company Account
            </Link>
          </div>
          <p className="text-xs text-slate-400 mt-4">
            Demo mode loads a clearly labelled fictional fulfillment company with sample documents, reviews, and KPIs.
          </p>
        </div>
      </section>

      {/* Problem & Solution */}
      <section className="py-16 px-4 sm:px-6 max-w-7xl mx-auto w-full">
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-600">
              The Business Problem
            </h2>
            <h3 className="text-3xl font-bold text-navy-900 mt-2">
              Signals sit in silos while customers feel the friction.
            </h3>
            <p className="text-slate-600 mt-4 leading-relaxed">
              Operational reports live in spreadsheets, process gaps sit in manager notes, and
              service complaints pile up in customer reviews. Teams guess what to fix first instead of
              linking cross-source evidence to accountable implementation tasks.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {[
                'Separates quoted source evidence from AI interpretation and confidence levels.',
                'Requires manager approval before recommendations become operational tasks.',
                'Focuses strictly on business processes and customer experience — never employee ranking.',
                'Tracks baseline vs. current KPIs safely without claiming false causality.',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {[
              {
                icon: FileSpreadsheet,
                title: 'Document & Report Extraction',
                desc: 'Safely upload PDFs, CSVs, and Excel sheets with structured parsing and private storage.',
              },
              {
                icon: MessageSquareQuote,
                title: 'Review Intelligence',
                desc: 'Classify sentiment, cluster recurring complaints, and preview CSV/Excel imports before saving.',
              },
              {
                icon: BrainCircuit,
                title: 'Evidence-Backed Analysis',
                desc: 'Combine docs, questionnaires, and reviews with explicit confidence scores and data gaps.',
              },
              {
                icon: Lightbulb,
                title: 'Approval & Task Execution',
                desc: 'Managers approve or edit AI solutions, then assign owners, deadlines, and KPI baselines.',
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="p-5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:shadow-md transition"
                >
                  <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center mb-3">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h4 className="font-semibold text-navy-900">{f.title}</h4>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Workflow Explanation */}
      <section className="bg-slate-50 border-y border-slate-200 py-16 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-navy-900">How ImproveX AI Works</h2>
            <p className="text-slate-600 mt-2">
              A transparent four-stage workflow from raw operational evidence to measurable progress.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                icon: ClipboardList,
                title: 'Collect Evidence',
                desc: 'Onboard departments, upload reports, finish the 5-area assessment, and import reviews.',
              },
              {
                step: '02',
                icon: BrainCircuit,
                title: 'Discover Bottlenecks',
                desc: 'Run AI analysis to surface operational gaps with verbatim quotes and limitations.',
              },
              {
                step: '03',
                icon: Lightbulb,
                title: 'Approve & Assign',
                desc: 'Review recommended solutions, edit steps if needed, and convert approvals into tasks.',
              },
              {
                step: '04',
                icon: BarChart3,
                title: 'Measure Growth',
                desc: 'Track task execution on table/Kanban boards and compare current KPIs to baselines.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-bold text-brand-600 bg-brand-50 px-2.5 py-1 rounded-full">
                      STEP {item.step}
                    </span>
                    <Icon className="w-5 h-5 text-navy-700" />
                  </div>
                  <h3 className="font-semibold text-navy-900 text-lg">{item.title}</h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy-950 text-slate-400 py-10 px-4 sm:px-6 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Sparkles className="w-4 h-4 text-brand-400" />
            <span>ImproveX AI</span>
            <span className="text-slate-500 font-normal">· Discover. Improve. Grow.</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/auth" className="hover:text-white">
              Sign In
            </Link>
            <Link to="/auth?mode=register" className="hover:text-white">
              Register
            </Link>
            <button type="button" onClick={handleDemo} className="hover:text-white">
              Demo Mode
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
