import { useState, type FormEvent } from 'react';
import { ArrowRight, AtSign, Loader2, LogOut } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { useAuth } from '../context/AuthContext';

const USERNAME_REGEX = /^[a-z0-9._]{3,30}$/;

export default function CompleteProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { firebaseUser, profile, needsOnboarding, loading, finishGoogleOnboarding, logout } =
    useAuth();

  const rawFrom = (location.state as { from?: string } | null)?.from;
  const redirectAfterOnboarding =
    typeof rawFrom === 'string' && rawFrom.startsWith('/') && !rawFrom.startsWith('//')
      ? rawFrom
      : '/dashboard';

  const nameParts = (firebaseUser?.displayName || '').trim().split(/\s+/);
  const [firstName, setFirstName] = useState(nameParts[0] || '');
  const [lastName, setLastName] = useState(nameParts.slice(1).join(' ') || '');
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && !firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (!loading && profile && !needsOnboarding) {
    return <Navigate to={redirectAfterOnboarding} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setUsernameError('');

    if (firstName.trim().length < 2) {
      setError('Ingresa tus nombres (mínimo 2 caracteres).');
      document.getElementById('ob-first')?.focus();
      return;
    }
    if (lastName.trim().length < 2) {
      setError('Ingresa tus apellidos (mínimo 2 caracteres).');
      document.getElementById('ob-last')?.focus();
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    if (!USERNAME_REGEX.test(cleanUsername)) {
      setUsernameError(
        'Elige un nombre de usuario válido (3-30 caracteres: letras, números, puntos o guiones bajos).'
      );
      document.getElementById('ob-username')?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await finishGoogleOnboarding({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        username: cleanUsername,
      });
      navigate(redirectAfterOnboarding, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No pudimos completar tu perfil.';
      if (msg.toLowerCase().includes('usuario')) {
        setUsernameError(msg);
        document.getElementById('ob-username')?.focus();
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#050b17] text-white flex flex-col">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>
      <Header />

      <main id="main-content" className="flex-1 flex items-center justify-center px-6 py-10">
        <section
          aria-labelledby="onboarding-title"
          className="w-full max-w-[410px] rounded-[12px] bg-[#2e3138] border border-white/[0.08] shadow-[0_24px_64px_rgba(0,0,0,0.6)] p-7"
        >
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8f9ef0]">
            PASO OBLIGATORIO · GOOGLE SIGN-IN
          </p>
          <h1 id="onboarding-title" className="mt-1.5 text-[24px] font-bold text-white">
            Elige tu nombre de usuario
          </h1>
          <p className="mt-1.5 text-[12.5px] text-[#b5bac6]">
            Tu cuenta de Google ({firebaseUser?.email}) necesita un nombre de usuario único para
            unirse a salas en CREW.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ob-first"
                  className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                >
                  NOMBRES <span className="text-[#ff6b72]">*</span>
                </label>
                <input
                  id="ob-first"
                  type="text"
                  autoComplete="given-name"
                  aria-required="true"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full mt-1.5 h-[39px] rounded-[4px] bg-[#1e1f22] px-3 text-[13px] text-white border border-transparent focus:border-[#5865f2] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="ob-last"
                  className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                >
                  APELLIDOS <span className="text-[#ff6b72]">*</span>
                </label>
                <input
                  id="ob-last"
                  type="text"
                  autoComplete="family-name"
                  aria-required="true"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full mt-1.5 h-[39px] rounded-[4px] bg-[#1e1f22] px-3 text-[13px] text-white border border-transparent focus:border-[#5865f2] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ob-username"
                className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
              >
                NOMBRE DE USUARIO <span className="text-[#ff6b72]">*</span>
              </label>
              <div className="relative mt-1.5">
                <AtSign
                  className="w-4 h-4 text-[#8b909e] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="ob-username"
                  type="text"
                  autoComplete="username"
                  aria-required="true"
                  aria-invalid={Boolean(usernameError)}
                  aria-describedby={usernameError ? 'ob-username-err' : 'ob-username-hint'}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
                    setUsernameError('');
                  }}
                  placeholder="usuario_unico"
                  className={`w-full h-[39px] rounded-[4px] bg-[#1e1f22] pl-9 pr-3 text-[13px] text-white placeholder-[#9ca3b5] border ${
                    usernameError ? 'border-[#e04f5f]' : 'border-transparent focus:border-[#5865f2]'
                  } focus:outline-none`}
                />
              </div>
              {usernameError ? (
                <p id="ob-username-err" role="alert" className="mt-1 text-[11px] text-[#ff8088]">
                  {usernameError}
                </p>
              ) : (
                <p id="ob-username-hint" className="mt-1 text-[10.5px] text-[#9ea3b0]">
                  Solo letras, números, puntos y guiones bajos.
                </p>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="text-[11.5px] text-[#ffb3b8] bg-[#ef4444]/15 border border-[#e04f5f]/40 rounded-[4px] px-3 py-2"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-[41px] rounded-[5px] bg-[#5865f2] hover:bg-[#4c58db] text-white text-[13px] font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-70"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <>
                  <span>Guardar y entrar a CREW</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <button
            type="button"
            onClick={logout}
            className="mt-4 w-full py-2 text-[12px] text-[#b5bac6] hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Usar otra cuenta</span>
          </button>
        </section>
      </main>
    </div>
  );
}
