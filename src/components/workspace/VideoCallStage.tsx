import { useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  CameraOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  Copy,
  Crown,
  LayoutGrid,
  LogOut,
  Maximize2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Pin,
  Plus,
  RotateCcw,
  ShieldCheck,
  Star,
  UserPlus,
  VolumeX,
  X,
} from 'lucide-react';
import type { PeerAudioState } from '../../hooks/useWebRTC';
import type { MicStatus } from '../../hooks/useLocalMedia';
import type {
  LiveParticipant,
  ParticipantLocalPrefs,
  StudyRoom,
} from '../../types/auth';
import type { ManageTab } from './RoomManageModal';

interface VideoCallStageProps {
  activeRoom: StudyRoom | null;
  activeSubchannel: string;
  inCall: boolean;
  isHost: boolean;
  participants: LiveParticipant[];
  pinnedUid: string | null;
  localPrefs: Record<string, ParticipantLocalPrefs>;
  localVideoStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  peerStates: Record<string, PeerAudioState>;
  peerDiagnostics?: Record<string, string>;
  onRetryPeer?: (socketId: string) => void;
  micStatus: MicStatus;
  micError: string | null;
  micLevel: number;
  isSpeaking: boolean;
  loopbackTest: boolean;
  remainingLabel: string | null;
  isEndingSoon: boolean;
  onTogglePin: (uid: string) => void;
  onToggleLoopbackTest: () => void;
  onRetryMic: () => void;
  onLeaveMeeting: () => void;
  onRejoinMeeting: () => void;
  onRequestEndMeeting: () => void;
  onReopenMeeting: () => void;
  onOpenManageRoom: (tab: ManageTab) => void;
  onOpenCreateChannel: () => void;
  copiedInvite: boolean;
  onCopyInvite: () => void;
}

function StreamVideo({
  stream,
  mirror,
}: {
  stream: MediaStream;
  mirror: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream;
    void el.play().catch(() => {});
    return () => {
      el.srcObject = null;
    };
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={`w-full h-full object-cover ${mirror ? 'scale-x-[-1]' : ''}`}
    />
  );
}

