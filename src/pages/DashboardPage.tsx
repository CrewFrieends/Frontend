import { useEffect, useState, type FormEvent } from 'react';
import {
  Link2,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  Users,
  Video,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  createRoom,
  deleteRoom,
  joinRoom,
  listRooms,
  pingFirestoreViaApi,
} from '../services/api';
import type { StudyRoom, SystemPingResult } from '../types/auth';

export default function DashboardPage() {
  const { profile, getIdToken, logout } = useAuth();
  const [rooms, setRooms] = useState<StudyRoom[]>([]);
  const [pingStatus, setPingStatus] = useState<SystemPingResult | null>(null);
  const [newRoomName, setNewRoomName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loadingRooms, setLoadingRooms] = useState(true);

  useEffect(() => {
    let active = true;

    pingFirestoreViaApi()
      .then((res) => {
        if (active) setPingStatus(res);
      })
      .catch(() => {});

    getIdToken()
      .then((token) => listRooms(token))
      .then((data) => {
        if (active) setRooms(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'No pudimos cargar tus salas.');
      })
      .finally(() => {
        if (active) setLoadingRooms(false);
      });

    return () => {
      active = false;
    };
  }, [getIdToken]);

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (newRoomName.trim().length < 3) {
      setError('Ingresa un nombre de al menos 3 caracteres para la sala.');
      return;
    }
    try {
      const token = await getIdToken();
      const created = await createRoom(token, { name: newRoomName.trim(), isPrivate: true });
      setRooms((prev) => [created, ...prev]);
      setNewRoomName('');
      setNotice(`Sala "${created.name}" creada con código ${created.id}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible crear la sala.');
    }
  };

  const handleJoinRoom = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!joinCode.trim()) {
      setError('Ingresa el código de la sala a la que deseas unirte.');
      return;
    }
    try {
      const token = await getIdToken();
      const joined = await joinRoom(token, joinCode.trim());
      setRooms((prev) => (prev.some((r) => r.id === joined.id) ? prev : [joined, ...prev]));
      setJoinCode('');
      setNotice(`Te uniste a la sala "${joined.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos unirte a esa sala.');
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    setError('');
    setNotice('');
    try {
      const token = await getIdToken();
      await deleteRoom(token, roomId);
      setRooms((prev) => prev.filter((r) => r.id !== roomId));
      setNotice('Sala eliminada correctamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la sala.');
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#050b17] text-white flex flex-col">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>

      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat scale-[1.03] blur-[2px] brightness-[0.70]"
        style={{ backgroundImage: "url('/bg-office.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(4, 11, 26, 0.88) 0%, rgba(6, 16, 36, 0.82) 55%, rgba(4, 11, 26, 0.92) 100%)',
        }}
        aria-hidden="true"
      />

      <header className="relative z-20 w-full border-b border-white/[0.08] px-6 sm:px-8 lg:px-10 h-[66px] flex items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-3 rounded-md">
          <div className="w-[34px] h-[34px] rounded-[9px] bg-[#2f6df6] flex items-center justify-center shadow-[0_0_20px_rgba(47,109,246,0.45)]">
            <Video className="w-[17px] h-[17px] text-white" strokeWidth={2.1} aria-hidden="true" />
          </div>
          <span className="text-[15.5px] font-extrabold tracking-[0.11em] text-white">CREW</span>
        </Link>

        <nav aria-label="Navegación de usuario" className="flex items-center gap-3">
          {pingStatus && (
            <div className="hidden lg:inline-flex items-center gap-2 rounded-full bg-white/[0.05] border border-white/[0.1] px-3 py-1 text-[11px] text-slate-200">
              <span
                className="w-2 h-2 rounded-full bg-[#4ade80] shadow-[0_0_8px_rgba(74,222,128,0.8)]"
                aria-hidden="true"
              />
              <span>{pingStatus.message}</span>
            </div>
          )}

          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-[6px] border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] px-3 py-1.5 text-[12px] font-semibold text-white transition"
          >
            {profile?.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={`Avatar de ${profile.username}`}
                className="w-5 h-5 rounded-full object-cover"
              />
            ) : (
              <UserIcon className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
            )}
            <span>@{profile?.username}</span>
          </Link>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-white/[0.14] bg-white/[0.04] hover:bg-white/[0.1] px-3 py-1.5 text-[12px] font-semibold text-slate-200 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </nav>
      </header>

      <main id="main-content" className="relative z-10 flex-1 px-6 sm:px-8 lg:px-10 py-10">
        <div className="w-full max-w-[1040px] mx-auto">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8f9ef0]">
            SALÓN DE ESTUDIO COLABORATIVO
          </p>
          <h1 className="mt-2 text-[32px] sm:text-[38px] font-bold tracking-[-0.02em]">
            ¡Hola, <span className="text-[#5a9bff]">{profile?.fullName}</span>!
          </h1>
          <p className="mt-1.5 text-[13.5px] text-slate-300/85">
            Autenticado mediante Firebase Auth · Datos gestionados exclusivamente por{' '}
            <code>backend-api</code> en Firestore.
          </p>

          {/* Create & Join forms */}
          <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-4">
            <form
              onSubmit={handleCreateRoom}
              className="rounded-[12px] bg-[#2e3138]/[0.96] border border-white/[0.08] p-5"
            >
              <h2 className="text-[15px] font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                Crear sala privada
              </h2>
              <div className="mt-3 flex gap-2">
                <label htmlFor="new-room-name" className="sr-only">
                  Nombre de la nueva sala
                </label>
                <input
                  id="new-room-name"
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Ej. Repaso Proyecto Integrador"
                  className="flex-1 h-[39px] rounded-[4px] bg-[#1e1f22] px-3 text-[13px] text-white placeholder-[#7c8291] border border-transparent focus:border-[#5865f2] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-[39px] px-4 rounded-[4px] bg-[#5865f2] hover:bg-[#4c58db] text-[12.5px] font-semibold text-white transition cursor-pointer"
                >
                  Crear
                </button>
              </div>
            </form>

            <form
              onSubmit={handleJoinRoom}
              className="rounded-[12px] bg-[#2e3138]/[0.96] border border-white/[0.08] p-5"
            >
              <h2 className="text-[15px] font-bold text-white flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                Unirse a una sala por código
              </h2>
              <div className="mt-3 flex gap-2">
                <label htmlFor="join-room-code" className="sr-only">
                  Código de sala
                </label>
                <input
                  id="join-room-code"
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Ej. crew-a1b2c3d4"
                  className="flex-1 h-[39px] rounded-[4px] bg-[#1e1f22] px-3 text-[13px] text-white placeholder-[#7c8291] border border-transparent focus:border-[#5865f2] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-[39px] px-4 rounded-[4px] bg-[#5865f2] hover:bg-[#4c58db] text-[12.5px] font-semibold text-white transition cursor-pointer"
                >
                  Unirse
                </button>
              </div>
            </form>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 text-[12px] text-[#ffb3b8] bg-[#ef4444]/15 border border-[#e04f5f]/40 rounded-[6px] px-4 py-2.5"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="mt-4 inline-flex items-center gap-2 text-[12px] text-[#bbf7d0] bg-[#22c55e]/15 border border-[#22c55e]/35 rounded-[6px] px-4 py-2.5"
            >
              <ShieldCheck className="w-4 h-4 text-[#4ade80]" aria-hidden="true" />
              <span>{notice}</span>
            </p>
          )}

          {/* Rooms list */}
          <section aria-labelledby="my-rooms-heading" className="mt-8">
            <h2 id="my-rooms-heading" className="text-[16px] font-bold text-white">
              Tus salas de estudio
            </h2>
            {loadingRooms ? (
              <p className="mt-3 text-[13px] text-slate-300">Cargando salas...</p>
            ) : rooms.length === 0 ? (
              <div className="mt-3 rounded-[12px] bg-[#0c172c]/70 border border-white/[0.09] p-6 text-[13px] text-slate-300">
                Aún no tienes salas. Crea una arriba o únete usando un código compartido.
              </div>
            ) : (
              <ul className="mt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 list-none p-0 m-0">
                {rooms.map((room) => (
                  <li
                    key={room.id}
                    className="rounded-[12px] bg-[#2e3138]/[0.96] border border-white/[0.08] p-5 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[15px] font-bold text-white">{room.name}</h3>
                        {room.hostUid === profile?.uid && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRoom(room.id)}
                            aria-label={`Eliminar sala ${room.name}`}
                            className="text-slate-400 hover:text-[#ff8088] transition cursor-pointer p-1"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-[11.5px] text-[#8f9ef0] font-mono">{room.id}</p>
                    </div>

                    <div className="flex items-center justify-between text-[11.5px] text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#5a9bff]" aria-hidden="true" />
                        {room.participants.length} / {room.maxParticipants}
                      </span>
                      <span>Anfitrión: @{room.hostUsername}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
