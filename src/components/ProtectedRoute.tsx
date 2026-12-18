import { Fragment, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { firebaseUser, profile, needsOnboarding, deactivatedInfo, loading } = useAuth();
  const from = `${location.pathname}${location.search}`;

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
    return <Navigate to="/login" state={{ from }} replace />;
  }

  if (deactivatedInfo) {
    return <Navigate to="/restore-account" state={{ from }} replace />;
  }

  if (needsOnboarding || !profile) {
    return <Navigate to="/complete-profile" state={{ from }} replace />;
  }

  // Keyed by profile.uid so switching accounts immediately unmounts previous user's state & sockets
  return <Fragment key={profile.uid}>{children}</Fragment>;
}
