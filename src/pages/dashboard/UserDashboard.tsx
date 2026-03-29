import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useQuery } from '@tanstack/react-query';
import { noticeApi, userNotificationApi, paymentApi } from '../../api/services';
import { format, formatDistanceToNow } from 'date-fns';
import { PageResponse, UserNotification } from '../../types';
import {
  Bell,
  Megaphone,
  CreditCard,
  ArrowUpRight,
  ChevronRight,
  Wallet,
  CheckCircle2,
  Clock,
  TrendingUp,
  LifeBuoy,
  User,
  Plus,
} from 'lucide-react';

// ─── Status badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; text: string; dot: string }> = {
    VERIFIED:  { bg: 'bg-emerald-50',  text: 'text-emerald-700', dot: 'bg-emerald-500' },
    APPROVED:  { bg: 'bg-emerald-50',  text: 'text-emerald-700', dot: 'bg-emerald-500' },
    PENDING:   { bg: 'bg-amber-50',    text: 'text-amber-700',   dot: 'bg-amber-500'   },
    REJECTED:  { bg: 'bg-red-50',      text: 'text-red-700',     dot: 'bg-red-500'     },
  };
  const s = map[status?.toUpperCase()] ?? map['PENDING'];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  icon: Icon,
  sub,
  accent,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  sub?: string;
  accent: string;
}) {
  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow duration-200">
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{label}</p>
        <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${accent}`}>
          <Icon size={15} className="text-white" />
        </span>
      </div>
      <p className="text-2xl font-bold text-gray-900 tracking-tight">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

// ─── Feed item ────────────────────────────────────────────────────────────────

function FeedItem({
  title,
  body,
  date,
  type = 'notification',
}: {
  title: string;
  body: string;
  date: string;
  type?: 'notification' | 'notice';
}) {
  return (
    <div className="flex gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors duration-150 group">
      <div
        className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center mt-0.5 ${
          type === 'notice' ? 'bg-indigo-50' : 'bg-amber-50'
        }`}
      >
        {type === 'notice' ? (
          <Megaphone size={13} className="text-indigo-500" />
        ) : (
          <Bell size={13} className="text-amber-500" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-800 truncate">{title}</p>
        <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{body}</p>
        <p className="text-[11px] text-gray-400 mt-1.5">
          {formatDistanceToNow(new Date(date), { addSuffix: true })}
        </p>
      </div>
      <ChevronRight
        size={14}
        className="text-gray-300 group-hover:text-gray-400 self-center flex-shrink-0 transition-colors"
      />
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function UserDashboard() {
  const { user } = useAuthStore();
  const [feedTab, setFeedTab] = useState<'notifications' | 'notices'>('notifications');

  // Public notices
  const { data: notices } = useQuery({
    queryKey: ['public-notices-user'],
    queryFn: () => noticeApi.getPublic(1),
    enabled: !!user,
  });

  // User notifications
  const { data: userNotifications } = useQuery<PageResponse<UserNotification>>({
    queryKey: ['user-notifications-user', user?.id],
    queryFn: async (): Promise<PageResponse<UserNotification>> => {
      if (!user?.id) {
        return { content: [], pageNumber: 0, pageSize: 0, totalElements: 0, totalPages: 0, first: true, last: true };
      }
      const notifications = await userNotificationApi.getAll(user.id);
      return {
        content: notifications,
        pageNumber: 0,
        pageSize: notifications.length,
        totalElements: notifications.length,
        totalPages: 1,
        first: true,
        last: true,
      };
    },
    enabled: !!user,
  });

  // User payments
  const { data: myPayments } = useQuery({
    queryKey: ['my-payments-user', user?.id],
    queryFn: () => (user ? paymentApi.getUserPayments(user.id, 0, 6) : Promise.resolve(null)),
    enabled: !!user,
  });

  const payments = myPayments?.content || [];
  const notifCount = userNotifications?.content?.length ?? 0;
  const noticeCount = notices?.length ?? 0;

  // Derived stats
  const totalPaid = payments.filter((p: any) => ['VERIFIED', 'APPROVED'].includes(p.status?.toUpperCase())).reduce((s: number, p: any) => s + p.amount, 0);
  const pendingPaid = payments.filter((p: any) => p.status?.toUpperCase() === 'PENDING').reduce((s: number, p: any) => s + p.amount, 0);

  const initials = (user?.fullName || user?.userName || '?')
    .split(' ')
    .slice(0, 2)
    .map((w: string) => w[0])
    .join('')
    .toUpperCase();

  return (
    <>
      {/* Font import */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Sans:wght@400;500;600&display=swap');
        .dash-root { font-family: 'DM Sans', sans-serif; }
        .dash-hero-name { font-family: 'DM Serif Display', serif; }
        .dash-fade-in { animation: dashFadeUp 0.45s ease both; }
        .dash-fade-in:nth-child(1) { animation-delay: 0ms; }
        .dash-fade-in:nth-child(2) { animation-delay: 60ms; }
        .dash-fade-in:nth-child(3) { animation-delay: 120ms; }
        .dash-fade-in:nth-child(4) { animation-delay: 180ms; }
        .dash-fade-in:nth-child(5) { animation-delay: 240ms; }
        @keyframes dashFadeUp {
          from { opacity: 0; transform: translateY(14px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <div className="dash-root min-h-screen bg-[#F5F4F1]">
        <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">

          {/* ── Hero banner ──────────────────────────────────────────────── */}
          <div
            className="dash-fade-in relative rounded-3xl overflow-hidden px-8 py-8"
            style={{
              background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 60%, #1a1f3a 100%)',
            }}
          >
            {/* Decorative circles */}
            <div className="absolute top-0 right-0 w-72 h-72 rounded-full opacity-[0.06]"
              style={{ background: 'radial-gradient(circle, #f59e0b 0%, transparent 70%)', transform: 'translate(30%, -30%)' }} />
            <div className="absolute bottom-0 left-1/3 w-48 h-48 rounded-full opacity-[0.04]"
              style={{ background: 'radial-gradient(circle, #6366f1 0%, transparent 70%)', transform: 'translateY(40%)' }} />

            <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                {/* Avatar */}
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-bold text-xl flex-shrink-0"
                  style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)' }}
                >
                  {initials}
                </div>
                <div>
                  <p className="text-white/50 text-xs font-medium tracking-widest uppercase mb-0.5">
                    Member Dashboard
                  </p>
                  <h1 className="dash-hero-name text-white text-2xl leading-tight">
                    {user?.fullName || user?.userName}
                  </h1>
                  <p className="text-white/40 text-xs mt-0.5">{user?.email}</p>
                </div>
              </div>

              {/* CTA buttons */}
              <div className="flex items-center gap-2 sm:flex-col sm:items-end sm:gap-2">
                <Link
                  to="/payments/create"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-900 transition-all hover:opacity-90 active:scale-95"
                  style={{ background: 'linear-gradient(135deg, #fbbf24, #f59e0b)' }}
                >
                  <Plus size={15} />
                  Make Payment
                </Link>
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white/80 hover:text-white bg-white/10 hover:bg-white/15 transition-all"
                >
                  <User size={15} />
                  My Profile
                </Link>
              </div>
            </div>
          </div>

          {/* ── Stats strip ──────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: 'Total Payments',
                value: payments.length.toString(),
                sub: 'All time',
                icon: CreditCard,
                accent: 'bg-indigo-500',
              },
              {
                label: 'Verified Amount',
                value: `₦${totalPaid.toLocaleString()}`,
                sub: 'Confirmed',
                icon: CheckCircle2,
                accent: 'bg-emerald-500',
              },
              {
                label: 'Pending Amount',
                value: `₦${pendingPaid.toLocaleString()}`,
                sub: 'Awaiting approval',
                icon: Clock,
                accent: 'bg-amber-500',
              },
              {
                label: 'Notifications',
                value: notifCount.toString(),
                sub: `${noticeCount} new notices`,
                icon: Bell,
                accent: 'bg-violet-500',
              },
            ].map((s, i) => (
              <div key={i} className="dash-fade-in">
                <StatCard {...s} />
              </div>
            ))}
          </div>

          {/* ── Main grid ────────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

            {/* LEFT col: Feed ──────────────────────────────────────────── */}
            <div className="lg:col-span-2 dash-fade-in">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                {/* Tab header */}
                <div className="flex items-center justify-between px-5 pt-5 pb-0">
                  <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
                    <button
                      onClick={() => setFeedTab('notifications')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                        feedTab === 'notifications'
                          ? 'bg-white text-gray-900 shadow-sm'
                          : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      <Bell size={13} />
                      Notifications
                      {notifCount > 0 && (
                        <span className="ml-1 w-4 h-4 bg-amber-500 text-white rounded-full text-[10px] flex items-center justify-center font-bold">
                          {notifCount > 9 ? '9+' : notifCount}
                        </span>
                      )}
                    </button>
                    <button
                      onClick={() => setFeedTab('notices')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                        feedTab === 'notices'
                          ? 'bg-white text-gray-900 shadow-sm'
                          : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      <Megaphone size={13} />
                      Notices
                      {noticeCount > 0 && (
                        <span className="ml-1 w-4 h-4 bg-indigo-500 text-white rounded-full text-[10px] flex items-center justify-center font-bold">
                          {noticeCount > 9 ? '9+' : noticeCount}
                        </span>
                      )}
                    </button>
                  </div>
                  <Link
                    to="/notifications"
                    className="text-xs text-indigo-600 font-medium hover:underline"
                  >
                    View all
                  </Link>
                </div>

                {/* Feed list */}
                <div className="p-3 mt-2 space-y-0.5 min-h-[280px]">
                  {feedTab === 'notifications' && (
                    <>
                      {(userNotifications?.content?.length ?? 0) === 0 ? (
                        <EmptyFeed label="You're all caught up!" sub="No notifications right now." icon={Bell} />
                      ) : (
                        userNotifications?.content?.slice(0, 6).map((n) => (
                          <FeedItem
                            key={n.id}
                            title={n.title}
                            body={n.content}
                            date={n.createdDate}
                            type="notification"
                          />
                        ))
                      )}
                    </>
                  )}
                  {feedTab === 'notices' && (
                    <>
                      {(notices?.length ?? 0) === 0 ? (
                        <EmptyFeed label="No notices yet" sub="Public notices will appear here." icon={Megaphone} />
                      ) : (
                        notices?.slice(0, 6).map((n) => (
                          <FeedItem
                            key={n.id}
                            title={n.title}
                            body={n.content}
                            date={n.createdDate}
                            type="notice"
                          />
                        ))
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT col ───────────────────────────────────────────────── */}
            <div className="space-y-4 dash-fade-in">

              {/* Recent payments */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-indigo-50 flex items-center justify-center">
                      <Wallet size={14} className="text-indigo-600" />
                    </div>
                    <h3 className="text-sm font-semibold text-gray-800">Recent Payments</h3>
                  </div>
                  <Link
                    to="/payments/my"
                    className="text-xs text-indigo-600 font-medium hover:underline flex items-center gap-0.5"
                  >
                    View all <ArrowUpRight size={11} />
                  </Link>
                </div>

                {payments.length === 0 ? (
                  <EmptyFeed label="No payments yet" sub="Your payment history will show here." icon={CreditCard} compact />
                ) : (
                  <ul className="space-y-3">
                    {payments.slice(0, 5).map((p: any) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-2 py-2 border-b border-gray-50 last:border-0"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-gray-50 flex items-center justify-center flex-shrink-0">
                            <CreditCard size={13} className="text-gray-400" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-gray-800 truncate">
                              {p.paymentReference || `REF-${p.id}`}
                            </p>
                            <p className="text-[11px] text-gray-400">
                              {format(new Date(p.paymentDate), 'dd MMM yyyy')}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <span className="text-sm font-bold text-gray-800">
                            ₦{p.amount.toLocaleString()}
                          </span>
                          <StatusBadge status={p.status} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Quick links */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-7 h-7 rounded-lg bg-violet-50 flex items-center justify-center">
                    <TrendingUp size={14} className="text-violet-600" />
                  </div>
                  <h3 className="text-sm font-semibold text-gray-800">Quick Actions</h3>
                </div>
                <div className="space-y-2">
                  {[
                    { to: '/payments/create', label: 'Make a Payment', icon: Plus, color: 'text-indigo-600 bg-indigo-50' },
                    { to: '/payments/my', label: 'Payment History', icon: CreditCard, color: 'text-emerald-600 bg-emerald-50' },
                    { to: '/profile', label: 'Edit Profile', icon: User, color: 'text-amber-600 bg-amber-50' },
                    { to: '/support', label: 'Help & Support', icon: LifeBuoy, color: 'text-rose-600 bg-rose-50' },
                  ].map(({ to, label, icon: Icon, color }) => (
                    <Link
                      key={to}
                      to={to}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-50 transition-colors group"
                    >
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${color}`}>
                        <Icon size={13} />
                      </span>
                      <span className="text-sm font-medium text-gray-700 group-hover:text-gray-900 flex-1">
                        {label}
                      </span>
                      <ChevronRight size={13} className="text-gray-300 group-hover:text-gray-400 transition-colors" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyFeed({
  label,
  sub,
  icon: Icon,
  compact = false,
}: {
  label: string;
  sub: string;
  icon: React.ElementType;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? 'py-6' : 'py-12'}`}>
      <div className="w-10 h-10 rounded-2xl bg-gray-100 flex items-center justify-center mb-3">
        <Icon size={18} className="text-gray-400" />
      </div>
      <p className="text-sm font-medium text-gray-700">{label}</p>
      <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
    </div>
  );
}