import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { canEditItem, type Owned } from "../lib/ownership";

interface AuthState {
  user: User | null;
  /** True until Firebase resolves the initial auth state. */
  initializing: boolean;
  /**
   * True when the user's uid is listed in the `config/admins` document
   * (field `uids`). Admins manage the shared lists (categories, task stages,
   * note types) and own items created before ownership existed.
   */
  isAdmin: boolean;
}

const AuthContext = createContext<AuthState>({
  user: null,
  initializing: true,
  isAdmin: false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: User | null; initializing: boolean }>({
    user: null,
    initializing: true,
  });
  const [adminUids, setAdminUids] = useState<string[]>([]);

  useEffect(() => {
    return onAuthStateChanged(auth, (user) =>
      setState({ user, initializing: false })
    );
  }, []);

  useEffect(() => {
    return onSnapshot(
      doc(db, "config", "admins"),
      (snapshot) => {
        const uids: unknown = snapshot.data()?.uids;
        setAdminUids(
          Array.isArray(uids)
            ? uids.filter((u): u is string => typeof u === "string")
            : []
        );
      },
      () => setAdminUids([])
    );
  }, []);

  const isAdmin = state.user !== null && adminUids.includes(state.user.uid);

  return (
    <AuthContext.Provider value={{ ...state, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}

/** Returns a check for whether the signed-in user may edit/delete an item. */
export function useCanEdit(): (item: Owned) => boolean {
  const { user, isAdmin } = useAuth();
  return (item) => canEditItem(item, user, isAdmin);
}
