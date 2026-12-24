import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Card, CardBody } from '../components/ui';

export function UnauthorizedPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
      <Card className="max-w-md w-full text-center">
        <CardBody className="space-y-4 py-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold text-white">Access Restricted (403)</h1>
          <p className="text-sm text-slate-400">
            Your account role does not permit access to this workspace resource.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/app"
              className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500"
            >
              Return to Workspace
            </Link>
            <Link
              to="/"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              Home
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
