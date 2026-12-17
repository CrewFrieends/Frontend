import { useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Plus,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiClientError } from '../services/api';
import { processAvatarFile } from '../utils/avatar';

type AuthMode = 'login' | 'register' | 'forgot';

interface FieldErrors {
  avatarUrl?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const USERNAME_REGEX = /^[a-z0-9._]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleIcon() {
  return (
    <svg className="w-[16px] h-[16px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export default function AuthCard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginWithEmail, registerManual, loginWithGoogle, sendPasswordReset } = useAuth();

  // US-03 / US-08: Return to requested private route after login (safe internal path only)
  const rawFrom = (location.state as { from?: string } | null)?.from;
  const redirectAfterAuth =
    typeof rawFrom === 'string' && rawFrom.startsWith('/') && !rawFrom.startsWith('//')
      ? rawFrom
      : '/dashboard';

  const [mode, setMode] = useState<AuthMode>('login');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [emailAlreadyRegistered, setEmailAlreadyRegistered] = useState(false);
  const [formError, setFormError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setFieldErrors({});
    setEmailAlreadyRegistered(false);
    setFormError('');
    setStatusMessage('');
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = mode === 'login' ? 'register' : 'login';
      switchMode(next);
      const nextTabId = next === 'login' ? 'tab-login' : 'tab-register';
      document.getElementById(nextTabId)?.focus();
    }
  };

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearFieldError('avatarUrl');
    setFormError('');
    try {
      const processed = await processAvatarFile(file);
      setAvatarUrl(processed);
    } catch (err) {
      setAvatarUrl('');
      setFieldErrors((prev) => ({
        ...prev,
        avatarUrl:
          err instanceof Error
            ? err.message
            : 'Usa una imagen válida JPG, PNG o WebP.',
      }));
    }
  };

  const validateFields = (): FieldErrors => {
    const errs: FieldErrors = {};

    if (mode === 'forgot') {
      if (!email.trim()) {
        errs.email = 'Ingresa tu correo electrónico.';
      } else if (!EMAIL_REGEX.test(email.trim())) {
        errs.email = 'Ingresa un correo electrónico válido.';
      }
      return errs;
    }

    if (mode === 'login') {
      if (!email.trim()) {
        errs.email = 'Ingresa tu correo electrónico.';
      } else if (!EMAIL_REGEX.test(email.trim())) {
        errs.email = 'Ingresa un correo electrónico válido.';
      }
      if (!password) {
        errs.password = 'Ingresa tu contraseña.';
      } else if (password.length < 6) {
        errs.password = 'La contraseña debe tener al menos 6 caracteres.';
      }
      return errs;
    }

    // Register ("Crea tu identidad") exact per-field validations
    if (!avatarUrl) {
      errs.avatarUrl = 'Selecciona una imagen para crear tu identidad en CREW.';
    }
    if (!firstName.trim()) {
      errs.firstName = 'Ingresa tus nombres.';
    } else if (firstName.trim().length < 2) {
      errs.firstName = 'Ingresa al menos 2 caracteres.';
    }
    if (!lastName.trim()) {
      errs.lastName = 'Ingresa tus apellidos.';
    } else if (lastName.trim().length < 2) {
      errs.lastName = 'Ingresa al menos 2 caracteres.';
    }

    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser) {
      errs.username = 'Elige un nombre de usuario único.';
    } else if (!USERNAME_REGEX.test(cleanUser)) {
      errs.username = 'Usa de 3 a 30 caracteres: letras, números, puntos o guiones bajos.';
    }

    if (!email.trim()) {
      errs.email = 'Ingresa tu correo electrónico.';
    } else if (!EMAIL_REGEX.test(email.trim())) {
      errs.email = 'Ingresa un correo electrónico válido.';
    }

    if (!password) {
      errs.password = 'Ingresa tu contraseña.';
    } else if (password.length < 6) {
      errs.password = 'La contraseña debe tener al menos 6 caracteres.';
    }

    if (!confirmPassword) {
      errs.confirmPassword = 'Vuelve a escribir tu contraseña.';
    } else if (confirmPassword !== password) {
      errs.confirmPassword = 'Las contraseñas no coinciden.';
    }

    return errs;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError('');
    setStatusMessage('');

