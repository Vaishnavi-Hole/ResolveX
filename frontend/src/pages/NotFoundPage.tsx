import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Card, CardBody } from '../components/ui';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
      <Card className="max-w-md w-full text-center">
        <CardBody className="space-y-4 py-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold text-white">Page Not Found (404)</h1>
          <p className="text-sm text-slate-400">
            The requested ResolveX route does not exist or has been moved.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/"
              className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500"
            >
              Go to Home
            </Link>
            <Link
              to="/login"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              Sign in
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
