import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaSettingsState } from '../types/auth';

export type MicStatus = 'idle' | 'requesting' | 'ready' | 'denied' | 'unavailable';

interface UseLocalMediaOptions {
  active: boolean;
  settings: MediaSettingsState;
  loopbackTest: boolean;
  onCameraError: (message: string) => void;
}

/**
 * Manages local microphone & camera independently so:
 *  - Audio keeps flowing smoothly without restarting when toggling camera ON/OFF
 *  - Mute/unmute flips `audioTrack.enabled` instantaneously with zero renegotiation drop
 *  - Real-time Web Audio API meter (`micLevel`, `isSpeaking`) proves the mic is capturing voice
 *  - Optional loopback (`loopbackTest`) lets the user test their mic & speakers even while alone
 */
export function useLocalMedia({
  active,
  settings,
  loopbackTest,
  onCameraError,
}: UseLocalMediaOptions) {
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null);
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const [combinedStream, setCombinedStream] = useState<MediaStream | null>(null);
  const [micStatus, setMicStatus] = useState<MicStatus>('idle');
  const [micError, setMicError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [retryCounter, setRetryCounter] = useState(0);

  const loopbackAudioRef = useRef<HTMLAudioElement | null>(null);

  const requestMicrophoneAgain = useCallback(() => {
    setRetryCounter((c) => c + 1);
  }, []);

  // 1. Acquire Microphone Stream independently while in an active voice channel
  useEffect(() => {
    let cancelled = false;
    let acquired: MediaStream | null = null;

    if (!active) {
      setAudioStream((prev) => {
        prev?.getTracks().forEach((t) => t.stop());
        return null;
      });
      setMicStatus('idle');
      setMicError(null);
      setMicLevel(0);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicStatus('unavailable');
      setMicError('Tu navegador bloquea el micrófono (se requiere HTTPS o localhost).');
      return;
    }

    setMicStatus('requesting');
    setMicError(null);

    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: settings.echoCancellation,
      noiseSuppression: settings.noiseSuppression,
      autoGainControl: true,
      ...(settings.selectedMicId !== 'default'
        ? { deviceId: { exact: settings.selectedMicId } }
        : {}),
    };

    navigator.mediaDevices
      .getUserMedia({ audio: audioConstraints, video: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.getAudioTracks().forEach((t) => {
          t.enabled = settings.micEnabled;
        });
        acquired = stream;
        setAudioStream((prev) => {
          prev?.getTracks().forEach((t) => t.stop());
          return stream;
        });
        setMicStatus('ready');
        setMicError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const name = (err as { name?: string })?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setMicStatus('denied');
          setMicError(
            'Permiso de micrófono denegado. Habilítalo en el ícono de candado/micrófono de la barra del navegador.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setMicStatus('unavailable');
          setMicError('No se detectó ningún micrófono conectado en tu equipo.');
        } else {
          setMicStatus('unavailable');
          setMicError('No pudimos acceder al micrófono (puede estar ocupado por otra app).');
        }
      });

    return () => {
      cancelled = true;
      acquired?.getTracks().forEach((t) => t.stop());
    };
  }, [
    active,
    settings.selectedMicId,
    settings.noiseSuppression,
    settings.echoCancellation,
    retryCounter,
  ]);

  // Instant mute/unmute without tearing down WebRTC audio track
  useEffect(() => {
    if (!audioStream) return;
    audioStream.getAudioTracks().forEach((track) => {
      track.enabled = settings.micEnabled;
    });
    if (!settings.micEnabled) {
      setMicLevel(0);
    }
  }, [audioStream, settings.micEnabled]);

  // 2. Acquire Camera Stream independently
  useEffect(() => {
    let cancelled = false;
    let acquired: MediaStream | null = null;

    if (!active || !settings.camEnabled) {
      setVideoStream((prev) => {
        prev?.getTracks().forEach((t) => t.stop());
        return null;
      });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      onCameraError('Tu navegador no permite acceso a la cámara en este contexto.');
      return;
    }

    const videoConstraints: MediaTrackConstraints = {
      width: settings.hdVideo ? { ideal: 1280 } : { ideal: 640 },
      height: settings.hdVideo ? { ideal: 720 } : { ideal: 360 },
      ...(settings.selectedCamId !== 'default'
        ? { deviceId: { exact: settings.selectedCamId } }
        : {}),
    };

    navigator.mediaDevices
      .getUserMedia({ video: videoConstraints, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        acquired = stream;
        setVideoStream((prev) => {
          prev?.getTracks().forEach((t) => t.stop());
          return stream;
        });
      })
      .catch(() => {
        if (!cancelled) {
          onCameraError('No se pudo encender la cámara (permiso denegado o cámara ocupada).');
        }
      });

    return () => {
      cancelled = true;
      acquired?.getTracks().forEach((t) => t.stop());
    };
  }, [active, settings.camEnabled, settings.hdVideo, settings.selectedCamId, onCameraError]);

  // 3. Combine active audio + video tracks into a unified MediaStream for WebRTC P2P
  useEffect(() => {
    const tracks: MediaStreamTrack[] = [];
    if (audioStream) tracks.push(...audioStream.getAudioTracks());
    if (videoStream) tracks.push(...videoStream.getVideoTracks());
    if (tracks.length === 0) {
      setCombinedStream(null);
      return;
    }
    setCombinedStream(new MediaStream(tracks));
  }, [audioStream, videoStream]);

  // 4. Real-time Web Audio API voice activity meter (0..100)
  useEffect(() => {
    if (!audioStream || !settings.micEnabled) {
      setMicLevel(0);
      return;
    }

    let rafId = 0;
    let audioCtx: AudioContext | null = null;

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(audioStream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.7;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let lastUpdatedAt = 0;
      let lastLevel = -1;
      const tick = (now: number) => {
        if (now - lastUpdatedAt >= 120) {
          analyser.getByteTimeDomainData(dataArray);
          let sumSquares = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const normalized = (dataArray[i] - 128) / 128;
            sumSquares += normalized * normalized;
          }
          const rms = Math.sqrt(sumSquares / dataArray.length);
          const scaled = Math.min(100, Math.round(rms * 380));
          if (Math.abs(scaled - lastLevel) >= 2 || (scaled === 0 && lastLevel !== 0)) {
            lastLevel = scaled;
            setMicLevel(scaled);
          }
          lastUpdatedAt = now;
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } catch {
      setMicLevel(0);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => {});
      }
    };
  }, [audioStream, settings.micEnabled]);

  // 5. Optional self-hear loopback test so user can verify mic + speakers directly
  useEffect(() => {
    if (!loopbackTest || !audioStream || !settings.soundEnabled) {
      if (loopbackAudioRef.current) {
        loopbackAudioRef.current.pause();
        loopbackAudioRef.current.srcObject = null;
        loopbackAudioRef.current = null;
      }
      return;
    }

    const audioEl = new Audio();
    audioEl.autoplay = true;
    audioEl.srcObject = audioStream;
    audioEl.volume = Math.min(1, Math.max(0, settings.outputVolume / 100));
    loopbackAudioRef.current = audioEl;
    void audioEl.play().catch(() => {});

    return () => {
      audioEl.pause();
      audioEl.srcObject = null;
      if (loopbackAudioRef.current === audioEl) {
        loopbackAudioRef.current = null;
      }
    };
  }, [loopbackTest, audioStream, settings.soundEnabled, settings.outputVolume]);

  return {
    localMediaStream: combinedStream,
    localVideoStream: videoStream,
    micStatus,
    micError,
    micLevel,
    isSpeaking: settings.micEnabled && micLevel > 10,
    requestMicrophoneAgain,
  };
}
