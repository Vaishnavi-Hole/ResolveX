import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, RefreshCw, Save } from 'lucide-react';
import {
  createAdminCategoryApi,
  fetchAdminCategoriesApi,
  fetchAdminSlaPoliciesApi,
  fetchAdminTeamsApi,
  updateAdminCategoryApi,
  updateAdminSlaPolicyApi,
} from '../api/admin';
import { AppShell } from '../components/layout/AppShell';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  DataTable,
  Input,
  Modal,
  PriorityBadge,
  Select,
  type TableColumn,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type { AdminTeamDto, CategoryDto, SlaPolicyDto } from '../types/api';

export function AdminSettingsPage() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [teams, setTeams] = useState<AdminTeamDto[]>([]);
  const [policies, setPolicies] = useState<SlaPolicyDto[]>([]);
  const [policyDrafts, setPolicyDrafts] = useState<
    Record<number, { response: string; resolution: string; active: boolean }>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catTeamId, setCatTeamId] = useState('');
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [catList, teamList, policyList] = await Promise.all([
        fetchAdminCategoriesApi(),
        fetchAdminTeamsApi(),
        fetchAdminSlaPoliciesApi(),
      ]);
      setCategories(catList);
      setTeams(teamList);
      setPolicies(policyList);
      const drafts: Record<number, { response: string; resolution: string; active: boolean }> = {};
      for (const p of policyList) {
        drafts[p.id] = {
          response: String(p.responseTargetMinutes),
          resolution: String(p.resolutionTargetMinutes),
          active: p.active,
        };
      }
      setPolicyDrafts(drafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  if (!user) return null;

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createAdminCategoryApi({
        name: catName,
        description: catDesc,
        defaultTeamId: catTeamId ? Number(catTeamId) : null,
      });
      setCategoryModalOpen(false);
      setCatName('');
      setCatDesc('');
      setCatTeamId('');
      notify({ title: 'Category created', variant: 'success' });
      await loadSettings();
    } catch (err) {
      notify({
        title: 'Category creation failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCategory = async (cat: CategoryDto) => {
    try {
      await updateAdminCategoryApi(cat.id, {
        name: cat.name,
        description: cat.description ?? undefined,
        defaultTeamId: cat.defaultTeamId,
        active: !cat.active,
      });
      notify({
        title: `${cat.name} ${cat.active ? 'disabled' : 'enabled'}`,
        variant: 'info',
      });
      await loadSettings();
    } catch (err) {
      notify({
        title: 'Update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleSavePolicy = async (policy: SlaPolicyDto) => {
    const draft = policyDrafts[policy.id];
    if (!draft) return;
    setSaving(true);
    try {
      await updateAdminSlaPolicyApi(policy.id, {
        responseTargetMinutes: Number(draft.response),
        resolutionTargetMinutes: Number(draft.resolution),
        active: draft.active,
      });
      notify({
        title: `Updated ${policy.priority} SLA policy`,
        variant: 'success',
      });
      await loadSettings();
    } catch (err) {
      notify({
        title: 'SLA update rejected',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const categoryColumns: TableColumn<CategoryDto>[] = [
    {
      key: 'name',
      header: 'Category',
      render: (row) => (
        <div>
          <p className="font-medium text-white">{row.name}</p>
          <p className="text-xs text-slate-400">{row.description ?? '—'}</p>
        </div>
      ),
    },
    {
      key: 'team',
      header: 'Default Routing Team',
      render: (row) => (
        <span className="text-xs text-slate-300">{row.defaultTeamName ?? 'None'}</span>
      ),
    },
    {
      key: 'active',
      header: 'Status',
      render: (row) => (
        <Badge tone={row.active ? 'success' : 'neutral'}>
          {row.active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (row) => (
        <Button variant="outline" size="sm" onClick={() => void handleToggleCategory(row)}>
          {row.active ? 'Disable' : 'Enable'}
        </Button>
      ),
    },
  ];

  return (
    <AppShell
      pageTitle="Categories & SLA Policies"
      pageSubtitle="Configure support categories, team routing, and priority SLA targets"
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void logout().then(() => navigate('/login', { replace: true }))}
      topBarActions={
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadSettings()}
          loading={loading}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh
        </Button>
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {error && (
          <Alert variant="error" title="Settings Error">
            {error}
          </Alert>
        )}

        <Card>
          <CardHeader
            title="SLA Policy Targets (Business Minutes)"
            subtitle="Business day = 9 hours (540 min, Mon–Fri 09:00–18:00). Resolution target must be >= response target."
          />
          <CardBody className="space-y-3">
            {policies.map((policy) => {
              const draft = policyDrafts[policy.id] ?? {
                response: String(policy.responseTargetMinutes),
                resolution: String(policy.resolutionTargetMinutes),
                active: policy.active,
              };
              return (
                <div
                  key={policy.id}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-4 sm:items-end"
                >
                  <div>
                    <p className="mb-1 text-xs text-slate-400">Priority Tier</p>
                    <PriorityBadge priority={policy.priority} />
                  </div>
                  <Input
                    label="First Response (min)"
                    type="number"
                    min={15}
                    value={draft.response}
                    onChange={(e) =>
                      setPolicyDrafts((prev) => ({
                        ...prev,
                        [policy.id]: { ...draft, response: e.target.value },
                      }))
                    }
                  />
                  <Input
                    label="Resolution (min)"
                    type="number"
                    min={30}
                    value={draft.resolution}
                    onChange={(e) =>
                      setPolicyDrafts((prev) => ({
                        ...prev,
                        [policy.id]: { ...draft, resolution: e.target.value },
                      }))
                    }
                  />
                  <Button
                    variant="secondary"
                    loading={saving}
                    onClick={() => void handleSavePolicy(policy)}
                    leftIcon={<Save className="h-3.5 w-3.5" />}
                  >
                    Save Policy
                  </Button>
                </div>
              );
            })}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Support Categories"
            subtitle="Active categories appear on the Create Ticket form"
            action={
              <Button
                size="sm"
                onClick={() => setCategoryModalOpen(true)}
                leftIcon={<PlusCircle className="h-3.5 w-3.5" />}
              >
                New Category
              </Button>
            }
          />
          <CardBody>
            <DataTable
              columns={categoryColumns}
              data={categories}
              getRowKey={(row) => row.id}
              loading={loading}
              caption="Support categories"
            />
          </CardBody>
        </Card>
      </div>

      <Modal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title="Create Support Category"
      >
        <form onSubmit={(e) => void handleCreateCategory(e)} className="space-y-3">
          <Input
            label="Category Name"
            requiredMark
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
          />
          <Input
            label="Description"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
          />
          <Select
            label="Default Support Team"
            value={catTeamId}
            onChange={(e) => setCatTeamId(e.target.value)}
            placeholderOption="None"
            options={teams.map((t) => ({ value: String(t.id), label: t.name }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCategoryModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Category
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