export default function VideoCallStage({
  activeRoom,
  activeSubchannel,
  inCall,
  isHost,
  participants,
  pinnedUid,
  localPrefs,
  localVideoStream,
  remoteStreams,
  peerStates,
  peerDiagnostics = {},
  onRetryPeer,
  micStatus,
  micError,
  micLevel,
  isSpeaking,
  loopbackTest,
  remainingLabel,
  isEndingSoon,
  onTogglePin,
  onToggleLoopbackTest,
  onRetryMic,
  onLeaveMeeting,
  onRejoinMeeting,
  onRequestEndMeeting,
  onReopenMeeting,
  onOpenManageRoom,
  onOpenCreateChannel,
  copiedInvite,
  onCopyInvite,
}: VideoCallStageProps) {
  const [layoutMode, setLayoutMode] = useState<'spotlight' | 'grid'>('spotlight');
  const [companionUid, setCompanionUid] = useState<string | null>(null);
  const stripScrollRef = useRef<HTMLDivElement | null>(null);

  // Clean up companion selection if that user leaves the meeting or becomes the primary participant
  useEffect(() => {
    if (!companionUid) return;
    const stillHere = participants.some((p) => p.uid === companionUid);
    if (!stillHere || companionUid === pinnedUid) {
      setCompanionUid(null);
    }
  }, [participants, companionUid, pinnedUid]);

  if (!activeRoom) {
    return (
      <div className="flex-1 flex items-center justify-center p-5 sm:p-6">
        <div className="max-w-[460px] text-center rounded-[14px] bg-[#1b202e]/90 border border-white/[0.09] p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#8f9ef0]">
            ESPACIO DE VIDEOLLAMADA
          </p>
          <h1 className="mt-2 text-[22px] sm:text-[24px] font-bold text-white">
            Crea o selecciona un canal de voz
          </h1>
          <p className="mt-2 text-[13px] text-slate-300/85 leading-relaxed">
            Usa el botón <strong className="text-white">+</strong> en la barra superior de burbujas
            para crear un canal de estudio (con lista blanca y horario opcional) o únete con un
            código desde el menú de canales.
          </p>
          <button
            type="button"
            onClick={onOpenCreateChannel}
            className="mt-5 inline-flex items-center gap-2 h-[40px] px-5 rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] text-[13px] font-semibold text-white transition cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Crear mi primer canal de voz</span>
          </button>
        </div>
      </div>
    );
  }

  // Meeting was ended by host OR user chose "Salir de la reunión" (staying inside the app)
  if (activeRoom.meetingStatus === 'ended' || !inCall) {
    const isEnded = activeRoom.meetingStatus === 'ended';
    return (
      <div className="flex-1 flex items-center justify-center p-5 sm:p-6">
        <div className="max-w-[460px] text-center rounded-[14px] bg-[#1b202e]/92 border border-white/[0.1] p-6 sm:p-8 shadow-[0_20px_56px_rgba(0,0,0,0.5)]">
          <div className="mx-auto w-12 h-12 rounded-full bg-[#5865f2]/15 border border-[#5865f2]/35 flex items-center justify-center text-[#8f9ef0]">
            {isEnded ? (
              <PhoneOff className="w-5 h-5 text-[#ff8088]" aria-hidden="true" />
            ) : (
              <LogOut className="w-5 h-5 text-[#5a9bff]" aria-hidden="true" />
            )}
          </div>
          <h1 className="mt-4 text-[21px] sm:text-[22px] font-bold text-white">
            {isEnded ? 'La reunión fue finalizada' : 'Saliste de la reunión'}
          </h1>
          <p className="mt-2 text-[13px] text-slate-300/85 leading-relaxed">
            {isEnded
              ? `El anfitrión finalizó la sesión de "${activeRoom.name}". El historial de chat en #${activeSubchannel} sigue disponible.`
              : `Seguimos en la aplicación con tu sesión activa. Puedes volver a entrar a "${activeRoom.name}" o cambiar a otra burbuja de voz cuando quieras.`}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {isEnded ? (
              isHost ? (
                <button
                  type="button"
                  onClick={onReopenMeeting}
                  className="inline-flex items-center gap-2 h-[40px] px-5 rounded-[7px] bg-[#5865f2] hover:bg-[#4c58db] text-[13px] font-semibold text-white transition cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Reabrir reunión</span>
                </button>
              ) : null
            ) : (
              <button
                type="button"
                onClick={onRejoinMeeting}
                className="inline-flex items-center gap-2 h-[40px] px-5 rounded-[7px] bg-[#5865f2] hover:bg-[#4c58db] text-[13px] font-semibold text-white transition cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" aria-hidden="true" />
                <span>Volver a entrar a la llamada</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Primary participant defaults to Pinned -> Priority -> Host -> First participant
  const hostParticipant = participants.find((p) => p.isHost) || participants[0];
  const primaryParticipant =
    participants.find((p) => p.uid === pinnedUid) ||
    participants.find((p) => localPrefs[p.uid]?.priority) ||
    hostParticipant;

  const companionParticipant =
    companionUid && companionUid !== primaryParticipant?.uid
      ? participants.find((p) => p.uid === companionUid) || null
      : null;

  const featuredParticipants = [
    ...(primaryParticipant ? [primaryParticipant] : []),
    ...(companionParticipant ? [companionParticipant] : []),
  ];
  const featuredUids = new Set(featuredParticipants.map((p) => p.uid));

  const otherParticipants = participants
    .filter((p) => !featuredUids.has(p.uid))
    .sort((a, b) => {
      const aPrio = localPrefs[a.uid]?.priority ? 1 : 0;
      const bPrio = localPrefs[b.uid]?.priority ? 1 : 0;
      if (bPrio !== aPrio) return bPrio - aPrio;
      return (b.isHost ? 1 : 0) - (a.isHost ? 1 : 0);
    });

  const isDualFeatured = featuredParticipants.length === 2;

  const handlePromoteToPrimary = (uid: string) => {
    setLayoutMode('spotlight');
    if (companionUid === uid) {
      setCompanionUid(null);
    }
    if (pinnedUid !== uid) {
      onTogglePin(uid);
    }
  };

  const handleToggleSideBySide = (uid: string) => {
    setLayoutMode('spotlight');
    if (companionUid === uid) {
      setCompanionUid(null);
      return;
    }
    if (primaryParticipant?.uid === uid) {
      // If user clicked side-by-side on the current primary, pair them with the host or first other peer
      const fallbackPartner = participants.find((p) => p.uid !== uid);
      if (fallbackPartner) {
        setCompanionUid(fallbackPartner.uid);
      }
      return;
    }
    setCompanionUid(uid);
  };

  const scrollStripBy = (delta: number) => {
    stripScrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const renderParticipantTile = (
    person: LiveParticipant,
    variant: 'featured' | 'strip' | 'grid'
  ) => {
    const safeUsername = person.username || 'usuario';
    const safeFullName = person.fullName || safeUsername;
    const prefs = localPrefs[person.uid];
    const isPinned = pinnedUid === person.uid;
    const isCompanion = companionUid === person.uid;
    const isPrimary = primaryParticipant?.uid === person.uid;
    const isFeatured = variant === 'featured';
    const isStrip = variant === 'strip';
    const remoteStream = !person.isSelf ? remoteStreams[person.socketId] : null;
    const peerConnState = !person.isSelf ? peerStates[person.socketId] : undefined;
    const hasRemoteVideo = Boolean(
      remoteStream &&
        typeof remoteStream.getVideoTracks === 'function' &&
        remoteStream.getVideoTracks().some((t) => t.readyState === 'live') &&
        person.camEnabled
    );
    const hasLocalVideo = Boolean(person.isSelf && person.camEnabled && localVideoStream);
    const speakingNow = Boolean(person.isSelf && isSpeaking);

    const tileSizeClass = isFeatured
      ? isDualFeatured
        ? 'h-full min-h-[175px] sm:min-h-[220px] bg-gradient-to-br from-[#0e1930] via-[#131d34] to-[#0b1325]'
        : 'h-full min-h-[190px] sm:min-h-[250px] bg-gradient-to-br from-[#0e1930] via-[#131d34] to-[#0b1325]'
      : isStrip
        ? 'w-[162px] sm:w-[196px] xl:w-full h-[116px] sm:h-[132px] xl:h-[164px] shrink-0 snap-start bg-gradient-to-br from-[#171d2c] to-[#111622]'
        : 'min-h-[165px] sm:min-h-[210px] h-full bg-gradient-to-br from-[#171d2c] to-[#111622]';

    const avatarSizeClass = isFeatured
      ? isDualFeatured
        ? 'w-14 h-14 sm:w-20 sm:h-20 text-[18px] sm:text-[24px]'
        : 'w-20 h-20 sm:w-28 sm:h-28 text-[24px] sm:text-[28px]'
      : isStrip
        ? 'w-11 h-11 sm:w-12 sm:h-12 xl:w-14 xl:h-14 text-[13px] sm:text-[15px]'
        : 'w-14 h-14 sm:w-20 sm:h-20 text-[16px] sm:text-[22px]';

    const tileVisualBody =
      hasLocalVideo && localVideoStream ? (
        <StreamVideo stream={localVideoStream} mirror />
      ) : hasRemoteVideo && remoteStream ? (
        <StreamVideo stream={remoteStream} mirror={false} />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-2.5 sm:p-4 text-center">
          <div className="relative">
            {person.avatarUrl ? (
              <img
                src={person.avatarUrl}
                alt={`Avatar de ${safeFullName}`}
                className={`${avatarSizeClass} rounded-full object-cover shadow-xl transition-all ${
                  speakingNow ? 'ring-4 ring-[#4ade80]' : 'ring-4 ring-[#5865f2]/35'
                }`}
              />
            ) : (
              <div
                className={`${avatarSizeClass} rounded-full bg-[#5865f2] flex items-center justify-center font-bold text-white transition-all ${
                  speakingNow ? 'ring-4 ring-[#4ade80]' : 'ring-4 ring-[#5865f2]/35'
                }`}
              >
                {safeUsername.slice(0, 2).toUpperCase()}
              </div>
            )}
            {!person.camEnabled && (
              <span
                title="Cámara apagada"
                className={`absolute -bottom-1 -right-1 rounded-full bg-[#1e2230] border border-white/15 flex items-center justify-center text-slate-300 ${
                  isStrip ? 'w-5 h-5' : 'w-6 h-6 sm:w-7 sm:h-7'
                }`}
              >
                <CameraOff className={isStrip ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} aria-hidden="true" />
              </span>
            )}
          </div>

          {isFeatured && (
            <div className="mt-2.5 sm:mt-4 max-w-full px-2">
              <p className="text-[13.5px] sm:text-[16px] font-bold text-white truncate">
                {safeFullName} {person.isSelf ? '(Tú)' : ''}
              </p>
              <p className="text-[11px] sm:text-[12px] text-[#8f9ef0] truncate">
                @{safeUsername} · #{activeSubchannel}
              </p>
              {person.isSelf && micStatus === 'ready' && person.micEnabled && (
                <div className="mt-2 flex items-center justify-center gap-2">
                  <div
                    role="meter"
                    aria-label="Nivel de micrófono"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={micLevel}
                    className="w-20 sm:w-28 h-1.5 rounded-full bg-white/10 overflow-hidden"
                  >
                    <div
                      className="h-full bg-[#4ade80] transition-all duration-75 rounded-full"
                      style={{ width: `${Math.max(4, micLevel)}%` }}
                    />
                  </div>
                  <span className="text-[10px] sm:text-[10.5px] text-slate-300">
                    {isSpeaking ? 'Voz detectada' : 'Mic listo'}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      );

    return (
      <article
        key={person.socketId || person.uid}
        aria-label={`Participante ${safeFullName}`}
        className={`group relative rounded-[12px] sm:rounded-[14px] overflow-hidden border transition-all ${tileSizeClass} ${
          speakingNow
            ? 'border-[#4ade80] shadow-[0_0_20px_rgba(74,222,128,0.28)]'
            : isPinned || isCompanion
              ? 'border-[#5865f2] shadow-[0_0_20px_rgba(88,101,242,0.28)]'
              : prefs?.priority
                ? 'border-amber-400/70'
                : 'border-white/[0.1] hover:border-[#5865f2]/65'
        }`}
      >
        {/* Clicking a non-featured participant card promotes them cleanly to Principal */}
        {!isFeatured ? (
          <button
            type="button"
            onClick={() => handlePromoteToPrimary(person.uid)}
            aria-label={`Ver a ${safeFullName} en pantalla principal`}
            title="Toca para ver en pantalla principal"
            className="w-full h-full block text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#5a9bff]"
          >
            {tileVisualBody}
          </button>
        ) : (
          tileVisualBody
        )}

        {/* Top-left status badges */}
        <div className="pointer-events-none absolute top-2 left-2 right-16 flex flex-wrap items-center gap-1">
          {isFeatured && (
            <span className="px-1.5 sm:px-2 py-0.5 rounded bg-black/60 backdrop-blur-sm border border-white/15 text-[9.5px] sm:text-[10px] font-bold tracking-wide text-[#5a9bff]">
              {isCompanion ? 'PARALELO' : 'PRINCIPAL'}
            </span>
          )}
          {!person.isSelf && peerConnState && (
            peerConnState === 'failed' && onRetryPeer ? (
              <button
                type="button"
                onClick={() => onRetryPeer(person.socketId)}
                title={peerDiagnostics[person.socketId] || 'Reintentar conexión de audio y video P2P'}
                className="pointer-events-auto inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded text-[9.5px] sm:text-[10px] font-semibold backdrop-blur-sm border bg-[#ef4444]/35 hover:bg-[#ef4444]/50 border-[#ef4444]/60 text-[#ffb3b8] transition cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                <span>{isStrip ? 'Reintentar' : 'Sin enlace P2P · Reintentar'}</span>
              </button>
            ) : (
              <span
                title={peerDiagnostics[person.socketId]}
                className={`px-1.5 sm:px-2 py-0.5 rounded text-[9.5px] sm:text-[10px] font-semibold backdrop-blur-sm border ${
                  peerConnState === 'connected'
                    ? 'bg-[#22c55e]/20 border-[#4ade80]/40 text-[#86efac]'
                    : peerConnState === 'failed'
                      ? 'bg-[#ef4444]/25 border-[#ef4444]/50 text-[#ffb3b8]'
                      : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                }`}
              >
                {peerConnState === 'connected'
                  ? isStrip
                    ? 'P2P OK'
                    : 'Audio P2P OK'
                  : peerConnState === 'failed'
                    ? 'Sin P2P'
                    : isStrip
                      ? 'Conectando...'
                      : 'Conectando audio...'}
              </span>
            )
          )}
          {isPinned && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#5865f2]/85 text-[9.5px] font-semibold text-white">
              <Pin className="w-2.5 h-2.5" aria-hidden="true" />
              <span className={isStrip ? 'sr-only' : ''}>Fijado</span>
            </span>
          )}
          {prefs?.priority && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/50 text-[9.5px] font-semibold text-amber-200">
              <Star className="w-2.5 h-2.5 fill-amber-300 text-amber-300" aria-hidden="true" />
              <span className={isStrip ? 'sr-only' : ''}>Prioridad</span>
            </span>
          )}
          {prefs?.mutedForMe && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#ef4444]/30 border border-[#ef4444]/50 text-[9.5px] font-semibold text-[#ffb3b8]">
              <VolumeX className="w-2.5 h-2.5" aria-hidden="true" />
              <span className={isStrip ? 'sr-only' : ''}>Silenciado</span>
            </span>
          )}
        </div>

        {/* Top-right Quick Spotlight Controls: Side-by-side (Al lado) + Pin (Principal) */}
        <div className="absolute top-2 right-2 flex items-center gap-1">
          {participants.length >= 2 && !isPrimary && (
            <button
              type="button"
              onClick={() => handleToggleSideBySide(person.uid)}
              aria-pressed={isCompanion}
              aria-label={
                isCompanion
                  ? `Quitar a ${safeFullName} de la vista en paralelo`
                  : `Ver a ${safeFullName} al lado de ${primaryParticipant?.fullName || 'principal'}`
              }
              title={
                isCompanion
                  ? 'Quitar vista en paralelo'
                  : `Ver al lado de @${primaryParticipant?.username || 'principal'}`
              }
              className={`min-w-[26px] min-h-[26px] p-1 rounded-md backdrop-blur-sm border transition cursor-pointer flex items-center justify-center ${
                isCompanion
                  ? 'bg-[#38bdf8]/85 border-[#7dd3fc] text-[#050b17]'
                  : 'bg-black/55 border-white/15 text-slate-200 hover:bg-[#38bdf8]/80 hover:text-[#050b17]'
              }`}
            >
              {isCompanion ? (
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onTogglePin(person.uid)}
            aria-pressed={isPinned}
            aria-label={
              isPinned
                ? `Quitar pin principal de ${safeFullName}`
                : `Ver a ${safeFullName} como principal`
            }
            title={isPinned ? 'Quitar pin principal' : 'Poner en pantalla principal'}
            className={`min-w-[26px] min-h-[26px] p-1 rounded-md backdrop-blur-sm border transition cursor-pointer flex items-center justify-center ${
              isPinned
                ? 'bg-[#5865f2] border-[#7c8cff] text-white'
                : 'bg-black/55 border-white/15 text-slate-200 hover:bg-[#5865f2]/85 hover:text-white'
            }`}
          >
            <Pin className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Bottom identity + mic pill */}
        <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1.5">
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-sm border border-white/10 text-[10.5px] sm:text-[11.5px] font-medium text-white max-w-[78%]">
            <span className="truncate">
              @{safeUsername}
              {person.isSelf ? ' (Tú)' : ''}
            </span>
            {person.isHost && (
              <Crown className="w-3 h-3 text-amber-400 shrink-0" aria-label="Anfitrión" />
            )}
          </div>

          <span
            role="img"
            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center backdrop-blur-sm border shrink-0 ${
              person.micEnabled
                ? 'bg-[#22c55e]/20 border-[#4ade80]/40 text-[#86efac]'
                : 'bg-[#ef4444]/25 border-[#ef4444]/45 text-[#ff8088]'
            }`}
            aria-label={person.micEnabled ? 'Micrófono encendido' : 'Micrófono silenciado'}
          >
            {person.micEnabled ? (
              <Mic className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
            ) : (
              <MicOff className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
            )}
          </span>
        </div>
      </article>
    );
  };

  return (
    <section
      aria-labelledby="active-call-heading"
      className="flex-1 min-h-0 flex flex-col p-2.5 sm:p-4 gap-2 sm:gap-3 overflow-hidden"
    >
      <h1 id="active-call-heading" className="sr-only">
        Videollamada activa en {activeRoom.name}, subcanal {activeSubchannel}.{' '}
        {participants.length}{' '}
        {participants.length === 1 ? 'participante conectado' : 'participantes conectados'}.
      </h1>

      {/* Compact Responsive Meeting Status & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 rounded-[10px] bg-[#111726]/90 border border-white/[0.08] px-2.5 sm:px-3.5 py-1.5 sm:py-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Live Schedule / Countdown Indicator */}
          <button
            type="button"
            onClick={() => onOpenManageRoom('schedule')}
            title={isHost ? 'Modificar horario en vivo' : 'Ver horario de la reunión'}
            className={`inline-flex items-center gap-1 rounded-full px-2 sm:px-2.5 py-1 text-[10.5px] sm:text-[11px] font-semibold border transition cursor-pointer ${
              isEndingSoon
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 animate-pulse'
                : activeRoom.scheduleMode === 'scheduled'
                  ? 'bg-[#5865f2]/20 border-[#5865f2]/50 text-[#c7d2fe]'
                  : 'bg-white/[0.05] border-white/[0.1] text-slate-200 hover:border-white/25'
            }`}
          >
            {activeRoom.scheduleMode === 'scheduled' ? (
              <>
                <CalendarClock className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
                <span>{remainingLabel || '--:--'}</span>
              </>
            ) : (
              <>
                <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#4ade80]" aria-hidden="true" />
                <span>Libre</span>
              </>
            )}
          </button>

          {activeRoom.whitelistEnabled && (
            <button
              type="button"
              onClick={() => onOpenManageRoom('whitelist')}
              className="inline-flex items-center gap-1 rounded-full bg-[#2f6df6]/15 border border-[#5a9bff]/40 px-2 sm:px-2.5 py-1 text-[10.5px] sm:text-[11px] font-semibold text-[#9bbcff] hover:bg-[#2f6df6]/25 transition cursor-pointer"
            >
              <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Lista blanca</span>
              <span>({Array.isArray(activeRoom.whitelist) ? activeRoom.whitelist.length : 0})</span>
            </button>
          )}

          {/* Layout mode toggle (Foco / Cuadrícula) when 2+ participants */}
          {participants.length >= 2 && (
            <div
              role="group"
              aria-label="Distribución de integrantes"
              className="inline-flex items-center rounded-full bg-[#0a0f1d] border border-white/[0.1] p-0.5"
            >
              <button
                type="button"
                aria-pressed={layoutMode === 'spotlight'}
                onClick={() => setLayoutMode('spotlight')}
                title="Vista principal + integrantes deslizables"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold transition cursor-pointer ${
                  layoutMode === 'spotlight'
                    ? 'bg-[#5865f2] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Maximize2 className="w-3 h-3" aria-hidden="true" />
                <span>Foco</span>
              </button>
              <button
                type="button"
                aria-pressed={layoutMode === 'grid'}
                onClick={() => setLayoutMode('grid')}
                title="Ver todos los integrantes en cuadrícula"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold transition cursor-pointer ${
                  layoutMode === 'grid'
                    ? 'bg-[#5865f2] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3 h-3" aria-hidden="true" />
                <span>Cuadrícula</span>
              </button>
            </div>
          )}

          {/* Self-hear Mic Test button */}
          {micStatus === 'ready' && (
            <button
              type="button"
              onClick={onToggleLoopbackTest}
              aria-pressed={loopbackTest}
              title="Escucha tu propia voz para comprobar micrófono y altavoces"
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition cursor-pointer ${
                loopbackTest
                  ? 'bg-[#22c55e]/20 border-[#4ade80]/60 text-[#86efac]'
                  : 'bg-white/[0.05] border-white/[0.1] text-slate-200 hover:border-white/25'
              }`}
            >
              <Mic className="w-3 h-3" aria-hidden="true" />
              <span>{loopbackTest ? 'Probando voz' : 'Probar mi voz'}</span>
            </button>
          )}
        </div>

        {/* Leave Meeting (with confirmation!) + End Meeting (Host-only) */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onLeaveMeeting}
            className="h-[30px] sm:h-[32px] px-2.5 sm:px-3 rounded-[6px] bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-[11px] sm:text-[11.5px] font-semibold text-white inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span className="sm:hidden">Salir</span>
            <span className="hidden sm:inline">Salir de la reunión</span>
          </button>

          {isHost && (
            <button
              type="button"
              onClick={onRequestEndMeeting}
              className="h-[30px] sm:h-[32px] px-2.5 sm:px-3 rounded-[6px] bg-[#dc2626] hover:bg-[#b91c1c] text-[11px] sm:text-[11.5px] font-semibold text-white inline-flex items-center gap-1.5 transition cursor-pointer shadow-[0_4px_14px_rgba(220,38,38,0.35)]"
            >
              <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="sm:hidden">Terminar</span>
              <span className="hidden sm:inline">Terminar reunión</span>
            </button>
          )}
        </div>
      </div>

      {/* Clear inline warning if browser blocked microphone permission */}
      {micError && (
        <div
          role="alert"
          className="rounded-[9px] bg-[#2f171c]/95 border border-[#e04f5f]/55 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] sm:text-[12px] text-[#ffb3b8] shrink-0"
        >
          <span>{micError}</span>
          <button
            type="button"
            onClick={onRetryMic}
            className="px-3 py-1 rounded-[5px] bg-[#5865f2] hover:bg-[#4c58db] text-[11.5px] font-semibold text-white cursor-pointer"
          >
            Reintentar micrófono
          </button>
        </div>
      )}

      {/* Clear inline P2P diagnostic if WebRTC failed after automatic ICE restarts */}
      {Object.keys(peerDiagnostics).length > 0 && (
        <div
          role="status"
          className="rounded-[9px] bg-[#2a1d14]/95 border border-amber-400/45 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] sm:text-[12px] text-amber-100 shrink-0"
        >
          <span>
            <strong className="text-amber-300">Diagnóstico P2P:</strong>{' '}
            {Object.values(peerDiagnostics)[0]}
          </span>
          {onRetryPeer && (
            <button
              type="button"
              onClick={() => {
                for (const sid of Object.keys(peerDiagnostics)) {
                  onRetryPeer(sid);
                }
              }}
              className="px-3 py-1 rounded-[5px] bg-[#5865f2] hover:bg-[#4c58db] text-[11.5px] font-semibold text-white cursor-pointer"
            >
              Reintentar enlace P2P
            </button>
          )}
        </div>
      )}

      {/* VIDEO CALL STAGE: Responsive Grid Mode OR Spotlight (Single / Dual Side-by-Side) + Smooth Scrollable Strip */}
      {layoutMode === 'grid' && participants.length >= 2 ? (
        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
          <div
            className={`grid gap-2.5 sm:gap-3.5 min-h-full ${
              participants.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : participants.length <= 4
                  ? 'grid-cols-2'
                  : 'grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {participants.map((person) => renderParticipantTile(person, 'grid'))}
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col xl:grid xl:grid-cols-[minmax(0,1.85fr)_minmax(265px,1fr)] gap-2.5 sm:gap-3.5">
          {/* Primary / Dual Side-by-Side Featured Area */}
          <div
            className={`flex-1 min-h-[185px] sm:min-h-[240px] xl:h-full ${
              isDualFeatured ? 'grid grid-cols-2 gap-2 sm:gap-3' : 'flex flex-col'
            }`}
          >
            {featuredParticipants.map((person) => renderParticipantTile(person, 'featured'))}
          </div>

          {/* Participants Strip (Mobile: smooth full-card horizontal carousel | Desktop xl+: vertical scrollable column) */}
          <div className="shrink-0 xl:h-full xl:min-h-0 flex flex-col rounded-[12px] sm:rounded-[14px] bg-[#121725]/88 border border-white/[0.08] p-2.5 sm:p-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.07] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-[10.5px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-[#9ea3b0] truncate">
                  Integrantes ({participants.length})
                </h2>
                {otherParticipants.length > 0 && (
                  <span className="hidden sm:inline text-[10px] text-slate-400 truncate">
                    · Toca para destacar o ver al lado
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {otherParticipants.length > 1 && (
                  <div className="flex xl:hidden items-center gap-1">
                    <button
                      type="button"
                      onClick={() => scrollStripBy(-180)}
                      aria-label="Desplazar integrantes a la izquierda"
                      className="min-w-[26px] min-h-[26px] p-1 rounded bg-white/[0.07] hover:bg-white/[0.15] text-slate-200 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollStripBy(180)}
                      aria-label="Desplazar integrantes a la derecha"
                      className="min-w-[26px] min-h-[26px] p-1 rounded bg-white/[0.07] hover:bg-white/[0.15] text-slate-200 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
                <span className="text-[10.5px] font-semibold text-[#8f9ef0]">
                  #{activeSubchannel}
                </span>
              </div>
            </div>

            <div className="mt-2 sm:mt-3 xl:flex-1 xl:min-h-0 xl:overflow-y-auto">
              {otherParticipants.length > 0 ? (
                <div
                  ref={stripScrollRef}
                  className="flex xl:flex-col gap-2.5 overflow-x-auto xl:overflow-x-visible snap-x snap-mandatory pb-1 xl:pb-0 xl:pr-0.5"
                >
                  {otherParticipants.map((person) => renderParticipantTile(person, 'strip'))}
                </div>
              ) : isDualFeatured ? (
                <div className="rounded-[10px] border border-[#5865f2]/30 bg-[#5865f2]/10 px-3 py-2.5 flex items-center justify-between gap-2 text-[11.5px] text-slate-200">
                  <span>Todos los integrantes están visibles en pantalla dividida.</span>
                  <button
                    type="button"
                    onClick={() => setCompanionUid(null)}
                    className="px-2.5 py-1 rounded bg-white/[0.1] hover:bg-white/[0.18] text-[11px] font-semibold text-white shrink-0 cursor-pointer"
                  >
                    Vista simple
                  </button>
                </div>
              ) : (
                <div className="xl:h-full xl:min-h-[175px] rounded-[10px] border border-dashed border-white/[0.12] bg-white/[0.02] p-3 sm:p-4 xl:p-5 flex flex-row xl:flex-col items-center justify-between xl:justify-center gap-3 text-left xl:text-center">
                  <div className="flex items-center xl:flex-col gap-2.5 min-w-0">
                    <div className="w-9 h-9 xl:w-11 xl:h-11 rounded-full bg-[#5865f2]/15 border border-[#5865f2]/35 flex items-center justify-center text-[#8f9ef0] shrink-0">
                      <UserPlus className="w-4 h-4 xl:w-5 xl:h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] xl:text-[13px] font-semibold text-white truncate">
                        Esperando integrantes
                      </p>
                      <p className="text-[11px] xl:text-[11.5px] text-slate-400 leading-snug">
                        Código:{' '}
                        <span className="font-mono font-semibold text-[#9bbcff]">
                          {activeRoom.id}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onCopyInvite}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#262d42] hover:bg-[#5865f2] text-[11.5px] font-semibold text-white transition cursor-pointer shrink-0"
                  >
                    {copiedInvite ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#4ade80]" aria-hidden="true" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copiar código</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
