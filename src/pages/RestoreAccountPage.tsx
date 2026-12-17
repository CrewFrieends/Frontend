import { useState } from 'react';
import { Loader2, LogOut, RotateCcw, ShieldAlert } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { useAuth } from '../context/AuthContext';

export default function RestoreAccountPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { firebaseUser, profile, deactivatedInfo, loading, restoreAccount, logout } = useAuth();
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState('');

  const rawFrom = (location.state as { from?: string } | null)?.from;
  const redirectAfterRestore =
    typeof rawFrom === 'string' && rawFrom.startsWith('/') && !rawFrom.startsWith('//')
      ? rawFrom
      : '/dashboard';

  if (!loading && !firebaseUser) {
    return <Navigate to="/login" replace />;
  }
  if (!loading && profile && !deactivatedInfo) {
    return <Navigate to={redirectAfterRestore} replace />;
  }

  const handleRestore = async () => {
    setError('');
    setRestoring(true);
    try {
      await restoreAccount();
      navigate(redirectAfterRestore, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible restaurar tu cuenta.');
      setRestoring(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#050b17] text-white flex flex-col">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>
      <Header />
      <main id="main-content" className="flex-1 flex items-center justify-center px-6 py-10">
        <section
          aria-labelledby="restore-account-title"
          className="w-full max-w-[440px] rounded-[14px] bg-[#252830] border border-amber-400/35 p-7 text-center shadow-[0_24px_64px_rgba(0,0,0,0.7)]"
        >
          <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>

          <h1 id="restore-account-title" className="mt-4 text-[22px] font-bold text-white">
            Tu cuenta está desactivada
          </h1>
          <p className="mt-2 text-[13px] text-[#c2c7d4] leading-relaxed">
            Solicitaste un eliminado lógico para{' '}
            <strong className="text-white">{deactivatedInfo?.email || firebaseUser?.email}</strong>.
            Tus datos siguen protegidos durante{' '}
            <strong className="text-amber-300">
              {deactivatedInfo?.daysRemaining ?? 30} días más
            </strong>{' '}
            antes de eliminarse definitivamente.
          </p>

          {error && (
            <p
              role="alert"
              className="mt-3 text-[11.5px] text-[#ffb3b8] bg-[#ef4444]/15 border border-[#e04f5f]/40 rounded-[6px] px-3 py-2"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={restoring}
            onClick={handleRestore}
            className="mt-6 w-full h-[42px] rounded-[7px] bg-[#5865f2] hover:bg-[#4c58db] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {restoring ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Restaurar mi cuenta y entrar a CREW</span>
          </button>

          <button
            type="button"
            onClick={logout}
            className="mt-3 w-full py-2 text-[12px] text-slate-300 hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Salir y volver al inicio</span>
          </button>
        </section>
      </main>
    </div>
  );
}
