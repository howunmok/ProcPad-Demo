import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckIcon, ExclamationIcon } from "./icons";

type ToastKind = "success" | "error";

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

type ShowToast = (message: string, kind?: ToastKind) => void;

const ToastContext = createContext<ShowToast>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback<ShowToast>(
    (message, kind = "success") => {
      const id = nextId.current++;
      setToasts((prev) => [...prev, { id, message, kind }]);
      window.setTimeout(() => dismiss(id), 2600);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((toast) => (
          <button
            key={toast.id}
            type="button"
            onClick={() => dismiss(toast.id)}
            title="Dismiss"
            style={{ boxShadow: "var(--shadow-float)" }}
            className={`animate-slide-up pointer-events-auto flex items-center gap-3 rounded-xl py-2.5 pl-2.5 pr-4 text-sm font-medium text-white transition-transform hover:scale-[1.02] ${
              toast.kind === "success" ? "bg-navy-950" : "bg-red-600"
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                toast.kind === "success"
                  ? "bg-indigo-400/20 text-indigo-300"
                  : "bg-white/20 text-white"
              }`}
            >
              {toast.kind === "success" ? (
                <CheckIcon className="h-3.5 w-3.5" />
              ) : (
                <ExclamationIcon className="h-4 w-4" />
              )}
            </span>
            {toast.message}
          </button>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ShowToast {
  return useContext(ToastContext);
}
