import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BadgeCheck,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Edit3,
  Flag,
  Globe,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Settings,
  ShieldAlert,
  Star,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  createAdminCategory,
  deleteAdminReview,
  deleteAdminWebsite,
  fetchAdminCategories,
  fetchAdminOverview,
  fetchAdminReports,
  fetchAdminReviews,
  fetchAdminUserDetail,
  fetchAdminUsers,
  fetchAdminWebsites,
  fetchOwnerManagement,
  fetchSecurityEvents,
  fetchUserAuditLogs,
  updateAdminReport,
  updateAdminUser,
  updateAdminUserProfile,
  updateAdminWebsite,
  updateSecurityEvent,
  type AdminCategoryRow,
  type AdminOverview,
  type AdminReportRow,
  type AdminReviewRow,
  type AdminUserDetailResponse,
  type AdminUserRow,
  type AdminWebsiteRow,
  type OwnerManagementResponse,
  type SecurityMonitorResponse,
  type UserAuditLogRow,
} from '@/services/adminApi';
import { OwnerManagementSection } from '@/components/admin/OwnerManagementSection';

type OwnerTab =
  | 'overview'
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'all_websites'
  | 'users'
  | 'reviews'
  | 'reports'
  | 'security'
  | 'analytics'
  | 'settings'
  | 'owner_management';

