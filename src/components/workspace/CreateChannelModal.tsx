import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarClock, Clock, Headphones, Link2, Loader2, Plus, ShieldCheck, X } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { CreateRoomPayload } from '../../types/auth';

interface CreateChannelModalProps {
  open: boolean;
  onClose: () => void;
  onCreateChannel: (payload: CreateRoomPayload) => Promise<void>;
  onJoinChannel: (code: string) => Promise<void>;
}

function defaultDateTimeOffset(minutesFromNow: number): string {
  const d = new Date(Date.now() + minutesFromNow * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

export default function CreateChannelModal({
  open,
  onClose,
  onCreateChannel,
  onJoinChannel,
}: CreateChannelModalProps) {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [whitelistEnabled, setWhitelistEnabled] = useState(false);
  const [whitelistInput, setWhitelistInput] = useState('');
  const [whitelist, setWhitelist] = useState<string[]>([]);
  const [scheduleMode, setScheduleMode] = useState<'free' | 'scheduled'>('free');
  const [startLocal, setStartLocal] = useState(() => defaultDateTimeOffset(0));
  const [endLocal, setEndLocal] = useState(() => defaultDateTimeOffset(60));
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap(dialogRef, open, onClose);

  useEffect(() => {
    if (!open) return;
    setStartLocal(defaultDateTimeOffset(0));
    setEndLocal(defaultDateTimeOffset(60));
  }, [open]);

  if (!open) return null;

  const handleAddWhitelist = () => {
    setError('');
    const clean = whitelistInput.trim().toLowerCase().replace(/^@/, '');
    if (!clean) return;
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) || /^[a-z0-9._]{3,30}$/.test(clean);
    if (!ok) {
      setError('Ingresa un correo o un @usuario válido para la lista blanca.');
      return;
    }
    if (!whitelist.includes(clean)) {
      setWhitelist((prev) => [...prev, clean]);
    }
    setWhitelistInput('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (tab === 'create') {
      if (name.trim().length < 3) {
        setError('El nombre del canal debe tener al menos 3 caracteres.');
        return;
      }

      let scheduledStartAt: string | null = null;
      let scheduledEndAt: string | null = null;
      if (scheduleMode === 'scheduled') {
        if (!endLocal) {
          setError('Define la hora de finalización para el horario programado.');
          return;
        }
        scheduledStartAt = startLocal
          ? new Date(startLocal).toISOString()
          : new Date().toISOString();
        scheduledEndAt = new Date(endLocal).toISOString();
        if (Date.parse(scheduledEndAt) <= Date.parse(scheduledStartAt)) {
          setError('La hora de finalización debe ser posterior a la hora de inicio.');
          return;
        }
      }

      setSubmitting(true);
      try {
        await onCreateChannel({
          name: name.trim(),
          description: description.trim(),
          isPrivate: true,
          whitelistEnabled,
          whitelist,
          scheduleMode,
          scheduledStartAt,
          scheduledEndAt,
        });
        setName('');
        setDescription('');
        setWhitelistEnabled(false);
        setWhitelist([]);
        setScheduleMode('free');
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No fue posible crear el canal.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (code.trim().length < 4) {
      setError('Ingresa un código de sala válido.');
      return;
    }

    setSubmitting(true);
    try {
      await onJoinChannel(code.trim());
      setCode('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible unirse al canal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-channel-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        className="relative z-10 w-full max-w-[470px] max-h-[88vh] overflow-y-auto rounded-[14px] bg-[#252830] border border-white/[0.12] shadow-[0_24px_64px_rgba(0,0,0,0.8)] p-6 animate-form-fade"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8f9ef0]">
              CANALES DE VOZ · CREW
            </p>
            <h2 id="create-channel-title" className="mt-1 text-[20px] font-bold text-white">
              {tab === 'create' ? 'Nuevo canal de voz' : 'Unirse a un canal'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode switch */}
        <div
          role="tablist"
          aria-label="Crear o unirse a un canal"
          className="mt-4 rounded-[7px] bg-[#151820] p-[3px] border border-white/[0.08] grid grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'create'}
            onClick={() => {
              setTab('create');
              setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                setTab('join');
                setError('');
              }
            }}
            className={`py-2 rounded-[5px] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'create'
                ? 'bg-[#5865f2] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Crear canal</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'join'}
            onClick={() => {
              setTab('join');
              setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                setTab('create');
                setError('');
              }
            }}
            className={`py-2 rounded-[5px] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'join'
                ? 'bg-[#5865f2] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Unirse con código</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {tab === 'create' ? (
            <>
              <div>
                <label
                  htmlFor="modal-channel-name"
                  className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                >
                  NOMBRE DEL CANAL <span className="text-[#ff6b72]">*</span>
                </label>
                <input
                  id="modal-channel-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Estudio Cálculo II"
                  className="w-full mt-1.5 h-[39px] rounded-[5px] bg-[#1a1c22] px-3 text-[13px] text-white placeholder-[#9ca3b5] border border-white/[0.08] focus:border-[#5865f2] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-channel-desc"
                  className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
                >
                  DESCRIPCIÓN (OPCIONAL)
                </label>
                <input
                  id="modal-channel-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tema o propósito de la reunión"
                  className="w-full mt-1.5 h-[39px] rounded-[5px] bg-[#1a1c22] px-3 text-[13px] text-white placeholder-[#9ca3b5] border border-white/[0.08] focus:border-[#5865f2] focus:outline-none"
                />
              </div>

              {/* Schedule selector: Free vs Scheduled */}
              <div className="rounded-[9px] bg-[#1b1e26] border border-white/[0.07] p-3 space-y-3">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#8f9ef0]">
                  Duración de la reunión
                </p>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de duración">
                  <button
                    type="button"
                    aria-pressed={scheduleMode === 'free'}
                    onClick={() => setScheduleMode('free')}
                    className={`px-3 py-2 rounded-[6px] border text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      scheduleMode === 'free'
                        ? 'bg-[#5865f2]/25 border-[#5865f2] text-white'
                        : 'bg-[#14171f] border-white/[0.07] text-slate-300'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Libre</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={scheduleMode === 'scheduled'}
                    onClick={() => setScheduleMode('scheduled')}
                    className={`px-3 py-2 rounded-[6px] border text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                      scheduleMode === 'scheduled'
                        ? 'bg-[#5865f2]/25 border-[#5865f2] text-white'
                        : 'bg-[#14171f] border-white/[0.07] text-slate-300'
                    }`}
                  >
                    <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Programada</span>
                  </button>
                </div>

                {scheduleMode === 'scheduled' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label htmlFor="create-start" className="block text-[10px] text-slate-300">
                        Inicio
                      </label>
                      <input
                        id="create-start"
                        type="datetime-local"
                        value={startLocal}
                        onChange={(e) => setStartLocal(e.target.value)}
                        className="w-full mt-1 h-[36px] rounded-[5px] bg-[#12151d] px-2.5 text-[11.5px] text-white border border-white/[0.1] focus:border-[#5865f2] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="create-end" className="block text-[10px] text-slate-300">
                        Finalización
                      </label>
                      <input
                        id="create-end"
                        type="datetime-local"
                        value={endLocal}
                        onChange={(e) => setEndLocal(e.target.value)}
                        className="w-full mt-1 h-[36px] rounded-[5px] bg-[#12151d] px-2.5 text-[11.5px] text-white border border-white/[0.1] focus:border-[#5865f2] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Whitelist */}
              <div className="rounded-[9px] bg-[#1b1e26] border border-white/[0.07] p-3 space-y-2.5">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="flex items-center gap-2 text-[12px] font-semibold text-white">
                    <ShieldCheck className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                    <span>Restringir con lista blanca</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={whitelistEnabled}
                    onChange={(e) => setWhitelistEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#5865f2]"
                  />
                </label>

                {whitelistEnabled && (
                  <div className="space-y-2 pt-1">
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={whitelistInput}
                        onChange={(e) => setWhitelistInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddWhitelist();
                          }
                        }}
                        placeholder="correo@univalle.edu.co o @usuario"
                        aria-label="Agregar a lista blanca"
                        className="flex-1 h-[35px] rounded-[5px] bg-[#12151d] px-2.5 text-[12px] text-white placeholder-[#9ca3b5] border border-white/[0.09] focus:border-[#5865f2] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddWhitelist}
                        className="h-[35px] px-2.5 rounded-[5px] bg-[#2e354a] hover:bg-[#5865f2] text-[11.5px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Añadir</span>
                      </button>
                    </div>

                    {whitelist.length > 0 && (
                      <ul className="flex flex-wrap gap-1.5 list-none p-0 m-0">
                        {whitelist.map((entry) => (
                          <li
                            key={entry}
                            className="inline-flex items-center gap-1 rounded-full bg-[#2a3145] px-2.5 py-0.5 text-[11px] text-white"
                          >
                            <span>{entry.includes('@') ? entry : `@${entry}`}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setWhitelist((prev) => prev.filter((item) => item !== entry))
                              }
                              aria-label={`Quitar ${entry}`}
                              className="min-w-[24px] min-h-[24px] inline-flex items-center justify-center rounded-full text-slate-300 hover:text-[#ff7b82] hover:bg-white/10 cursor-pointer"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div>
              <label
                htmlFor="modal-join-code"
                className="block text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#c2c7d4]"
              >
                CÓDIGO DE SALA <span className="text-[#ff6b72]">*</span>
              </label>
              <input
                id="modal-join-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ej. crew-a1b2c3d4"
                className="w-full mt-1.5 h-[39px] rounded-[5px] bg-[#1a1c22] px-3 text-[13px] text-white placeholder-[#9ca3b5] border border-white/[0.08] focus:border-[#5865f2] focus:outline-none font-mono"
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-[11.5px] text-[#ffb3b8] bg-[#ef4444]/15 border border-[#e04f5f]/40 rounded-[5px] px-3 py-2"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-[41px] rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] text-[13px] font-semibold text-white flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-65"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{tab === 'create' ? 'Crear canal de voz' : 'Unirme al canal'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
