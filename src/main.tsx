import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";

const REQUIRED_ENV_KEYS = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID",
] as const;

const missingKeys = REQUIRED_ENV_KEYS.filter((key) => !import.meta.env[key]);

const root = createRoot(document.getElementById("root")!);

if (missingKeys.length > 0) {
  // Firebase isn't configured yet — show setup instructions instead of a blank page.
  root.render(
    <div className="flex min-h-dvh items-center justify-center bg-navy-950 px-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-xl">
        <h1 className="text-lg font-semibold text-slate-900">
          ProcPad isn't configured yet
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Copy <code className="rounded bg-slate-100 px-1.5 py-0.5">.env.example</code>{" "}
          to <code className="rounded bg-slate-100 px-1.5 py-0.5">.env</code>, fill in
          your Firebase web app config (see the README for the console
          walkthrough), then restart the dev server.
        </p>
        <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-400">
          Missing variables
        </p>
        <ul className="mt-1.5 space-y-1">
          {missingKeys.map((key) => (
            <li key={key} className="font-mono text-sm text-red-600">
              {key}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
} else {
  void import("./App").then(({ default: App }) => {
    root.render(
      <StrictMode>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </StrictMode>
    );
  });
}
