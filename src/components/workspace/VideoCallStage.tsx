import { useEffect, useRef } from 'react';
import {
  CalendarClock,
  CameraOff,
  Check,
  Clock,
  Copy,
  Crown,
  LogOut,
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
  if (!activeRoom) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-[460px] text-center rounded-[14px] bg-[#1b202e]/90 border border-white/[0.09] p-8 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#8f9ef0]">
            ESPACIO DE VIDEOLLAMADA
          </p>
          <h1 className="mt-2 text-[24px] font-bold text-white">
            Crea o selecciona un canal de voz
          </h1>
          <p className="mt-2 text-[13px] text-slate-300/85 leading-relaxed">
            Usa el botón <strong className="text-white">+</strong> en la barra superior de burbujas
            para crear un canal de estudio (con lista blanca y horario opcional) o únete con un
            código desde la izquierda.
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

  // Meeting was ended by host OR user chose "Salir de la reunión" (staying inside the app!)
  if (activeRoom.meetingStatus === 'ended' || !inCall) {
    const isEnded = activeRoom.meetingStatus === 'ended';
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-[460px] text-center rounded-[14px] bg-[#1b202e]/92 border border-white/[0.1] p-8 shadow-[0_20px_56px_rgba(0,0,0,0.5)]">
          <div className="mx-auto w-12 h-12 rounded-full bg-[#5865f2]/15 border border-[#5865f2]/35 flex items-center justify-center text-[#8f9ef0]">
            {isEnded ? (
              <PhoneOff className="w-5 h-5 text-[#ff8088]" aria-hidden="true" />
            ) : (
              <LogOut className="w-5 h-5 text-[#5a9bff]" aria-hidden="true" />
            )}
          </div>
          <h1 className="mt-4 text-[22px] font-bold text-white">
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

  const primaryParticipant =
    participants.find((p) => p.uid === pinnedUid) ||
    participants.find((p) => localPrefs[p.uid]?.priority) ||
    participants[0];

  const otherParticipants = participants
    .filter((p) => p.uid !== primaryParticipant?.uid)
    .sort((a, b) => {
      const aPrio = localPrefs[a.uid]?.priority ? 1 : 0;
      const bPrio = localPrefs[b.uid]?.priority ? 1 : 0;
      return bPrio - aPrio;
    });

  const renderParticipantTile = (person: LiveParticipant, isPrimary: boolean) => {
    const safeUsername = person.username || 'usuario';
    const safeFullName = person.fullName || safeUsername;
    const prefs = localPrefs[person.uid];
    const isPinned = pinnedUid === person.uid;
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

    return (
      <article
        key={person.socketId || person.uid}
        aria-label={`Participante ${safeFullName}`}
        className={`relative rounded-[14px] overflow-hidden border transition-all ${
          isPrimary
            ? 'h-full min-h-[260px] bg-gradient-to-br from-[#0e1930] via-[#131d34] to-[#0b1325]'
            : 'min-h-[150px] bg-gradient-to-br from-[#171d2c] to-[#111622]'
        } ${
          speakingNow
            ? 'border-[#4ade80] shadow-[0_0_24px_rgba(74,222,128,0.28)]'
            : isPinned
              ? 'border-[#5865f2] shadow-[0_0_24px_rgba(88,101,242,0.28)]'
              : prefs?.priority
                ? 'border-amber-400/70'
                : 'border-white/[0.1]'
        }`}
      >
        {hasLocalVideo && localVideoStream ? (
          <StreamVideo stream={localVideoStream} mirror />
        ) : hasRemoteVideo && remoteStream ? (
          <StreamVideo stream={remoteStream} mirror={false} />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
            <div className="relative">
              {person.avatarUrl ? (
                <img
                  src={person.avatarUrl}
                  alt={`Avatar de ${person.fullName}`}
                  className={`${
                    isPrimary ? 'w-24 h-24 sm:w-28 sm:h-28' : 'w-14 h-14'
                  } rounded-full object-cover shadow-xl transition-all ${
                    speakingNow
                      ? 'ring-4 ring-[#4ade80]'
                      : 'ring-4 ring-[#5865f2]/35'
                  }`}
                />
              ) : (
                <div
                  className={`${
                    isPrimary ? 'w-24 h-24 text-[28px]' : 'w-14 h-14 text-[16px]'
                  } rounded-full bg-[#5865f2] flex items-center justify-center font-bold text-white transition-all ${
                    speakingNow ? 'ring-4 ring-[#4ade80]' : 'ring-4 ring-[#5865f2]/35'
                  }`}
                >
                  {safeUsername.slice(0, 2).toUpperCase()}
                </div>
              )}
              {!person.camEnabled && (
                <span
                  title="Cámara apagada"
                  className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#1e2230] border border-white/15 flex items-center justify-center text-slate-300"
                >
                  <CameraOff className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              )}
            </div>

            {isPrimary && (
              <div className="mt-4">
                <p className="text-[16px] font-bold text-white">
                  {person.fullName} {person.isSelf ? '(Tú)' : ''}
                </p>
                <p className="text-[12px] text-[#8f9ef0]">
                  @{person.username} · #{activeSubchannel}
                </p>
                {person.isSelf && micStatus === 'ready' && person.micEnabled && (
                  <div className="mt-2.5 flex items-center justify-center gap-2">
                    <div
                      role="meter"
                      aria-label="Nivel de micrófono"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={micLevel}
                      className="w-28 h-1.5 rounded-full bg-white/10 overflow-hidden"
                    >
                      <div
                        className="h-full bg-[#4ade80] transition-all duration-75 rounded-full"
                        style={{ width: `${Math.max(4, micLevel)}%` }}
                      />
                    </div>
                    <span className="text-[10.5px] text-slate-300">
                      {isSpeaking ? 'Voz detectada' : 'Mic listo'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Top-left status badges */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          {isPrimary && (
            <span className="px-2 py-0.5 rounded bg-black/55 backdrop-blur-sm border border-white/15 text-[10px] font-bold tracking-wide text-[#5a9bff]">
              HD · EN LLAMADA
            </span>
          )}
          {!person.isSelf && peerConnState && (
            peerConnState === 'failed' && onRetryPeer ? (
              <button
                type="button"
                onClick={() => onRetryPeer(person.socketId)}
                title={peerDiagnostics[person.socketId] || 'Reintentar conexión de audio y video P2P'}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold backdrop-blur-sm border bg-[#ef4444]/30 hover:bg-[#ef4444]/45 border-[#ef4444]/60 text-[#ffb3b8] transition cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                <span>Sin enlace P2P · Reintentar</span>
              </button>
            ) : (
              <span
                title={peerDiagnostics[person.socketId]}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold backdrop-blur-sm border ${
                  peerConnState === 'connected'
                    ? 'bg-[#22c55e]/20 border-[#4ade80]/40 text-[#86efac]'
                    : peerConnState === 'failed'
                      ? 'bg-[#ef4444]/25 border-[#ef4444]/50 text-[#ffb3b8]'
                      : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                }`}
              >
                {peerConnState === 'connected'
                  ? 'Audio P2P OK'
                  : peerConnState === 'failed'
                    ? 'Sin enlace P2P'
                    : 'Conectando audio...'}
              </span>
            )
          )}
          {isPinned && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#5865f2]/85 text-[10px] font-semibold text-white">
              <Pin className="w-3 h-3" aria-hidden="true" />
              Fijado
            </span>
          )}
          {prefs?.priority && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/25 border border-amber-400/50 text-[10px] font-semibold text-amber-200">
              <Star className="w-3 h-3 fill-amber-300 text-amber-300" aria-hidden="true" />
              Prioridad
            </span>
          )}
          {prefs?.mutedForMe && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#ef4444]/30 border border-[#ef4444]/50 text-[10px] font-semibold text-[#ffb3b8]">
              <VolumeX className="w-3 h-3" aria-hidden="true" />
              Silenciado para ti
            </span>
          )}
        </div>

        {/* Top-right Pin toggle */}
        <button
          type="button"
          onClick={() => onTogglePin(person.uid)}
          aria-label={isPinned ? `Quitar pin de ${person.fullName}` : `Fijar a ${person.fullName}`}
          title={isPinned ? 'Quitar pin' : 'Marcar con pin en pantalla principal'}
          className={`absolute top-3 right-3 p-1.5 rounded-lg backdrop-blur-sm border transition cursor-pointer ${
            isPinned
              ? 'bg-[#5865f2] border-[#7c8cff] text-white'
              : 'bg-black/45 border-white/15 text-slate-200 hover:bg-[#5865f2]/80 hover:text-white'
          }`}
        >
          <Pin className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        {/* Bottom identity + mic pill */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-sm border border-white/10 text-[11.5px] font-medium text-white max-w-[75%]">
            <span className="truncate">
              @{person.username}
              {person.isSelf ? ' (Tú)' : ''}
            </span>
            {person.isHost && (
              <Crown className="w-3 h-3 text-amber-400 shrink-0" aria-label="Anfitrión" />
            )}
          </div>

          <span
            role="img"
            className={`w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-sm border ${
              person.micEnabled
                ? 'bg-[#22c55e]/20 border-[#4ade80]/40 text-[#86efac]'
                : 'bg-[#ef4444]/25 border-[#ef4444]/45 text-[#ff8088]'
            }`}
            aria-label={person.micEnabled ? 'Micrófono encendido' : 'Micrófono silenciado'}
          >
            {person.micEnabled ? (
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </span>
        </div>
      </article>
    );
  };

  return (
    <section
      aria-labelledby="active-call-heading"
      className="flex-1 min-h-0 flex flex-col p-3.5 sm:p-4 gap-3 overflow-hidden"
    >
      <h1 id="active-call-heading" className="sr-only">
        Videollamada activa en {activeRoom.name}, subcanal {activeSubchannel}.{' '}
        {participants.length}{' '}
        {participants.length === 1 ? 'participante conectado' : 'participantes conectados'}.
      </h1>
      {/* Aligned Meeting Status & Controls Bar (Timer + Whitelist + Leave vs Host End Meeting) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-[#111726]/90 border border-white/[0.08] px-3.5 py-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          {/* Live Schedule / Countdown Indicator */}
          <button
            type="button"
            onClick={() => onOpenManageRoom('schedule')}
            title={isHost ? 'Modificar horario en vivo' : 'Ver horario de la reunión'}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition cursor-pointer ${
              isEndingSoon
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 animate-pulse'
                : activeRoom.scheduleMode === 'scheduled'
                  ? 'bg-[#5865f2]/20 border-[#5865f2]/50 text-[#c7d2fe]'
                  : 'bg-white/[0.05] border-white/[0.1] text-slate-200 hover:border-white/25'
            }`}
          >
            {activeRoom.scheduleMode === 'scheduled' ? (
              <>
                <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restante: {remainingLabel || '--:--'}</span>
              </>
            ) : (
              <>
                <Clock className="w-3.5 h-3.5 text-[#4ade80]" aria-hidden="true" />
                <span>Tiempo libre</span>
              </>
            )}
          </button>

          {activeRoom.whitelistEnabled && (
            <button
              type="button"
              onClick={() => onOpenManageRoom('whitelist')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2f6df6]/15 border border-[#5a9bff]/40 px-2.5 py-1 text-[11px] font-semibold text-[#9bbcff] hover:bg-[#2f6df6]/25 transition cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lista blanca ({Array.isArray(activeRoom.whitelist) ? activeRoom.whitelist.length : 0})</span>
            </button>
          )}

          {/* Self-hear Mic Test button so user can verify their voice & speakers immediately */}
          {micStatus === 'ready' && (
            <button
              type="button"
              onClick={onToggleLoopbackTest}
              aria-pressed={loopbackTest}
              title="Escucha tu propia voz para comprobar micrófono y altavoces"
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition cursor-pointer ${
                loopbackTest
                  ? 'bg-[#22c55e]/20 border-[#4ade80]/60 text-[#86efac]'
                  : 'bg-white/[0.05] border-white/[0.1] text-slate-200 hover:border-white/25'
              }`}
            >
              <Mic className="w-3 h-3" aria-hidden="true" />
              <span>{loopbackTest ? 'Probando voz (activo)' : 'Probar mi voz'}</span>
            </button>
          )}
        </div>

        {/* Leave Meeting (anyone, stays in app) + End Meeting (Host-only, closes for all!) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLeaveMeeting}
            className="h-[32px] px-3 rounded-[6px] bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-[11.5px] font-semibold text-white inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            <span>Salir de la reunión</span>
          </button>

          {isHost && (
            <button
              type="button"
              onClick={onRequestEndMeeting}
              className="h-[32px] px-3 rounded-[6px] bg-[#dc2626] hover:bg-[#b91c1c] text-[11.5px] font-semibold text-white inline-flex items-center gap-1.5 transition cursor-pointer shadow-[0_4px_14px_rgba(220,38,38,0.35)]"
            >
              <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Terminar reunión</span>
            </button>
          )}
        </div>
      </div>

      {/* Clear inline warning if browser blocked microphone permission */}
      {micError && (
        <div
          role="alert"
          className="rounded-[9px] bg-[#2f171c]/95 border border-[#e04f5f]/55 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#ffb3b8] shrink-0"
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
          className="rounded-[9px] bg-[#2a1d14]/95 border border-amber-400/45 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-amber-100 shrink-0"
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

      {/* Video Call Grid: LEFT featured video + RIGHT all other participants */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-[minmax(0,1.85fr)_minmax(240px,1fr)] gap-3.5 min-h-0">
        <div className="h-full min-h-[260px]">
          {primaryParticipant && renderParticipantTile(primaryParticipant, true)}
        </div>

        <div className="h-full min-h-0 flex flex-col rounded-[14px] bg-[#121725]/85 border border-white/[0.08] p-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07] shrink-0">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#9ea3b0]">
              Integrantes ({participants.length})
            </h2>
            <span className="text-[10.5px] font-semibold text-[#8f9ef0]">
              #{activeSubchannel}
            </span>
          </div>

          <div className="mt-3 flex-1 overflow-y-auto space-y-2.5 pr-0.5">
            {otherParticipants.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2.5">
                {otherParticipants.map((person) => renderParticipantTile(person, false))}
              </div>
            ) : (
              <div className="h-full min-h-[175px] rounded-[10px] border border-dashed border-white/[0.12] bg-white/[0.02] p-5 flex flex-col items-center justify-center text-center">
                <div className="w-11 h-11 rounded-full bg-[#5865f2]/15 border border-[#5865f2]/35 flex items-center justify-center text-[#8f9ef0]">
                  <UserPlus className="w-5 h-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-[13px] font-semibold text-white">
                  Esperando a los demás integrantes
                </p>
                <p className="mt-1 text-[11.5px] text-slate-400 leading-relaxed">
                  Comparte el código{' '}
                  <span className="font-mono text-[#9bbcff]">{activeRoom.id}</span> para conectar
                  otra cuenta en tiempo real (audio, video y chat).
                </p>
                <button
                  type="button"
                  onClick={onCopyInvite}
                  className="mt-3.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] bg-[#262d42] hover:bg-[#5865f2] text-[12px] font-semibold text-white transition cursor-pointer"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#4ade80]" aria-hidden="true" />
                      <span>Código copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copiar código de sala</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
