import { useState, type FormEvent } from "react";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth } from "../lib/firebase";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import { FORM_INPUT_CLASS } from "./formStyles";
import { ExclamationIcon } from "./icons";

/** Firebase's own minimum; the project's password policy may ask for more. */
const MIN_PASSWORD_LENGTH = 6;

function friendlyPasswordError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
        return "Your current password is incorrect.";
      case "auth/weak-password":
        return `The new password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
      case "auth/password-does-not-meet-requirements":
        return "The new password does not meet the password requirements.";
      case "auth/too-many-requests":
        return "Too many attempts. Please wait a moment and try again.";
      case "auth/network-request-failed":
        return "Network error. Check your connection and try again.";
    }
  }
  return "Updating the password failed. Please try again.";
}

/**
 * Lets a signed-in email/password user set a new password. Firebase requires
 * a recent sign-in for this, so the current password is asked for and used
 * to re-authenticate first.
 */
export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const showToast = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user?.email) {
      setError("You need to be signed in to change your password.");
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`The new password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("The new password must be different from the current one.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      showToast("Password updated");
      onClose();
    } catch (err) {
      setError(friendlyPasswordError(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Change password"
      description={auth.currentUser?.email ?? undefined}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="pw-current" className="mb-1 block text-sm font-medium text-slate-700">
            Current password
          </label>
          <input
            id="pw-current"
            type="password"
            autoComplete="current-password"
            required
            autoFocus
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className={FORM_INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="pw-new" className="mb-1 block text-sm font-medium text-slate-700">
            New password
          </label>
          <input
            id="pw-new"
            type="password"
            autoComplete="new-password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className={FORM_INPUT_CLASS}
          />
          <p className="mt-1 text-xs text-slate-500">
            At least {MIN_PASSWORD_LENGTH} characters.
          </p>
        </div>
        <div>
          <label htmlFor="pw-confirm" className="mb-1 block text-sm font-medium text-slate-700">
            Confirm new password
          </label>
          <input
            id="pw-confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={FORM_INPUT_CLASS}
          />
        </div>

        {error && (
          <p
            role="alert"
            className="animate-fade-in flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700"
          >
            <ExclamationIcon className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-all duration-150 hover:bg-indigo-700 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 disabled:opacity-60"
          >
            {saving ? "Updating…" : "Update password"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
