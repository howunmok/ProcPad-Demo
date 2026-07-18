import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./components/Toast";
import { Layout } from "./components/Layout";
import { Login } from "./pages/Login";
import { Tasks } from "./pages/Tasks";
import { Templates } from "./pages/Templates";
import { Contacts } from "./pages/Contacts";
import { Notes } from "./pages/Notes";
import { Guidelines } from "./pages/Guidelines";

// Everything is browsable without signing in (view-only); editing controls
// appear once authenticated.
export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to="/tasks" replace />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/templates" element={<Templates />} />
            <Route path="/contacts" element={<Contacts />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/guidelines" element={<Guidelines />} />
            <Route path="*" element={<Navigate to="/tasks" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
