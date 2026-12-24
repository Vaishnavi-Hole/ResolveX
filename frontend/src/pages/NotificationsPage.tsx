import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import {
  fetchNotificationsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from '../api/notifications';
import { AppShell } from '../components/layout/AppShell';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Pagination,
  Skeleton,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import type { NotificationDto } from '../types/api';

export function NotificationsPage() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [items, setItems] = useState<NotificationDto[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchNotificationsApi(unreadOnly, page, 12);
      setItems(res.content);
      setTotalPages(Math.max(res.totalPages, 1));
      setTotalItems(res.totalElements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, page]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  if (!user) return null;

  const handleMarkRead = async (item: NotificationDto) => {
    if (item.read) return;
    try {
      await markNotificationReadApi(item.id);
      await loadNotifications();
    } catch (err) {
      notify({
        title: 'Failed to mark notification read',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await markAllNotificationsReadApi();
      notify({
        title: `Marked ${res.updatedCount} notification(s) as read`,
        variant: 'success',
      });
      await loadNotifications();
    } catch (err) {
      notify({
        title: 'Failed to mark all read',
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  return (
    <AppShell
      pageTitle="Notification Center"
      pageSubtitle="Targeted updates for ticket creation, assignments, replies, and resolutions"
      userName={user.fullName}
      userEmail={user.email}
      userRole={user.role}
      onSignOut={() => void logout().then(() => navigate('/login', { replace: true }))}
      topBarActions={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadNotifications()}
            loading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleMarkAllRead()}
            leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
          >
            Mark All Read
          </Button>
        </div>
      }
    >
      <div className="mx-auto max-w-4xl space-y-5">
        {error && (
          <Alert variant="error" title="Notifications unavailable">
            {error}
          </Alert>
        )}

        <div className="flex gap-2">
          <Button
            variant={!unreadOnly ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              setPage(0);
              setUnreadOnly(false);
            }}
          >
            All Notifications
          </Button>
          <Button
            variant={unreadOnly ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              setPage(0);
              setUnreadOnly(true);
            }}
          >
            Unread Only
          </Button>
        </div>

        <Card>
          <CardHeader title="Activity Alerts" />
          <CardBody>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : items.length === 0 ? (
              <EmptyState
                icon={<Bell className="h-6 w-6" />}
                title={unreadOnly ? 'All caught up' : 'No notifications yet'}
                description="Ticket activity notifications targeting your account will appear here."
              />
            ) : (
              <ul className="space-y-3">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 transition ${
                      item.read
                        ? 'border-slate-800/80 bg-slate-950/50 text-slate-300'
                        : 'border-violet-500/40 bg-violet-500/10 text-white'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={item.read ? 'neutral' : 'violet'}>{item.type}</Badge>
                        {item.relatedTicketId && item.relatedTicketNumber && (
                          <Link
                            to={`/app/tickets/${item.relatedTicketId}`}
                            className="font-mono text-xs font-semibold text-cyan-300 hover:underline"
                          >
                            {item.relatedTicketNumber}
                          </Link>
                        )}
                      </div>
                      <p className="text-sm">{item.message}</p>
                      <p className="text-[11px] text-slate-400">
                        {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {!item.read && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handleMarkRead(item)}
                      >
                        Mark read
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={totalItems}
              onPageChange={setPage}
            />
          </CardBody>
        </Card>
      </div>
    </AppShell>
  );
}
