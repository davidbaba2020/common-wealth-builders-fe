import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { userNotificationApi } from '../../api/services';
import { useAuthStore } from '../../stores/authStore';
import { UserNotification } from '../../types';
import { format } from 'date-fns';
import { Button } from '../../components/common/Button';
import toast from 'react-hot-toast';
import { Bell, CheckCheck, Inbox, AlertCircle } from 'lucide-react';

const TYPE_STYLES: Record<UserNotification['type'], { label: string; color: string }> = {
  PAYMENT_VERIFIED: { label: 'Payment Verified', color: 'bg-green-100 text-green-800' },
  PAYMENT_REJECTED: { label: 'Payment Rejected', color: 'bg-red-100 text-red-800' },
  ROLE_ASSIGNED:    { label: 'Role Assigned',    color: 'bg-blue-100 text-blue-800'  },
  ROLE_REMOVED:     { label: 'Role Removed',     color: 'bg-orange-100 text-orange-800' },
  GENERAL:          { label: 'General',           color: 'bg-gray-100 text-gray-700'  },
};

const PAGE_SIZE = 10;

export default function Notifications() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);

  const userId = user?.id;

  // Backend returns a flat array, not a PageResponse
  const { data: allNotifications = [], isLoading, isError, error } = useQuery({
    queryKey: ['user-notifications-page', userId],
    queryFn: () => userNotificationApi.getAll(userId!, 0),
    enabled: !!userId && userId > 0,
    staleTime: 0,
  });

  const { data: unreadData } = useQuery({
    queryKey: ['unread-count', userId],
    queryFn: () => userNotificationApi.getUnreadCount(userId!),
    enabled: !!userId && userId > 0,
  });

  const unreadCount = unreadData?.unread ?? 0;

  // Client-side pagination over the flat array
  const totalPages = Math.max(1, Math.ceil(allNotifications.length / PAGE_SIZE));
  const notifications = allNotifications.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const hasUnread = notifications.some((n) => !n.read);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['user-notifications-page', userId] });
    queryClient.invalidateQueries({ queryKey: ['unread-count', userId] });
    // keep TopNav bell in sync
    queryClient.invalidateQueries({ queryKey: ['user-notifications', userId] });
  };

  const markOneMutation = useMutation({
    mutationFn: (id: number) => userNotificationApi.markAsRead(id),
    onSuccess: invalidate,
    onError: () => toast.error('Could not mark notification as read'),
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      const unread = allNotifications.filter((n) => !n.read);
      if (unread.length === 0) return;
      await Promise.all(unread.map((n) => userNotificationApi.markAsRead(n.id)));
    },
    onSuccess: () => {
      invalidate();
      toast.success('All notifications marked as read');
    },
    onError: () => toast.error('Could not mark all as read'),
  });

  const handleRowClick = (n: UserNotification) => {
    if (!n.read && !markOneMutation.isPending) {
      markOneMutation.mutate(n.id);
    }
  };

  if (isError) {
    return (
      <div className="space-y-6">
        <PageHeader unreadCount={unreadCount} hasUnread={false} onMarkAll={() => {}} markAllPending={false} />
        <div className="flex flex-col items-center justify-center py-24 text-red-400 space-y-3">
          <AlertCircle size={40} />
          <p className="text-base font-medium">Failed to load notifications</p>
          <p className="text-sm text-gray-500">{(error as Error)?.message ?? 'Unexpected error'}</p>
          <Button variant="outline" size="sm" onClick={invalidate}>Retry</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        unreadCount={unreadCount}
        hasUnread={hasUnread}
        onMarkAll={() => markAllMutation.mutate()}
        markAllPending={markAllMutation.isPending}
      />

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-gray-400">
          <Inbox size={48} className="mb-4 opacity-40" />
          <p className="text-lg font-medium">No notifications yet</p>
          <p className="text-sm mt-1">You're all caught up!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => {
            const style = TYPE_STYLES[n.type] ?? TYPE_STYLES.GENERAL;
            const isPending = markOneMutation.isPending && markOneMutation.variables === n.id;

            return (
              <div
                key={n.id}
                onClick={() => handleRowClick(n)}
                className={[
                  'flex items-start justify-between gap-4 p-4 rounded-lg border transition-all duration-150',
                  !n.read
                    ? 'bg-indigo-50 border-indigo-200 cursor-pointer hover:bg-indigo-100'
                    : 'bg-white border-gray-100 opacity-70',
                  isPending ? 'opacity-50 pointer-events-none' : '',
                ].join(' ')}
              >
                <div className="flex items-start gap-3 min-w-0">
                  {/* unread dot */}
                  <div className="mt-2 shrink-0">
                    <span
                      className={`block w-2.5 h-2.5 rounded-full transition-colors ${
                        !n.read ? 'bg-indigo-500' : 'bg-gray-200'
                      }`}
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <p className={`text-sm font-semibold ${!n.read ? 'text-gray-900' : 'text-gray-500'}`}>
                        {n.title}
                      </p>
                      <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${style.color}`}>
                        {style.label}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 leading-snug">{n.content}</p>
                    <p className="mt-1.5 text-xs text-gray-400">
                      {format(new Date(n.createdDate), "dd MMM yyyy 'at' h:mm a")}
                    </p>
                  </div>
                </div>

                {!n.read && (
                  <span className="shrink-0 mt-1 text-xs text-indigo-400 font-medium whitespace-nowrap">
                    {isPending ? 'Marking…' : 'Click to read'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center space-x-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
          >
            Previous
          </Button>
          <span className="text-sm text-gray-600">
            Page {page + 1} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

function PageHeader({
  unreadCount,
  hasUnread,
  onMarkAll,
  markAllPending,
}: {
  unreadCount: number;
  hasUnread: boolean;
  onMarkAll: () => void;
  markAllPending: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center space-x-3">
        <Bell className="text-indigo-600" size={24} />
        <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
        {unreadCount > 0 && (
          <span className="px-2 py-0.5 text-xs font-semibold bg-red-100 text-red-700 rounded-full">
            {unreadCount} unread
          </span>
        )}
      </div>
      {hasUnread && (
        <Button variant="outline" size="sm" onClick={onMarkAll} isLoading={markAllPending}>
          <CheckCheck size={15} className="mr-1.5" />
          Mark all as read
        </Button>
      )}
    </div>
  );
}