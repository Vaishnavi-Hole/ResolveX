import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, RefreshCw, Shield, Users } from 'lucide-react';
import {
  createAdminTeamApi,
  createAdminUserApi,
  fetchAdminAuditEventsApi,
  fetchAdminTeamsApi,
  fetchAdminUsersApi,
  updateAdminTeamApi,
  updateAdminUserApi,
} from '../api/admin';
import { AppShell } from '../components/layout/AppShell';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  DataTable,
  Input,
  Modal,
  Pagination,
  RoleBadge,
  Select,
  type TableColumn,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type { AdminTeamDto, AuditEventDto, UserProfile } from '../types/api';
import type { UserRole } from '../types/ui';

export function AdminUsersTeamsPage() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [teams, setTeams] = useState<AdminTeamDto[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEventDto[]>([]);
  const [auditPage, setAuditPage] = useState(0);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [auditTotalItems, setAuditTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create user modal
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    employeeCode: '',
    fullName: '',
    email: '',
    password: '',
    role: 'EMPLOYEE' as UserRole,
    department: '',
  });
  const [saving, setSaving] = useState(false);

  // Role/status confirmation modal
  const [toggleTarget, setToggleTarget] = useState<UserProfile | null>(null);

  // Create team & edit members
  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDesc, setNewTeamDesc] = useState('');
  const [editingTeam, setEditingTeam] = useState<AdminTeamDto | null>(null);
  const [selectedMemberIds, setSelectedMemberIds] = useState<number[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [userList, teamList, auditRes] = await Promise.all([
        fetchAdminUsersApi(),
        fetchAdminTeamsApi(),
        fetchAdminAuditEventsApi(auditPage, 8),
      ]);
      setUsers(userList);
      setTeams(teamList);
      setAuditEvents(auditRes.content);
      setAuditTotalPages(Math.max(auditRes.totalPages, 1));
      setAuditTotalItems(auditRes.totalElements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console data.');
    } finally {
      setLoading(false);
    }
  }, [auditPage]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!user) return null;

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createAdminUserApi(newUser);
      setCreateUserOpen(false);
      setNewUser({
        employeeCode: '',
        fullName: '',
        email: '',
        password: '',
        role: 'EMPLOYEE',
        department: '',
      });
      notify({ title: 'User account created', variant: 'success' });
      await loadAll();
    } catch (err) {
      notify({
        title: 'Could not create user',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (target: UserProfile, role: UserRole) => {
    try {
      await updateAdminUserApi(target.id, { role });
      notify({ title: `Updated ${target.fullName} to ${role}`, variant: 'success' });
      await loadAll();
    } catch (err) {
      notify({
        title: 'Role change rejected',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleConfirmToggleActive = async () => {
    if (!toggleTarget) return;
    setSaving(true);
    try {
      await updateAdminUserApi(toggleTarget.id, { active: !toggleTarget.active });
      notify({
        title: `${toggleTarget.fullName} ${toggleTarget.active ? 'deactivated' : 'reactivated'}`,
        variant: 'info',
      });
      setToggleTarget(null);
      await loadAll();
    } catch (err) {
      notify({
        title: 'Action rejected',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createAdminTeamApi({ name: newTeamName, description: newTeamDesc });
      setCreateTeamOpen(false);
      setNewTeamName('');
      setNewTeamDesc('');
      notify({ title: 'Support team created', variant: 'success' });
      await loadAll();
    } catch (err) {
      notify({
        title: 'Could not create team',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMembers = async () => {
    if (!editingTeam) return;
    setSaving(true);
    try {
      await updateAdminTeamApi(editingTeam.id, { memberIds: selectedMemberIds });
      setEditingTeam(null);
      notify({ title: 'Team members updated', variant: 'success' });
      await loadAll();
    } catch (err) {
      notify({
        title: 'Member update failed',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const staffCandidates = users.filter((u) => u.role === 'AGENT' || u.role === 'ADMIN');

  const userColumns: TableColumn<UserProfile>[] = [
    {
      key: 'name',
      header: 'User',
      render: (row) => (
        <div>
          <p className="font-medium text-white">{row.fullName}</p>
          <p className="text-xs text-slate-400">
            {row.email} · {row.employeeCode}
          </p>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (row) => <span className="text-xs text-slate-300">{row.department}</span>,
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <div className="flex items-center gap-2">
          <RoleBadge role={row.role} />
          <select
            aria-label={`Change role for ${row.fullName}`}
            value={row.role}
            onChange={(e) => void handleRoleChange(row, e.target.value as UserRole)}
            className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
          >
            <option value="EMPLOYEE">EMPLOYEE</option>
            <option value="AGENT">AGENT</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge tone={row.active ? 'success' : 'danger'}>
          {row.active ? 'Active' : 'Deactivated'}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (row) => (
        <Button
          variant={row.active ? 'outline' : 'secondary'}
          size="sm"
          disabled={row.id === user.id}
          onClick={() => setToggleTarget(row)}
        >
          {row.active ? 'Deactivate' : 'Reactivate'}
        </Button>
      ),
    },
  ];

  const auditColumns: TableColumn<AuditEventDto>[] = [
    {
      key: 'time',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-400">
          {new Date(row.createdAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => <span className="text-xs font-medium text-white">{row.actorName}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <Badge tone="cyan">
          {row.entityType} · {row.action}
        </Badge>
      ),
    },
    {
      key: 'metadata',
      header: 'Details',
      render: (row) => (
        <span className="font-mono text-xs text-slate-300">{row.safeMetadata ?? '—'}</span>
      ),
    },
  ];

  return (
    <AppShell
      pageTitle="Users, Support Teams & Audit Log"
      pageSubtitle="Administrator user provisioning, RBAC roles, team membership, and audit history"
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void logout().then(() => navigate('/login', { replace: true }))}
      topBarActions={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadAll()}
            loading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setCreateUserOpen(true)}
            leftIcon={<PlusCircle className="h-3.5 w-3.5" />}
          >
            Add User
          </Button>
        </div>
      }
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {error && (
          <Alert variant="error" title="Admin Console Error">
            {error}
          </Alert>
        )}

        <Card>
          <CardHeader
            title="Organization Directory"
            subtitle="Deactivate users instead of deleting records to preserve audit integrity"
          />
          <CardBody>
            <DataTable
              columns={userColumns}
              data={users}
              getRowKey={(row) => row.id}
              loading={loading}
              caption="Organization user directory"
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Support Teams"
            subtitle="Route categories to teams and manage eligible agent memberships"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCreateTeamOpen(true)}
                leftIcon={<Users className="h-3.5 w-3.5" />}
              >
                New Team
              </Button>
            }
          />
          <CardBody>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {teams.map((team) => (
                <div
                  key={team.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">{team.name}</h3>
                      <p className="text-xs text-slate-400">
                        {team.description ?? 'No description'}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingTeam(team);
                        setSelectedMemberIds(team.members.map((m) => m.id));
                      }}
                    >
                      Members ({team.members.length})
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {team.members.length === 0 ? (
                      <span className="text-xs text-slate-500">No members assigned</span>
                    ) : (
                      team.members.map((m) => (
                        <Badge key={m.id} tone="violet" icon={<Shield className="h-3 w-3" />}>
                          {m.fullName}
                        </Badge>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="System Audit History"
            subtitle="Immutable log of configuration, user, and ticket lifecycle events"
          />
          <CardBody>
            <DataTable
              columns={auditColumns}
              data={auditEvents}
              getRowKey={(row) => row.id}
              loading={loading}
              emptyTitle="No audit events yet"
              emptyDescription="Administrative and ticket mutations will appear here."
              caption="Audit log events"
            />
            <Pagination
              page={auditPage}
              totalPages={auditTotalPages}
              totalItems={auditTotalItems}
              onPageChange={setAuditPage}
            />
          </CardBody>
        </Card>
      </div>

      {/* Create User Modal */}
      <Modal
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        title="Provision New User"
        description="Creates an active ResolveX account with BCrypt-hashed credentials."
      >
        <form onSubmit={(e) => void handleCreateUser(e)} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Employee Code"
              requiredMark
              placeholder="RX-EMP-105"
              value={newUser.employeeCode}
              onChange={(e) => setNewUser({ ...newUser, employeeCode: e.target.value })}
            />
            <Input
              label="Full Name"
              requiredMark
              value={newUser.fullName}
              onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
            />
          </div>
          <Input
            label="Work Email"
            type="email"
            requiredMark
            value={newUser.email}
            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Role"
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
              options={[
                { value: 'EMPLOYEE', label: 'Employee' },
                { value: 'AGENT', label: 'Support Agent' },
                { value: 'ADMIN', label: 'Administrator' },
              ]}
            />
            <Input
              label="Department"
              requiredMark
              value={newUser.department}
              onChange={(e) => setNewUser({ ...newUser, department: e.target.value })}
            />
          </div>
          <Input
            label="Temporary Password"
            type="password"
            requiredMark
            hint="Minimum 8 characters"
            value={newUser.password}
            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateUserOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create User
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Team Modal */}
      <Modal
        open={createTeamOpen}
        onClose={() => setCreateTeamOpen(false)}
        title="Create Support Team"
      >
        <form onSubmit={(e) => void handleCreateTeam(e)} className="space-y-3">
          <Input
            label="Team Name"
            requiredMark
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
          />
          <Input
            label="Description"
            value={newTeamDesc}
            onChange={(e) => setNewTeamDesc(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateTeamOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Team
            </Button>
          </div>
        </form>
      </Modal>

      {/* Team Members Modal */}
      <Modal
        open={editingTeam !== null}
        onClose={() => setEditingTeam(null)}
        title={editingTeam ? `Manage Members · ${editingTeam.name}` : 'Manage Members'}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingTeam(null)}>
              Cancel
            </Button>
            <Button onClick={() => void handleSaveMembers()} loading={saving}>
              Save Members
            </Button>
          </>
        }
      >
        <div className="space-y-2">
          {staffCandidates.map((staff) => {
            const checked = selectedMemberIds.includes(staff.id);
            return (
              <label
                key={staff.id}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedMemberIds((prev) => [...prev, staff.id]);
                      } else {
                        setSelectedMemberIds((prev) => prev.filter((id) => id !== staff.id));
                      }
                    }}
                  />
                  <span className="font-medium text-white">{staff.fullName}</span>
                </span>
                <RoleBadge role={staff.role} />
              </label>
            );
          })}
        </div>
      </Modal>

      <ConfirmDialog
        open={toggleTarget !== null}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => void handleConfirmToggleActive()}
        destructive={toggleTarget?.active}
        title={
          toggleTarget?.active
            ? `Deactivate ${toggleTarget.fullName}?`
            : `Reactivate ${toggleTarget?.fullName}?`
        }
        message={
          toggleTarget?.active
            ? 'Deactivated accounts can no longer sign in or use existing tokens, while historical tickets and audit logs remain intact.'
            : 'Reactivating allows this user to sign in again.'
        }
        confirmLabel={toggleTarget?.active ? 'Deactivate' : 'Reactivate'}
        loading={saving}
      />
    </AppShell>
  );
}
