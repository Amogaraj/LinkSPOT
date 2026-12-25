import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Globe,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { SignOutConfirmModal } from '@/components/auth/SignOutConfirmModal';
import {
  deleteOwnAccount,
  deleteReview,
  fetchMyActivity,
  markNotificationsRead,
  updateAccountPreferences,
  updateProfile,
  updateReview,
} from '@/services/authApi';
import type { UserActivityResponse, UserReviewItem } from '@/types/auth';
import { WebsiteCard } from '@/components/websites/WebsiteCard';

type TabKey = 'overview' | 'submissions' | 'reviews' | 'saved' | 'settings';

export const ProfilePage: React.FC = () => {
  const { user, loading: authLoading, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('tab') as TabKey) || 'overview';

  const [activity, setActivity] = useState<UserActivityResponse | null>(null);
  const [loadingActivity, setLoadingActivity] = useState(false);

  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [publicProfile, setPublicProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [editingReview, setEditingReview] = useState<UserReviewItem | null>(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);

  const loadActivity = () => {
    setLoadingActivity(true);
    fetchMyActivity()
      .then(setActivity)
      .catch(() => {})
      .finally(() => setLoadingActivity(false));
  };

  useEffect(() => {
    if (!user) return;
    setFullName(user.profile.full_name || '');
    setBio(user.profile.bio || '');
    setAvatarPreview(user.profile.avatar_url);
    setEmailNotifications(user.profile.preferences?.email_notifications ?? true);
    setPublicProfile(user.profile.preferences?.public_profile ?? true);
    loadActivity();
  }, [user]);

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--accent-primary)] mx-auto" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">
          Sign in to view your profile
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Manage your submitted websites, reviews, and saved bookmarks in one place.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            to="/signin"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
          >
            Sign In
          </Link>
          <Link
            to="/signup"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-[var(--border-strong)]"
          >
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setSaveMessage(null);
      const fd = new FormData();
      fd.append('full_name', fullName);
      fd.append('bio', bio);
      if (avatarFile) fd.append('avatar', avatarFile);
      const res = await updateProfile(fd);
      const prefRes = await updateAccountPreferences({
        email_notifications: emailNotifications,
        public_profile: publicProfile,
      });
      setUser(prefRes.user || res.user);
      setSaveMessage('Profile & preferences updated successfully.');
    } catch (err) {
      setSaveMessage((err as Error).message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveReviewEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReview) return;
    await updateReview(editingReview.id, {
      rating: editingReview.rating,
      title: editingReview.title,
      body: editingReview.body,
    });
    setEditingReview(null);
    loadActivity();
  };

  const handleDeleteReview = async (id: number) => {
    await deleteReview(id);
    loadActivity();
  };

  const handleDeleteAccount = async () => {
    await deleteOwnAccount();
    setUser(null);
    navigate('/');
  };

  const tabs: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'overview', label: 'Overview', icon: UserIcon },
    { key: 'submissions', label: 'My Submissions', icon: Globe },
    { key: 'reviews', label: 'My Reviews', icon: MessageSquare },
    { key: 'saved', label: 'My Bookmarks', icon: Bookmark },
    { key: 'settings', label: 'Account Settings', icon: Settings },
  ];

  const joinedDate = new Date(user.date_joined).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const initials = (user.profile.full_name || user.username).slice(0, 2).toUpperCase();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Personal Info & Completion Header */}
      <div className="surface-card rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {user.profile.avatar_url ? (
              <img
                src={user.profile.avatar_url}
                alt={user.username}
                className="w-20 h-20 rounded-2xl object-cover border border-[var(--border-subtle)] shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl accent-gradient-bg text-white text-2xl font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}

            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
                  {user.profile.full_name || user.username}
                </h1>
                {user.profile.email_verified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-500">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-violet-500/10 text-[var(--accent-primary)] capitalize">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {user.role} · {user.is_active ? 'Active' : 'Suspended'}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-mono text-[var(--text-muted)] flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>@{user.username}</span>
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" />
                  {user.email}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Joined {joinedDate}
                </span>
              </p>
            </div>
          </div>

          {/* Profile Completion Meter */}
          <div className="w-full md:w-56 space-y-1.5 shrink-0">
            <div className="flex justify-between text-xs">
              <span className="text-[var(--text-muted)]">Profile completion</span>
              <span className="font-bold text-[var(--accent-primary)]">
                {user.profile.profile_completion}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
              <div
                className="h-full accent-gradient-bg rounded-full transition-all"
                style={{ width: `${user.profile.profile_completion}%` }}
              />
            </div>
          </div>
        </div>

        {/* 6 Activity Statistics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
          {[
            { label: 'Submitted', value: user.stats.total_submissions },
            { label: 'Approved', value: user.stats.approved_websites },
            { label: 'Pending', value: user.stats.pending_submissions },
            { label: 'Rejected', value: user.stats.rejected_submissions },
            { label: 'Reviews', value: user.stats.total_reviews },
            { label: 'Bookmarks', value: user.stats.saved_websites },
          ].map((stat) => (
            <div
              key={stat.label}
              className="surface-elevated rounded-2xl px-4 py-3 text-center"
            >
              <p className="text-xl font-extrabold text-[var(--text-primary)]">{stat.value}</p>
              <p className="text-xs text-[var(--text-muted)]">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {tabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setSearchParams(t.key === 'overview' ? {} : { tab: t.key })}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? 'text-white accent-gradient-bg shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <t.icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {activity?.notifications && activity.notifications.some((n) => !n.is_read) && (
            <div className="surface-card rounded-2xl p-5 border-violet-500/30 bg-violet-500/5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--accent-primary)]">
                  Administration Notifications
                </h2>
                <button
                  type="button"
                  onClick={async () => {
                    await markNotificationsRead();
                    loadActivity();
                  }}
                  className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  Mark all as read
                </button>
              </div>
              <div className="space-y-2">
                {activity.notifications
                  .filter((n) => !n.is_read)
                  .map((n) => (
                    <div key={n.id} className="text-xs text-[var(--text-secondary)]">
                      <strong className="text-[var(--text-primary)]">{n.title}:</strong> {n.message}
                    </div>
                  ))}
              </div>
            </div>
          )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-6">
            <div className="surface-card rounded-2xl p-6 space-y-3">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">About</h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {user.profile.bio || 'No bio added yet. Update your bio in Account Settings.'}
              </p>
            </div>

            <div className="surface-card rounded-2xl p-6 space-y-3">
              <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--accent-primary)]" />
                Activity Timeline
              </h2>
              {activity?.submissions.slice(0, 3).map((s) => (
                <div key={`tl-sub-${s.id}`} className="text-xs text-[var(--text-secondary)] border-l-2 border-[var(--accent-primary)] pl-3 py-1">
                  Submitted <strong>{s.name}</strong> ({s.status}) ·{' '}
                  {new Date(s.created_at).toLocaleDateString()}
                </div>
              ))}
              {activity?.reviews.slice(0, 3).map((r) => (
                <div key={`tl-rev-${r.id}`} className="text-xs text-[var(--text-secondary)] border-l-2 border-amber-400 pl-3 py-1">
                  Rated <strong>{r.website_name}</strong> {r.rating}/5 ·{' '}
                  {new Date(r.created_at).toLocaleDateString()}
                </div>
              ))}
              {!activity?.submissions.length && !activity?.reviews.length && (
                <p className="text-xs text-[var(--text-muted)]">No recent activity recorded yet.</p>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Recently Visited Websites
            </h2>
            {activity?.recently_viewed.length ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activity.recently_viewed.map((site) => (
                  <WebsiteCard key={site.id} website={site} viewMode="grid" />
                ))}
              </div>
            ) : (
              <div className="surface-card rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
                Websites you inspect will appear here.
              </div>
            )}
          </div>
        </div>
        </div>
      )}

      {/* My Submissions Tab */}
      {activeTab === 'submissions' && (
        <div className="space-y-4">
          {loadingActivity ? (
            <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
          ) : activity?.submissions.length ? (
            <div className="space-y-3">
              {activity.submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="surface-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-[var(--text-primary)]">{sub.name}</h3>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize bg-violet-500/10 text-[var(--accent-primary)]">
                        {sub.status}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[var(--text-muted)] break-all">
                      {sub.url} · Submitted {new Date(sub.created_at).toLocaleDateString()}
                    </p>
                    {sub.admin_feedback && (
                      <p className="text-xs text-amber-500">
                        Moderation feedback: {sub.admin_feedback}
                      </p>
                    )}
                  </div>
                  <Link
                    to={`/websites/${sub.slug}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border-strong)] shrink-0 self-start sm:self-center"
                  >
                    <span>View Details</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="surface-card rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm text-[var(--text-secondary)]">
                You haven&apos;t submitted any websites yet.
              </p>
              <Link
                to="/submit"
                className="inline-block px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
              >
                Submit a Website
              </Link>
            </div>
          )}
        </div>
      )}

      {/* My Reviews Tab */}
      {activeTab === 'reviews' && (
        <div className="space-y-4">
          {loadingActivity ? (
            <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
          ) : activity?.reviews.length ? (
            activity.reviews.map((rev) => (
              <div key={rev.id} className="surface-card rounded-2xl p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    to={`/websites/${rev.website_slug}`}
                    className="font-bold text-[var(--accent-primary)] hover:underline"
                  >
                    {rev.website_name}
                  </Link>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    {rev.rating}/5 · {new Date(rev.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="font-semibold text-sm text-[var(--text-primary)]">{rev.title}</p>
                <p className="text-sm text-[var(--text-secondary)]">{rev.body}</p>
                <div className="flex gap-3 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setEditingReview({ ...rev })}
                    className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteReview(rev.id)}
                    className="inline-flex items-center gap-1 text-rose-500 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="surface-card rounded-2xl p-10 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                You haven&apos;t written any reviews yet.
              </p>
            </div>
          )}
        </div>
      )}

      {/* My Bookmarks Tab */}
      {activeTab === 'saved' && (
        <div>
          {loadingActivity ? (
            <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
          ) : activity?.saved_websites.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {activity.saved_websites.map((site) => (
                <WebsiteCard key={site.id} website={site} viewMode="grid" />
              ))}
            </div>
          ) : (
            <div className="surface-card rounded-2xl p-10 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                Your saved websites will appear here.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Account Settings Tab */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 surface-card rounded-2xl p-6 space-y-5"
          >
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Edit Profile & Preferences
            </h2>

            {saveMessage && (
              <p className="text-sm text-[var(--accent-primary)] font-medium">{saveMessage}</p>
            )}

            <div className="flex items-center gap-4">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Avatar preview"
                  className="w-16 h-16 rounded-2xl object-cover border border-[var(--border-subtle)]"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl accent-gradient-bg text-white font-bold flex items-center justify-center">
                  {initials}
                </div>
              )}
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border-strong)] cursor-pointer hover:bg-black/5 dark:hover:bg-white/5">
                <Upload className="w-3.5 h-3.5" />
                <span>Update Profile Picture</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setAvatarFile(file);
                      setAvatarPreview(URL.createObjectURL(file));
                    }
                  }}
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-fullname" className="block text-sm font-medium text-[var(--text-primary)]">
                Full Name
              </label>
              <input
                id="profile-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-bio" className="block text-sm font-medium text-[var(--text-primary)]">
                Bio
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-2 pt-1 text-sm text-[var(--text-secondary)]">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailNotifications}
                  onChange={(e) => setEmailNotifications(e.target.checked)}
                  className="rounded accent-violet-600"
                />
                <span>Receive submission & moderation notifications</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publicProfile}
                  onChange={(e) => setPublicProfile(e.target.checked)}
                  className="rounded accent-violet-600"
                />
                <span>Display my name on published reviews</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>

          <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-5">
            <h2 className="text-lg font-bold text-[var(--text-primary)]">Session & Account</h2>
            <button
              type="button"
              onClick={() => setSignOutOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-[var(--border-strong)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>

            {!user.is_owner && (
              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
                <p className="text-xs text-[var(--text-muted)]">
                  Deactivating your account will sign you out and disable login access.
                </p>
                {!confirmDeleteAccount ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAccount(true)}
                    className="text-xs font-semibold text-rose-500 hover:underline"
                  >
                    Request Account Deletion
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleDeleteAccount}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500 text-white"
                    >
                      Confirm Deactivation
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAccount(false)}
                      className="px-3.5 py-2 rounded-xl text-xs border border-[var(--border-strong)]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Review Modal */}
      {editingReview && (
        <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/60">
          <form
            onSubmit={handleSaveReviewEdit}
            className="surface-card rounded-3xl p-6 w-full max-w-md space-y-4 shadow-2xl"
          >
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Edit Review for {editingReview.website_name}
            </h2>
            <select
              value={editingReview.rating}
              onChange={(e) =>
                setEditingReview({ ...editingReview, rating: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
            >
              {[5, 4, 3, 2, 1].map((s) => (
                <option key={s} value={s}>
                  {s} Stars
                </option>
              ))}
            </select>
            <input
              type="text"
              value={editingReview.title}
              onChange={(e) =>
                setEditingReview({ ...editingReview, title: e.target.value })
              }
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
            />
            <textarea
              rows={3}
              value={editingReview.body}
              onChange={(e) =>
                setEditingReview({ ...editingReview, body: e.target.value })
              }
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingReview(null)}
                className="px-4 py-2 rounded-xl text-sm border border-[var(--border-strong)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
              >
                Save Review
              </button>
            </div>
          </form>
        </div>
      )}
      <SignOutConfirmModal
        open={signOutOpen}
        onCancel={() => setSignOutOpen(false)}
        onConfirm={async () => {
          await logout();
          setSignOutOpen(false);
          navigate('/');
        }}
      />
    </div>
  );
};
