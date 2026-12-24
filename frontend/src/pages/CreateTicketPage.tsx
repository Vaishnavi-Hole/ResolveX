import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, Paperclip, Send, Sparkles } from 'lucide-react';
import { assistTicketDraftApi } from '../api/ai';
import { ApiError } from '../api/client';
import {
  createTicketApi,
  fetchCategoriesApi,
  uploadTicketAttachmentApi,
} from '../api/tickets';
import { AppShell } from '../components/layout/AppShell';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Input,
  PriorityBadge,
  Select,
  Textarea,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type {
  CategoryDto,
  TicketAssistResponse,
  TicketImpact,
  TicketUrgency,
} from '../types/api';
import type { TicketPriority } from '../types/ui';

const ALLOWED_EXTENSIONS = ['png', 'jpg', 'jpeg', 'pdf', 'txt', 'log', 'csv'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function previewDerivedPriority(impact: TicketImpact, urgency: TicketUrgency): TicketPriority {
  const rank = (lvl: string) =>
    lvl === 'CRITICAL' ? 4 : lvl === 'HIGH' ? 3 : lvl === 'MEDIUM' ? 2 : 1;
  const score = rank(impact) + rank(urgency);
  if (score >= 7) return 'CRITICAL';
  if (score >= 5) return 'HIGH';
  if (score >= 3) return 'MEDIUM';
  return 'LOW';
}

export function CreateTicketPage() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [impact, setImpact] = useState<TicketImpact>('MEDIUM');
  const [urgency, setUrgency] = useState<TicketUrgency>('MEDIUM');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [assistLoading, setAssistLoading] = useState(false);
  const [assistResult, setAssistResult] = useState<TicketAssistResponse | null>(null);

  useEffect(() => {
    fetchCategoriesApi()
      .then((cats) => {
        setCategories(cats);
        if (cats.length > 0) {
          setCategoryId((prev) => prev || String(cats[0].id));
        }
      })
      .catch(() => {
        setFormError('Unable to load ticket categories from server.');
      });
  }, []);

  if (!user) return null;

  const validate = () => {
    const errors: Record<string, string> = {};
    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();

    if (trimmedTitle.length < 5 || trimmedTitle.length > 180) {
      errors.title = 'Title must be between 5 and 180 characters.';
    }
    if (trimmedDesc.length < 10 || trimmedDesc.length > 4000) {
      errors.description = 'Description must be between 10 and 4000 characters.';
    }
    if (!categoryId) {
      errors.categoryId = 'Select an IT support category.';
    }
    if (attachment) {
      const ext = attachment.name.split('.').pop()?.toLowerCase() ?? '';
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        errors.attachment = 'Allowed file types: PNG, JPG, PDF, TXT, LOG, CSV.';
      } else if (attachment.size > MAX_FILE_BYTES) {
        errors.attachment = 'Attachment must not exceed 5 MB.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const created = await createTicketApi({
        title: title.trim(),
        description: description.trim(),
        categoryId: Number(categoryId),
        impact,
        urgency,
      });

      if (attachment) {
        try {
          await uploadTicketAttachmentApi(created.id, attachment);
        } catch (uploadErr) {
          notify({
            title: `Ticket ${created.ticketNumber} created, but attachment failed`,
            description:
              uploadErr instanceof Error ? uploadErr.message : 'Attachment upload failed.',
            variant: 'warning',
          });
          navigate(`/app/tickets/${created.id}`);
          return;
        }
      }

      notify({
        title: `Ticket ${created.ticketNumber} created`,
        description: 'Your request has been queued for triage.',
        variant: 'success',
      });
      navigate(`/app/tickets/${created.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        }
        setFormError(err.message);
      } else {
        setFormError('Could not submit ticket. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const derivedPriority = previewDerivedPriority(impact, urgency);

  const handleRequestAssist = async () => {
    if (title.trim().length < 3) {
      notify({
        title: 'Enter at least 3 characters in the title for suggestions.',
        variant: 'info',
      });
      return;
    }
    setAssistLoading(true);
    try {
      const res = await assistTicketDraftApi({
        title: title.trim(),
        description: description.trim() || undefined,
      });
      setAssistResult(res);
    } catch {
      notify({
        title: 'Suggestions unavailable right now',
        description: 'You can continue submitting your ticket normally.',
        variant: 'info',
      });
    } finally {
      setAssistLoading(false);
    }
  };

  return (
    <AppShell
      pageTitle="Create Support Ticket"
      pageSubtitle="Submit a new IT issue or access request with impact and urgency details"
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void logout().then(() => navigate('/login', { replace: true }))}
      topBarActions={
        <Link
          to="/app/tickets"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          My Tickets
        </Link>
      }
    >
      <div className="mx-auto max-w-3xl">
        <Card>
          <CardHeader
            title="New IT Support Request"
            subtitle="A unique RX ticket ID is generated automatically upon submission"
          />
          <CardBody>
            {formError && (
              <Alert variant="error" title="Submission Error" className="mb-5">
                {formError}
              </Alert>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
              <Input
                label="Issue Title"
                name="title"
                requiredMark
                placeholder="e.g., Corporate VPN disconnects during video calls"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                error={fieldErrors.title}
                hint="Concise summary (5–180 characters)"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5">
                <span className="text-xs text-slate-400">
                  Optional: check Knowledge Base articles & category suggestions before filing.
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={assistLoading}
                  onClick={() => void handleRequestAssist()}
                  leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                >
                  Check Suggestions
                </Button>
              </div>

              {assistResult && (
                <div className="space-y-3 rounded-xl border border-violet-500/30 bg-violet-500/5 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="violet">Advisory Suggestion (Human Review)</Badge>
                      <span className="text-slate-300">
                        {Math.round(assistResult.classification.confidence * 100)}% confidence
                      </span>
                    </div>
                    {assistResult.classification.suggestedCategoryId && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setCategoryId(String(assistResult.classification.suggestedCategoryId));
                          notify({
                            title: `Applied suggested category: ${assistResult.classification.suggestedCategoryName}`,
                            variant: 'info',
                          });
                        }}
                      >
                        Apply Category: {assistResult.classification.suggestedCategoryName}
                      </Button>
                    )}
                  </div>
                  <p className="text-slate-300">{assistResult.classification.explanation}</p>

                  {assistResult.recommendedArticles.length > 0 && (
                    <div className="border-t border-slate-800 pt-2.5 space-y-1.5">
                      <p className="flex items-center gap-1.5 font-semibold text-cyan-300">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        Related Knowledge Base Guides
                      </p>
                      <ul className="space-y-1.5">
                        {assistResult.recommendedArticles.map((kb) => (
                          <li
                            key={kb.id}
                            className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5"
                          >
                            <p className="font-medium text-white">{kb.title}</p>
                            <p className="mt-0.5 text-slate-400">{kb.snippet}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Select
                  label="Category"
                  name="categoryId"
                  requiredMark
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  error={fieldErrors.categoryId}
                  options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
                  placeholderOption="Select category"
                />

                <Select
                  label="Impact"
                  name="impact"
                  requiredMark
                  value={impact}
                  onChange={(e) => setImpact(e.target.value as TicketImpact)}
                  options={[
                    { value: 'LOW', label: 'Low (Single user workaround)' },
                    { value: 'MEDIUM', label: 'Medium (Work degraded)' },
                    { value: 'HIGH', label: 'High (Work blocked)' },
                    { value: 'CRITICAL', label: 'Critical (Team/system outage)' },
                  ]}
                />

                <Select
                  label="Urgency"
                  name="urgency"
                  requiredMark
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as TicketUrgency)}
                  options={[
                    { value: 'LOW', label: 'Low' },
                    { value: 'MEDIUM', label: 'Medium' },
                    { value: 'HIGH', label: 'High' },
                    { value: 'CRITICAL', label: 'Critical' },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs">
                <span className="text-slate-400">
                  Calculated initial priority (Impact × Urgency):
                </span>
                <PriorityBadge priority={derivedPriority} />
              </div>

              <Textarea
                label="Detailed Description"
                name="description"
                requiredMark
                rows={5}
                placeholder="Describe symptoms, error codes, device/OS, and steps already tried..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                error={fieldErrors.description}
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="ticket-attachment"
                  className="block text-sm font-medium text-slate-200"
                >
                  Optional Attachment
                </label>
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-4">
                  <Paperclip className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="ticket-attachment"
                    type="file"
                    accept=".png,.jpg,.jpeg,.pdf,.txt,.log,.csv"
                    onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
                    className="text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-100 hover:file:bg-slate-700"
                  />
                  {attachment && (
                    <span className="text-xs text-cyan-300">
                      {attachment.name} ({Math.ceil(attachment.size / 1024)} KB)
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  Supported: PNG, JPG, PDF, TXT, LOG, CSV up to 5 MB.
                </p>
                {fieldErrors.attachment && (
                  <p role="alert" className="text-xs font-medium text-rose-300">
                    {fieldErrors.attachment}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Link
                  to="/app"
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </Link>
                <Button
                  type="submit"
                  loading={submitting}
                  leftIcon={<Send className="h-4 w-4" />}
                >
                  Submit Ticket
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      </div>
    </AppShell>
  );
}
