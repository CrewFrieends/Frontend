import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, Plus, Trash2, User as UserIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import Header from '../components/Header';
import { useAuth } from '../context/AuthContext';
import { processAvatarFile } from '../utils/avatar';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { profile, updateProfile, deleteAccount } = useAuth();

  const [firstName, setFirstName] = useState(profile?.firstName || '');
  const [lastName, setLastName] = useState(profile?.lastName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setUsername(profile.username);
    setEmail(profile.email);
    setAvatarUrl(profile.avatarUrl);
  }, [profile]);

  const hasUnsavedChanges =
    Boolean(profile) &&
    (firstName.trim() !== profile!.firstName ||
      lastName.trim() !== profile!.lastName ||
      username.trim().toLowerCase() !== profile!.username ||
      email.trim().toLowerCase() !== profile!.email.toLowerCase() ||
      avatarUrl !== profile!.avatarUrl);

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSavedMsg('');
    try {
      const processed = await processAvatarFile(file);
      setAvatarUrl(processed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Usa una imagen válida JPG, PNG o WebP.');
    }
  };

  // US-04: Discard unsaved changes and restore saved profile data
  const handleCancelEdit = () => {
    if (!profile) return;
    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setUsername(profile.username);
    setEmail(profile.email);
    setAvatarUrl(profile.avatarUrl);
    setError('');
    setSavedMsg('Cambios descartados. Se restauraron tus datos guardados.');
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Ingresa un correo electrónico con formato válido.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        username: username.trim().toLowerCase(),
        ...(cleanEmail !== (profile?.email || '').toLowerCase() ? { email: cleanEmail } : {}),
        ...(avatarUrl && avatarUrl !== profile?.avatarUrl ? { avatarUrl } : {}),
      });
      setSavedMsg('Perfil actualizado correctamente en Firestore.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible actualizar tu perfil.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteAccount();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo desactivar la cuenta.');
      setDeleting(false);
      setConfirmDeleteOpen(false);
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
          aria-labelledby="profile-heading"
          className="w-full max-w-[440px] rounded-[12px] bg-[#2e3138] border border-white/[0.08] p-7 shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
        >
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 min-h-[24px] text-[12px] font-medium text-[#38bdf8] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Volver al espacio principal
          </Link>

          <h1 id="profile-heading" className="mt-3 text-[24px] font-bold text-white">
            Tu perfil en CREW
          </h1>
          <p className="mt-1 text-[12.5px] text-[#b5bac6]">{profile?.email}</p>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            {/* US-04: Avatar editor */}
            <div className="rounded-[8px] bg-[#24272d] border border-white/[0.08] px-3.5 py-3 flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label={avatarUrl ? 'Cambiar foto de avatar' : 'Subir foto de avatar'}
                className="relative w-[54px] h-[54px] rounded-full bg-[#1a1c21] border border-white/[0.15] hover:border-[#5865f2] flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={`Avatar de ${username || 'usuario'}`}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="w-5 h-5 text-slate-300" aria-hidden="true" />
                )}
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-[#5865f2] text-white flex items-center justify-center border-2 border-[#24272d]"
                >
                  <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              </button>
              <input
                ref={fileInputRef}
                id="pf-avatar-input"
                type="file"
                tabIndex={-1}
                aria-label="Seleccionar archivo de imagen de avatar (JPG, PNG o WebP)"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                className="sr-only"
              />
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-white">Tu avatar</p>
                <p className="text-[11px] text-[#b5bac6]">
                  Imagen JPG, PNG o WebP (máx. 500 KB).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pf-first"
                  className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                >
                  NOMBRES
                </label>
                <input
                  id="pf-first"
                  type="text"
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full mt-1.5 h-[39px] rounded-[4px] bg-[#1e1f22] px-3 text-[13px] text-white border border-transparent focus:border-[#5865f2] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="pf-last"
                  className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                >
                  APELLIDOS
                </label>
                <input
                  id="pf-last"
                  type="text"
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full mt-1.5 h-[39px] rounded-[4px] bg-[#1e1f22] px-3 text-[13px] text-white border border-transparent focus:border-[#5865f2] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pf-username"
                className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
              >
                NOMBRE DE USUARIO
              </label>
              <input
                id="pf-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                className="w-full mt-1.5 h-[39px] rounded-[4px] bg-[#1e1f22] px-3 text-[13px] text-white border border-transparent focus:border-[#5865f2] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pf-email"
                className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
              >
                CORREO ELECTRÓNICO
              </label>
              <input
                id="pf-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-describedby="pf-email-hint"
                className="w-full mt-1.5 h-[39px] rounded-[4px] bg-[#1e1f22] px-3 text-[13px] text-white border border-transparent focus:border-[#5865f2] focus:outline-none"
              />
              <p id="pf-email-hint" className="mt-1 text-[10.5px] text-[#9ca3b5]">
                Validamos en el servidor que el correo no pertenezca a otra cuenta registrada.
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="text-[11.5px] text-[#ffb3b8] bg-[#ef4444]/15 border border-[#e04f5f]/40 rounded-[4px] px-3 py-2"
              >
                {error}
              </p>
            )}
            {savedMsg && (
              <p
                role="status"
                className="flex items-center gap-2 text-[11.5px] text-[#bbf7d0] bg-[#22c55e]/15 border border-[#22c55e]/35 rounded-[4px] px-3 py-2"
              >
                <CheckCircle2 className="w-4 h-4 text-[#4ade80] shrink-0" aria-hidden="true" />
                <span>{savedMsg}</span>
              </p>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={saving || !hasUnsavedChanges}
                onClick={handleCancelEdit}
                className="h-[40px] px-4 rounded-[5px] bg-white/[0.08] hover:bg-white/[0.14] text-slate-200 text-[13px] font-semibold transition cursor-pointer disabled:opacity-45"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-[40px] rounded-[5px] bg-[#5865f2] hover:bg-[#4c58db] text-white text-[13px] font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-70"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>Guardar cambios</span>
              </button>
            </div>
          </form>

          {/* US-05: Soft delete with 30-day recovery window & centered confirmation modal */}
          <div className="mt-7 pt-5 border-t border-white/[0.1]">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#ff8088]">
              Zona de peligro
            </h2>
            <p className="mt-1 text-[11.5px] text-slate-300/80">
              Tu cuenta se desactivará (eliminado lógico) y podrás restaurarla durante 30 días antes
              de su borrado definitivo.
            </p>
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="mt-3 w-full h-[39px] rounded-[5px] border border-[#e04f5f]/60 text-[#ff8088] hover:bg-[#ef4444]/15 text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Desactivar y eliminar mi cuenta</span>
            </button>
          </div>
        </section>
      </main>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="¿Deseas eliminar tu cuenta?"
        description="Tu cuenta será desactivada inmediatamente y se cerrará tu sesión en todos los dispositivos."
        secondaryNote="Eliminado lógico: conservaremos tus datos durante 30 días para que puedas restaurarla simplemente volviendo a iniciar sesión. Pasado 1 mes se eliminará definitivamente."
        confirmLabel="Sí, desactivar cuenta"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
