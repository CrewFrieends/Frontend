import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  ChevronUp,
  Crown,
  Headphones,
  MessageSquare,
  Mic,
  MicOff,
  Pin,
  Send,
  Shield,
  SlidersHorizontal,
  Star,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  LiveParticipant,
  MediaSettingsState,
  ParticipantLocalPrefs,
  SettingsTab,
} from '../../types/auth';

interface WorkspaceBottomBarProps {
  participants: LiveParticipant[];
  currentUserIsHost: boolean;
  pinnedUid: string | null;
  localPrefs: Record<string, ParticipantLocalPrefs>;
  mediaSettings: MediaSettingsState;
  chatOpen: boolean;
  unreadChatCount: number;
  activeSubchannel: string;
  onToggleMic: () => void;
  onToggleCam: () => void;
  onToggleSound: () => void;
  onChangeOutputVolume: (vol: number) => void;
  onChangeMicVolume: (vol: number) => void;
  onOpenSettings: (tab: SettingsTab) => void;
  onToggleChat: () => void;
  onStartDirectMessage: (participant: LiveParticipant) => void;
  onToggleMuteForMe: (uid: string) => void;
  onTogglePriority: (uid: string) => void;
  onTogglePin: (uid: string) => void;
  onHostActionNotice: (message: string) => void;
}

type QuickDevicePopover = 'mic' | 'camera' | 'sound' | null;