    const errors = validateFields();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      // WCAG 3.3.1: Move keyboard & screen-reader focus directly to the FIRST invalid field
      const fieldIdOrder: Array<[keyof FieldErrors, string]> = [
        ['avatarUrl', 'crew-avatar-btn'],
        ['firstName', 'crew-first-name'],
        ['lastName', 'crew-last-name'],
        ['username', 'crew-username'],
        ['email', 'crew-email'],
        ['password', 'crew-password'],
        ['confirmPassword', 'crew-confirm-password'],
      ];
      const firstInvalid = fieldIdOrder.find(([key]) => Boolean(errors[key]));
      if (firstInvalid) {
        window.setTimeout(() => {
          document.getElementById(firstInvalid[1])?.focus();
        }, 0);
      }
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      if (mode === 'forgot') {
        await sendPasswordReset(email);
        setStatusMessage(
          `Si existe una cuenta asociada a ${email.trim()}, enviamos un correo para restablecer tu contraseña.`
        );
        return;
      }

      if (mode === 'login') {
        await loginWithEmail(email, password);
        navigate(redirectAfterAuth, { replace: true });
        return;
      }

      await registerManual({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password,
        avatarUrl,
      });
      navigate(redirectAfterAuth, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No fue posible completar la solicitud.';
      if (err instanceof ApiClientError && err.details) {
        const mapped: FieldErrors = {};
        if (err.details.avatarUrl?.[0]) mapped.avatarUrl = err.details.avatarUrl[0];
        if (err.details.firstName?.[0]) mapped.firstName = err.details.firstName[0];
        if (err.details.lastName?.[0]) mapped.lastName = err.details.lastName[0];
        if (err.details.username?.[0]) mapped.username = err.details.username[0];
        if (err.details.email?.[0]) mapped.email = err.details.email[0];
        setFieldErrors(mapped);
      } else if (err instanceof ApiClientError && err.code === 'USERNAME_TAKEN') {
        setFieldErrors({ username: msg });
        window.setTimeout(() => document.getElementById('crew-username')?.focus(), 0);
        return;
      } else if (
        mode === 'register' &&
        msg.toLowerCase().includes('ya existe una cuenta registrada con este correo')
      ) {
        // US-01: Show inline error next to email, preserve typed input, and offer switch to login
        setFieldErrors({ email: msg });
        setEmailAlreadyRegistered(true);
        window.setTimeout(() => document.getElementById('crew-email')?.focus(), 0);
        return;
      }
      setFormError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    setFieldErrors({});
    setEmailAlreadyRegistered(false);
    setFormError('');
    setStatusMessage('');
    setIsSubmitting(true);
    try {
      const { needsOnboarding } = await loginWithGoogle();
      if (needsOnboarding) {
        navigate('/complete-profile', { state: { from: redirectAfterAuth }, replace: true });
      } else {
        navigate(redirectAfterAuth, { replace: true });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Error al iniciar sesión con Google.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const heading =
    mode === 'login'
      ? 'Qué bueno verte de nuevo'
      : mode === 'register'
        ? 'Crea tu identidad'
        : 'Recuperar acceso';

  const subheading =
    mode === 'login'
      ? 'Ingresa tus datos para continuar a tu espacio.'
      : mode === 'register'
        ? 'Tu perfil será la forma en que los demás te reconocerán.'
        : 'Ingresa tu correo y te enviaremos un enlace para restablecer tu contraseña.';

  const inputBorder = (hasError?: string) =>
    hasError
      ? 'border-[#e04f5f] focus:border-[#ff6b7a]'
      : 'border-transparent focus:border-[#5865f2]';

  return (
    <section
      aria-labelledby="auth-card-heading"
      className="w-full max-w-[392px] mx-auto rounded-[12px] bg-[#2e3138]/[0.97] border border-white/[0.07] shadow-[0_24px_64px_rgba(0,0,0,0.62)] px-7 py-6"
    >
      {/* Eyebrow */}
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8f9ef0]">
        BIENVENIDO A CREW
      </p>

      {/* Heading & subheading */}
      <h2
        id="auth-card-heading"
        className="mt-1.5 text-[24px] font-bold text-white tracking-[-0.015em] leading-tight"
      >
        {heading}
      </h2>
      <p className="mt-1.5 text-[12.5px] text-[#b5bac6] leading-relaxed">{subheading}</p>

      {/* Segmented tabs */}
      {mode !== 'forgot' ? (
        <div
          className="mt-5 rounded-[7px] bg-[#14161b] p-[3px] border border-white/[0.08] grid grid-cols-2"
          role="tablist"
          aria-label="Modo de autenticación"
        >
          <button
            type="button"
            role="tab"
            id="tab-login"
            aria-selected={mode === 'login'}
            aria-controls="auth-form-panel"
            onClick={() => switchMode('login')}
            onKeyDown={handleTabKeyDown}
            className={`rounded-[5px] py-[9px] text-[12.5px] font-semibold transition-all duration-150 cursor-pointer ${
              mode === 'login'
                ? 'bg-[#5865f2] text-white shadow-sm'
                : 'bg-[#eef0f4] text-[#2c303a] hover:bg-white'
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            id="tab-register"
            aria-selected={mode === 'register'}
            aria-controls="auth-form-panel"
            onClick={() => switchMode('register')}
            onKeyDown={handleTabKeyDown}
            className={`rounded-[5px] py-[9px] text-[12.5px] font-semibold transition-all duration-150 cursor-pointer ${
              mode === 'register'
                ? 'bg-[#5865f2] text-white shadow-sm'
                : 'bg-[#eef0f4] text-[#2c303a] hover:bg-white'
            }`}
          >
            Crear cuenta
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => switchMode('login')}
          className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#38bdf8] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Volver a iniciar sesión
        </button>
      )}

      {/* OAuth & divider */}
      {mode !== 'forgot' && (
        <>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleGoogleClick}
            className="mt-4 w-full py-[10px] px-4 rounded-[5px] border border-white/[0.16] bg-transparent hover:bg-white/[0.04] flex items-center justify-center gap-2.5 text-[12.5px] font-semibold text-white transition cursor-pointer disabled:opacity-60"
          >
            <GoogleIcon />
            <span>Continuar con Google</span>
          </button>

          <div className="my-[16px] flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-white/[0.09]" />
            <span className="text-[10px] font-medium uppercase tracking-[0.09em] text-[#9ea3b0] whitespace-nowrap">
              O CONTINÚA CON TU CORREO
            </span>
            <span className="h-px flex-1 bg-white/[0.09]" />
          </div>
        </>
      )}

      {/* Form Panel */}
      <form
        id="auth-form-panel"
        role="tabpanel"
        aria-labelledby={mode === 'register' ? 'tab-register' : 'tab-login'}
        key={mode}
        onSubmit={handleSubmit}
        noValidate
        className="animate-form-fade"
      >
        {/* US-01: Avatar picker & identity fields */}
        {mode === 'register' && (
          <>
            <div className="mb-3.5">
              <div
                className={`rounded-[8px] bg-[#24262c] border ${
                  fieldErrors.avatarUrl ? 'border-[#e04f5f]' : 'border-white/[0.08]'
                } p-3 flex items-center gap-3.5 transition-colors`}
              >
                <input
                  ref={fileInputRef}
                  id="crew-avatar-input"
                  type="file"
                  tabIndex={-1}
                  aria-label="Seleccionar imagen de avatar en formato JPG, PNG o WebP"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  className="sr-only"
                  aria-describedby={fieldErrors.avatarUrl ? 'err-avatar' : 'hint-avatar'}
                />

                <button
                  id="crew-avatar-btn"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-describedby={fieldErrors.avatarUrl ? 'err-avatar' : 'hint-avatar'}
                  aria-label={
                    avatarUrl
                      ? 'Cambiar imagen de avatar'
                      : 'Subir avatar en formato JPG, PNG o WebP'
                  }
                  className="relative w-[54px] h-[54px] shrink-0 rounded-full border border-dashed border-white/30 bg-[#1a1c21] hover:border-[#5865f2] flex items-center justify-center overflow-visible transition cursor-pointer"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Vista previa de tu avatar"
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-[8.5px] font-bold uppercase leading-[1.15] text-center text-slate-200 px-1">
                      SUBIR
                      <br />
                      AVATAR
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-[#5865f2] border-2 border-[#24262c] flex items-center justify-center text-white"
                  >
                    <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                  </span>
                </button>

                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-white leading-snug">Tu avatar</p>
                  <p id="hint-avatar" className="text-[11px] text-[#a9aebc] leading-snug mt-0.5">
                    Elige una imagen JPG, PNG o WebP para personalizar tu perfil
                  </p>
                </div>
              </div>

              {fieldErrors.avatarUrl && (
                <p id="err-avatar" role="alert" className="mt-1.5 text-[11px] text-[#ff8088]">
                  {fieldErrors.avatarUrl}
                </p>
              )}
            </div>

            {/* First name & Last name 2-column row */}
            <div className="grid grid-cols-2 gap-3 mb-3.5">
              <div>
                <label
                  htmlFor="crew-first-name"
                  className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                >
                  NOMBRES <span className="text-[#ff6b72]" aria-hidden="true">*</span>
                </label>
                <input
                  id="crew-first-name"
                  type="text"
                  autoComplete="given-name"
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.firstName)}
                  aria-describedby={fieldErrors.firstName ? 'err-first-name' : undefined}
                  disabled={isSubmitting}
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    clearFieldError('firstName');
                  }}
                  placeholder="Tus nombres"
                  className={`w-full mt-1.5 h-[38px] rounded-[4px] bg-[#1e1f22] px-3 text-[12.5px] text-white placeholder-[#9ca3b5] border ${inputBorder(
                    fieldErrors.firstName
                  )} focus:outline-none transition disabled:opacity-60`}
                />
                {fieldErrors.firstName && (
                  <p id="err-first-name" role="alert" className="mt-1 text-[11px] text-[#ff8088]">
                    {fieldErrors.firstName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="crew-last-name"
                  className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                >
                  APELLIDOS <span className="text-[#ff6b72]" aria-hidden="true">*</span>
                </label>
                <input
                  id="crew-last-name"
                  type="text"
                  autoComplete="family-name"
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.lastName)}
                  aria-describedby={fieldErrors.lastName ? 'err-last-name' : undefined}
                  disabled={isSubmitting}
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    clearFieldError('lastName');
                  }}
                  placeholder="Tus apellidos"
                  className={`w-full mt-1.5 h-[38px] rounded-[4px] bg-[#1e1f22] px-3 text-[12.5px] text-white placeholder-[#9ca3b5] border ${inputBorder(
                    fieldErrors.lastName
                  )} focus:outline-none transition disabled:opacity-60`}
                />
                {fieldErrors.lastName && (
                  <p id="err-last-name" role="alert" className="mt-1 text-[11px] text-[#ff8088]">
                    {fieldErrors.lastName}
                  </p>
                )}
              </div>
            </div>

            {/* Username */}
            <div className="mb-3.5">
              <label
                htmlFor="crew-username"
                className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
              >
                NOMBRE DE USUARIO <span className="text-[#ff6b72]" aria-hidden="true">*</span>
              </label>
              <div className="relative mt-1.5">
                <AtSign
                  className="w-[14px] h-[14px] text-[#8b909e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="crew-username"
                  type="text"
                  autoComplete="username"
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={fieldErrors.username ? 'err-username' : 'hint-username'}
                  disabled={isSubmitting}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
                    clearFieldError('username');
                  }}
                  placeholder="usuario_unico"
                  className={`w-full h-[38px] rounded-[4px] bg-[#1e1f22] pl-8 pr-3 text-[12.5px] text-white placeholder-[#9ca3b5] border ${inputBorder(
                    fieldErrors.username
                  )} focus:outline-none transition disabled:opacity-60`}
                />
              </div>
              {fieldErrors.username ? (
                <p id="err-username" role="alert" className="mt-1 text-[11px] text-[#ff8088]">
                  {fieldErrors.username}
                </p>
              ) : (
                <p id="hint-username" className="mt-1 text-[10.5px] text-[#9ea3b0]">
                  Solo letras, números, puntos y guiones bajos.
                </p>
              )}
            </div>
          </>
        )}

        {/* Email */}
        <div className={mode === 'forgot' ? 'mt-5' : ''}>
          <label
            htmlFor="crew-email"
            className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
          >
            CORREO ELECTRÓNICO <span className="text-[#ff6b72]" aria-hidden="true">*</span>
          </label>
          <input
            id="crew-email"
            type="email"
            autoComplete="email"
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'err-email' : undefined}
            disabled={isSubmitting}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearFieldError('email');
              setEmailAlreadyRegistered(false);
            }}
            placeholder="tu@correo.com"
            className={`w-full mt-1.5 h-[39px] rounded-[4px] bg-[#1e1f22] px-3.5 text-[13px] text-white placeholder-[#9ca3b5] border ${inputBorder(
              fieldErrors.email
            )} focus:outline-none transition disabled:opacity-60`}
          />
          {fieldErrors.email && (
            <div id="err-email" role="alert" className="mt-1 text-[11px] text-[#ff8088]">
              <span>{fieldErrors.email}</span>
              {emailAlreadyRegistered && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="ml-1.5 min-h-[24px] inline-flex items-center font-semibold text-[#38bdf8] hover:underline cursor-pointer"
                >
                  Ir a iniciar sesión
                </button>
              )}
            </div>
          )}
        </div>

        {/* Password */}
        {mode !== 'forgot' && (
          <div className="mt-3.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="crew-password"
                className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
              >
                CONTRASEÑA <span className="text-[#ff6b72]" aria-hidden="true">*</span>
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="min-h-[24px] inline-flex items-center px-1 -mr-1 text-[11px] font-medium text-[#38bdf8] hover:underline cursor-pointer rounded-sm"
                >
                  ¿La olvidaste?
                </button>
              )}
            </div>

            <div className="relative mt-1.5">
              <input
                id="crew-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                aria-required="true"
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'err-password' : undefined}
                disabled={isSubmitting}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearFieldError('password');
                }}
                placeholder="Mínimo 6 caracteres"
                className={`w-full h-[39px] rounded-[4px] bg-[#1e1f22] pl-3.5 pr-10 text-[13px] text-white placeholder-[#9ca3b5] border ${inputBorder(
                  fieldErrors.password
                )} focus:outline-none transition disabled:opacity-60`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[28px] min-h-[28px] flex items-center justify-center rounded text-[#9ea3b0] hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-[16px] h-[16px]" strokeWidth={1.85} aria-hidden="true" />
                ) : (
                  <Eye className="w-[16px] h-[16px]" strokeWidth={1.85} aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p id="err-password" role="alert" className="mt-1 text-[11px] text-[#ff8088]">
                {fieldErrors.password}
              </p>
            )}
          </div>
        )}

        {/* Confirm password (register only) */}
        {mode === 'register' && (
          <div className="mt-3.5">
            <label
              htmlFor="crew-confirm-password"
              className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
            >
              CONFIRMAR CONTRASEÑA <span className="text-[#ff6b72]" aria-hidden="true">*</span>
            </label>
            <input
              id="crew-confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={fieldErrors.confirmPassword ? 'err-confirm-password' : undefined}
              disabled={isSubmitting}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearFieldError('confirmPassword');
              }}
              placeholder="Escribe nuevamente tu contraseña"
              className={`w-full mt-1.5 h-[39px] rounded-[4px] bg-[#1e1f22] px-3.5 text-[13px] text-white placeholder-[#9ca3b5] border ${inputBorder(
                fieldErrors.confirmPassword
              )} focus:outline-none transition disabled:opacity-60`}
            />
            {fieldErrors.confirmPassword && (
              <p id="err-confirm-password" role="alert" className="mt-1 text-[11px] text-[#ff8088]">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>
        )}

        {/* Form-level server error or status feedback */}
        {formError && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-3.5 text-[11.5px] text-[#ffb3b8] bg-[#ef4444]/15 border border-[#e04f5f]/40 rounded-[4px] px-3 py-2"
          >
            {formError}
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3.5 flex items-start gap-2 text-[11.5px] text-[#bbf7d0] bg-[#22c55e]/15 border border-[#22c55e]/35 rounded-[4px] px-3 py-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#4ade80]" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Submit CTA */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-5 w-full h-[41px] rounded-[5px] bg-[#5865f2] hover:bg-[#4c58db] active:scale-[0.995] disabled:opacity-70 text-white text-[13px] font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-[0_6px_20px_rgba(88,101,242,0.3)]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-[16px] h-[16px] animate-spin" aria-hidden="true" />
              <span>Procesando...</span>
            </>
          ) : (
            <>
              <span>
                {mode === 'login'
                  ? 'Entrar a CREW'
                  : mode === 'register'
                    ? 'Crear mi cuenta'
                    : 'Enviar enlace'}
              </span>
              <ArrowRight className="w-[15px] h-[15px]" strokeWidth={2.2} aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      {/* Legal footer */}
      <p className="mt-4 text-center text-[10.5px] leading-[1.6] text-[#9ea3b0] px-2">
        Al continuar, aceptas nuestros{' '}
        <a
          href="#terminos"
          onClick={(e) => {
            e.preventDefault();
            setStatusMessage('Términos y condiciones de CREW — Codebit · Univalle.');
          }}
          className="text-[#38bdf8] hover:underline"
        >
          Términos y condiciones
        </a>{' '}
        y la{' '}
        <a
          href="#privacidad"
          onClick={(e) => {
            e.preventDefault();
            setStatusMessage('Política de privacidad y protección de datos de CREW.');
          }}
          className="text-[#b5bac6] hover:text-white hover:underline"
        >
          Política de privacidad.
        </a>
      </p>
    </section>
  );
}
