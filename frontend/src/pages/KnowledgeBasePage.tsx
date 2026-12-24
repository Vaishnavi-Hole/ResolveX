import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Edit3, PlusCircle, Search, Sparkles } from 'lucide-react';
import { askTroubleshootingAssistantApi } from '../api/ai';
import {
  createKnowledgeArticleApi,
  fetchKnowledgeArticlesApi,
  updateKnowledgeArticleApi,
} from '../api/knowledgeBase';
import { fetchCategoriesApi } from '../api/tickets';
import { AppShell } from '../components/layout/AppShell';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Textarea,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type {
  ArticleStatus,
  CategoryDto,
  KnowledgeArticleDto,
  RagAskResponse,
} from '../types/api';

export function KnowledgeBasePage() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [articles, setArticles] = useState<KnowledgeArticleDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<ArticleStatus | ''>('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ragQuestion, setRagQuestion] = useState('');
  const [ragLoading, setRagLoading] = useState(false);
  const [ragAnswer, setRagAnswer] = useState<RagAskResponse | null>(null);

  const [selectedArticle, setSelectedArticle] = useState<KnowledgeArticleDto | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    title: '',
    symptoms: '',
    problem: '',
    solution: '',
    categoryId: '',
    status: 'PUBLISHED' as ArticleStatus,
  });
  const [saving, setSaving] = useState(false);

  const isStaff = user?.role === 'AGENT' || user?.role === 'ADMIN';

  useEffect(() => {
    fetchCategoriesApi()
      .then((cats) => {
        setCategories(cats);
        if (cats.length > 0) {
          setForm((prev) => ({ ...prev, categoryId: prev.categoryId || String(cats[0].id) }));
        }
      })
      .catch(() => {});
  }, []);

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchKnowledgeArticlesApi({
        q: appliedQuery,
        categoryId: categoryFilter ? Number(categoryFilter) : '',
        status: isStaff ? statusFilter : 'PUBLISHED',
        page,
        size: 9,
      });
      setArticles(res.content);
      setTotalPages(Math.max(res.totalPages, 1));
      setTotalItems(res.totalElements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load knowledge base.');
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, categoryFilter, statusFilter, page, isStaff]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  if (!user) return null;

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      title: '',
      symptoms: '',
      problem: '',
      solution: '',
      categoryId: categories[0] ? String(categories[0].id) : '',
      status: 'PUBLISHED',
    });
    setEditorOpen(true);
  };

  const openEditModal = (article: KnowledgeArticleDto) => {
    setEditingId(article.id);
    setForm({
      title: article.title,
      symptoms: article.symptoms,
      problem: article.problem,
      solution: article.solution,
      categoryId: String(article.categoryId),
      status: article.status,
    });
    setEditorOpen(true);
  };

  const handleSaveArticle = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        symptoms: form.symptoms,
        problem: form.problem,
        solution: form.solution,
        categoryId: Number(form.categoryId),
        status: form.status,
      };
      if (editingId) {
        await updateKnowledgeArticleApi(editingId, payload);
        notify({ title: 'Knowledge article updated', variant: 'success' });
      } else {
        await createKnowledgeArticleApi(payload);
        notify({ title: 'Knowledge article created', variant: 'success' });
      }
      setEditorOpen(false);
      await loadArticles();
    } catch (err) {
      notify({
        title: 'Could not save article',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAskAssistant = async (e: FormEvent) => {
    e.preventDefault();
    if (ragQuestion.trim().length < 3) {
      notify({ title: 'Enter at least 3 characters to ask a question.', variant: 'info' });
      return;
    }
    setRagLoading(true);
    try {
      const res = await askTroubleshootingAssistantApi({ question: ragQuestion.trim() });
      setRagAnswer(res);
    } catch (err) {
      notify({
        title: 'Assistant unavailable',
        description: err instanceof Error ? err.message : undefined,
        variant: 'warning',
      });
    } finally {
      setRagLoading(false);
    }
  };

  return (
    <AppShell
      pageTitle="Knowledge Base"
      pageSubtitle="Self-service troubleshooting guides, verified symptoms, and approved solutions"
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void logout().then(() => navigate('/login', { replace: true }))}
      topBarActions={
        isStaff ? (
          <Button
            size="sm"
            onClick={openCreateModal}
            leftIcon={<PlusCircle className="h-3.5 w-3.5" />}
          >
            New Article
          </Button>
        ) : undefined
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {error && (
          <Alert variant="error" title="Knowledge Base Error">
            {error}
          </Alert>
        )}

        <Card>
          <CardHeader
            title="Troubleshooting Assistant (Source-Grounded)"
            subtitle="Retrieves strictly from published articles and tickets you are authorized to access"
            action={
              <Badge tone="violet" icon={<Sparkles className="h-3 w-3" />}>
                Optional AI
              </Badge>
            }
          />
          <CardBody className="space-y-4">
            <form
              onSubmit={(e) => void handleAskAssistant(e)}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <Input
                  label="Ask a troubleshooting question"
                  placeholder="e.g., How do I fix frequent corporate VPN disconnects on macOS?"
                  value={ragQuestion}
                  onChange={(e) => setRagQuestion(e.target.value)}
                />
              </div>
              <Button type="submit" loading={ragLoading} leftIcon={<Sparkles className="h-4 w-4" />}>
                Ask Assistant
              </Button>
            </form>

            {ragAnswer && (
              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone={ragAnswer.grounded ? 'success' : 'warning'}>
                    {ragAnswer.grounded ? 'Source-Grounded' : 'Insufficient Evidence'}
                  </Badge>
                  <span className="text-slate-400">{ragAnswer.notice}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">
                  {ragAnswer.answer}
                </p>
                {ragAnswer.citations.length > 0 && (
                  <div className="border-t border-slate-800 pt-3 space-y-1.5">
                    <p className="font-semibold text-cyan-300">Cited Sources</p>
                    <ul className="space-y-1.5">
                      {ragAnswer.citations.map((c) => (
                        <li
                          key={`${c.sourceType}-${c.sourceId}`}
                          className="rounded-lg border border-slate-800 bg-slate-900/70 p-2"
                        >
                          <span className="font-semibold text-white">{c.label}</span>
                          <span className="ml-2 text-slate-400">
                            ({Math.round(c.score * 100)}% match)
                          </span>
                          <p className="mt-0.5 text-slate-300">{c.snippet}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(0);
                setAppliedQuery(searchInput);
              }}
              className={`grid grid-cols-1 gap-3 ${isStaff ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
            >
              <Input
                label="Search Articles"
                placeholder="Search symptoms, errors, VPN, MFA..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                leadingIcon={<Search className="h-4 w-4" />}
              />

              <Select
                label="Category"
                value={categoryFilter}
                onChange={(e) => {
                  setPage(0);
                  setCategoryFilter(e.target.value);
                }}
                placeholderOption="All categories"
                options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
              />

              {isStaff && (
                <Select
                  label="Article Status"
                  value={statusFilter}
                  onChange={(e) => {
                    setPage(0);
                    setStatusFilter(e.target.value as ArticleStatus | '');
                  }}
                  placeholderOption="All statuses"
                  options={[
                    { value: 'PUBLISHED', label: 'Published' },
                    { value: 'DRAFT', label: 'Draft' },
                    { value: 'ARCHIVED', label: 'Archived' },
                  ]}
                />
              )}
            </form>
          </CardBody>
        </Card>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : articles.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title="No knowledge articles found"
            description="Try a different search keyword or category filter."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => (
              <Card key={article.id} className="flex flex-col justify-between">
                <CardHeader
                  title={article.title}
                  subtitle={article.categoryName}
                  action={
                    article.status !== 'PUBLISHED' ? (
                      <Badge tone="warning">{article.status}</Badge>
                    ) : (
                      <Badge tone="success">Published</Badge>
                    )
                  }
                />
                <CardBody className="flex flex-1 flex-col justify-between gap-4 text-xs">
                  <div className="space-y-2 text-slate-300">
                    <p className="line-clamp-2">
                      <span className="font-semibold text-cyan-300">Symptoms: </span>
                      {article.symptoms}
                    </p>
                    <p className="line-clamp-2 text-slate-400">
                      <span className="font-semibold text-slate-200">Cause: </span>
                      {article.problem}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedArticle(article)}
                    >
                      Read Solution
                    </Button>
                    {isStaff && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditModal(article)}
                        leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                      >
                        Edit
                      </Button>
                    )}
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        )}

        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          onPageChange={setPage}
        />
      </div>

      {/* Article Reader Modal */}
      <Modal
        open={selectedArticle !== null}
        onClose={() => setSelectedArticle(null)}
        title={selectedArticle?.title ?? 'Knowledge Article'}
        description={
          selectedArticle
            ? `${selectedArticle.categoryName} · Author: ${selectedArticle.createdByName}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
        footer={
          <Button variant="outline" onClick={() => setSelectedArticle(null)}>
            Close
          </Button>
        }
      >
        {selectedArticle && (
          <div className="space-y-4 text-sm">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Symptoms
              </h3>
              <p className="mt-1 whitespace-pre-wrap text-slate-200">
                {selectedArticle.symptoms}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Root Problem
              </h3>
              <p className="mt-1 whitespace-pre-wrap text-slate-200">
                {selectedArticle.problem}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                Approved Solution
              </h3>
              <p className="mt-1 whitespace-pre-wrap text-slate-100">
                {selectedArticle.solution}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Staff Article Editor Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? 'Edit Knowledge Article' : 'Create Knowledge Article'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSaveArticle(e)} className="space-y-3">
          <Input
            label="Article Title"
            requiredMark
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Category"
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
            />
            <Select
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as ArticleStatus })}
              options={[
                { value: 'PUBLISHED', label: 'Published' },
                { value: 'DRAFT', label: 'Draft' },
                { value: 'ARCHIVED', label: 'Archived' },
              ]}
            />
          </div>
          <Textarea
            label="Symptoms"
            requiredMark
            rows={2}
            value={form.symptoms}
            onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
          />
          <Textarea
            label="Problem Summary"
            requiredMark
            rows={2}
            value={form.problem}
            onChange={(e) => setForm({ ...form, problem: e.target.value })}
          />
          <Textarea
            label="Solution Steps"
            requiredMark
            rows={4}
            value={form.solution}
            onChange={(e) => setForm({ ...form, solution: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Article
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
