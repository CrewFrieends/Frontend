import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CalendarClock,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { StudyRoom, UpdateRoomPayload } from '../../types/auth';

export type ManageTab = 'general' | 'whitelist' | 'schedule' | 'trash';

interface RoomManageModalProps {
  open: boolean;
  initialTab: ManageTab;
  activeRoom: StudyRoom | null;
  trashRooms: StudyRoom[];
  isHost: boolean;
  onClose: () => void;
  onUpdateRoom: (roomId: string, patch: UpdateRoomPayload) => Promise<void>;
  onRestoreRoom: (roomId: string) => Promise<void>;
  onRestoreSubchannel: (roomId: string, subchannelId: string) => Promise<void>;
}

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

function daysUntilPurge(purgeAt: string | null | undefined): number {
  if (!purgeAt) return 30;
  return Math.max(0, Math.ceil((Date.parse(purgeAt) - Date.now()) / (24 * 60 * 60 * 1000)));
}

export default function RoomManageModal({
  open,
  initialTab,
  activeRoom,
  trashRooms,
  isHost,
  onClose,
  onUpdateRoom,
  onRestoreRoom,
  onRestoreSubchannel,
}: RoomManageModalProps) {
  const [tab, setTab] = useState<ManageTab>(initialTab);

  // US-07: Room name & description (host-only)
  const [roomName, setRoomName] = useState('');
  const [roomDescription, setRoomDescription] = useState('');

  // Whitelist state
  const [whitelistEnabled, setWhitelistEnabled] = useState(false);
  const [whitelist, setWhitelist] = useState<string[]>([]);
  const [entryInput, setEntryInput] = useState('');

  // Schedule state (editable live inside the meeting!)
  const [scheduleMode, setScheduleMode] = useState<'free' | 'scheduled'>('free');
  const [startLocal, setStartLocal] = useState('');
  const [endLocal, setEndLocal] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap(dialogRef, open, onClose);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open || !activeRoom) return;
    setRoomName(activeRoom.name || '');
    setRoomDescription(activeRoom.description || '');
    setWhitelistEnabled(Boolean(activeRoom.whitelistEnabled));
    setWhitelist(activeRoom.whitelist || []);
    setScheduleMode(activeRoom.scheduleMode || 'free');
    setStartLocal(
      toLocalDateTimeInput(activeRoom.scheduledStartAt || new Date().toISOString())
    );
    setEndLocal(
      toLocalDateTimeInput(
        activeRoom.scheduledEndAt || new Date(Date.now() + 60 * 60 * 1000).toISOString()
      )
    );
    setError('');
    setSavedMsg('');
  }, [open, activeRoom]);

  if (!open) return null;

  const deletedSubchannels =
    activeRoom?.subchannels.filter((s) => Boolean(s.deletedAt)) || [];

  const handleSaveGeneral = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    setError('');
    setSavedMsg('');
    const cleanName = roomName.trim();
    if (cleanName.length < 3 || cleanName.length > 80) {
      setError('El nombre de la sala debe tener entre 3 y 80 caracteres.');
      return;
    }
    setSaving(true);
    try {
      await onUpdateRoom(activeRoom.id, {
        name: cleanName,
        description: roomDescription.trim(),
      });
      setSavedMsg('Nombre y descripción de la sala actualizados.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar la sala.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddWhitelistEntry = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const clean = entryInput.trim().toLowerCase().replace(/^@/, '');
    if (!clean) return;
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
    const validUsername = /^[a-z0-9._]{3,30}$/.test(clean);
    if (!validEmail && !validUsername) {
      setError('Ingresa un correo electrónico o un @usuario válido.');
      return;
    }
    if (!whitelist.includes(clean)) {
      setWhitelist((prev) => [...prev, clean]);
    }
    setEntryInput('');
  };

  const handleSaveWhitelist = async () => {
    if (!activeRoom) return;
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      await onUpdateRoom(activeRoom.id, { whitelistEnabled, whitelist });
      setSavedMsg('Lista blanca actualizada y aplicada en tiempo real.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la lista blanca.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    setError('');
    setSavedMsg('');

    if (scheduleMode === 'scheduled') {
      if (!endLocal) {
        setError('Define la fecha y hora de finalización.');
        return;
      }
      const startIso = startLocal ? new Date(startLocal).toISOString() : new Date().toISOString();
      const endIso = new Date(endLocal).toISOString();
      if (Date.parse(endIso) <= Date.parse(startIso)) {
        setError('La hora de finalización debe ser posterior a la hora de inicio.');
        return;
      }

      setSaving(true);
      try {
        await onUpdateRoom(activeRoom.id, {
          scheduleMode: 'scheduled',
          scheduledStartAt: startIso,
          scheduledEndAt: endIso,
        });
        setSavedMsg('Horario actualizado y sincronizado con todos los integrantes.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo actualizar el horario.');
      } finally {
        setSaving(false);
      }
      return;
    }

    setSaving(true);
    try {
      await onUpdateRoom(activeRoom.id, {
        scheduleMode: 'free',
        scheduledStartAt: null,
        scheduledEndAt: null,
      });
      setSavedMsg('Reunión cambiada a tiempo libre para todos los participantes.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el horario.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-manage-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        className="relative z-10 w-full max-w-[700px] rounded-[14px] bg-[#252830] border border-white/[0.12] shadow-[0_28px_80px_rgba(0,0,0,0.8)] overflow-hidden grid grid-cols-1 sm:grid-cols-[205px_1fr] animate-form-fade"
      >
        {/* Left Navigation */}
        <nav
          aria-label="Gestión de sala y papelera"
          className="bg-[#1b1e25] border-b sm:border-b-0 sm:border-r border-white/[0.08] p-3.5 space-y-1"
        >
          <p
            id="room-manage-title"
            className="px-2 pb-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8f9ef0]"
          >
            Gestión de Reunión
          </p>

          <button
            type="button"
            aria-current={tab === 'general' ? 'page' : undefined}
            onClick={() => {
              setTab('general');
              setError('');
              setSavedMsg('');
            }}
            className={`w-full px-3 py-2.5 rounded-[7px] flex items-center gap-2.5 text-[12.5px] font-semibold transition cursor-pointer ${
              tab === 'general'
                ? 'bg-[#5865f2] text-white'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Editar sala</span>
          </button>

          <button
            type="button"
            aria-current={tab === 'whitelist' ? 'page' : undefined}
            onClick={() => {
              setTab('whitelist');
              setError('');
              setSavedMsg('');
            }}
            className={`w-full px-3 py-2.5 rounded-[7px] flex items-center gap-2.5 text-[12.5px] font-semibold transition cursor-pointer ${
              tab === 'whitelist'
                ? 'bg-[#5865f2] text-white'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Lista blanca</span>
          </button>

          <button
            type="button"
            aria-current={tab === 'schedule' ? 'page' : undefined}
            onClick={() => {
              setTab('schedule');
              setError('');
              setSavedMsg('');
            }}
            className={`w-full px-3 py-2.5 rounded-[7px] flex items-center gap-2.5 text-[12.5px] font-semibold transition cursor-pointer ${
              tab === 'schedule'
                ? 'bg-[#5865f2] text-white'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Horario / Duración</span>
          </button>

          <button
            type="button"
            aria-current={tab === 'trash' ? 'page' : undefined}
            onClick={() => {
              setTab('trash');
              setError('');
              setSavedMsg('');
            }}
            className={`w-full px-3 py-2.5 rounded-[7px] flex items-center justify-between text-[12.5px] font-semibold transition cursor-pointer ${
              tab === 'trash'
                ? 'bg-[#5865f2] text-white'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Papelera (30 d)</span>
            </span>
            {(trashRooms.length > 0 || deletedSubchannels.length > 0) && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/15">
                {trashRooms.length + deletedSubchannels.length}
              </span>
            )}
          </button>
        </nav>

        {/* Right Panel */}
        <div className="p-5 sm:p-6 flex flex-col justify-between max-h-[82vh] overflow-y-auto">
          <div>
            <div className="flex items-start justify-between gap-2 pb-4 border-b border-white/[0.08]">
              <div>
                <h2 className="text-[18px] font-bold text-white">
                  {tab === 'general'
                    ? 'Editar detalles de la sala'
                    : tab === 'whitelist'
                      ? 'Lista blanca de invitados'
                      : tab === 'schedule'
                        ? 'Horario de la reunión'
                        : 'Papelera y restauración (30 días)'}
                </h2>
                <p className="text-[12px] text-[#9ea3b0] mt-0.5">
                  {tab === 'general'
                    ? 'Solo el anfitrión puede cambiar el nombre o la descripción de la sala.'
                    : tab === 'whitelist'
                      ? 'Controla exactamente qué correos o @usuarios pueden ingresar a esta sala.'
                      : tab === 'schedule'
                        ? 'Configura tiempo libre o inicio/fin en vivo; se avisará 5 minutos antes de terminar.'
                        : 'Los elementos eliminados se conservan 30 días antes de borrarse definitivamente.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar gestión de reunión"
                className="min-w-[28px] min-h-[28px] p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/[0.08] cursor-pointer flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {tab === 'general' && (
              <form onSubmit={handleSaveGeneral} className="mt-4 space-y-4">
                {!activeRoom ? (
                  <p className="text-[12.5px] text-slate-400">
                    Selecciona primero un canal de voz para editar su nombre.
                  </p>
                ) : (
                  <>
                    <div>
                      <label
                        htmlFor="edit-room-name"
                        className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                      >
                        NOMBRE DE LA SALA <span className="text-[#ff6b72]">*</span>
                      </label>
                      <input
                        id="edit-room-name"
                        type="text"
                        disabled={!isHost}
                        value={roomName}
                        onChange={(e) => setRoomName(e.target.value)}
                        placeholder="Ej. Estudio Cálculo II"
                        className="w-full mt-1.5 h-[39px] rounded-[5px] bg-[#1a1c22] px-3 text-[13px] text-white placeholder-[#9ca3b5] border border-white/[0.08] focus:border-[#5865f2] focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="edit-room-desc"
                        className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                      >
                        DESCRIPCIÓN
                      </label>
                      <input
                        id="edit-room-desc"
                        type="text"
                        disabled={!isHost}
                        value={roomDescription}
                        onChange={(e) => setRoomDescription(e.target.value)}
                        placeholder="Tema o propósito de la reunión"
                        className="w-full mt-1.5 h-[39px] rounded-[5px] bg-[#1a1c22] px-3 text-[13px] text-white placeholder-[#9ca3b5] border border-white/[0.08] focus:border-[#5865f2] focus:outline-none disabled:opacity-60"
                      />
                    </div>

                    {isHost ? (
                      <button
                        type="submit"
                        disabled={saving}
                        className="w-full h-[39px] rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] text-[12.5px] font-semibold text-white transition cursor-pointer disabled:opacity-60"
                      >
                        {saving ? 'Guardando...' : 'Guardar cambios de la sala'}
                      </button>
                    ) : (
                      <p className="text-[11.5px] text-amber-200/90">
                        Solo el anfitrión (@{activeRoom.hostUsername}) puede editar esta sala.
                      </p>
                    )}
                  </>
                )}
              </form>
            )}

            {tab === 'whitelist' && (
              <div className="mt-4 space-y-4">
                {!activeRoom ? (
                  <p className="text-[12.5px] text-slate-400">
                    Selecciona primero un canal de voz para configurar su lista blanca.
                  </p>
                ) : (
                  <>
                    <label className="flex items-center justify-between rounded-[9px] bg-[#1b1e26] border border-white/[0.08] px-3.5 py-3 cursor-pointer">
                      <div>
                        <p className="text-[13px] font-semibold text-white">
                          Activar lista blanca estricta
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Solo tú (anfitrión) y las personas listadas abajo podrán unirse.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        disabled={!isHost}
                        checked={whitelistEnabled}
                        onChange={(e) => setWhitelistEnabled(e.target.checked)}
                        className="w-4 h-4 accent-[#5865f2]"
                      />
                    </label>

                    {isHost && (
                      <form onSubmit={handleAddWhitelistEntry} className="flex gap-2">
                        <input
                          type="text"
                          value={entryInput}
                          onChange={(e) => setEntryInput(e.target.value)}
                          placeholder="correo@univalle.edu.co o @usuario"
                          aria-label="Correo o nombre de usuario autorizado"
                          className="flex-1 h-[38px] rounded-[5px] bg-[#1a1c22] px-3 text-[12.5px] text-white placeholder-[#9ca3b5] border border-white/[0.08] focus:border-[#5865f2] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="h-[38px] px-3.5 rounded-[5px] bg-[#2e354a] hover:bg-[#5865f2] text-[12px] font-semibold text-white inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Agregar</span>
                        </button>
                      </form>
                    )}

                    <div className="rounded-[9px] bg-[#1a1d24] border border-white/[0.07] p-3">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#9ea3b0] mb-2">
                        Personas permitidas ({whitelist.length})
                      </p>
                      {whitelist.length === 0 ? (
                        <p className="text-[12px] text-slate-400">
                          Aún no has agregado correos ni @usuarios a la lista blanca.
                        </p>
                      ) : (
                        <ul className="flex flex-wrap gap-2 list-none p-0 m-0">
                          {whitelist.map((entry) => (
                            <li
                              key={entry}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#2a3145] border border-white/[0.1] px-3 py-1 text-[11.5px] text-white"
                            >
                              <span>{entry.includes('@') ? entry : `@${entry}`}</span>
                              {isHost && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setWhitelist((prev) => prev.filter((item) => item !== entry))
                                  }
                                  aria-label={`Quitar ${entry} de la lista blanca`}
                                  className="min-w-[24px] min-h-[24px] inline-flex items-center justify-center rounded-full text-slate-300 hover:text-[#ff7b82] hover:bg-white/10 cursor-pointer"
                                >
                                  <X className="w-3 h-3" aria-hidden="true" />
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {isHost ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleSaveWhitelist}
                        className="w-full h-[39px] rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] text-[12.5px] font-semibold text-white transition cursor-pointer disabled:opacity-60"
                      >
                        {saving ? 'Guardando...' : 'Guardar lista blanca'}
                      </button>
                    ) : (
                      <p className="text-[11.5px] text-amber-200/90">
                        Solo el anfitrión (@{activeRoom.hostUsername}) puede modificar la lista
                        blanca.
                      </p>
                    )}
                  </>
                )}
              </div>
            )}

            {tab === 'schedule' && (
              <form onSubmit={handleSaveSchedule} className="mt-4 space-y-4">
                {!activeRoom ? (
                  <p className="text-[12.5px] text-slate-400">
                    Selecciona un canal de voz para ver o editar su horario.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Modo de horario">
                      <button
                        type="button"
                        disabled={!isHost}
                        aria-pressed={scheduleMode === 'free'}
                        onClick={() => setScheduleMode('free')}
                        className={`p-3 rounded-[9px] border text-left transition cursor-pointer ${
                          scheduleMode === 'free'
                            ? 'bg-[#5865f2]/20 border-[#5865f2] text-white'
                            : 'bg-[#1b1e26] border-white/[0.08] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <Clock className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                        <p className="mt-1.5 text-[12.5px] font-bold">Tiempo libre</p>
                        <p className="text-[11px] text-slate-400">Sin hora límite automática</p>
                      </button>

                      <button
                        type="button"
                        disabled={!isHost}
                        aria-pressed={scheduleMode === 'scheduled'}
                        onClick={() => setScheduleMode('scheduled')}
                        className={`p-3 rounded-[9px] border text-left transition cursor-pointer ${
                          scheduleMode === 'scheduled'
                            ? 'bg-[#5865f2]/20 border-[#5865f2] text-white'
                            : 'bg-[#1b1e26] border-white/[0.08] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <CalendarClock className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                        <p className="mt-1.5 text-[12.5px] font-bold">Con horario</p>
                        <p className="text-[11px] text-slate-400">Alerta 5 min antes de acabar</p>
                      </button>
                    </div>

                    {scheduleMode === 'scheduled' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="sched-start"
                            className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                          >
                            INICIO
                          </label>
                          <input
                            id="sched-start"
                            type="datetime-local"
                            disabled={!isHost}
                            value={startLocal}
                            onChange={(e) => setStartLocal(e.target.value)}
                            className="w-full mt-1.5 h-[38px] rounded-[5px] bg-[#1a1c22] px-3 text-[12px] text-white border border-white/[0.1] focus:border-[#5865f2] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="sched-end"
                            className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                          >
                            FINALIZACIÓN
                          </label>
                          <input
                            id="sched-end"
                            type="datetime-local"
                            disabled={!isHost}
                            value={endLocal}
                            onChange={(e) => setEndLocal(e.target.value)}
                            className="w-full mt-1.5 h-[38px] rounded-[5px] bg-[#1a1c22] px-3 text-[12px] text-white border border-white/[0.1] focus:border-[#5865f2] focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {isHost ? (
                      <button
                        type="submit"
                        disabled={saving}
                        className="w-full h-[39px] rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] text-[12.5px] font-semibold text-white transition cursor-pointer disabled:opacity-60"
                      >
                        {saving ? 'Actualizando horario...' : 'Aplicar horario en vivo'}
                      </button>
                    ) : (
                      <p className="text-[11.5px] text-amber-200/90">
                        Solo el anfitrión (@{activeRoom.hostUsername}) puede modificar el horario.
                      </p>
                    )}
                  </>
                )}
              </form>
            )}

            {tab === 'trash' && (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#9ea3b0] mb-2">
                    Canales de voz en papelera ({trashRooms.length})
                  </p>
                  {trashRooms.length === 0 ? (
                    <p className="text-[12px] text-slate-400 rounded-[8px] bg-[#1a1d24] p-3">
                      No tienes canales eliminados en papelera.
                    </p>
                  ) : (
                    <ul className="space-y-2 list-none p-0 m-0">
                      {trashRooms.map((room) => (
                        <li
                          key={room.id}
                          className="rounded-[9px] bg-[#1b1e26] border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-white truncate">
                              {room.name}
                            </p>
                            <p className="text-[11px] text-[#9bbcff]">
                              Se eliminará definitivamente en {daysUntilPurge(room.purgeAt)} días
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRestoreRoom(room.id)}
                            className="px-3 py-1.5 rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] text-[11.5px] font-semibold text-white inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Restaurar</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {activeRoom && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#9ea3b0] mb-2">
                      Subcanales eliminados de &ldquo;{activeRoom.name}&rdquo; (
                      {deletedSubchannels.length})
                    </p>
                    {deletedSubchannels.length === 0 ? (
                      <p className="text-[12px] text-slate-400 rounded-[8px] bg-[#1a1d24] p-3">
                        No hay subcanales en papelera dentro de esta sala.
                      </p>
                    ) : (
                      <ul className="space-y-2 list-none p-0 m-0">
                        {deletedSubchannels.map((sub) => (
                          <li
                            key={sub.id}
                            className="rounded-[9px] bg-[#1b1e26] border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="text-[13px] font-semibold text-white">#{sub.name}</p>
                              <p className="text-[11px] text-[#9bbcff]">
                                Borrado físico en {daysUntilPurge(sub.purgeAt)} días
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRestoreSubchannel(activeRoom.id, sub.id)}
                              className="px-3 py-1.5 rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] text-[11.5px] font-semibold text-white inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Restaurar</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="mt-3 text-[11.5px] text-[#ffb3b8] bg-[#ef4444]/15 border border-[#e04f5f]/40 rounded-[6px] px-3 py-2"
              >
                {error}
              </p>
            )}
            {savedMsg && (
              <p
                role="status"
                className="mt-3 text-[11.5px] text-[#bbf7d0] bg-[#22c55e]/15 border border-[#22c55e]/35 rounded-[6px] px-3 py-2"
              >
                {savedMsg}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
