import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, LogOut } from 'lucide-react';

interface SignOutConfirmModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export const SignOutConfirmModal: React.FC<SignOutConfirmModalProps> = ({
  open,
  onCancel,
  onConfirm,
}) => {
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !signingOut) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, signingOut, onCancel]);

  if (!open) return null;

  const handleConfirm = async () => {
    if (signingOut) return;
    try {
      setSigningOut(true);
      await onConfirm();
    } finally {
      setSigningOut(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signout-dialog-title"
      onClick={() => {
        if (!signingOut) onCancel();
      }}
    >
      <div
        className="surface-card rounded-3xl p-6 sm:p-7 w-full max-w-md shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
            <LogOut className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2
              id="signout-dialog-title"
              className="text-lg font-bold text-[var(--text-primary)]"
            >
              Sign out?
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Are you sure you want to sign out of your LinkSPOT account?
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={signingOut}
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleConfirm}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-60 cursor-pointer"
          >
            {signingOut ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
            <span>{signingOut ? 'Signing out...' : 'Yes, Sign Out'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