export const AdminDashboardPage: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<OwnerTab>('overview');
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [websites, setWebsites] = useState<AdminWebsiteRow[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [newCatName, setNewCatName] = useState('');

  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<number, string>>({});
  const [editingWebsite, setEditingWebsite] = useState<AdminWebsiteRow | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const [securityData, setSecurityData] = useState<SecurityMonitorResponse | null>(null);
  const [securityQuery, setSecurityQuery] = useState('');
  const [securityNoteDrafts, setSecurityNoteDrafts] = useState<Record<number, string>>({});

  // User Management filter & detail state
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [userSort, setUserSort] = useState('newest');
  const [userAuditLogs, setUserAuditLogs] = useState<UserAuditLogRow[]>([]);
  const [selectedUserDetail, setSelectedUserDetail] = useState<AdminUserDetailResponse | null>(null);
  const [editingUserMode, setEditingUserMode] = useState(false);
  const [editUserFullName, setEditUserFullName] = useState('');
  const [editUserUsername, setEditUserUsername] = useState('');
  const [editUserBio, setEditUserBio] = useState('');
  const [editUserAvatar, setEditUserAvatar] = useState<File | null>(null);
  const [userEditConfirm, setUserEditConfirm] = useState(false);
  const [userEditSaving, setUserEditSaving] = useState(false);
  const [userEditMsg, setUserEditMsg] = useState<string | null>(null);
  const [userEditErr, setUserEditErr] = useState<string | null>(null);
  const [ownerData, setOwnerData] = useState<OwnerManagementResponse | null>(null);
  const [ownerSearch, setOwnerSearch] = useState('');

  const loadAll = useCallback(async () => {
    if (!user?.is_owner) return;
    setLoading(true);
    try {
      const [ov, ws, us, rv, rp, ct, sec, uLogs, ow] = await Promise.all([
        fetchAdminOverview(),
        fetchAdminWebsites().catch(() => ({ results: [] })),
        fetchAdminUsers({
          q: userSearch,
          role: userRoleFilter,
          status: userStatusFilter,
          sort: userSort,
        }).catch(() => ({ results: [] })),
        fetchAdminReviews().catch(() => ({ results: [] })),
        fetchAdminReports().catch(() => ({ results: [] })),
        fetchAdminCategories().catch(() => ({ results: [] })),
        fetchSecurityEvents(securityQuery).catch(() => null),
        fetchUserAuditLogs().catch(() => ({ results: [] })),
        user.is_primary_owner
          ? fetchOwnerManagement(ownerSearch).catch(() => null)
          : Promise.resolve(null),
      ]);
      setOverview(ov);
      setWebsites(ws.results);
      setUsers(us.results);
      setReviews(rv.results);
      setReports(rp.results);
      setCategories(ct.results);
      setSecurityData(sec);
      setUserAuditLogs(uLogs.results);
      setOwnerData(ow);
    } finally {
      setLoading(false);
    }
  }, [user?.is_owner, user?.is_primary_owner, securityQuery, userSearch, userRoleFilter, userStatusFilter, userSort, ownerSearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (authLoading) {
    return (
      <div className="py-20 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--accent-primary)] mx-auto" />
      </div>
    );
  }

  if (!user || !user.is_owner) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto" />
        <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">
          Exclusive Owner Access Required
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          You do not have permission to access the LinkSPOT Owner Dashboard.
        </p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
        >
          Return Home
        </Link>
      </div>
    );
  }

  const statCards = overview
    ? [
        { label: 'Total Users', value: overview.stats.total_users },
        { label: 'Total Websites', value: overview.stats.total_submissions },
        { label: 'Pending Requests', value: overview.stats.pending_websites },
        { label: 'Approved Websites', value: overview.stats.approved_websites },
        { label: 'Rejected Websites', value: overview.stats.rejected_websites },
        { label: 'Total Reviews', value: overview.stats.total_reviews },
        { label: 'Open Reports', value: overview.stats.reported_websites },
        { label: 'Outbound Clicks', value: overview.stats.outbound_clicks },
      ]
    : [];

  const filteredWebsites =
    tab === 'pending'
      ? websites.filter((w) => w.status === 'pending')
      : tab === 'approved'
      ? websites.filter((w) => w.status === 'approved')
      : tab === 'rejected'
      ? websites.filter((w) => w.status === 'rejected')
      : websites;

  const perms = user.owner_permissions || {};
  const can = (k: string) => Boolean(user.is_primary_owner || perms[k] !== false);

  const tabs: { key: OwnerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    ...(can('manage_websites')
      ? [
          { key: 'pending' as OwnerTab, label: `Pending Requests (${websites.filter((w) => w.status === 'pending').length})`, icon: Clock },
          { key: 'approved' as OwnerTab, label: 'Approved Websites', icon: CheckCircle2 },
          { key: 'rejected' as OwnerTab, label: 'Rejected Websites', icon: XCircle },
          { key: 'all_websites' as OwnerTab, label: 'All Websites', icon: Globe },
        ]
      : []),
    ...(can('manage_users') ? [{ key: 'users' as OwnerTab, label: 'Users', icon: Users }] : []),
    ...(can('manage_reviews') ? [{ key: 'reviews' as OwnerTab, label: 'Reviews & Ratings', icon: MessageSquare }] : []),
    ...(can('manage_reports') ? [{ key: 'reports' as OwnerTab, label: 'Reports', icon: Flag }] : []),
    ...(can('view_security') ? [{ key: 'security' as OwnerTab, label: `Security (${securityData?.counts.unresolved ?? 0})`, icon: ShieldAlert }] : []),
    ...(can('view_analytics') ? [{ key: 'analytics' as OwnerTab, label: 'Analytics', icon: BarChart3 }] : []),
    ...(can('manage_settings') ? [{ key: 'settings' as OwnerTab, label: 'Settings', icon: Settings }] : []),
    ...(user.is_primary_owner
      ? [{ key: 'owner_management' as OwnerTab, label: 'Owner Management', icon: Crown }]
      : []),
  ];

  const handleSaveWebsiteEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWebsite) return;
    try {
      setEditSaving(true);
      await updateAdminWebsite(editingWebsite.id, {
        name: editingWebsite.name,
        url: editingWebsite.url,
        category_id: editingWebsite.category_id,
        subcategory: editingWebsite.subcategory,
        short_description: editingWebsite.short_description,
        country: editingWebsite.country,
        admin_feedback: editingWebsite.admin_feedback,
      });
      setEditingWebsite(null);
      await loadAll();
    } finally {
      setEditSaving(false);
    }
  };

  const renderWebsiteList = (rows: AdminWebsiteRow[]) => {
    if (rows.length === 0) {
      return (
        <div className="surface-card rounded-2xl p-10 text-center text-sm text-[var(--text-secondary)]">
          No websites in this section.
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {rows.map((w) => (
          <div
            key={w.id}
            className="surface-card rounded-2xl p-5 space-y-3"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-base text-[var(--text-primary)]">{w.name}</span>
                  <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold capitalize bg-violet-500/10 text-[var(--accent-primary)]">
                    {w.status}
                  </span>
                  {w.is_verified && (
                    <span className="inline-flex items-center gap-1 text-xs text-sky-500 font-medium">
                      <BadgeCheck className="w-3.5 h-3.5" /> Verified
                    </span>
                  )}
                  {w.is_featured && (
                    <span className="inline-flex items-center gap-1 text-xs text-amber-400 font-medium">
                      <Star className="w-3.5 h-3.5 fill-amber-400" /> Featured
                    </span>
                  )}
                </div>
                <p className="text-xs font-mono text-[var(--text-muted)] break-all">
                  {w.url} · {w.category_name}
                  {w.subcategory ? ` / ${w.subcategory}` : ''} · {w.country}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Submitted by:{' '}
                  <strong>{w.submitted_by ? `@${w.submitted_by}` : 'Curated/Seed'}</strong>
                  {w.submitted_by_email ? ` (${w.submitted_by_email})` : ''} ·{' '}
                  {new Date(w.created_at).toLocaleDateString()} · Clicks: {w.outbound_clicks_count}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                {w.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await updateAdminWebsite(w.id, {
                        status: 'approved',
                        admin_feedback: feedbackDrafts[w.id] ?? w.admin_feedback,
                      });
                      loadAll();
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-500"
                  >
                    <Check className="w-3.5 h-3.5" /> Accept
                  </button>
                )}
                {w.status !== 'rejected' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await updateAdminWebsite(w.id, {
                        status: 'rejected',
                        admin_feedback: feedbackDrafts[w.id] ?? w.admin_feedback,
                      });
                      loadAll();
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-500"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await updateAdminWebsite(w.id, { is_verified: !w.is_verified });
                    loadAll();
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-strong)]"
                >
                  {w.is_verified ? 'Unverify' : 'Verify'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingWebsite({ ...w })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-strong)]"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteAdminWebsite(w.id);
                    loadAll();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/10 text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            </div>

            {w.status === 'pending' && (
              <input
                type="text"
                value={feedbackDrafts[w.id] ?? w.admin_feedback ?? ''}
                onChange={(e) =>
                  setFeedbackDrafts((prev) => ({ ...prev, [w.id]: e.target.value }))
                }
                placeholder="Optional moderation feedback for the submitter..."
                className="w-full px-3 py-2 rounded-xl text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              />
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-violet-500/15 text-[var(--accent-primary)] mb-2">
            {user.is_primary_owner
              ? 'Primary Owner (100% Access)'
              : 'Secondary Owner (90% Access)'}{' '}
            · {user.email}
          </span>
          <h1 className="text-3xl font-extrabold text-[var(--text-primary)]">
            Owner Dashboard
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Full administrative control over LinkSPOT submissions, users, reviews, reports, and analytics.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="px-4 py-2 rounded-xl text-sm font-semibold border border-[var(--border-strong)] self-start"
        >
          Refresh Data
        </button>
      </div>

      {/* 8 Live Database Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <div key={s.label} className="surface-card rounded-2xl p-4 space-y-1">
            <p className="text-xs text-[var(--text-muted)]">{s.label}</p>
            <p className="text-2xl font-extrabold text-[var(--text-primary)]">{s.value}</p>
          </div>
        ))}
      </div>

      {/* 10 Owner Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
              tab === t.key
                ? 'text-white accent-gradient-bg'
                : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <t.icon className="w-4 h-4" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {loading && (
        <div className="py-10 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)] mx-auto" />
        </div>
      )}

      {!loading && tab === 'overview' && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Activity className="w-5 h-5 text-[var(--accent-primary)]" />
              Recent Moderation History
            </h2>
            {overview.recent_logs.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">No moderation actions recorded yet.</p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto">
                {overview.recent_logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-[var(--bg-secondary)] text-xs space-y-1"
                  >
                    <p className="text-[var(--text-primary)] font-medium">{log.summary}</p>
                    <p className="text-[var(--text-muted)]">
                      @{log.admin_username} · {new Date(log.created_at).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Recently Registered Users
            </h2>
            <div className="space-y-2.5">
              {users.slice(0, 6).map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-secondary)] text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">
                      {u.full_name || u.username} (@{u.username})
                    </p>
                    <p className="text-[var(--text-muted)]">{u.email}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-violet-500/10 text-[var(--accent-primary)] font-semibold capitalize">
                    {u.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading &&
        (tab === 'pending' || tab === 'approved' || tab === 'rejected' || tab === 'all_websites') &&
        renderWebsiteList(filteredWebsites)}

      {!loading && tab === 'users' && (
        <div className="space-y-6">
          {/* Search, Filter & Sort Users */}
          <div className="flex flex-wrap gap-3 items-center">
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by name, username, or email..."
              className="flex-1 min-w-[220px] px-4 py-2 rounded-xl text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)]"
            />
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="px-3 py-2 rounded-xl text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)]"
            >
              <option value="">All Roles</option>
              <option value="user">Normal Users</option>
              <option value="owner">Owner</option>
            </select>
            <select
              value={userStatusFilter}
              onChange={(e) => setUserStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)]"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
            <select
              value={userSort}
              onChange={(e) => setUserSort(e.target.value)}
              className="px-3 py-2 rounded-xl text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)]"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="name">Username A–Z</option>
              <option value="submissions">Most Submissions</option>
            </select>
          </div>

          {/* User List */}
          <div className="space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="surface-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {u.avatar_url ? (
                    <img
                      src={u.avatar_url}
                      alt={u.username}
                      className="w-11 h-11 rounded-xl object-cover border border-[var(--border-subtle)] shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl accent-gradient-bg text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {(u.full_name || u.username).slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold text-sm text-[var(--text-primary)] truncate">
                      {u.full_name || u.username} (@{u.username})
                      {u.role === 'owner' && (
                        <span className="ml-2 px-2 py-0.5 rounded text-[11px] bg-violet-500/15 text-[var(--accent-primary)]">
                          Exclusive Owner
                        </span>
                      )}
                      {!u.is_active && (
                        <span className="ml-2 px-2 py-0.5 rounded text-[11px] bg-rose-500/15 text-rose-500">
                          Suspended
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {u.email} · {u.submissions_count} submissions · {u.reviews_count} reviews · Joined{' '}
                      {new Date(u.date_joined).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      const detail = await fetchAdminUserDetail(u.id);
                      setSelectedUserDetail(detail);
                      setEditingUserMode(false);
                      setEditUserFullName(detail.user.full_name);
                      setEditUserUsername(detail.user.username);
                      setEditUserBio(detail.user.bio);
                      setEditUserAvatar(null);
                      setUserEditConfirm(false);
                      setUserEditMsg(null);
                      setUserEditErr(null);
                    }}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-violet-500/15 text-[var(--accent-primary)]"
                  >
                    Manage Profile
                  </button>
                  {u.id !== user.id && u.role !== 'owner' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await updateAdminUser(u.id, { is_active: !u.is_active });
                        loadAll();
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        u.is_active
                          ? 'bg-rose-500/15 text-rose-500'
                          : 'bg-emerald-500/15 text-emerald-500'
                      }`}
                    >
                      {u.is_active ? 'Suspend' : 'Activate'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Global User Profile Change Audit History */}
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              User Profile Change Audit History
            </h2>
            {userAuditLogs.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">
                No user profile edits have been recorded yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {userAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-[var(--bg-secondary)] text-xs space-y-1"
                  >
                    <p className="text-[var(--text-primary)]">
                      <strong>@{log.owner_username}</strong> updated{' '}
                      <strong>{log.field_name}</strong> for{' '}
                      <strong>@{log.target_username}</strong> ({log.target_email})
                    </p>
                    <p className="text-[var(--text-muted)]">
                      &ldquo;{log.previous_value || 'empty'}&rdquo; &rarr; &ldquo;
                      {log.new_value || 'empty'}&rdquo; ·{' '}
                      {new Date(log.created_at).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {!loading && tab === 'reviews' && (
        <div className="space-y-3">
          {reviews.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">No reviews submitted yet.</p>
          ) : (
            reviews.map((r) => (
              <div
                key={r.id}
                className="surface-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="font-bold text-sm text-[var(--text-primary)]">
                    {r.website_name} — {r.rating}/5 by @{r.author_username}
                  </p>
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">{r.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">{r.body}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteAdminReview(r.id);
                    loadAll();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-500 self-start"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {!loading && tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">No reports filed.</p>
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="surface-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="font-bold text-sm text-[var(--text-primary)]">
                    {rep.website_name} — {rep.reason} ({rep.status})
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Reported by {rep.reporter}: {rep.details || 'No details provided'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateAdminReport(rep.id, 'resolved');
                      loadAll();
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-500"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateAdminReport(rep.id, 'dismissed');
                      loadAll();
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-strong)]"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {!loading && tab === 'security' && securityData && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Events', value: securityData.counts.total },
              { label: 'Low Severity', value: securityData.counts.low },
              { label: 'Medium Severity', value: securityData.counts.medium },
              { label: 'High Severity', value: securityData.counts.high },
              { label: 'Unresolved', value: securityData.counts.unresolved },
              { label: 'Alerts Sent', value: securityData.counts.alerts_sent },
            ].map((m) => (
              <div key={m.label} className="surface-card rounded-2xl p-4 text-center">
                <p className="text-xl font-extrabold text-[var(--text-primary)]">{m.value}</p>
                <p className="text-xs text-[var(--text-muted)]">{m.label}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 items-center justify-between">
            <input
              type="search"
              value={securityQuery}
              onChange={(e) => setSecurityQuery(e.target.value)}
              placeholder="Search security events by ID, endpoint, or type..."
              className="w-full sm:w-80 px-4 py-2 rounded-xl text-sm bg-[var(--bg-surface)] border border-[var(--border-strong)]"
            />
          </div>

          {securityData.results.length === 0 ? (
            <div className="surface-card rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
              No security events recorded matching your query.
            </div>
          ) : (
            <div className="space-y-3">
              {securityData.results.map((ev) => (
                <div key={ev.id} className="surface-card rounded-2xl p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">
                        {ev.event_id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-semibold uppercase ${
                          ev.severity === 'high'
                            ? 'bg-rose-500/15 text-rose-500'
                            : ev.severity === 'medium'
                            ? 'bg-amber-500/15 text-amber-500'
                            : 'bg-sky-500/15 text-sky-500'
                        }`}
                      >
                        {ev.severity}
                      </span>
                      <span className="font-semibold text-sm text-[var(--text-primary)]">
                        {ev.event_type}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-xs capitalize bg-[var(--bg-secondary)]">
                        {ev.status}
                      </span>
                    </div>
                    <span className="text-xs text-[var(--text-muted)]">
                      {new Date(ev.created_at).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-xs font-mono text-[var(--text-muted)]">
                    Endpoint: {ev.endpoint} · Alert: {ev.alert_status}
                    {ev.user_identifier ? ` · User: ${ev.user_identifier}` : ''}
                  </p>
                  <p className="text-sm text-[var(--text-secondary)]">{ev.description}</p>
                  <p className="text-xs text-[var(--text-muted)]">Action: {ev.action_taken}</p>

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={securityNoteDrafts[ev.id] ?? ev.owner_notes ?? ''}
                      onChange={(e) =>
                        setSecurityNoteDrafts((prev) => ({
                          ...prev,
                          [ev.id]: e.target.value,
                        }))
                      }
                      placeholder="Add internal owner note..."
                      className="flex-1 px-3 py-1.5 rounded-xl text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await updateSecurityEvent(ev.id, {
                          status: 'reviewed',
                          owner_notes: securityNoteDrafts[ev.id] ?? ev.owner_notes,
                        });
                        loadAll();
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--border-strong)]"
                    >
                      Mark Reviewed
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await updateSecurityEvent(ev.id, {
                          status: 'resolved',
                          owner_notes: securityNoteDrafts[ev.id] ?? ev.owner_notes,
                        });
                        loadAll();
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 text-emerald-500"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!loading && tab === 'analytics' && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Top Visited Websites
            </h2>
            <div className="space-y-2.5">
              {overview.top_websites.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-secondary)]"
                >
                  <div>
                    <p className="font-semibold text-sm text-[var(--text-primary)]">{w.name}</p>
                    <p className="text-xs font-mono text-[var(--text-muted)]">{w.domain}</p>
                  </div>
                  <span className="text-sm font-bold text-[var(--accent-primary)]">
                    {w.outbound_clicks_count} clicks
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Approved Websites by Category
            </h2>
            <div className="space-y-2.5">
              {overview.category_breakdown.map((c) => (
                <div
                  key={c.name}
                  className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-secondary)] text-sm"
                >
                  <span className="text-[var(--text-primary)]">{c.name}</span>
                  <span className="font-bold text-[var(--accent-primary)]">{c.total}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading && tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="surface-card rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Exclusive Owner Security
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Owner role is strictly enforced on the backend via Firebase ID token verification
              and the server-side email allowlist (<code>s.nithishkumarnk15@gmail.com</code>).
            </p>
          </div>

          <div className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Manage Categories
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newCatName.trim()) return;
                await createAdminCategory({ name: newCatName.trim() });
                setNewCatName('');
                loadAll();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category name"
                className="flex-1 px-4 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
              >
                Add
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <span
                  key={c.id}
                  className="px-3 py-1 rounded-lg text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
                >
                  {c.name} ({c.website_count})
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading && tab === 'owner_management' && user.is_primary_owner && (
        <OwnerManagementSection
          data={ownerData}
          searchQuery={ownerSearch}
          onSearchChange={setOwnerSearch}
          currentUserId={user.id}
          onRefresh={loadAll}
        />
      )}

      {/* Individual User Detail & Edit Modal */}
      {selectedUserDetail && (
        <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/60 overflow-y-auto">
          <div className="surface-card rounded-3xl p-6 sm:p-8 w-full max-w-3xl max-h-[90vh] overflow-y-auto space-y-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                {selectedUserDetail.user.avatar_url ? (
                  <img
                    src={selectedUserDetail.user.avatar_url}
                    alt={selectedUserDetail.user.username}
                    className="w-16 h-16 rounded-2xl object-cover border border-[var(--border-subtle)]"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl accent-gradient-bg text-white text-xl font-bold flex items-center justify-center">
                    {(selectedUserDetail.user.full_name || selectedUserDetail.user.username)
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
                    {selectedUserDetail.user.full_name || selectedUserDetail.user.username}
                  </h2>
                  <p className="text-xs font-mono text-[var(--text-muted)]">
                    @{selectedUserDetail.user.username} · {selectedUserDetail.user.email} · Role:{' '}
                    {selectedUserDetail.user.role}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserDetail(null)}
                className="p-2 rounded-xl border border-[var(--border-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {userEditMsg && (
              <p className="text-xs font-semibold text-emerald-500">{userEditMsg}</p>
            )}
            {userEditErr && (
              <p className="text-xs font-semibold text-rose-500">{userEditErr}</p>
            )}

            {!editingUserMode ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="surface-elevated rounded-xl p-3">
                    <p className="text-lg font-bold">{selectedUserDetail.submission_stats.total}</p>
                    <p className="text-xs text-[var(--text-muted)]">Total</p>
                  </div>
                  <div className="surface-elevated rounded-xl p-3">
                    <p className="text-lg font-bold">{selectedUserDetail.submission_stats.approved}</p>
                    <p className="text-xs text-[var(--text-muted)]">Approved</p>
                  </div>
                  <div className="surface-elevated rounded-xl p-3">
                    <p className="text-lg font-bold">{selectedUserDetail.submission_stats.pending}</p>
                    <p className="text-xs text-[var(--text-muted)]">Pending</p>
                  </div>
                  <div className="surface-elevated rounded-xl p-3">
                    <p className="text-lg font-bold">{selectedUserDetail.submission_stats.rejected}</p>
                    <p className="text-xs text-[var(--text-muted)]">Rejected</p>
                  </div>
                </div>

                <div className="surface-elevated rounded-2xl p-4 space-y-1">
                  <p className="text-xs font-semibold uppercase text-[var(--text-muted)]">Bio</p>
                  <p className="text-sm text-[var(--text-secondary)]">
                    {selectedUserDetail.user.bio || 'No bio provided.'}
                  </p>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs text-[var(--text-muted)]">
                    Reviews: {selectedUserDetail.reviews.length} · Bookmarks:{' '}
                    {selectedUserDetail.bookmarks.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingUserMode(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white accent-gradient-bg"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Profile
                  </button>
                </div>

                {selectedUserDetail.audit_logs.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                    <h3 className="text-xs font-bold uppercase text-[var(--text-muted)]">
                      Change History
                    </h3>
                    {selectedUserDetail.audit_logs.map((log) => (
                      <div key={log.id} className="text-xs text-[var(--text-secondary)]">
                        <strong>{log.field_name}</strong>: &ldquo;{log.previous_value}&rdquo; &rarr;
                        &ldquo;{log.new_value}&rdquo; ({new Date(log.created_at).toLocaleString()})
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--text-primary)]">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={editUserFullName}
                      onChange={(e) => setEditUserFullName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--text-primary)]">
                      Username
                    </label>
                    <input
                      type="text"
                      value={editUserUsername}
                      onChange={(e) => setEditUserUsername(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-primary)]">Bio</label>
                  <textarea
                    rows={3}
                    value={editUserBio}
                    onChange={(e) => setEditUserBio(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-primary)]">
                    Profile Picture (optional)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setEditUserAvatar(e.target.files?.[0] || null)}
                    className="block text-xs text-[var(--text-secondary)]"
                  />
                </div>

                {!userEditConfirm ? (
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingUserMode(false)}
                      className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border-strong)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!editUserFullName.trim() || editUserUsername.trim().length < 3) {
                          setUserEditErr('Full name and username (min 3 chars) are required.');
                          return;
                        }
                        setUserEditErr(null);
                        setUserEditConfirm(true);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-white accent-gradient-bg"
                    >
                      Save Changes
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-primary)]">
                      Confirm saving profile changes? User will be notified and audit logged.
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setUserEditConfirm(false)}
                        className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border-strong)]"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={userEditSaving}
                        onClick={async () => {
                          try {
                            setUserEditSaving(true);
                            setUserEditErr(null);
                            const fd = new FormData();
                            fd.append('full_name', editUserFullName.trim());
                            fd.append('username', editUserUsername.trim());
                            fd.append('bio', editUserBio.trim());
                            if (editUserAvatar) fd.append('avatar', editUserAvatar);
                            await updateAdminUserProfile(selectedUserDetail.user.id, fd);
                            const refreshed = await fetchAdminUserDetail(selectedUserDetail.user.id);
                            setSelectedUserDetail(refreshed);
                            setEditingUserMode(false);
                            setUserEditConfirm(false);
                            setUserEditMsg('User profile updated and audit logged.');
                            loadAll();
                          } catch (err) {
                            setUserEditErr((err as Error).message || 'Failed to update profile.');
                          } finally {
                            setUserEditSaving(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white accent-gradient-bg"
                      >
                        {userEditSaving ? 'Saving...' : 'Confirm Save'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Website Modal */}
      {editingWebsite && (
        <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/60">
          <form
            onSubmit={handleSaveWebsiteEdit}
            className="surface-card rounded-3xl p-6 w-full max-w-lg space-y-4 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Edit {editingWebsite.name}
            </h2>
            <input
              type="text"
              value={editingWebsite.name}
              onChange={(e) =>
                setEditingWebsite({ ...editingWebsite, name: e.target.value })
              }
              placeholder="Website Name"
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
            />
            <input
              type="url"
              value={editingWebsite.url}
              onChange={(e) =>
                setEditingWebsite({ ...editingWebsite, url: e.target.value })
              }
              placeholder="Website URL"
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={editingWebsite.subcategory}
                onChange={(e) =>
                  setEditingWebsite({ ...editingWebsite, subcategory: e.target.value })
                }
                placeholder="Subcategory"
                className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
              />
              <input
                type="text"
                value={editingWebsite.country}
                onChange={(e) =>
                  setEditingWebsite({ ...editingWebsite, country: e.target.value })
                }
                placeholder="Country"
                className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
              />
            </div>
            <textarea
              rows={2}
              value={editingWebsite.short_description}
              onChange={(e) =>
                setEditingWebsite({
                  ...editingWebsite,
                  short_description: e.target.value,
                })
              }
              placeholder="Short description"
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
            />
            <input
              type="text"
              value={editingWebsite.admin_feedback}
              onChange={(e) =>
                setEditingWebsite({ ...editingWebsite, admin_feedback: e.target.value })
              }
              placeholder="Moderation feedback"
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingWebsite(null)}
                className="px-4 py-2 rounded-xl text-sm border border-[var(--border-strong)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="px-5 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
              >
                {editSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
