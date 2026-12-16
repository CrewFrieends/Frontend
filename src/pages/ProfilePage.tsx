import { useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { profile, updateProfile, deleteAccount } = useAuth();

  const [firstName, setFirstName] = useState(profile?.firstName || '');
  const [lastName, setLastName] = useState(profile?.lastName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      await updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        username: username.trim().toLowerCase(),
      });
      setSavedMsg('Perfil actualizado correctamente en Firestore.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible actualizar tu perfil.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteAccount();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la cuenta.');
      setDeleting(false);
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
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#38bdf8] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Volver al panel
          </Link>

          <h1 id="profile-heading" className="mt-3 text-[24px] font-bold text-white">
            Tu perfil en CREW
          </h1>
          <p className="mt-1 text-[12.5px] text-[#b5bac6]">{profile?.email}</p>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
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
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                className="w-full mt-1.5 h-[39px] rounded-[4px] bg-[#1e1f22] px-3 text-[13px] text-white border border-transparent focus:border-[#5865f2] focus:outline-none"
              />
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
                <CheckCircle2 className="w-4 h-4 text-[#4ade80]" aria-hidden="true" />
                <span>{savedMsg}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full h-[40px] rounded-[5px] bg-[#5865f2] hover:bg-[#4c58db] text-white text-[13px] font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-70"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>Guardar cambios</span>
            </button>
          </form>

          {/* US-05: Permanent account deletion */}
          <div className="mt-7 pt-5 border-t border-white/[0.1]">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#ff8088]">
              Zona de peligro
            </h2>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="mt-3 w-full h-[38px] rounded-[5px] border border-[#e04f5f]/60 text-[#ff8088] hover:bg-[#ef4444]/15 text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Eliminar mi cuenta permanentemente</span>
              </button>
            ) : (
              <div
                role="alertdialog"
                aria-labelledby="confirm-del-title"
                className="mt-3 rounded-[6px] bg-[#1e1f22] border border-[#e04f5f]/60 p-3.5"
              >
                <p id="confirm-del-title" className="text-[12px] text-white font-semibold">
                  ¿Seguro que deseas eliminar tu cuenta? Esta acción elimina tu perfil de Firestore
                  y tu cuenta de Firebase Auth de forma irreversible.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="flex-1 h-[36px] rounded-[4px] bg-[#dc2626] hover:bg-[#b91c1c] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {deleting ? 'Eliminando...' : 'Sí, eliminar cuenta'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="flex-1 h-[36px] rounded-[4px] bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
