import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  Copy,
  Crown,
  KeyRound,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  addOrInviteOwner,
  removeOwnerMember,
  revokeOwnerInvitation,
  updateOwnerMember,
  type OwnerManagementResponse,
  type OwnerMember,
} from '@/services/adminApi';
import { signInWithGooglePopup } from '@/services/firebase';

const PERMISSION_LABELS: Record<string, string> = {
  manage_submissions: 'Manage Submissions',
  manage_websites: 'Manage Websites',
  manage_users: 'Manage Users',
  manage_reviews: 'Manage Reviews',
  manage_reports: 'Manage Reports',
  manage_categories: 'Manage Categories',
  view_analytics: 'View Analytics',
  view_security: 'View Security Logs',
  manage_settings: 'Manage Routine Settings',
};

interface Props {
  data: OwnerManagementResponse | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  currentUserId: number;
  onRefresh: () => Promise<void>;
}

export const OwnerManagementSection: React.FC<Props> = ({
  data,
  searchQuery,
  onSearchChange,
  currentUserId,
  onRefresh,
}) => {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLevel, setInviteLevel] = useState<'SECONDARY_OWNER' | 'PRIMARY_OWNER'>('SECONDARY_OWNER');
  const [adding, setAdding] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [bannerErr, setBannerErr] = useState<string | null>(null);
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [editingPermsOwner, setEditingPermsOwner] = useState<OwnerMember | null>(null);
  const [permDraft, setPermDraft] = useState<Record<string, boolean>>({});
  const [savingPerms, setSavingPerms] = useState(false);

  const [removingOwner, setRemovingOwner] = useState<OwnerMember | null>(null);
  const [removingBusy, setRemovingBusy] = useState(false);

  const [activityOwner, setActivityOwner] = useState<OwnerMember | null>(null);

  const handleAddOrInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerMsg(null);
    setBannerErr(null);
    setGeneratedInviteUrl(null);
    if (!inviteEmail.trim()) return;

    try {
      setAdding(true);
      const res = await addOrInviteOwner({
        email: inviteEmail.trim(),
        target_level: inviteLevel,
      });
      setBannerMsg(res.detail);
      if (res.invite_url) {
        setGeneratedInviteUrl(res.invite_url);
      }
      setInviteEmail('');
      await onRefresh();
    } catch (err) {
      setBannerErr((err as Error).message || 'Could not add or invite owner.');
    } finally {
      setAdding(false);
    }
  };

  const handleAction = async (
    owner: OwnerMember,
    action: 'promote' | 'demote' | 'toggle_status'
  ) => {
    setBannerMsg(null);
    setBannerErr(null);
    try {
      await updateOwnerMember(owner.id, { action });
      setBannerMsg(`Updated ${owner.email} (${action.replace('_', ' ')}).`);
      await onRefresh();
    } catch (err) {
      setBannerErr((err as Error).message || 'Action failed.');
    }
  };

  const handleSavePermissions = async () => {
    if (!editingPermsOwner) return;
    setBannerMsg(null);
    setBannerErr(null);
    try {
      setSavingPerms(true);
      await updateOwnerMember(editingPermsOwner.id, {
        action: 'update_permissions',
        permissions: permDraft,
      });
      setBannerMsg(`Updated permissions for ${editingPermsOwner.email}.`);
      setEditingPermsOwner(null);
      await onRefresh();
    } catch (err) {
      setBannerErr((err as Error).message || 'Failed to update permissions.');
    } finally {
      setSavingPerms(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removingOwner) return;
    setBannerMsg(null);
    setBannerErr(null);
    try {
      setRemovingBusy(true);
      // Require fresh Google re-authentication when Firebase is used
      if (removingOwner.auth_provider === 'google') {
        await signInWithGooglePopup().catch(() => null);
      }
      const res = await removeOwnerMember(removingOwner.id, true);
      setBannerMsg(res.detail);
      setRemovingOwner(null);
      await onRefresh();
    } catch (err) {
      setBannerErr((err as Error).message || 'Could not remove owner.');
    } finally {
      setRemovingBusy(false);
    }
  };

  const owners = data?.owners ?? [];
  const invitations = data?.invitations ?? [];
  const auditLogs = data?.audit_logs ?? [];
  const permKeys = data?.permission_keys ?? Object.keys(PERMISSION_LABELS);

  return (
    <div className="space-y-6">
      {bannerMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-500 flex items-center justify-between gap-2">
          <span>{bannerMsg}</span>
          <button type="button" onClick={() => setBannerMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {bannerErr && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-500 flex items-center justify-between gap-2">
          <span>{bannerErr}</span>
          <button type="button" onClick={() => setBannerErr(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Add / Invite Owner Form */}
      <form onSubmit={handleAddOrInvite} className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[var(--accent-primary)]" />
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            Add or Invite Owner (Primary Owner Only)
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="Verified user email or invite email"
            className="md:col-span-2 px-3.5 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
          />
          <select
            value={inviteLevel}
            onChange={(e) =>
              setInviteLevel(e.target.value as 'SECONDARY_OWNER' | 'PRIMARY_OWNER')
            }
            className="px-3.5 py-2.5 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
          >
            <option value="SECONDARY_OWNER">Secondary Owner (90%)</option>
            <option value="PRIMARY_OWNER">Primary Owner (100%)</option>
          </select>
          <button
            type="submit"
            disabled={adding}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg disabled:opacity-60 cursor-pointer"
          >
            {adding ? 'Processing...' : 'Add / Invite Owner'}
          </button>
        </div>
        {generatedInviteUrl && (
          <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-secondary)] break-all">
              Secure single-use invitation link: <strong className="text-[var(--text-primary)]">{generatedInviteUrl}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(generatedInviteUrl);
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-strong)] font-semibold"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedUrl ? 'Copied' : 'Copy Link'}
            </button>
          </div>
        )}
      </form>

      {/* Search Owners */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          Owner Hierarchy ({owners.length})
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter owners..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
          />
        </div>
      </div>

      {/* Owner Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {owners.map((owner) => {
          const isPrimary = owner.owner_level === 'PRIMARY_OWNER';
          const isSelf = owner.id === currentUserId;
          return (
            <div
              key={owner.id}
              className={`surface-card rounded-2xl p-5 space-y-4 border ${
                isPrimary
                  ? 'border-amber-500/40'
                  : 'border-violet-500/30'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {owner.avatar_url ? (
                    <img
                      src={owner.avatar_url}
                      alt={owner.full_name}
                      className="w-11 h-11 rounded-xl object-cover border border-[var(--border-subtle)]"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl accent-gradient-bg text-white font-bold flex items-center justify-center">
                      {(owner.full_name || owner.email).charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {owner.full_name}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          isPrimary
                            ? 'bg-amber-500/15 text-amber-500'
                            : 'bg-violet-500/15 text-violet-400'
                        }`}
                      >
                        {isPrimary ? <Crown className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
                        {isPrimary ? 'PRIMARY OWNER' : 'SECONDARY OWNER'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] truncate">{owner.email}</p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                    owner.is_active
                      ? 'bg-emerald-500/10 text-emerald-500'
                      : 'bg-rose-500/10 text-rose-500'
                  }`}
                >
                  {owner.permission_level}% · {owner.is_active ? 'Active' : 'Suspended'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] text-[var(--text-muted)]">
                <div>
                  <span className="block">Appointed</span>
                  <strong className="text-[var(--text-secondary)]">
                    {owner.owner_appointed_at
                      ? new Date(owner.owner_appointed_at).toLocaleDateString()
                      : '—'}
                  </strong>
                </div>
                <div>
                  <span className="block">Last Login</span>
                  <strong className="text-[var(--text-secondary)]">
                    {owner.last_login
                      ? new Date(owner.last_login).toLocaleDateString()
                      : '—'}
                  </strong>
                </div>
                <div>
                  <span className="block">Last Activity</span>
                  <strong className="text-[var(--text-secondary)]">
                    {owner.last_admin_activity_at
                      ? new Date(owner.last_admin_activity_at).toLocaleDateString()
                      : '—'}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
                {!isPrimary && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAction(owner, 'promote')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 cursor-pointer"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" /> Promote
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPermsOwner(owner);
                        setPermDraft({ ...owner.owner_permissions });
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Permissions
                    </button>
                  </>
                )}
                {isPrimary && !isSelf && (
                  <button
                    type="button"
                    onClick={() => handleAction(owner, 'demote')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
                  >
                    <ArrowDownCircle className="w-3.5 h-3.5" /> Demote
                  </button>
                )}
                {!isSelf && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAction(owner, 'toggle_status')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />{' '}
                      {owner.is_active ? 'Suspend' : 'Reactivate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemovingOwner(owner)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove Owner
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActivityOwner(owner)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--accent-primary)] hover:underline ml-auto cursor-pointer"
                >
                  View Activity
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            Pending Owner Invitations ({invitations.length})
          </h3>
          <div className="space-y-2">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs"
              >
                <div>
                  <strong className="text-[var(--text-primary)]">{inv.email}</strong>{' '}
                  <span className="text-[var(--text-muted)]">
                    · {inv.target_level} · expires{' '}
                    {new Date(inv.expires_at).toLocaleDateString()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await revokeOwnerInvitation(inv.id);
                    await onRefresh();
                  }}
                  className="px-3 py-1 rounded-lg bg-rose-500/10 text-rose-500 font-semibold cursor-pointer"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Owner Audit History */}
      <div className="surface-card rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-[var(--text-primary)]">
          Owner Management Audit History
        </h3>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No owner management events recorded yet.</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-[var(--text-primary)]">
                    {log.action.replace(/_/g, ' ').toUpperCase()} — {log.affected_email}
                  </div>
                  <div className="text-[var(--text-muted)]">
                    Actor: {log.actor_email}
                    {log.previous_level || log.new_level
                      ? ` · ${log.previous_level || '—'} → ${log.new_level || '—'}`
                      : ''}
                  </div>
                </div>
                <span className="text-[var(--text-muted)]">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Secondary Owner Permissions Modal */}
      {editingPermsOwner && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="surface-card rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                Permissions for {editingPermsOwner.full_name}
              </h3>
              <button type="button" onClick={() => setEditingPermsOwner(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {permKeys.map((key) => (
                <label
                  key={key}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--bg-secondary)] text-sm cursor-pointer"
                >
                  <span className="text-[var(--text-primary)]">
                    {PERMISSION_LABELS[key] || key}
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(permDraft[key])}
                    onChange={(e) =>
                      setPermDraft({ ...permDraft, [key]: e.target.checked })
                    }
                    className="w-4 h-4 accent-violet-600"
                  />
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPermsOwner(null)}
                className="px-4 py-2 rounded-xl text-sm border border-[var(--border-strong)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingPerms}
                onClick={handleSavePermissions}
                className="px-5 py-2 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
              >
                {savingPerms ? 'Saving...' : 'Save Permissions'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Owner Confirmation Modal */}
      {removingOwner && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="surface-card rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              Remove Owner Permissions?
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              You are about to revoke administrative owner permissions for{' '}
              <strong className="text-[var(--text-primary)]">{removingOwner.email}</strong>.
              Their normal LinkSPOT user account, reviews, and website submissions will be preserved.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRemovingOwner(null)}
                className="px-4 py-2 rounded-xl text-sm border border-[var(--border-strong)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={removingBusy}
                onClick={handleConfirmRemove}
                className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700"
              >
                {removingBusy ? 'Verifying & Removing...' : 'Re-authenticate & Remove'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Owner Activity Modal */}
      {activityOwner && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="surface-card rounded-2xl p-6 max-w-lg w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                Recent Activity — {activityOwner.full_name}
              </h3>
              <button type="button" onClick={() => setActivityOwner(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            {activityOwner.recent_actions.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                No administrative actions recorded yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {activityOwner.recent_actions.map((act) => (
                  <div
                    key={act.id}
                    className="p-3 rounded-xl bg-[var(--bg-secondary)] text-xs space-y-1"
                  >
                    <div className="font-semibold text-[var(--text-primary)]">
                      {act.summary}
                    </div>
                    <div className="text-[var(--text-muted)]">
                      {act.action_type} · {new Date(act.created_at).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
