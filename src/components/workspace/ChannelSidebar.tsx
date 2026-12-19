import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarClock,
  Check,
  ChevronDown,
  Copy,
  Crown,
  Hash,
  Headphones,
  Link2,
  Mic,
  MicOff,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { LiveParticipant, StudyRoom } from '../../types/auth';
import type { ManageTab } from './RoomManageModal';

interface ChannelSidebarProps {
  activeRoom: StudyRoom | null;
  activeSubchannel: string;
  participants: LiveParticipant[];
  currentUid: string;
  trashCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSubchannel: (subchannelName: string) => void;
  onCreateSubchannel: (name: string) => Promise<void>;
  onRequestDeleteSubchannel: (subchannelId: string) => void;
  onJoinByCode: (code: string) => Promise<void>;
  onRequestDeleteRoom: (room: StudyRoom) => void;
  onOpenManageRoom: (tab: ManageTab) => void;
  onOpenCreateChannel: () => void;
}

export default function ChannelSidebar({
  activeRoom,
  activeSubchannel,
  participants,
  currentUid,
  trashCount,
  mobileOpen,
  onCloseMobile,
  onSelectSubchannel,
  onCreateSubchannel,
  onRequestDeleteSubchannel,
  onJoinByCode,
  onRequestDeleteRoom,
  onOpenManageRoom,
  onOpenCreateChannel,
}: ChannelSidebarProps) {
  const [branchesOpen, setBranchesOpen] = useState(true);
  const [voiceListOpen, setVoiceListOpen] = useState(true);
  const [addingBranch, setAddingBranch] = useState(false);
  const [branchName, setBranchName] = useState('');
  const [branchError, setBranchError] = useState('');
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap(mobileDrawerRef, mobileOpen, onCloseMobile);

  const isHost = Boolean(activeRoom && activeRoom.hostUid === currentUid);
  const activeSubchannels = activeRoom?.subchannels?.length
    ? activeRoom.subchannels.filter((s) => !s.deletedAt)
    : [{ id: 'general', name: 'general', createdBy: currentUid, createdAt: '' }];

  const handleCopyCode = async () => {
    if (!activeRoom) return;
    try {
      await navigator.clipboard.writeText(activeRoom.id);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleBranchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBranchError('');
    const normalized = branchName.trim().toLowerCase().replace(/\s+/g, '-');
    if (normalized.length < 2) {
      setBranchError('Mínimo 2 caracteres.');
      return;
    }
    if (!/^[a-z0-9-_]+$/.test(normalized)) {
      setBranchError('Solo letras, números y guiones.');
      return;
    }

    setCreatingBranch(true);
    try {
      await onCreateSubchannel(normalized);
      setBranchName('');
      setAddingBranch(false);
    } catch (err) {
      setBranchError(err instanceof Error ? err.message : 'No se pudo crear el subcanal.');
    } finally {
      setCreatingBranch(false);
    }
  };

  const handleJoinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim();
    if (!clean) return;
    try {
      await onJoinByCode(clean);
      setJoinCode('');
    } catch {
      // Error is already announced via toast in DashboardPage
    }
  };

  const sidebarContent = (
    <aside
      aria-label="Canal actual y subcanales"
      className="w-[min(86vw,304px)] lg:w-[264px] h-full flex flex-col bg-[#151822] border-r border-white/[0.1] shrink-0 overflow-hidden"
    >
      {/* Active Channel Header */}
      <div className="px-4 py-3.5 border-b border-white/[0.08] bg-[#1a1f2c] shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8f9ef0]">
              CANAL ACTUAL
            </p>
            <h2 className="mt-0.5 text-[15px] font-bold text-white truncate">
              {activeRoom ? activeRoom.name : 'Sin canal activo'}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isHost && activeRoom && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onOpenManageRoom('general');
                    onCloseMobile();
                  }}
                  title="Editar nombre y detalles del canal"
                  aria-label={`Editar canal ${activeRoom.name}`}
                  className="min-w-[28px] min-h-[28px] p-1.5 inline-flex items-center justify-center rounded-md text-slate-300 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRequestDeleteRoom(activeRoom);
                    onCloseMobile();
                  }}
                  title="Mover canal a papelera (30 días)"
                  aria-label={`Eliminar canal ${activeRoom.name}`}
                  className="min-w-[28px] min-h-[28px] p-1.5 inline-flex items-center justify-center rounded-md text-slate-300 hover:text-[#ff7b82] hover:bg-[#ef4444]/15 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar panel de canales"
              className="lg:hidden min-w-[32px] min-h-[32px] p-1.5 inline-flex items-center justify-center rounded-md bg-white/[0.07] text-slate-200 hover:text-white hover:bg-white/[0.14] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {activeRoom ? (
          <>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-[8px] bg-[#0f131d] border border-[#5865f2]/35 px-3 py-2">
              <div className="min-w-0 flex-1">
                <span className="block text-[9.5px] font-semibold uppercase tracking-[0.11em] text-slate-400">
                  Código de sala
                </span>
                <span className="mt-0.5 text-[13px] font-mono font-bold text-[#9bbcff] break-all select-all block">
                  {activeRoom.id}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                aria-label={copiedCode ? 'Código de sala copiado' : 'Copiar código de sala'}
                className="min-w-[34px] min-h-[34px] px-2.5 py-1.5 rounded-[6px] bg-[#5865f2]/20 hover:bg-[#5865f2] border border-[#5865f2]/40 text-[11px] font-semibold text-white transition cursor-pointer shrink-0 inline-flex items-center gap-1"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#4ade80]" aria-hidden="true" />
                    <span className="lg:hidden">OK</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="lg:hidden">Copiar</span>
                  </>
                )}
              </button>
              <span role="status" className="sr-only">
                {copiedCode ? 'Código de sala copiado al portapapeles' : ''}
              </span>
            </div>

            {/* Aligned Room Controls: Whitelist | Horario | Papelera (30d) */}
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onOpenManageRoom('whitelist');
                  onCloseMobile();
                }}
                title="Lista blanca de invitados"
                className={`py-1.5 px-1.5 rounded-[6px] border text-[10.5px] font-semibold flex flex-col items-center gap-1 transition cursor-pointer ${
                  activeRoom.whitelistEnabled
                    ? 'bg-[#5865f2]/20 border-[#5865f2]/60 text-white'
                    : 'bg-[#121622] border-white/[0.08] text-slate-300 hover:text-white hover:border-white/20'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#5a9bff]" aria-hidden="true" />
                <span>Lista blanca</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenManageRoom('schedule');
                  onCloseMobile();
                }}
                title="Horario y duración"
                className={`py-1.5 px-1.5 rounded-[6px] border text-[10.5px] font-semibold flex flex-col items-center gap-1 transition cursor-pointer ${
                  activeRoom.scheduleMode === 'scheduled'
                    ? 'bg-[#5865f2]/20 border-[#5865f2]/60 text-white'
                    : 'bg-[#121622] border-white/[0.08] text-slate-300 hover:text-white hover:border-white/20'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5 text-[#5a9bff]" aria-hidden="true" />
                <span>Horario</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenManageRoom('trash');
                  onCloseMobile();
                }}
                title="Papelera y restauración (30 días)"
                className="relative py-1.5 px-1.5 rounded-[6px] border bg-[#121622] border-white/[0.08] text-slate-300 hover:text-white hover:border-white/20 text-[10.5px] font-semibold flex flex-col items-center gap-1 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
                <span>Papelera</span>
                {trashCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#5865f2] text-[9.5px] font-bold text-white flex items-center justify-center">
                    {trashCount}
                  </span>
                )}
              </button>
            </div>
          </>
        ) : (
          <div className="mt-2.5 space-y-2">
            <button
              type="button"
              onClick={() => {
                onOpenCreateChannel();
                onCloseMobile();
              }}
              className="w-full py-2 rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] text-[12px] font-semibold text-white transition cursor-pointer"
            >
              + Crear canal de voz
            </button>
            {trashCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onOpenManageRoom('trash');
                  onCloseMobile();
                }}
                className="w-full py-1.5 rounded-[6px] bg-white/[0.06] hover:bg-white/[0.12] text-[11.5px] font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Papelera ({trashCount})</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable Discord-style tree: #Subchannels + Active Voice Branch */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        <div>
          <div className="flex items-center justify-between px-1.5 mb-1.5">
            <button
              type="button"
              onClick={() => setBranchesOpen((prev) => !prev)}
              aria-expanded={branchesOpen}
              className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#9ea3b0] hover:text-white transition cursor-pointer"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${branchesOpen ? '' : '-rotate-90'}`}
                aria-hidden="true"
              />
              <span>Subcanales / Ramas</span>
            </button>

            {activeRoom && (
              <button
                type="button"
                onClick={() => {
                  setBranchesOpen(true);
                  setAddingBranch((prev) => !prev);
                  setBranchError('');
                }}
                aria-label="Crear nuevo subcanal"
                aria-expanded={addingBranch}
                title="Crear nuevo subcanal (#)"
                className="min-w-[24px] min-h-[24px] p-1 inline-flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {addingBranch && activeRoom && (
            <form
              onSubmit={handleBranchSubmit}
              className="mx-1 mb-2 rounded-[7px] bg-[#1e2230] border border-[#5865f2]/40 p-2 space-y-1.5"
            >
              <div className="flex items-center gap-1.5 rounded bg-[#12151f] px-2 h-[32px] border border-white/[0.08]">
                <Hash className="w-3.5 h-3.5 text-[#8f9ef0] shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="nuevo-subcanal"
                  aria-label="Nombre del nuevo subcanal"
                  disabled={creatingBranch}
                  className="w-full bg-transparent text-[12px] text-white placeholder-[#9ca3b5] focus:outline-none"
                />
              </div>
              {branchError && (
                <p role="alert" className="text-[10.5px] text-[#ff8088]">
                  {branchError}
                </p>
              )}
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  disabled={creatingBranch}
                  className="flex-1 py-1 rounded bg-[#5865f2] hover:bg-[#4c58db] text-[11px] font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {creatingBranch ? 'Creando...' : 'Agregar'}
                </button>
                <button
                  type="button"
                  onClick={() => setAddingBranch(false)}
                  className="px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-slate-300 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}

          {branchesOpen && (
            <ul className="space-y-0.5 list-none p-0 m-0">
              {activeSubchannels.map((sub) => {
                const isSelected = sub.name === activeSubchannel;
                const canDeleteSub =
                  Boolean(activeRoom) &&
                  sub.id !== 'general' &&
                  (isHost || sub.createdBy === currentUid);

                return (
                  <li key={sub.id} className="group flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSubchannel(sub.name);
                        onCloseMobile();
                      }}
                      aria-current={isSelected ? 'page' : undefined}
                      className={`flex-1 min-w-0 px-2.5 py-2 rounded-[6px] flex items-center gap-2 text-[13px] transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#5865f2]/20 text-white font-semibold border border-[#5865f2]/40'
                          : 'text-[#a5abb8] hover:text-white hover:bg-white/[0.06] border border-transparent'
                      }`}
                    >
                      <Hash
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-[#7c9aff]' : 'text-[#6c7385]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{sub.name}</span>
                    </button>

                    {canDeleteSub && (
                      <button
                        type="button"
                        onClick={() => onRequestDeleteSubchannel(sub.id)}
                        aria-label={`Eliminar subcanal #${sub.name}`}
                        title="Mover subcanal a papelera (30 días)"
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 min-w-[24px] min-h-[24px] p-1.5 inline-flex items-center justify-center rounded text-slate-300 hover:text-[#ff7b82] hover:bg-[#ef4444]/15 transition cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Active Voice Channel Tree */}
        {activeRoom && (
          <div>
            <button
              type="button"
              onClick={() => setVoiceListOpen((prev) => !prev)}
              aria-expanded={voiceListOpen}
              className="px-1.5 mb-1.5 flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#9ea3b0] hover:text-white transition cursor-pointer"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${voiceListOpen ? '' : '-rotate-90'}`}
                aria-hidden="true"
              />
              <span>Canal de Voz Activo</span>
            </button>

            {voiceListOpen && (
              <div className="rounded-[8px] bg-[#1e2230]/85 border border-white/[0.06] p-2">
                <div className="flex items-center gap-2 px-1.5 py-1 text-[12px] font-semibold text-[#86efac]">
                  <Headphones className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{activeRoom.name}</span>
                </div>

                <ul className="mt-1.5 space-y-1 pl-2 border-l border-white/[0.1] ml-3 list-none">
                  {participants.map((p) => (
                    <li
                      key={p.socketId}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded text-[11.5px] text-slate-200"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {p.avatarUrl ? (
                          <img
                            src={p.avatarUrl}
                            alt=""
                            className="w-5 h-5 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <span className="w-5 h-5 rounded-full bg-[#5865f2] text-[9px] font-bold flex items-center justify-center shrink-0">
                            {(p.username || 'US').slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <span className="truncate">
                          @{p.username}
                          {p.isSelf ? ' (Tú)' : ''}
                        </span>
                        {p.isHost && (
                          <>
                            <Crown className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
                            <span className="sr-only">, anfitrión</span>
                          </>
                        )}
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        {p.micEnabled ? (
                          <Mic className="w-3 h-3 text-[#4ade80]" aria-hidden="true" />
                        ) : (
                          <MicOff className="w-3 h-3 text-[#ff7b82]" aria-hidden="true" />
                        )}
                        {p.camEnabled && (
                          <Video className="w-3 h-3 text-[#5a9bff]" aria-hidden="true" />
                        )}
                        <span className="sr-only">
                          {p.micEnabled ? ', micrófono encendido' : ', micrófono silenciado'}
                          {p.camEnabled ? ', cámara encendida' : ''}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick Join Room by Code */}
      <form
        onSubmit={handleJoinSubmit}
        className="p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] border-t border-white/[0.08] bg-[#12151e] shrink-0"
      >
        <label
          htmlFor="sidebar-join-code"
          className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[#9ea3b0] mb-1.5"
        >
          Unirse con código
        </label>
        <div className="flex gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Link2
              className="w-3.5 h-3.5 text-[#7c8291] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="sidebar-join-code"
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="crew-xxxx"
              className="w-full h-[38px] sm:h-[36px] rounded-[5px] bg-[#1e1f22] pl-8 pr-2 text-[16px] sm:text-[12.5px] text-white placeholder-[#9ca3b5] border border-white/[0.08] focus:border-[#5865f2] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-[36px] px-3 rounded-[5px] bg-[#5865f2] hover:bg-[#4c58db] text-[12px] font-semibold text-white transition cursor-pointer shrink-0"
          >
            Entrar
          </button>
        </div>
      </form>
    </aside>
  );

  // Portal mobile drawer directly into document.body so it sits cleanly ABOVE TopBar (z-40) & Bubbles (z-30)!
  const mobileDrawer =
    mobileOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menú de canales y código de sala"
            className="fixed inset-0 z-[80] lg:hidden flex h-[100dvh] w-full"
          >
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <div
              ref={mobileDrawerRef}
              className="relative z-10 h-[100dvh] max-w-[88vw] shadow-[0_0_48px_rgba(0,0,0,0.85)] animate-form-fade"
            >
              {sidebarContent}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div className="hidden lg:block h-full">{sidebarContent}</div>
      {mobileDrawer}
    </>
  );
}
