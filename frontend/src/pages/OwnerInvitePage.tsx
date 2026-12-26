import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { acceptOwnerInvitation } from '@/services/adminApi';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';

export const OwnerInvitePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleAccept = async () => {
    if (!token) {
      setError('Invitation token is missing.');
      return;
    }
    try {
      setBusy(true);
      setError(null);
      const res = await acceptOwnerInvitation(token);
      setSuccess(res.detail);
      await refreshUser();
      setTimeout(() => navigate('/owner'), 1200);
    } catch (err) {
      setError((err as Error).message || 'Could not accept owner invitation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-16">
      <div className="surface-card rounded-3xl p-8 space-y-6 text-center">
        <div className="w-14 h-14 rounded-2xl accent-gradient-bg text-white flex items-center justify-center mx-auto">
          <ShieldCheck className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">
            LinkSPOT Owner Invitation
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Sign in with your invited Google account and confirm acceptance to activate your owner permissions.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-500">
            {error}
          </div>
        )}
        {success && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-500 flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{success}</span>
          </div>
        )}

        {!user ? (
          <div className="space-y-3">
            <GoogleAuthButton
              mode="signup"
              label="Continue with Google to Accept"
              onError={(msg) => setError(msg || null)}
            />
            <p className="text-xs text-[var(--text-muted)]">
              Already have a LinkSPOT Google account?{' '}
              <Link to="/signin" className="text-[var(--accent-primary)] font-semibold">
                Sign In first
              </Link>
              , then return to this link.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)]">
              Signed in as <strong className="text-[var(--text-primary)]">{user.email}</strong>
            </p>
            <button
              type="button"
              disabled={busy || !token}
              onClick={handleAccept}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white accent-gradient-bg disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Accept Owner Invitation
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
