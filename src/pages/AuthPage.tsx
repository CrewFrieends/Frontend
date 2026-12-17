import { Navigate } from 'react-router-dom';
import AuthCard from '../components/AuthCard';
import Header from '../components/Header';
import HeroSection from '../components/HeroSection';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { firebaseUser, profile, needsOnboarding, deactivatedInfo, loading } = useAuth();

  if (!loading && firebaseUser && deactivatedInfo) {
    return <Navigate to="/restore-account" replace />;
  }

  if (!loading && firebaseUser && needsOnboarding) {
    return <Navigate to="/complete-profile" replace />;
  }

  if (!loading && firebaseUser && profile) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#050b17] text-white flex flex-col">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>

      {/* Full-viewport night home office & city skyline background */}
      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat scale-[1.03] blur-[1.4px] brightness-[0.82] contrast-[1.04]"
        style={{ backgroundImage: "url('/bg-office.jpg')" }}
        aria-hidden="true"
      />

      {/* Atmospheric dark midnight-blue overlays matching reference contrast */}
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(4, 11, 26, 0.92) 0%, rgba(6, 16, 36, 0.82) 42%, rgba(8, 22, 48, 0.60) 68%, rgba(8, 22, 50, 0.50) 100%)',
        }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(4, 11, 26, 0.56) 0%, rgba(6, 18, 42, 0.14) 24%, rgba(6, 18, 42, 0.14) 76%, rgba(4, 11, 26, 0.64) 100%)',
        }}
        aria-hidden="true"
      />

      <Header />

      {/* Main 3-column stage (Left Hero | Centered Auth Card | Open Right Vista + Credit) */}
      <main
        id="main-content"
        className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-8 lg:px-10 py-6"
      >
        <div className="relative w-full max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-[1fr_386px_1fr] items-center gap-9 lg:gap-7 xl:gap-8">
          {/* Column 1: Hero */}
          <div className="flex justify-center lg:justify-end">
            <HeroSection />
          </div>

          {/* Column 2: Centered Auth Card */}
          <div className="flex justify-center">
            <AuthCard />
          </div>

          {/* Column 3: Clear skyline/laptop backdrop + bottom-right developer credit */}
          <div className="hidden lg:flex h-full min-h-[545px] items-end justify-end pr-4 xl:pr-8 pb-0.5">
            <div className="text-right border-r-[2px] border-[#3b6fd8] pr-3.5 py-0.5">
              <p className="text-[9.5px] font-medium uppercase tracking-[0.2em] text-slate-300/80">
                DESARROLLADO POR
              </p>
              <p className="mt-0.5 text-[13px] font-bold text-white tracking-[0.01em]">
                Codebit · Univalle
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 lg:hidden px-6 pb-6 flex justify-end">
        <div className="text-right border-r-[2px] border-[#3b6fd8] pr-3.5 py-0.5">
          <p className="text-[9.5px] font-medium uppercase tracking-[0.2em] text-slate-300/80">
            DESARROLLADO POR
          </p>
          <p className="mt-0.5 text-[13px] font-bold text-white tracking-[0.01em]">
            Codebit · Univalle
          </p>
        </div>
      </footer>
    </div>
  );
}
