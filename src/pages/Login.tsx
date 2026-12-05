import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth } from "../lib/firebase";
import { useAuth } from "../context/AuthContext";
import { Spinner } from "../components/Spinner";
import {
  EnvelopeIcon,
  ExclamationIcon,
  EyeIcon,
  GoogleIcon,
  InfoIcon,
} from "../components/icons";
import logoDark from "../images/procpad-logo-dark.svg";

/** Accounts are created by hand, so Google sign-in and sign-up just show this. */
const ACCESS_NOTICE =
  "Please contact the developer to get demo account access.";

function friendlyAuthError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "Incorrect email or password.";
      case "auth/invalid-email":
        return "That email address is not valid.";
      case "auth/too-many-requests":
        return "Too many attempts. Please wait a moment and try again.";
      case "auth/network-request-failed":
        return "Network error. Check your connection and try again.";
    }
  }
  return "Sign-in failed. Please try again.";
}

export function Login() {
  const { user, initializing } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showAccessNotice = () => {
    setError(null);
    setNotice(ACCESS_NOTICE);
  };

  if (initializing) {
    return (
      <div className="flex h-dvh items-center justify-center bg-navy-950">
        <Spinner label="Loading…" />
      </div>
    );
  }
  if (user) return <Navigate to="/tasks" replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  };

  const fieldClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition-all duration-150 placeholder:text-slate-400 hover:border-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 px-4 py-10">
      {/* Soft brand glow behind the card. */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/3 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/20 blur-[100px]"
      />

      <div className="animate-slide-up relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src={logoDark} alt="ProcPad" className="h-12 w-auto" />
          <p className="mt-3 text-sm text-slate-400">
            Your insurance processing workspace
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          style={{ boxShadow: "var(--shadow-float)" }}
          className="rounded-2xl bg-white p-6 sm:p-7"
        >
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">
            Sign in
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Enter your details to unlock editing.
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email
              </label>
              <div className="relative">
                <EnvelopeIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={`${fieldClass} pl-9`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${fieldClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  title={showPassword ? "Hide password" : "Show password"}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                >
                  <EyeIcon className="h-4 w-4" />
                </button>
              </div>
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

            {notice && (
              <p
                role="status"
                className="animate-fade-in flex items-start gap-2 rounded-lg bg-indigo-50 px-3 py-2.5 text-sm text-indigo-800"
              >
                <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-indigo-700 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              or
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            {/* Public sign-in / sign-up is closed: these only explain how to get access. */}
            <button
              type="button"
              onClick={showAccessNotice}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white py-2.5 text-sm font-medium text-slate-700 transition-all duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
            >
              <GoogleIcon className="h-4 w-4" />
              Continue with Google
            </button>

            <p className="text-center text-sm text-slate-500">
              Don't have an account?{" "}
              <button
                type="button"
                onClick={showAccessNotice}
                className="font-medium text-indigo-600 transition hover:text-indigo-700 hover:underline"
              >
                Sign up
              </button>
            </p>
          </div>
        </form>
        <div className="mt-4 text-center">
          <Link
            to="/tasks"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-indigo-300 transition hover:bg-white/5 hover:text-indigo-200"
          >
            <EyeIcon className="h-4 w-4" />
            Continue in view-only mode
          </Link>
        </div>
      </div>
    </div>
  );
}
