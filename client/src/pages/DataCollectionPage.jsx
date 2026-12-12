import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  MessageSquarePlus,
  Trash2,
  Upload,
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
} from '../components/ui.jsx';

export default function DataCollectionPage() {
  const { company } = useAuth();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('documents');
  const [loading, setLoading] = useState(true);

  // Documents state
  const [documents, setDocuments] = useState([]);
  const [docCategory, setDocCategory] = useState('Operational Report');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);

  // Questionnaires state
  const [questionnaire, setQuestionnaire] = useState(null);
  const [responses, setResponses] = useState([]);
  const [answersMap, setAnswersMap] = useState({});
  const [openTextAnswer, setOpenTextAnswer] = useState('');
  const [respondentRole, setRespondentRole] = useState('Operations Manager');
  const [submittingQ, setSubmittingQ] = useState(false);

  // Reviews state
  const [reviews, setReviews] = useState([]);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(3);
  const [reviewSource, setReviewSource] = useState('Manual Entry');
  const [addingReview, setAddingReview] = useState(false);

  // Review CSV/Excel preview import state
  const [importPreview, setImportPreview] = useState(null);
  const [previewingFile, setPreviewingFile] = useState(false);
  const [confirmingImport, setConfirmingImport] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [docRes, qRes, qrRes, revRes] = await Promise.all([
        api.listDocuments(),
        api.getQuestionnaires(),
        api.listQuestionnaireResponses(),
        api.listReviews(),
      ]);
      setDocuments(docRes.documents || []);
      const tpl = qRes.questionnaires?.[0] || null;
      setQuestionnaire(tpl);
      setResponses(qrRes.responses || []);
      setReviews(revRes.reviews || []);

      if (tpl) {
        const initScores = {};
        for (const q of tpl.questions) {
          if (q.type === 'scale') initScores[q.id] = 3;
        }
        setAnswersMap(initScores);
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
    loadAll();
    const handler = () => loadAll();
    window.addEventListener('improvex:data-reset', handler);
    return () => window.removeEventListener('improvex:data-reset', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?._id]);

  // Document handlers
  const handleDocumentUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', docCategory);
      const res = await api.uploadDocument(fd);
      setDocuments((prev) => [res.document, ...prev]);
      toast.success(`Uploaded and extracted "${res.document.originalName}".`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleDeleteDocument = async (id, name) => {
    try {
      await api.deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d._id !== id));
      toast.info(`Deleted "${name}".`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Questionnaire handler
  const handleSubmitQuestionnaire = async (e) => {
    e.preventDefault();
    if (!questionnaire) return;
    setSubmittingQ(true);
    try {
      const formattedAnswers = questionnaire.questions.map((q) => ({
        questionId: q.id,
        section: q.section,
        prompt: q.prompt,
        score: q.type === 'scale' ? Number(answersMap[q.id] || 3) : null,
        textAnswer: q.type === 'text' ? openTextAnswer : '',
      }));

      const res = await api.submitQuestionnaireResponse({
        questionnaireId: questionnaire._id,
        respondentRole,
        answers: formattedAnswers,
      });
      setResponses((prev) => [res.response, ...prev]);
      setOpenTextAnswer('');
      toast.success(`Assessment saved (Overall score: ${res.response.overallScore}/5).`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingQ(false);
    }
  };

  // Single review handler
  const handleAddReview = async (e) => {
    e.preventDefault();
    setAddingReview(true);
    try {
      const res = await api.createReview({
        text: reviewText,
        rating: Number(reviewRating),
        source: reviewSource,
      });
      setReviews((prev) => [res.review, ...prev]);
      setReviewText('');
      toast.success(`Saved review (${res.review.sentiment} sentiment detected).`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAddingReview(false);
    }
  };

  // Bulk review CSV/Excel preview
  const handlePreviewImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewingFile(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const preview = await api.previewReviewImport(fd);
      setImportPreview(preview);
      toast.info(`Preview ready: ${preview.validCount} valid row(s), ${preview.invalidCount} invalid.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPreviewingFile(false);
      e.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview?.validRows?.length) return;
    setConfirmingImport(true);
    try {
      const res = await api.importReviewsJson(importPreview.validRows);
      setReviews((prev) => [...res.reviews, ...prev]);
      toast.success(`Imported ${res.importedCount} customer review(s).`);
      setImportPreview(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setConfirmingImport(false);
    }
  };

  const handleDeleteReview = async (id) => {
    try {
      await api.deleteReview(id);
      setReviews((prev) => prev.filter((r) => r._id !== id));
      toast.info('Review deleted.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!company) return <CompanyRequiredNotice pageName="Data Collection" />;
  if (loading) return <LoadingState message="Loading Data Collection Center..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Collection Center"
        subtitle="Upload operational documents, complete structured team assessments, and import customer reviews."
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'documents', label: `A. Documents (${documents.length})`, icon: FileText },
          { id: 'questionnaires', label: `B. Questionnaires (${responses.length})`, icon: ClipboardList },
          { id: 'reviews', label: `C. Customer Reviews (${reviews.length})`, icon: MessageSquarePlus },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
                active
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SECTION A: DOCUMENTS */}
      {activeTab === 'documents' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="p-6 space-y-4 h-fit">
            <h2 className="font-semibold text-navy-900">Upload Operational Document</h2>
            <p className="text-xs text-slate-500">
              Accepted formats: PDF, CSV, Excel (.xlsx, .xls). Maximum 10 MB. Uploaded files are stored
              privately for your company only.
            </p>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Document Category</label>
              <select
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="Operational Report">Operational Report</option>
                <option value="Process Audit">Process Audit / SOP</option>
                <option value="Support Metrics">Support Metrics Export</option>
                <option value="Project Retrospective">Project Retrospective</option>
              </select>
            </div>

            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-brand-500 rounded-2xl p-6 cursor-pointer bg-slate-50/60 hover:bg-brand-50/40 transition">
              {uploadingDoc ? (
                <Loader2 className="w-8 h-8 animate-spin text-brand-600 mb-2" />
              ) : (
                <Upload className="w-8 h-8 text-brand-600 mb-2" />
              )}
              <span className="text-sm font-semibold text-navy-900">
                {uploadingDoc ? 'Extracting & saving...' : 'Choose PDF, CSV, or XLSX'}
              </span>
              <span className="text-xs text-slate-500 mt-1">Click to browse local file</span>
              <input
                type="file"
                accept=".pdf,.csv,.xlsx,.xls"
                onChange={handleDocumentUpload}
                disabled={uploadingDoc}
                className="hidden"
              />
            </label>
          </Card>

          <div className="lg:col-span-2 space-y-3">
            {documents.length === 0 ? (
              <EmptyState
                icon={FileSpreadsheet}
                title="No documents uploaded yet"
                description="Upload an operational report, CSV export, or process document to extract text evidence for AI analysis."
              />
            ) : (
              documents.map((doc) => (
                <Card key={doc._id} className="p-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-navy-900 truncate">{doc.originalName}</span>
                        <Badge variant="blue">{doc.fileType.toUpperCase()}</Badge>
                        {doc.isSample && <Badge variant="amber">Sample Data</Badge>}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {doc.category} · {(doc.sizeBytes / 1024).toFixed(1)} KB · {doc.rowCount} row(s)/page(s)
                      </div>
                      <p className="text-sm text-slate-700 mt-2.5 leading-relaxed">
                        {doc.extractedSummary}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Text
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDocument(doc._id, doc.originalName)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete document"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* SECTION B: QUESTIONNAIRES */}
      {activeTab === 'questionnaires' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="p-6 lg:col-span-2">
            {questionnaire ? (
              <form onSubmit={handleSubmitQuestionnaire} className="space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-navy-900">{questionnaire.title}</h2>
                  <p className="text-xs text-slate-500 mt-1">{questionnaire.description}</p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Respondent Role / Team Perspective
                  </label>
                  <input
                    type="text"
                    value={respondentRole}
                    onChange={(e) => setRespondentRole(e.target.value)}
                    className="w-full sm:w-80 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div className="space-y-4">
                  {questionnaire.questions.map((q) => (
                    <div key={q.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="text-xs font-bold uppercase tracking-wider text-brand-600 mb-1">
                        {q.section}
                      </div>
                      <p className="text-sm font-medium text-navy-900 mb-3">{q.prompt}</p>
                      {q.type === 'scale' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {[1, 2, 3, 4, 5].map((score) => (
                            <button
                              key={score}
                              type="button"
                              onClick={() => setAnswersMap((prev) => ({ ...prev, [q.id]: score }))}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                                answersMap[q.id] === score
                                  ? 'bg-navy-900 text-white border-navy-900'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                              }`}
                            >
                              {score}{' '}
                              {score === 1
                                ? '(Major Gap)'
                                : score === 3
                                ? '(Mixed)'
                                : score === 5
                                ? '(Strong)'
                                : ''}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <textarea
                          rows={3}
                          value={openTextAnswer}
                          onChange={(e) => setOpenTextAnswer(e.target.value)}
                          placeholder="Describe recurring delays, manual steps, or customer friction..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                        />
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={submittingQ}
                  className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {submittingQ && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Questionnaire Response
                </button>
              </form>
            ) : (
              <p className="text-sm text-slate-500">Questionnaire template unavailable.</p>
            )}
          </Card>

          <Card className="p-6 h-fit space-y-4">
            <h3 className="font-semibold text-navy-900">Saved Assessments</h3>
            {responses.length === 0 ? (
              <p className="text-sm text-slate-500">No questionnaire responses saved yet.</p>
            ) : (
              <div className="space-y-3">
                {responses.map((r) => (
                  <div key={r._id} className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-navy-900">{r.respondentRole}</span>
                      <Badge variant={r.overallScore <= 2.5 ? 'red' : 'blue'}>
                        {r.overallScore} / 5
                      </Badge>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {new Date(r.createdAt).toLocaleString()} {r.isSample ? '· Sample' : ''}
                    </div>
                    <div className="mt-3 space-y-1 text-xs">
                      {Object.entries(r.sectionScores || {}).map(([sec, val]) => (
                        <div key={sec} className="flex justify-between">
                          <span className="text-slate-600">{sec}</span>
                          <span className="font-semibold text-navy-900">{val} / 5</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* SECTION C: CUSTOMER REVIEWS */}
      {activeTab === 'reviews' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Single Review Entry */}
            <Card className="p-6">
              <h2 className="font-semibold text-navy-900 mb-1">Add or Paste Customer Review</h2>
              <p className="text-xs text-slate-500 mb-4">
                Enter individual customer feedback directly for sentiment and issue tagging.
              </p>
              <form onSubmit={handleAddReview} className="space-y-3.5">
                <textarea
                  rows={3}
                  required
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Paste customer review text..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Rating (1-5)</label>
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} Star{n > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Source</label>
                    <input
                      type="text"
                      value={reviewSource}
                      onChange={(e) => setReviewSource(e.target.value)}
                      placeholder="Trustpilot, Support CSAT..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={addingReview}
                  className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {addingReview && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Customer Review
                </button>
              </form>
            </Card>

            {/* Bulk CSV/Excel Import with Preview */}
            <Card className="p-6">
              <h2 className="font-semibold text-navy-900 mb-1">Import Reviews via CSV or Excel</h2>
              <p className="text-xs text-slate-500 mb-4">
                Columns supported: <code>text</code> (or <code>review</code>), <code>rating</code> (1-5),{' '}
                <code>source</code>, and optional <code>date</code>. We validate and preview rows before saving.
              </p>

              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-brand-500 rounded-2xl p-6 cursor-pointer bg-slate-50/60 hover:bg-brand-50/40 transition">
                {previewingFile ? (
                  <Loader2 className="w-7 h-7 animate-spin text-brand-600 mb-2" />
                ) : (
                  <Upload className="w-7 h-7 text-brand-600 mb-2" />
                )}
                <span className="text-sm font-semibold text-navy-900">
                  {previewingFile ? 'Validating file...' : 'Select CSV or Excel Review File'}
                </span>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handlePreviewImport}
                  disabled={previewingFile}
                  className="hidden"
                />
              </label>
            </Card>
          </div>

          {/* Preview Modal / Panel */}
          {importPreview && (
            <Card className="p-6 border-brand-300 bg-brand-50/30">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-semibold text-navy-900">
                    Import Preview: {importPreview.fileName}
                  </h3>
                  <p className="text-xs text-slate-600">
                    {importPreview.validCount} valid row(s) ready · {importPreview.invalidCount} invalid row(s) skipped
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setImportPreview(null)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    disabled={confirmingImport || importPreview.validCount === 0}
                    className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {confirmingImport ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Save {importPreview.validCount} Valid Review(s)
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-60 bg-white rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Rating</th>
                      <th className="py-2 px-3">Source</th>
                      <th className="py-2 px-3">Review Text</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {importPreview.validRows.slice(0, 15).map((r, i) => (
                      <tr key={i}>
                        <td className="py-2 px-3 font-semibold">{r.rating}★</td>
                        <td className="py-2 px-3">{r.source}</td>
                        <td className="py-2 px-3">{r.text}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Stored Reviews List */}
          <Card className="p-6">
            <h3 className="font-semibold text-navy-900 mb-4">Saved Customer Reviews ({reviews.length})</h3>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No reviews saved yet.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div
                    key={rev._id}
                    className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <Badge
                          variant={
                            rev.sentiment === 'positive'
                              ? 'green'
                              : rev.sentiment === 'negative'
                              ? 'red'
                              : 'slate'
                          }
                        >
                          {rev.sentiment}
                        </Badge>
                        <span className="text-xs font-semibold text-navy-900">{rev.rating} / 5 ★</span>
                        <span className="text-xs text-slate-500">
                          {rev.source} · {new Date(rev.reviewDate).toLocaleDateString()}
                        </span>
                        {rev.isSample && <Badge variant="amber">Sample</Badge>}
                      </div>
                      <p className="text-sm text-slate-800">{rev.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteReview(rev._id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 self-start"
                      title="Delete review"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Document Text Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.originalName || 'Document Extract'}
      >
        <pre className="whitespace-pre-wrap text-xs text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono">
          {previewDoc?.extractedText}
        </pre>
      </Modal>
    </div>
  );
}
