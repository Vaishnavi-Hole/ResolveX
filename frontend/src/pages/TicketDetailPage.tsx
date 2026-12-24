import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Lock,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
} from 'lucide-react';
import { fetchSimilarTicketsApi } from '../api/ai';
import {
  addTicketCommentApi,
  assignTicketApi,
  confirmResolutionApi,
  downloadTicketAttachment,
  fetchSupportAgentsApi,
  fetchSupportTeamsApi,
  fetchTicketDetailApi,
  reopenTicketApi,
  submitFeedbackApi,
  updateTicketStatusApi,
  updateTicketTriageApi,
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
  ConfirmDialog,
  Modal,
  PriorityBadge,
  Select,
  Skeleton,
  SlaBadge,
  StatusBadge,
  Textarea,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type {
  AgentOptionDto,
  CommentVisibility,
  SimilarTicketDto,
  TeamSummaryDto,
  TicketDetailDto,
} from '../types/api';
import type { TicketPriority, TicketStatus } from '../types/ui';

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const ticketId = Number(id);
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<TicketDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [commentBody, setCommentBody] = useState('');
  const [commentVisibility, setCommentVisibility] = useState<CommentVisibility>('PUBLIC');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const [uploadingFile, setUploadingFile] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackBusy, setFeedbackBusy] = useState(false);

  // Agent / Admin workspace state
  const [agents, setAgents] = useState<AgentOptionDto[]>([]);
  const [teams, setTeams] = useState<TeamSummaryDto[]>([]);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [selectedPriority, setSelectedPriority] = useState<TicketPriority>('MEDIUM');
  const [nextStatus, setNextStatus] = useState<TicketStatus>('IN_PROGRESS');
  const [statusReason, setStatusReason] = useState('');
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [agentBusy, setAgentBusy] = useState(false);
  const [similarTickets, setSimilarTickets] = useState<SimilarTicketDto[]>([]);

  const isStaff = user?.role === 'AGENT' || user?.role === 'ADMIN';

  const loadDetail = useCallback(async () => {
    if (!Number.isFinite(ticketId)) {
      setError('Invalid ticket ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTicketDetailApi(ticketId);
      setDetail(data);
      setSelectedAssigneeId(
        data.ticket.assignedToId ? String(data.ticket.assignedToId) : ''
      );
      setSelectedTeamId(data.ticket.teamId ? String(data.ticket.teamId) : '');
      setSelectedPriority(data.ticket.priority);
      setNextStatus(
        data.ticket.status === 'OPEN'
          ? 'IN_PROGRESS'
          : data.ticket.status === 'IN_PROGRESS'
            ? 'RESOLVED'
            : data.ticket.status
      );
      if (data.ticket.resolutionSummary) {
        setResolutionSummary(data.ticket.resolutionSummary);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load ticket details.');
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!Number.isFinite(ticketId)) return;
    fetchSimilarTicketsApi(ticketId)
      .then(setSimilarTickets)
      .catch(() => setSimilarTickets([]));
  }, [ticketId]);

  useEffect(() => {
    if (!isStaff) return;
    Promise.all([fetchSupportAgentsApi(), fetchSupportTeamsApi()])
      .then(([agentList, teamList]) => {
        setAgents(agentList);
        setTeams(teamList);
      })
      .catch(() => {
        // Non-blocking fallback
      });
  }, [isStaff]);

  if (!user) return null;

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (commentBody.trim().length < 2) {
      notify({ title: 'Enter a message first.', variant: 'warning' });
      return;
    }
    setCommentSubmitting(true);
    try {
      const visibility = isStaff ? commentVisibility : 'PUBLIC';
      await addTicketCommentApi(ticketId, commentBody.trim(), visibility);
      setCommentBody('');
      notify({
        title: visibility === 'INTERNAL' ? 'Internal note added' : 'Reply posted',
        variant: 'success',
      });
      await loadDetail();
    } catch (err) {
      notify({
        title: 'Failed to post comment',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAgentBusy(true);
    try {
      await assignTicketApi(ticketId, {
        assigneeId: selectedAssigneeId ? Number(selectedAssigneeId) : null,
        teamId: selectedTeamId ? Number(selectedTeamId) : null,
      });
      notify({ title: 'Ticket assignment updated', variant: 'success' });
      await loadDetail();
    } catch (err) {
      notify({
        title: 'Assignment failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setAgentBusy(false);
    }
  };

  const handlePriorityUpdate = async () => {
    setAgentBusy(true);
    try {
      await updateTicketTriageApi(ticketId, { priority: selectedPriority });
      notify({ title: `Priority updated to ${selectedPriority}`, variant: 'success' });
      await loadDetail();
    } catch (err) {
      notify({
        title: 'Priority update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setAgentBusy(false);
    }
  };

  const handleStatusUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (nextStatus === 'RESOLVED' && resolutionSummary.trim().length < 10) {
      notify({
        title: 'Resolution summary required (at least 10 characters).',
        variant: 'warning',
      });
      return;
    }
    setAgentBusy(true);
    try {
      await updateTicketStatusApi(ticketId, {
        status: nextStatus,
        reason: statusReason.trim() || undefined,
        resolutionSummary:
          nextStatus === 'RESOLVED' ? resolutionSummary.trim() : undefined,
      });
      setStatusReason('');
      notify({ title: `Status updated to ${nextStatus}`, variant: 'success' });
      await loadDetail();
    } catch (err) {
      notify({
        title: 'Status transition rejected',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setAgentBusy(false);
    }
  };

  const handleFileUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingFile(true);
    try {
      await uploadTicketAttachmentApi(ticketId, file);
      notify({ title: 'Attachment uploaded', description: file.name, variant: 'success' });
      await loadDetail();
    } catch (err) {
      notify({
        title: 'Upload rejected',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setUploadingFile(false);
    }
  };

  const handleConfirmResolution = async () => {
    setActionBusy(true);
    try {
      await confirmResolutionApi(ticketId);
      setConfirmCloseOpen(false);
      notify({ title: 'Ticket confirmed and closed', variant: 'success' });
      await loadDetail();
    } catch (err) {
      notify({
        title: 'Action failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleReopen = async () => {
    if (reopenReason.trim().length < 5) {
      notify({
        title: 'Provide a reason (at least 5 characters) to reopen.',
        variant: 'warning',
      });
      return;
    }
    setActionBusy(true);
    try {
      await reopenTicketApi(ticketId, reopenReason.trim());
      setReopenOpen(false);
      setReopenReason('');
      notify({ title: 'Ticket reopened', variant: 'info' });
      await loadDetail();
    } catch (err) {
      notify({
        title: 'Reopen failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleFeedback = async (e: FormEvent) => {
    e.preventDefault();
    setFeedbackBusy(true);
    try {
      await submitFeedbackApi(ticketId, rating, feedbackComment);
      notify({ title: 'Thank you for your feedback!', variant: 'success' });
      await loadDetail();
    } catch (err) {
      notify({
        title: 'Feedback failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setFeedbackBusy(false);
    }
  };

  const ticket = detail?.ticket;
  const isOwner = ticket?.createdById === user.id;

  return (
    <AppShell
      pageTitle={ticket ? `${ticket.ticketNumber} · ${ticket.title}` : 'Ticket Details'}
      pageSubtitle={
        ticket
          ? `${ticket.categoryName} · Created ${new Date(ticket.createdAt).toLocaleString()}`
          : undefined
      }
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void logout().then(() => navigate('/login', { replace: true }))}
      topBarActions={
        <Link
          to={isStaff ? '/app/agent/queue' : '/app/tickets'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {isStaff ? 'Back to queue' : 'Back to list'}
        </Link>
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {loading && (
          <Card>
            <CardBody className="space-y-3">
              <Skeleton className="h-6 w-64" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-24 w-full" />
            </CardBody>
          </Card>
        )}

        {error && (
          <Alert variant="error" title="Ticket unavailable">
            {error}
          </Alert>
        )}

        {detail && ticket && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Main Conversation & Agent Controls */}
            <div className="space-y-6 lg:col-span-8">
              <Card>
                <CardHeader
                  title="Issue Description"
                  action={
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={ticket.status} />
                      <PriorityBadge priority={ticket.priority} />
                    </div>
                  }
                />
                <CardBody className="space-y-4">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                    {ticket.description}
                  </p>

                  {ticket.resolutionSummary && (
                    <Alert variant="success" title="Resolution Summary">
                      {ticket.resolutionSummary}
                    </Alert>
                  )}

                  {isOwner && ticket.status === 'RESOLVED' && (
                    <div className="flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
                      <Button
                        onClick={() => setConfirmCloseOpen(true)}
                        leftIcon={<CheckCircle2 className="h-4 w-4" />}
                      >
                        Confirm Resolution & Close
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setReopenOpen(true)}
                        leftIcon={<RotateCcw className="h-4 w-4" />}
                      >
                        Reopen Issue
                      </Button>
                    </div>
                  )}

                  {isOwner && ticket.status === 'CLOSED' && (
                    <div className="flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setReopenOpen(true)}
                        leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                      >
                        Reopen Closed Ticket
                      </Button>
                    </div>
                  )}
                </CardBody>
              </Card>

              {/* Support Agent / Admin Action Workspace */}
              {isStaff && (
                <Card>
                  <CardHeader
                    title="Agent Workspace Controls"
                    subtitle="Validated assignment, triage priority, and workflow transitions"
                    action={
                      <Badge tone="violet" icon={<Shield className="h-3 w-3" />}>
                        Staff Action
                      </Badge>
                    }
                  />
                  <CardBody className="space-y-6">
                    <form
                      onSubmit={(e) => void handleAssignSubmit(e)}
                      className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end"
                    >
                      <Select
                        label="Support Team"
                        value={selectedTeamId}
                        onChange={(e) => setSelectedTeamId(e.target.value)}
                        placeholderOption="Keep current / unassigned"
                        options={teams.map((t) => ({ value: String(t.id), label: t.name }))}
                      />
                      <Select
                        label="Assigned Agent"
                        value={selectedAssigneeId}
                        onChange={(e) => setSelectedAssigneeId(e.target.value)}
                        placeholderOption="Unassigned"
                        options={agents.map((a) => ({
                          value: String(a.id),
                          label: `${a.fullName} (${a.role})`,
                        }))}
                      />
                      <Button type="submit" variant="secondary" loading={agentBusy}>
                        Save Assignment
                      </Button>
                    </form>

                    <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-4 sm:grid-cols-3 sm:items-end">
                      <div className="sm:col-span-2">
                        <Select
                          label="Confirm Priority"
                          value={selectedPriority}
                          onChange={(e) =>
                            setSelectedPriority(e.target.value as TicketPriority)
                          }
                          options={[
                            { value: 'LOW', label: 'Low' },
                            { value: 'MEDIUM', label: 'Medium' },
                            { value: 'HIGH', label: 'High' },
                            { value: 'CRITICAL', label: 'Critical' },
                          ]}
                        />
                      </div>
                      <Button
                        variant="outline"
                        loading={agentBusy}
                        onClick={() => void handlePriorityUpdate()}
                      >
                        Update Priority
                      </Button>
                    </div>

                    {ticket.status !== 'CLOSED' && (
                      <form
                        onSubmit={(e) => void handleStatusUpdate(e)}
                        className="space-y-3 border-t border-slate-800 pt-4"
                      >
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <Select
                            label="Transition Status"
                            value={nextStatus}
                            onChange={(e) => setNextStatus(e.target.value as TicketStatus)}
                            options={[
                              { value: 'OPEN', label: 'Open' },
                              { value: 'IN_PROGRESS', label: 'In Progress' },
                              {
                                value: 'WAITING_FOR_EMPLOYEE',
                                label: 'Waiting for Employee',
                              },
                              { value: 'RESOLVED', label: 'Resolved' },
                              { value: 'CLOSED', label: 'Closed' },
                            ]}
                          />
                          <Textarea
                            label="Transition Reason (optional)"
                            rows={2}
                            value={statusReason}
                            onChange={(e) => setStatusReason(e.target.value)}
                            placeholder="Note for activity timeline..."
                          />
                        </div>

                        {nextStatus === 'RESOLVED' && (
                          <Textarea
                            label="Resolution Summary"
                            requiredMark
                            rows={3}
                            value={resolutionSummary}
                            onChange={(e) => setResolutionSummary(e.target.value)}
                            placeholder="Document root cause and fix verified (minimum 10 characters)..."
                          />
                        )}

                        <Button type="submit" loading={agentBusy}>
                          Apply Status Change
                        </Button>
                      </form>
                    )}
                  </CardBody>
                </Card>
              )}

              {/* Comments & Internal Notes */}
              <Card>
                <CardHeader
                  title="Conversation & Updates"
                  subtitle={
                    isStaff
                      ? 'Internal notes are hidden from employees on the backend'
                      : 'Public updates are visible to both requester and support team'
                  }
                />
                <CardBody className="space-y-4">
                  {detail.comments.length === 0 ? (
                    <p className="text-xs text-slate-400">No comments posted yet.</p>
                  ) : (
                    <ul className="space-y-3">
                      {detail.comments.map((c) => (
                        <li
                          key={c.id}
                          className={`rounded-xl border p-4 text-sm ${
                            c.visibility === 'INTERNAL'
                              ? 'border-amber-500/35 bg-amber-500/10'
                              : 'border-slate-800 bg-slate-950/70'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white">{c.authorName}</span>
                              <Badge tone="neutral">{c.authorRole}</Badge>
                              {c.visibility === 'INTERNAL' && (
                                <Badge tone="warning" icon={<Lock className="h-3 w-3" />}>
                                  Internal Note
                                </Badge>
                              )}
                            </div>
                            <span className="text-slate-400">
                              {new Date(c.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap text-slate-200">{c.body}</p>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form onSubmit={(e) => void handleAddComment(e)} className="space-y-3 pt-2">
                    {isStaff && (
                      <Select
                        label="Comment Visibility"
                        value={commentVisibility}
                        onChange={(e) =>
                          setCommentVisibility(e.target.value as CommentVisibility)
                        }
                        options={[
                          { value: 'PUBLIC', label: 'Public Reply (Visible to Employee)' },
                          { value: 'INTERNAL', label: 'Internal Note (Support Staff Only)' },
                        ]}
                      />
                    )}
                    <Textarea
                      label={
                        isStaff && commentVisibility === 'INTERNAL'
                          ? 'Add Internal Support Note'
                          : 'Add Public Reply'
                      }
                      placeholder="Write a message..."
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      rows={3}
                    />
                    <Button
                      type="submit"
                      variant={
                        isStaff && commentVisibility === 'INTERNAL' ? 'secondary' : 'primary'
                      }
                      loading={commentSubmitting}
                      size="sm"
                      leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
                    >
                      {isStaff && commentVisibility === 'INTERNAL'
                        ? 'Save Internal Note'
                        : 'Post Reply'}
                    </Button>
                  </form>
                </CardBody>
              </Card>

              {/* Feedback Card after Resolved/Closed */}
              {isOwner &&
                (ticket.status === 'RESOLVED' || ticket.status === 'CLOSED') && (
                  <Card>
                    <CardHeader title="Resolution Feedback" />
                    <CardBody>
                      {detail.feedback ? (
                        <div className="space-y-1 text-sm">
                          <div className="flex items-center gap-1.5 text-amber-300">
                            <Star className="h-4 w-4 fill-amber-400" aria-hidden="true" />
                            <span className="font-semibold">
                              Rated {detail.feedback.rating} / 5
                            </span>
                          </div>
                          {detail.feedback.comment && (
                            <p className="text-xs text-slate-300">{detail.feedback.comment}</p>
                          )}
                        </div>
                      ) : (
                        <form onSubmit={(e) => void handleFeedback(e)} className="space-y-4">
                          <div>
                            <p className="text-xs font-medium text-slate-300">
                              How satisfied are you with the resolution?
                            </p>
                            <div className="mt-2 flex gap-2">
                              {[1, 2, 3, 4, 5].map((value) => (
                                <button
                                  key={value}
                                  type="button"
                                  onClick={() => setRating(value)}
                                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                    rating >= value
                                      ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                                      : 'border-slate-700 bg-slate-900 text-slate-400'
                                  }`}
                                >
                                  {value} ★
                                </button>
                              ))}
                            </div>
                          </div>
                          <Textarea
                            label="Optional Comment"
                            rows={2}
                            value={feedbackComment}
                            onChange={(e) => setFeedbackComment(e.target.value)}
                            placeholder="Share optional feedback on response speed or clarity..."
                          />
                          <Button type="submit" size="sm" loading={feedbackBusy}>
                            Submit Feedback
                          </Button>
                        </form>
                      )}
                    </CardBody>
                  </Card>
                )}
            </div>

            {/* Metadata, Attachments & Activity History Sidebar */}
            <div className="space-y-6 lg:col-span-4">
              <Card>
                <CardHeader title="Ticket Details" />
                <CardBody className="space-y-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Requester</span>
                    <span className="font-medium text-white">{ticket.createdByName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Support Team</span>
                    <span className="font-medium text-white">
                      {ticket.teamName ?? 'Pending triage'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Assigned Agent</span>
                    <span className="font-medium text-white">
                      {ticket.assignedToName ?? 'Unassigned'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Impact / Urgency</span>
                    <span className="font-medium text-slate-200">
                      {ticket.impact} / {ticket.urgency}
                    </span>
                  </div>
                  {ticket.resolvedAt && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Resolved At</span>
                      <span className="text-emerald-300">
                        {new Date(ticket.resolvedAt).toLocaleString()}
                      </span>
                    </div>
                  )}
                </CardBody>
              </Card>

              {ticket.sla && (
                <Card>
                  <CardHeader
                    title="SLA Targets"
                    subtitle={ticket.sla.businessHoursRule}
                  />
                  <CardBody className="space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">First Response</span>
                      <SlaBadge state={ticket.sla.responseState} />
                    </div>
                    {ticket.sla.responseDueAt && (
                      <p className="text-[11px] text-slate-400">
                        Target ({ticket.sla.responseTargetMinutes}m): Due{' '}
                        {new Date(ticket.sla.responseDueAt).toLocaleString()}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
                      <span className="text-slate-400">Resolution</span>
                      <SlaBadge state={ticket.sla.resolutionState} />
                    </div>
                    {ticket.sla.resolutionDueAt && (
                      <p className="text-[11px] text-slate-400">
                        Target ({ticket.sla.resolutionTargetMinutes}m): Due{' '}
                        {new Date(ticket.sla.resolutionDueAt).toLocaleString()}
                      </p>
                    )}
                  </CardBody>
                </Card>
              )}

              <Card>
                <CardHeader title="Attachments" />
                <CardBody className="space-y-3">
                  {detail.attachments.length === 0 ? (
                    <p className="text-xs text-slate-400">No files attached.</p>
                  ) : (
                    <ul className="space-y-2">
                      {detail.attachments.map((att) => (
                        <li
                          key={att.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-100">
                              {att.originalName}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {Math.ceil(att.sizeBytes / 1024)} KB
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Download ${att.originalName}`}
                            onClick={() =>
                              void downloadTicketAttachment(ticketId, att.id, att.originalName)
                            }
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-violet-500/50 hover:text-white">
                    <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploadingFile ? 'Uploading...' : 'Upload file (max 5 MB)'}
                    <input
                      type="file"
                      className="sr-only"
                      disabled={uploadingFile}
                      accept=".png,.jpg,.jpeg,.pdf,.txt,.log,.csv"
                      onChange={(e) => {
                        void handleFileUpload(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </CardBody>
              </Card>

              <Card>
                <CardHeader title="Status Timeline" />
                <CardBody>
                  <ol className="space-y-3 border-l border-slate-800 pl-4 text-xs">
                    {detail.statusHistory.map((evt) => (
                      <li key={evt.id} className="space-y-0.5">
                        <p className="font-semibold text-white">
                          {evt.oldStatus ? `${evt.oldStatus} → ${evt.newStatus}` : evt.newStatus}
                        </p>
                        {evt.reason && <p className="text-slate-300">{evt.reason}</p>}
                        <p className="text-[11px] text-slate-500">
                          {evt.changedByName} · {new Date(evt.createdAt).toLocaleString()}
                        </p>
                      </li>
                    ))}
                  </ol>
                </CardBody>
              </Card>

              {detail.assignmentHistory.length > 0 && (
                <Card>
                  <CardHeader title="Assignment History" />
                  <CardBody>
                    <ol className="space-y-3 border-l border-slate-800 pl-4 text-xs">
                      {detail.assignmentHistory.map((evt) => (
                        <li key={evt.id} className="space-y-0.5">
                          <p className="font-semibold text-white">
                            {(evt.oldAssigneeName ?? 'Unassigned') +
                              ' → ' +
                              (evt.newAssigneeName ?? 'Unassigned')}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {evt.changedByName} · {new Date(evt.createdAt).toLocaleString()}
                          </p>
                        </li>
                      ))}
                    </ol>
                  </CardBody>
                </Card>
              )}

              {similarTickets.length > 0 && (
                <Card>
                  <CardHeader
                    title="Similar Tickets (Advisory)"
                    subtitle="Authorized matches only · never auto-merged"
                    action={<Sparkles className="h-4 w-4 text-violet-300" aria-hidden="true" />}
                  />
                  <CardBody>
                    <ul className="space-y-2 text-xs">
                      {similarTickets.map((sim) => (
                        <li
                          key={sim.id}
                          className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5"
                        >
                          <Link
                            to={`/app/tickets/${sim.id}`}
                            className="font-mono font-semibold text-cyan-300 hover:underline"
                          >
                            {sim.ticketNumber}
                          </Link>
                          <p className="mt-0.5 font-medium text-white">{sim.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {sim.status} · Match {Math.round(sim.score * 100)}%
                          </p>
                        </li>
                      ))}
                    </ul>
                  </CardBody>
                </Card>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmCloseOpen}
        onClose={() => setConfirmCloseOpen(false)}
        onConfirm={() => void handleConfirmResolution()}
        title="Confirm Resolution & Close Ticket"
        message="Confirm that your issue has been resolved. You can still submit feedback or reopen with a reason if the issue recurs."
        confirmLabel="Confirm & Close"
        loading={actionBusy}
      />

      <Modal
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title="Reopen Ticket"
        description="Explain why this issue still requires support attention."
        footer={
          <>
            <Button variant="outline" onClick={() => setReopenOpen(false)} disabled={actionBusy}>
              Cancel
            </Button>
            <Button onClick={() => void handleReopen()} loading={actionBusy}>
              Reopen Ticket
            </Button>
          </>
        }
      >
        <Textarea
          label="Reason for Reopening"
          requiredMark
          value={reopenReason}
          onChange={(e) => setReopenReason(e.target.value)}
          placeholder="Describe what is still failing..."
          rows={3}
        />
      </Modal>
    </AppShell>
  );
}