export default function WorkspaceBottomBar({
  participants,
  currentUserIsHost,
  pinnedUid,
  localPrefs,
  mediaSettings,
  chatOpen,
  unreadChatCount,
  activeSubchannel,
  onToggleMic,
  onToggleCam,
  onToggleSound,
  onChangeOutputVolume,
  onChangeMicVolume,
  onOpenSettings,
  onToggleChat,
  onStartDirectMessage,
  onToggleMuteForMe,
  onTogglePriority,
  onTogglePin,
  onHostActionNotice,
}: WorkspaceBottomBarProps) {
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [quickPopover, setQuickPopover] = useState<QuickDevicePopover>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const participantMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!selectedUid) return;
    const first = participantMenuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]');
    window.setTimeout(() => first?.focus(), 0);
  }, [selectedUid]);

  useEffect(() => {
    if (!selectedUid && !quickPopover) return;

    const handleOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setSelectedUid(null);
        setQuickPopover(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        const prevSelected = selectedUid;
        setSelectedUid(null);
        setQuickPopover(null);
        if (prevSelected) {
          document.getElementById(`participant-chip-${prevSelected}`)?.focus();
        }
        return;
      }

      if (selectedUid && participantMenuRef.current) {
        const items = Array.from(
          participantMenuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')
        );
        if (items.length === 0) return;
        const idx = items.indexOf(document.activeElement as HTMLButtonElement);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          items[(idx + 1 + items.length) % items.length]?.focus();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          items[(idx - 1 + items.length) % items.length]?.focus();
        }
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [selectedUid, quickPopover]);

  const selectedParticipant = participants.find((p) => p.uid === selectedUid) || null;
  const selectedPrefs = selectedParticipant ? localPrefs[selectedParticipant.uid] : undefined;
  const selectedPinned = selectedParticipant ? pinnedUid === selectedParticipant.uid : false;

  return (
    <footer
      ref={barRef}
      aria-label="Controles de participantes, audio, video y chat"
      className="relative z-30 w-full border-t border-white/[0.08] bg-[#0b1325]/95 backdrop-blur-md px-2.5 sm:px-5 py-2 sm:py-2.5 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2 sm:gap-3 shrink-0"
    >
      {/* BOTTOM-LEFT: Connected friends/participants in the meeting (selectable by ANY user!) */}
      <div className="relative flex items-center gap-2.5 min-w-0 flex-1">
        <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.09em] text-[#9ea3b0] shrink-0">
          <Users className="w-3.5 h-3.5 text-[#5a9bff]" aria-hidden="true" />
          <span>Conectados ({participants.length})</span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 flex-1">
          {participants.map((person) => {
            const prefs = localPrefs[person.uid];
            const isPinned = pinnedUid === person.uid;
            const isSelected = selectedUid === person.uid;

            return (
              <button
                key={person.socketId}
                id={`participant-chip-${person.uid}`}
                type="button"
                aria-haspopup="menu"
                aria-expanded={isSelected}
                onClick={() => {
                  setQuickPopover(null);
                  setSelectedUid((prev) => (prev === person.uid ? null : person.uid));
                }}
                className={`flex items-center gap-2 rounded-full pl-1.5 pr-3 py-1 border text-[12px] transition shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#5865f2]/25 border-[#5865f2] text-white'
                    : 'bg-[#171e2f] border-white/[0.09] text-slate-200 hover:border-[#5a9bff]/60 hover:bg-[#1f2840]'
                }`}
              >
                <span className="relative shrink-0">
                  {person.avatarUrl ? (
                    <img
                      src={person.avatarUrl}
                      alt=""
                      className="w-6 h-6 rounded-full object-cover"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-[#5865f2] text-[10px] font-bold flex items-center justify-center text-white">
                      {(person.username || 'US').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4ade80] border border-[#171e2f]"
                  />
                </span>

                <span className="font-medium truncate max-w-[100px]">
                  @{person.username}
                  {person.isSelf ? ' (Tú)' : ''}
                </span>

                {/* Compact status indicators */}
                <span className="flex items-center gap-1">
                  {isPinned && (
                    <Pin className="w-3 h-3 text-[#7c9aff]" aria-label="Con pin" />
                  )}
                  {prefs?.priority && (
                    <Star
                      className="w-3 h-3 fill-amber-300 text-amber-300"
                      aria-label="Con prioridad"
                    />
                  )}
                  {prefs?.mutedForMe && (
                    <VolumeX
                      className="w-3 h-3 text-[#ff8088]"
                      aria-label="Silenciado para ti"
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Participant Personal Actions Popover (available to ANY user, host permissions separated) */}
        {selectedParticipant && (
          <div
            ref={participantMenuRef}
            role="menu"
            aria-label={`Opciones para ${selectedParticipant.fullName}`}
            className="absolute left-0 bottom-[calc(100%+12px)] w-[290px] rounded-[12px] bg-[#252830] border border-white/[0.12] shadow-[0_20px_56px_rgba(0,0,0,0.72)] p-2.5 space-y-2 animate-form-fade z-50"
          >
            <div className="flex items-center gap-2.5 px-2 pb-2 border-b border-white/[0.08]">
              {selectedParticipant.avatarUrl ? (
                <img
                  src={selectedParticipant.avatarUrl}
                  alt=""
                  className="w-9 h-9 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#5865f2] flex items-center justify-center font-bold text-[12px] text-white shrink-0">
                  {(selectedParticipant.username || 'US').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold text-white truncate flex items-center gap-1">
                  <span className="truncate">{selectedParticipant.fullName}</span>
                  {selectedParticipant.isHost && (
                    <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-label="Anfitrión" />
                  )}
                </p>
                <p className="text-[11px] text-[#8f9ef0] truncate">
                  @{selectedParticipant.username}
                </p>
              </div>
            </div>

            {/* Personal actions (available for ALL users, NO host role needed) */}
            <div className="space-y-0.5">
              <p className="px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#9ea3b0]">
                Tus controles personales
              </p>

              {!selectedParticipant.isSelf && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onStartDirectMessage(selectedParticipant);
                    setSelectedUid(null);
                  }}
                  className="w-full px-2.5 py-2 rounded-[6px] hover:bg-white/[0.08] flex items-center gap-2.5 text-[12.5px] text-slate-100 transition cursor-pointer"
                >
                  <Send className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
                  <span>Enviar mensaje privado</span>
                </button>
              )}

              {!selectedParticipant.isSelf && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleMuteForMe(selectedParticipant.uid);
                    setSelectedUid(null);
                  }}
                  className="w-full px-2.5 py-2 rounded-[6px] hover:bg-white/[0.08] flex items-center justify-between text-[12.5px] text-slate-100 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {selectedPrefs?.mutedForMe ? (
                      <Volume2 className="w-4 h-4 text-[#4ade80]" aria-hidden="true" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-[#ff8088]" aria-hidden="true" />
                    )}
                    <span>
                      {selectedPrefs?.mutedForMe ? 'Activar audio para mí' : 'Silenciar solo para mí'}
                    </span>
                  </span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onTogglePriority(selectedParticipant.uid);
                  setSelectedUid(null);
                }}
                className="w-full px-2.5 py-2 rounded-[6px] hover:bg-white/[0.08] flex items-center justify-between text-[12.5px] text-slate-100 transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Star
                    className={`w-4 h-4 ${
                      selectedPrefs?.priority ? 'fill-amber-300 text-amber-300' : 'text-amber-300'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {selectedPrefs?.priority ? 'Quitar prioridad' : 'Establecer prioridad'}
                  </span>
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onTogglePin(selectedParticipant.uid);
                  setSelectedUid(null);
                }}
                className="w-full px-2.5 py-2 rounded-[6px] hover:bg-white/[0.08] flex items-center justify-between text-[12.5px] text-slate-100 transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Pin
                    className={`w-4 h-4 ${
                      selectedPinned ? 'text-[#5865f2]' : 'text-[#8f9ef0]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{selectedPinned ? 'Quitar Pin de pantalla' : 'Marcar con un Pin'}</span>
                </span>
              </button>
            </div>

            {/* Host-only permissions section (separate from regular participant permissions) */}
            {currentUserIsHost && !selectedParticipant.isSelf && (
              <div className="pt-2 border-t border-white/[0.08] space-y-0.5">
                <p className="px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-amber-300/90 flex items-center gap-1">
                  <Shield className="w-3 h-3" aria-hidden="true" />
                  <span>Permisos de anfitrión</span>
                </p>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onHostActionNotice(
                      `Solicitud de moderación de anfitrión enviada para @${selectedParticipant.username}.`
                    );
                    setSelectedUid(null);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-[6px] hover:bg-amber-500/15 text-[12px] text-amber-200 flex items-center gap-2 transition cursor-pointer"
                >
                  <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Solicitar silencio en sala</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM-RIGHT: Quick Mic / Camera / Sound controls right beside the Open Chat button */}
      <div className="relative flex items-center justify-end gap-2 shrink-0">
        {/* Quick Device Controls Popover */}
        {quickPopover && (
          <div
            role="dialog"
            aria-label={`Ajuste rápido de ${quickPopover}`}
            className="absolute right-0 bottom-[calc(100%+12px)] w-[275px] rounded-[12px] bg-[#252830] border border-white/[0.12] shadow-[0_20px_50px_rgba(0,0,0,0.7)] p-3.5 animate-form-fade z-50"
          >
            {quickPopover === 'mic' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[12px] font-bold text-white flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-[#5a9bff]" aria-hidden="true" />
                    Ajuste rápido · Micrófono
                  </p>
                  <span className="text-[11px] font-mono text-[#8f9ef0]">
                    {mediaSettings.micVolume}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={mediaSettings.micVolume}
                  onChange={(e) => onChangeMicVolume(Number(e.target.value))}
                  aria-label="Volumen de entrada del micrófono"
                  className="w-full accent-[#5865f2] cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => {
                    setQuickPopover(null);
                    onOpenSettings('mic');
                  }}
                  className="w-full py-1.5 rounded-[6px] bg-white/[0.07] hover:bg-white/[0.13] text-[11.5px] font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Abrir módulo de Micrófono</span>
                </button>
              </div>
            )}

            {quickPopover === 'camera' && (
              <div className="space-y-3">
                <p className="text-[12px] font-bold text-white flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#5a9bff]" aria-hidden="true" />
                  Ajuste rápido · Cámara
                </p>
                <p className="text-[11.5px] text-slate-300">
                  Estado actual:{' '}
                  <strong className="text-white">
                    {mediaSettings.camEnabled ? 'Cámara HD activa' : 'Cámara apagada'}
                  </strong>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuickPopover(null);
                    onOpenSettings('camera');
                  }}
                  className="w-full py-1.5 rounded-[6px] bg-white/[0.07] hover:bg-white/[0.13] text-[11.5px] font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Abrir módulo de Cámara</span>
                </button>
              </div>
            )}

            {quickPopover === 'sound' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[12px] font-bold text-white flex items-center gap-1.5">
                    <Headphones className="w-3.5 h-3.5 text-[#5a9bff]" aria-hidden="true" />
                    Ajuste rápido · Sonido
                  </p>
                  <span className="text-[11px] font-mono text-[#8f9ef0]">
                    {mediaSettings.soundEnabled ? `${mediaSettings.outputVolume}%` : 'Mute'}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={mediaSettings.outputVolume}
                  onChange={(e) => onChangeOutputVolume(Number(e.target.value))}
                  aria-label="Volumen de salida de sonido"
                  className="w-full accent-[#5865f2] cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => {
                    setQuickPopover(null);
                    onOpenSettings('sound');
                  }}
                  className="w-full py-1.5 rounded-[6px] bg-white/[0.07] hover:bg-white/[0.13] text-[11.5px] font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Abrir módulo de Sonido</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Quick Mic split button */}
        <div className="inline-flex items-center rounded-[8px] border border-white/[0.1] bg-[#1a2030] overflow-hidden">
          <button
            type="button"
            onClick={onToggleMic}
            aria-pressed={!mediaSettings.micEnabled}
            aria-label={mediaSettings.micEnabled ? 'Silenciar micrófono' : 'Activar micrófono'}
            className={`px-2.5 h-[38px] flex items-center gap-1.5 text-[12px] font-semibold transition cursor-pointer ${
              mediaSettings.micEnabled
                ? 'text-white hover:bg-white/[0.08]'
                : 'bg-[#ef4444]/25 text-[#ff8088] hover:bg-[#ef4444]/35'
            }`}
          >
            {mediaSettings.micEnabled ? (
              <Mic className="w-4 h-4 text-[#4ade80]" aria-hidden="true" />
            ) : (
              <MicOff className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden xl:inline">Mic</span>
          </button>
          <button
            type="button"
            aria-label="Ajustes rápidos de micrófono"
            aria-expanded={quickPopover === 'mic'}
            onClick={() => {
              setSelectedUid(null);
              setQuickPopover((prev) => (prev === 'mic' ? null : 'mic'));
            }}
            className="h-[38px] min-w-[26px] px-1.5 border-l border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Quick Camera split button */}
        <div className="inline-flex items-center rounded-[8px] border border-white/[0.1] bg-[#1a2030] overflow-hidden">
          <button
            type="button"
            onClick={onToggleCam}
            aria-pressed={mediaSettings.camEnabled}
            aria-label={mediaSettings.camEnabled ? 'Apagar cámara' : 'Encender cámara'}
            className={`px-2.5 h-[38px] flex items-center gap-1.5 text-[12px] font-semibold transition cursor-pointer ${
              mediaSettings.camEnabled
                ? 'bg-[#2f6df6]/25 text-white hover:bg-[#2f6df6]/35'
                : 'text-slate-200 hover:bg-white/[0.08]'
            }`}
          >
            {mediaSettings.camEnabled ? (
              <Camera className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
            ) : (
              <CameraOff className="w-4 h-4 text-slate-400" aria-hidden="true" />
            )}
            <span className="hidden xl:inline">Cámara</span>
          </button>
          <button
            type="button"
            aria-label="Ajustes rápidos de cámara"
            aria-expanded={quickPopover === 'camera'}
            onClick={() => {
              setSelectedUid(null);
              setQuickPopover((prev) => (prev === 'camera' ? null : 'camera'));
            }}
            className="h-[38px] min-w-[26px] px-1.5 border-l border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Quick Sound split button */}
        <div className="inline-flex items-center rounded-[8px] border border-white/[0.1] bg-[#1a2030] overflow-hidden">
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={!mediaSettings.soundEnabled}
            aria-label={mediaSettings.soundEnabled ? 'Silenciar sonido' : 'Activar sonido'}
            className={`px-2.5 h-[38px] flex items-center gap-1.5 text-[12px] font-semibold transition cursor-pointer ${
              mediaSettings.soundEnabled
                ? 'text-white hover:bg-white/[0.08]'
                : 'bg-[#ef4444]/25 text-[#ff8088] hover:bg-[#ef4444]/35'
            }`}
          >
            {mediaSettings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#5a9bff]" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden xl:inline">Sonido</span>
          </button>
          <button
            type="button"
            aria-label="Ajustes rápidos de sonido"
            aria-expanded={quickPopover === 'sound'}
            onClick={() => {
              setSelectedUid(null);
              setQuickPopover((prev) => (prev === 'sound' ? null : 'sound'));
            }}
            className="h-[38px] min-w-[26px] px-1.5 border-l border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Open Chat Button right next to Mic / Camera / Sound */}
        <button
          type="button"
          onClick={onToggleChat}
          aria-pressed={chatOpen}
          aria-label={chatOpen ? 'Cerrar chat' : `Abrir chat de #${activeSubchannel}`}
          className={`relative h-[38px] px-3.5 rounded-[8px] border text-[12.5px] font-semibold inline-flex items-center gap-2 transition cursor-pointer ${
            chatOpen
              ? 'bg-[#5865f2] border-[#7c8cff] text-white shadow-[0_0_18px_rgba(88,101,242,0.4)]'
              : 'bg-[#1a2030] border-white/[0.12] text-white hover:border-[#5865f2] hover:bg-[#232b42]'
          }`}
        >
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
          <span>Chat</span>
          {unreadChatCount > 0 && !chatOpen && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#dc2626] text-[10px] font-bold text-white flex items-center justify-center">
              {unreadChatCount > 9 ? '9+' : unreadChatCount}
            </span>
          )}
        </button>
      </div>
    </footer>
  );
}
