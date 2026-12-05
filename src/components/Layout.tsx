import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase";
import { useAuth } from "../context/AuthContext";
import { ChangePasswordModal } from "./ChangePasswordModal";
import {
  BoardIcon,
  BookIcon,
  ContactsIcon,
  EyeIcon,
  KeyIcon,
  LogoutIcon,
  MenuIcon,
  NotesIcon,
  TemplatesIcon,
  XIcon,
} from "./icons";
import logoDark from "../images/procpad-logo-dark.svg";
import brandIcon from "../images/procpad-icon.svg";

const NAV_ITEMS = [
  { to: "/tasks", label: "Tasks", icon: BoardIcon },
  { to: "/templates", label: "Templates", icon: TemplatesIcon },
  { to: "/contacts", label: "Contacts", icon: ContactsIcon },
  { to: "/guidelines", label: "Guidelines", icon: BookIcon },
  { to: "/notes", label: "Notes", icon: NotesIcon },
];

function SidebarContent({
  onNavigate,
  onChangePassword,
}: {
  onNavigate?: () => void;
  onChangePassword: () => void;
}) {
  const { user } = useAuth();
  const initial = (user?.email ?? "?").charAt(0).toUpperCase();

  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="px-5 pb-5 pt-6">
        <img src={logoDark} alt="ProcPad" className="h-8 w-auto" />
        <p className="mt-2 pl-0.5 text-[11px] tracking-wide text-slate-400/90">
          Insurance processing workspace
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-0.5 px-3">
        <p className="px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
          Workspace
        </p>
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                isActive
                  ? "bg-white/10 text-white"
                  : "text-slate-300/90 hover:bg-white/5 hover:text-white"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-indigo-400 transition-all duration-200 ${
                    isActive ? "opacity-100" : "opacity-0"
                  }`}
                  aria-hidden
                />
                <Icon
                  className={`h-5 w-5 shrink-0 transition-colors ${
                    isActive
                      ? "text-indigo-300"
                      : "text-slate-400 group-hover:text-slate-200"
                  }`}
                />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Account */}
      <div className="m-3 rounded-xl bg-white/5 p-3">
        {user ? (
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-indigo-600 text-xs font-bold text-white">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-white" title={user.email ?? ""}>
                {user.email}
              </p>
              <p className="text-[11px] text-slate-400">Signed in</p>
            </div>
            <button
              type="button"
              onClick={onChangePassword}
              title="Change password"
              aria-label="Change password"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <KeyIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <LogoutIcon className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <div className="mb-2.5 flex items-center gap-2 text-xs text-slate-300">
              <EyeIcon className="h-4 w-4 shrink-0 text-slate-400" />
              View-only mode
            </div>
            <Link
              to="/login"
              onClick={onNavigate}
              className="flex w-full items-center justify-center rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500"
            >
              Sign in to edit
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const { user } = useAuth();
  const openChangePassword = () => {
    setMobileOpen(false);
    setChangingPassword(true);
  };
  const { pathname } = useLocation();
  const currentPage = NAV_ITEMS.find((item) => pathname.startsWith(item.to));

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-100">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 bg-gradient-to-b from-navy-900 to-navy-950 lg:block">
        <SidebarContent onChangePassword={openChangePassword} />
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px] animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-gradient-to-b from-navy-900 to-navy-950 shadow-2xl animate-slide-in-left">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-5 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <XIcon className="h-5 w-5" />
            </button>
            <SidebarContent
              onNavigate={() => setMobileOpen(false)}
              onChangePassword={openChangePassword}
            />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-3 py-2.5 backdrop-blur-md lg:hidden">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-100"
          >
            <MenuIcon className="h-6 w-6" />
          </button>
          <div className="flex min-w-0 items-center gap-2">
            <img src={brandIcon} alt="" className="h-7 w-7 shrink-0" />
            <span className="truncate text-sm font-semibold text-slate-900">
              {currentPage?.label ?? "ProcPad"}
            </span>
          </div>
          {!user && (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-500">
              <EyeIcon className="h-3.5 w-3.5" />
              View only
            </span>
          )}
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-gradient-to-b from-slate-50 via-slate-100 to-slate-100">
          <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>
      </div>

      {changingPassword && user && (
        <ChangePasswordModal onClose={() => setChangingPassword(false)} />
      )}
    </div>
  );
}
