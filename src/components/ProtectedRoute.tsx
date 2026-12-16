import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { firebaseUser, profile, needsOnboarding, loading } = useAuth();

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen w-full bg-[#050b17] text-slate-200 flex items-center justify-center text-[13px]"
      >
        Verificando tu sesión en CREW...
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  // US-02: Enforce mandatory unique username onboarding before accessing private screens
  if (needsOnboarding || !profile) {
    return <Navigate to="/complete-profile" replace />;
  }

  return <>{children}</>;
}
