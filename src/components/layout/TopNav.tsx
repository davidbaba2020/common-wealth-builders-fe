import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { noticeApi, userNotificationApi } from '../../api/services';
import { format } from 'date-fns';
import { Card } from '../common/Card';
import { LogOut } from 'lucide-react';

export function TopNav() {
  const { user, logout } = useAuthStore();
  const queryClient = useQueryClient();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);

  // Fetch public notices for the dropdown
  const { data: notices = [] } = useQuery({
    queryKey: ['public-notices-user'],
    queryFn: () => noticeApi.getPublic(0),
    enabled: !!user,
  });

  // Derive unread notice count directly from the list — no extra endpoint needed
  const unreadNoticeCount = notices.filter((n: any) => !n.read && !n.isRead).length;

  // Fetch user notifications
  const { data: notifications, refetch: refetchNotifications } = useQuery({
    queryKey: ['user-notifications', user?.id],
    queryFn: () =>
      user
        ? userNotificationApi.getAll(user.id, 0)
        : Promise.resolve([]),
    enabled: !!user,
  });

  // Fetch unread notification count (bell badge)
  const { data: unreadCount = { unread: 0 } } = useQuery({
    queryKey: ['unread-count', user?.id],
    queryFn: () => userNotificationApi.getUnreadCount(user?.id || 0),
    enabled: !!user,
  });

  // Mark notification as read
  const markAsReadMutation = useMutation({
    mutationFn: (id: number) => userNotificationApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-notifications', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['unread-count', user?.id] });
    },
  });

  // Mark notice as read
  const markNoticeAsReadMutation = useMutation({
    mutationFn: (id: number) => noticeApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['public-notices-user'] });
    },
  });

  return (
    <div className="bg-white border-b shadow-sm px-4 py-3 flex justify-between items-center">
      {/* Left: Logo */}
      <Link to="/" className="text-xl font-bold text-indigo-600">
        MyApp
      </Link>

      {/* Right: actions */}
      <div className="flex items-center space-x-4">

        {/* Notices 📢 */}
        <div className="relative">
          <button
            onClick={() => setNoticesOpen((prev) => !prev)}
            className="relative p-2 rounded hover:bg-gray-100"
          >
            📢
          </button>

          {noticesOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white border rounded shadow-lg z-50 max-h-96 overflow-y-auto">
              {notices.length === 0 && (
                <p className="p-4 text-sm text-gray-500">No recent updates.</p>
              )}
              {notices.slice(0, 10).map((n: any) => (
                <div
                  key={n.id}
                  onClick={() => markNoticeAsReadMutation.mutate(n.id)}
                  className="cursor-pointer"
                >
                  <Card className="p-3 mb-2">
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-medium">{n.title}</div>
                        <div className="text-xs text-gray-500">
                          {n.authorName} •{' '}
                          {format(new Date(n.createdDate), 'PPP')}
                        </div>
                      </div>
                      {n.pinned && <div className="text-sm">📌</div>}
                    </div>
                    <div className="mt-1 text-sm text-gray-700">{n.content}</div>
                  </Card>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notifications 🔔 */}
        <div className="relative">
          <button
            onClick={() => setNotificationsOpen((prev) => !prev)}
            className="relative p-2 rounded hover:bg-gray-100"
          >
            🔔
            {unreadCount.unread > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-4 h-4 flex items-center justify-center rounded-full">
                {unreadCount.unread}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-96 bg-white border rounded shadow-lg z-50 max-h-96 overflow-y-auto">
              {(!notifications || notifications.length === 0) && (
                <p className="p-4 text-sm text-gray-500">No new notifications.</p>
              )}
              {(notifications ?? []).slice(0, 15).map((n: any) => (
                <div
                  key={n.id}
                  onClick={() => markAsReadMutation.mutate(n.id)}
                  className="cursor-pointer"
                >
                  <Card className={`${!n.read ? 'bg-gray-100' : ''}`}>
                    <div className="font-medium">{n.title}</div>
                    <div className="text-sm text-gray-500">
                      {format(new Date(n.createdDate), 'PPP')}
                    </div>
                    <div className="mt-1 text-gray-700">{n.content}</div>
                  </Card>
                </div>
              ))}
              {notifications && notifications.length >= 15 && (
                <div
                  className="p-2 text-center text-sm text-indigo-600 cursor-pointer"
                  onClick={() => refetchNotifications()}
                >
                  Load more
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Profile */}
        <Link to="/profile" className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold">
            {user?.userName?.charAt(0)?.toUpperCase()}
          </div>
          <span className="hidden sm:inline">
            {user?.fullName || user?.userName}
          </span>
        </Link>
        <button
            onClick={logout}
            className={`flex items-center text-sm text-red-600 rounded-lg hover:bg-red-50`}
          >
            <LogOut size={18} />
          </button>
      </div>
    </div>
  );
}