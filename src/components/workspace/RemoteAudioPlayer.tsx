import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { LiveParticipant, ParticipantLocalPrefs } from '../../types/auth';

interface PeerAudioElementProps {
  stream: MediaStream;
  muted: boolean;
  volume: number;
  speakerId: string;
  onAutoplayBlocked: () => void;
}

function PeerAudioElement({
  stream,
  muted,
  volume,
  speakerId,
  onAutoplayBlocked,
}: PeerAudioElementProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.srcObject = stream;
    el.muted = muted;
    el.volume = Math.min(1, Math.max(0, volume / 100));

    if (
      speakerId &&
      speakerId !== 'default' &&
      'setSinkId' in el &&
      typeof (el as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }).setSinkId ===
        'function'
    ) {
      void (el as HTMLAudioElement & { setSinkId: (id: string) => Promise<void> })
        .setSinkId(speakerId)
        .catch(() => {});
    }

    const playPromise = el.play();
    if (playPromise) {
      playPromise.catch(() => {
        onAutoplayBlocked();
      });
    }

    return () => {
      el.pause();
      el.srcObject = null;
    };
  }, [stream, speakerId, onAutoplayBlocked]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = muted;
    el.volume = Math.min(1, Math.max(0, volume / 100));
  }, [muted, volume]);

  return <audio ref={audioRef} autoPlay playsInline />;
}

interface RemoteAudioPlayerProps {
  participants: LiveParticipant[];
  remoteStreams: Record<string, MediaStream>;
  localPrefs: Record<string, ParticipantLocalPrefs>;
  soundEnabled: boolean;
  outputVolume: number;
  selectedSpeakerId: string;
}

/**
 * Dedicated invisible-but-active <audio> playback rack for EVERY remote WebRTC peer.
 * Solves Chrome/Edge blocking audio inside clipped/hidden <video> tiles and handles
 * browser autoplay restrictions with a 1-click unlock banner.
 */
export default function RemoteAudioPlayer({
  participants,
  remoteStreams,
  localPrefs,
  soundEnabled,
  outputVolume,
  selectedSpeakerId,
}: RemoteAudioPlayerProps) {
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const handleAutoplayBlocked = useCallback(() => {
    setAutoplayBlocked(true);
  }, []);

  const remoteEntries = participants
    .filter((p) => !p.isSelf && Boolean(remoteStreams[p.socketId]))
    .map((p) => {
      const prefs = localPrefs[p.uid];
      const muted = Boolean(prefs?.mutedForMe) || !soundEnabled;
      const volume = prefs?.priority ? Math.min(100, outputVolume + 15) : outputVolume;
      return {
        socketId: p.socketId,
        stream: remoteStreams[p.socketId],
        muted,
        volume,
      };
    });

  const handleUnlockAudio = () => {
    document.querySelectorAll('audio').forEach((el) => {
      void el.play().catch(() => {});
    });
    setAutoplayBlocked(false);
  };

  return (
    <>
      <div aria-hidden="true" className="fixed w-0 h-0 overflow-hidden opacity-0 pointer-events-none">
        {remoteEntries.map((entry) => (
          <PeerAudioElement
            key={entry.socketId}
            stream={entry.stream}
            muted={entry.muted}
            volume={entry.volume}
            speakerId={selectedSpeakerId}
            onAutoplayBlocked={handleAutoplayBlocked}
          />
        ))}
      </div>

      {autoplayBlocked && remoteEntries.length > 0 && (
        <div
          role="alert"
          className="fixed bottom-[82px] left-1/2 -translate-x-1/2 z-[65] rounded-full bg-[#5865f2] border border-white/25 shadow-[0_12px_36px_rgba(88,101,242,0.55)] px-4 py-2 flex items-center gap-2.5 animate-form-fade"
        >
          <Volume2 className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
          <span className="text-[12px] font-semibold text-white">
            Tu navegador pausó el audio entrante.
          </span>
          <button
            type="button"
            onClick={handleUnlockAudio}
            className="px-3 py-1 rounded-full bg-white text-[#1e1f22] text-[11.5px] font-bold hover:bg-slate-100 cursor-pointer"
          >
            Activar sonido ahora
          </button>
        </div>
      )}
    </>
  );
}
