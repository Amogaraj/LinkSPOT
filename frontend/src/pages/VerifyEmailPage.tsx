import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import { resendVerificationEmail, verifyEmailToken } from '@/services/authApi';
import { useAuth } from '@/context/AuthContext';

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { user, refreshUser } = useAuth();

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(
    token ? 'loading' : 'error'
  );
  const [message, setMessage] = useState<string>(
    token ? 'Verifying your email address...' : 'No verification token provided.'
  );
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;
    verifyEmailToken(token)
      .then(async (res) => {
        setStatus('success');
        setMessage(res.detail);
        await refreshUser();
      })
      .catch((err: Error) => {
        setStatus('error');
        setMessage(err.message || 'Verification failed or link expired.');
      });
  }, [token, refreshUser]);

  const handleResend = async () => {
    try {
      setResending(true);
      const res = await resendVerificationEmail();
      setMessage(res.detail);
    } catch (err) {
      setMessage((err as Error).message || 'Could not resend verification email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4.5rem)] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md surface-card rounded-3xl p-8 text-center space-y-5">
        {status === 'loading' && (
          <Loader2 className="w-10 h-10 text-[var(--accent-primary)] animate-spin mx-auto" />
        )}
        {status === 'success' && (
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
        )}
        {status === 'error' && (
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        )}

        <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">
          Email Verification
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">{message}</p>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {user && status === 'error' && (
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg"
            >
              <MailCheck className="w-4 h-4" />
              {resending ? 'Sending...' : 'Resend Verification'}
            </button>
          )}
          <Link
            to="/profile"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-[var(--border-strong)] text-[var(--text-primary)]"
          >
            Go to Profile
          </Link>
        </div>
      </div>
    </div>
  );
};
