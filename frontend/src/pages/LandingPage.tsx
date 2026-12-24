import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  Layers,
  Lock,
  Shield,
  Ticket,
  Users,
  Wrench,
} from 'lucide-react';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Badge, Card, CardBody } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useBackendHealth } from '../hooks/useBackendHealth';

const LIFECYCLE_STEPS = [
  {
    step: '01',
    title: 'Report',
    description:
      'Employees submit hardware, network, software, or access issues with impact, urgency, and attachments.',
    icon: <Ticket className="h-5 w-5 text-cyan-300" />,
  },
  {
    step: '02',
    title: 'Triage & Assign',
    description:
      'Requests receive unique IDs (e.g., RX-2026-000125) and route to permitted support teams and agents.',
    icon: <Layers className="h-5 w-5 text-violet-300" />,
  },
  {
    step: '03',
    title: 'Investigate',
    description:
      'Agents collaborate using private internal notes, send public updates, and request details when needed.',
    icon: <Wrench className="h-5 w-5 text-cyan-300" />,
  },
  {
    step: '04',
    title: 'Resolve & Confirm',
    description:
      'Resolutions require a documented summary. Employees confirm closure or reopen with a reason.',
    icon: <FileCheck2 className="h-5 w-5 text-emerald-300" />,
  },
];

const ROLE_CARDS = [
  {
    role: 'Employee Portal',
    tone: 'cyan' as const,
    icon: <Users className="h-5 w-5 text-cyan-300" />,
    points: [
      'Create and track personal IT tickets in real time',
      'Reply to support requests and upload permitted files',
      'Search approved Knowledge Base solutions before filing',
    ],
  },
  {
    role: 'Support Agent Workspace',
    tone: 'violet' as const,
    icon: <Shield className="h-5 w-5 text-violet-300" />,
    points: [
      'Manage assigned and permitted team queues cleanly',
      'Keep internal troubleshooting notes isolated from employees',
      'Enforce validated status transitions and resolution summaries',
    ],
  },
  {
    role: 'Administrator Console',
    tone: 'warning' as const,
    icon: <Lock className="h-5 w-5 text-amber-300" />,
    points: [
      'Configure users, support teams, categories, and SLA policies',
      'Monitor operational queues and SLA deadline risk',
      'Preserve immutable status, assignment, and audit history',
    ],
  },
];

const SAMPLE_SLA_TARGETS = [
  { priority: 'Low', response: '2 business days', resolution: '5 business days' },
  { priority: 'Medium', response: '1 business day', resolution: '3 business days' },
  { priority: 'High', response: '4 business hours', resolution: '1 business day' },
  { priority: 'Critical', response: '1 business hour', resolution: '4 business hours' },
];

export function LandingPage() {
  const { state: healthState } = useBackendHealth();
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <BrandLogo to="/" showTagline />
          <nav aria-label="Public navigation" className="flex items-center gap-3">
            <a
              href="#workflow"
              className="hidden text-sm font-medium text-slate-300 transition hover:text-white sm:inline-block"
            >
              Workflow
            </a>
            <a
              href="#roles"
              className="hidden text-sm font-medium text-slate-300 transition hover:text-white sm:inline-block"
            >
              Roles
            </a>
            <Link
              to={isAuthenticated ? '/app' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-violet-950/60 transition hover:bg-violet-500"
            >
              {isAuthenticated ? 'Open Workspace' : 'Sign in'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-800/70">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-24 h-80 bg-gradient-to-b from-violet-600/15 via-cyan-500/5 to-transparent blur-3xl"
          />
          <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="violet">Enterprise IT Support Operations</Badge>
              {healthState.status === 'loading' && (
                <Badge tone="neutral" icon={<Activity className="h-3 w-3 animate-pulse" />}>
                  Checking API status...
                </Badge>
              )}
              {healthState.status === 'up' && (
                <Badge tone="success" icon={<CheckCircle2 className="h-3 w-3" />}>
                  API Online · {healthState.data.service}
                </Badge>
              )}
              {healthState.status === 'down' && (
                <Badge tone="warning" icon={<Activity className="h-3 w-3" />}>
                  API Offline (UI ready)
                </Badge>
              )}
            </div>

            <h1 className="mt-6 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
              Centralize every IT request. Resolve issues with clear ownership and SLA visibility.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              ResolveX replaces scattered emails and chat pings with structured ticket lifecycles,
              role-enforced queues, private agent notes, searchable knowledge articles, and
              auditable service targets.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition hover:bg-violet-500"
              >
                Sign in to ResolveX
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/app"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-cyan-500/40 hover:bg-slate-800"
              >
                <BookOpen className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                Explore Workspace Shell
              </Link>
            </div>
          </div>
        </section>

        {/* Lifecycle Section */}
        <section id="workflow" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
              End-to-End Lifecycle
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Accountable from first report to confirmed closure
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {LIFECYCLE_STEPS.map((item) => (
              <Card key={item.step} className="h-full">
                <CardBody className="flex h-full flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-slate-400">
                        STEP {item.step}
                      </span>
                      <div className="rounded-lg bg-slate-800/80 p-2">{item.icon}</div>
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-white">{item.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">
                      {item.description}
                    </p>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        </section>

        {/* Role Capabilities */}
        <section
          id="roles"
          className="border-y border-slate-800/70 bg-slate-900/30 py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-violet-300">
                Role-Enforced Security
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Tailored workspaces backed by server-side authorization
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-3">
              {ROLE_CARDS.map((card) => (
                <Card key={card.role}>
                  <CardBody className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="rounded-lg bg-slate-800 p-2">{card.icon}</div>
                        <h3 className="text-base font-semibold text-white">{card.role}</h3>
                      </div>
                      <Badge tone={card.tone}>RBAC</Badge>
                    </div>
                    <ul className="space-y-2.5 text-xs leading-relaxed text-slate-300">
                      {card.points.map((point) => (
                        <li key={point} className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </CardBody>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Configurable SLA Reference */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <Card>
            <CardBody className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cyan-300">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Service Level Targets
                </div>
                <h2 className="mt-2 text-xl font-semibold text-white">
                  Configurable priority SLAs
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  Administrators configure response and resolution targets per priority. Targets
                  below illustrate the default demo policy and can be updated in the Admin console.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
                {SAMPLE_SLA_TARGETS.map((row) => (
                  <div
                    key={row.priority}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
                  >
                    <p className="text-xs font-semibold text-white">{row.priority}</p>
                    <p className="mt-2 text-[11px] text-slate-400">First response</p>
                    <p className="text-xs font-medium text-cyan-300">{row.response}</p>
                    <p className="mt-2 text-[11px] text-slate-400">Resolution</p>
                    <p className="text-xs font-medium text-violet-300">{row.resolution}</p>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 bg-slate-950 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-400 sm:px-6">
          <p>ResolveX · Report. Track. Resolve.</p>
          <p>Independent portfolio project · Synthetic demo data only</p>
        </div>
      </footer>
    </div>
  );
}
