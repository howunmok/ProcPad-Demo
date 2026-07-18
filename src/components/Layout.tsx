import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase";
import { useAuth } from "../context/AuthContext";
import {
  BoardIcon,
  BookIcon,
  ContactsIcon,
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

function Brand() {
  return (
    <div>
      <img src={logoDark} alt="ProcPad" className="h-9 w-auto" />
      <div className="mt-1.5 pl-0.5 text-[11px] text-slate-400">
        Insurance processing workspace
      </div>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 py-5">
        <Brand />
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-navy-800 hover:text-white"
              }`
            }
          >
            <Icon className="h-5 w-5 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-navy-800 px-4 py-4">
        {user ? (
          <>
            <div className="mb-3 truncate px-1 text-xs text-slate-400" title={user.email ?? ""}>
              {user.email}
            </div>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-navy-800 hover:text-white"
            >
              <LogoutIcon className="h-5 w-5" />
              Sign out
            </button>
          </>
        ) : (
          <>
            <div className="mb-3 px-1 text-xs text-slate-400">
              View-only mode — sign in to edit
            </div>
            <Link
              to="/login"
              onClick={onNavigate}
              className="flex w-full items-center justify-center rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
            >
              Sign in
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-100">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 bg-navy-950 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-navy-950 shadow-2xl">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1.5 text-slate-400 hover:bg-navy-800 hover:text-white"
            >
              <XIcon className="h-5 w-5" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <MenuIcon className="h-6 w-6" />
          </button>
          <div className="flex items-center gap-2">
            <img src={brandIcon} alt="" className="h-7 w-7" />
            <span className="text-sm font-semibold text-slate-900">ProcPad</span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-6 lg:px-6 lg:py-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
