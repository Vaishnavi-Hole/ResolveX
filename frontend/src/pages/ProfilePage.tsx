import { useNavigate } from 'react-router-dom';
import { Building2, KeyRound, Mail, UserCheck } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Badge, Card, CardBody, CardHeader, RoleBadge } from '../components/ui';
import { useAuth } from '../hooks/useAuth';

export function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  return (
    <AppShell
      pageTitle="Profile & Settings"
      pageSubtitle="Your verified organizational account details and role permissions"
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void logout().then(() => navigate('/login', { replace: true }))}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <Card>
          <CardHeader
            title={user.fullName}
            subtitle={`Employee Code: ${user.employeeCode}`}
            action={<RoleBadge role={user.role} />}
          />
          <CardBody className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <Mail className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              <div>
                <p className="text-xs text-slate-400">Work Email</p>
                <p className="font-medium text-white">{user.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <Building2 className="h-4 w-4 text-violet-300" aria-hidden="true" />
              <div>
                <p className="text-xs text-slate-400">Department</p>
                <p className="font-medium text-white">{user.department}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <UserCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              <div>
                <p className="text-xs text-slate-400">Account Status</p>
                <Badge tone={user.active ? 'success' : 'danger'}>
                  {user.active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <KeyRound className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <div>
                <p className="text-xs text-slate-400">Session Security</p>
                <p className="text-xs text-slate-200">Stateless JWT · Server RBAC Enforced</p>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>
    </AppShell>
  );
}
