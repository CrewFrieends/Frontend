import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type { LiveParticipant } from '../types/auth';

interface WebRtcSignalMessage {
  roomId: string;
  fromSocketId: string;
  fromUid: string;
  fromUsername: string;
  signal:
    | { type: 'description'; description: RTCSessionDescriptionInit }
    | { type: 'candidate'; candidate: RTCIceCandidateInit }
    | { type: 'offer'; sdp: RTCSessionDescriptionInit }
    | { type: 'answer'; sdp: RTCSessionDescriptionInit };
}

interface PeerEntry {
  targetSocketId: string;
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  initialOfferReceived: boolean;
  iceRestartCount: number;
  pendingCandidates: RTCIceCandidateInit[];
  remoteStream: MediaStream;
  gatheredTypes: Set<string>;
  lastIceError: string | null;
  queue: Promise<void>;
  fallbackOfferTimer: number | null;
  disconnectRestartTimer: number | null;
}

interface UseWebRTCOptions {
  socket: Socket | null;
  roomId: string | null;
  inCall: boolean;
  localStream: MediaStream | null;
  iceServers: RTCIceServer[];
  iceServersReady?: boolean;
  remoteParticipants: LiveParticipant[];
}

export type PeerAudioState = 'connecting' | 'connected' | 'failed';

export const DEFAULT_STUN_ICE_SERVERS: RTCIceServer[] = [
  {
    urls: [
      'stun:free.expressturn.com:3478',
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
    ],
  },
];

const VALID_ICE_URL_REGEX =
  /^(stuns?|turns?):[a-z0-9.-]+(?::\d{1,5})?(?:\?transport=(?:udp|tcp))?$/i;
const BARE_HOST_PORT_REGEX =
  /^[a-z0-9.-]+\.[a-z]{2,}(?::\d{1,5})?(?:\?transport=(?:udp|tcp))?$/i;

const MAX_AUTO_ICE_RESTARTS = 2;

/**
 * Sanitizes, validates, and expands RTCIceServer entries received from the signaling server.
 * - Auto-prepends `stun:` / `turn:` for bare `host:port` values
 * - Auto-adds `?transport=tcp` alongside UDP for TURN URLs so university/mobile firewalls work
 * - Drops malformed URLs so `new RTCPeerConnection(...)` never throws synchronously
 */
export function sanitizeIceServers(rawServers: RTCIceServer[] | undefined | null): RTCIceServer[] {
  if (!Array.isArray(rawServers) || rawServers.length === 0) {
    return DEFAULT_STUN_ICE_SERVERS;
  }

  const sanitized: RTCIceServer[] = [];

  for (const server of rawServers) {
    if (!server || typeof server !== 'object') continue;
    const rawList = Array.isArray(server.urls)
      ? server.urls
      : typeof server.urls === 'string'
        ? [server.urls]
        : [];

    const hasCredentials =
      typeof server.username === 'string' &&
      server.username.trim().length > 0 &&
      typeof server.credential === 'string' &&
      server.credential.trim().length > 0;

    const validUrls: string[] = [];
    for (const rawEntry of rawList) {
      if (typeof rawEntry !== 'string') continue;
      const tokens = rawEntry
        .split(/[\s,;]+/)
        .map((t) => t.trim().replace(/^['"]+|['"]+$/g, ''))
        .filter(Boolean);

      for (const token of tokens) {
        let candidate = token;
        if (BARE_HOST_PORT_REGEX.test(candidate)) {
          candidate = `${hasCredentials ? 'turn' : 'stun'}:${candidate}`;
        }
        if (!VALID_ICE_URL_REGEX.test(candidate)) continue;
        // Drop TURN URLs that lack credentials so Chromium doesn't reject them
        if (/^turns?:/i.test(candidate) && !hasCredentials) continue;

        if (/^turn:/i.test(candidate) && !/\?transport=/i.test(candidate)) {
          const udp = `${candidate}?transport=udp`;
          const tcp = `${candidate}?transport=tcp`;
          if (!validUrls.includes(udp)) validUrls.push(udp);
          if (!validUrls.includes(tcp)) validUrls.push(tcp);
        } else {
          if (!validUrls.includes(candidate)) validUrls.push(candidate);
          if (/^turn:.*\?transport=udp$/i.test(candidate)) {
            const tcpSibling = candidate.replace(/\?transport=udp$/i, '?transport=tcp');
            if (!validUrls.includes(tcpSibling)) validUrls.push(tcpSibling);
          }
        }
      }
    }

    if (validUrls.length > 0) {
      const cleaned: RTCIceServer = {
        urls: validUrls.length === 1 ? validUrls[0] : validUrls,
      };
      if (hasCredentials) {
        cleaned.username = server.username!.trim();
        cleaned.credential = server.credential!.trim();
      }
      sanitized.push(cleaned);
    }
  }

  return sanitized.length > 0 ? sanitized : DEFAULT_STUN_ICE_SERVERS;
}

function extractCandidateType(candidateStr: string | undefined): string | null {
  if (!candidateStr) return null;
  const match = /\btyp\s+(host|srflx|prflx|relay)\b/i.exec(candidateStr);
  return match ? match[1].toLowerCase() : null;
}

function buildDiagnosticHint(entry: PeerEntry): string {
  if (entry.lastIceError) {
    return entry.lastIceError;
  }
  const hasRelay = entry.gatheredTypes.has('relay');
  const hasSrflx = entry.gatheredTypes.has('srflx');
  if (!hasRelay) {
    return 'Sin candidato TURN relay (revisa TURN_SERVER_URL/credenciales en Render o prueba en la misma red).';
  }
  if (!hasSrflx) {
    return 'Firewall o red restrictiva bloqueando el tráfico WebRTC.';
  }
  return 'No se pudo completar el túnel P2P. Pulsa para reintentar.';
}

/**
 * Zero-glare serialized WebRTC P2P manager over Socket.IO (`webrtc:signal`).
 * Features:
 *  - Waits for `iceServersReady` (TURN credentials from `room:join` ack) before building PCs
 *  - Deterministic initial initiator (impolite offers, polite answers) to eliminate 100% of join glare
 *  - Per-peer async promise queue so SDP descriptions never race concurrently
 *  - Explicit polite rollback + stale candidate filtering for mid-call renegotiations
 *  - Automatic ICE restart (up to 2 attempts) + manual `reconnectPeer` + clear diagnostics
 */
export function useWebRTC({
  socket,
  roomId,
  inCall,
  localStream,
  iceServers,
  iceServersReady = true,
  remoteParticipants,
}: UseWebRTCOptions) {
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const failedPeersRef = useRef<Set<string>>(new Set());
  const earlySignalsRef = useRef<WebRtcSignalMessage[]>([]);
  const localStreamRef = useRef<MediaStream | null>(localStream);
  const iceServersRef = useRef<RTCIceServer[]>(sanitizeIceServers(iceServers));
  const iceServersReadyRef = useRef<boolean>(iceServersReady);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [peerStates, setPeerStates] = useState<Record<string, PeerAudioState>>({});
  const [peerDiagnostics, setPeerDiagnostics] = useState<Record<string, string>>({});

  // Synchronously update ICE refs during render so Socket.IO handlers ALWAYS read latest TURN config
  iceServersRef.current = sanitizeIceServers(iceServers);
  iceServersReadyRef.current = iceServersReady;

  const updatePeerState = useCallback((peerId: string, nextState: PeerAudioState) => {
    setPeerStates((prev) => (prev[peerId] === nextState ? prev : { ...prev, [peerId]: nextState }));
  }, []);

  const updatePeerDiagnostic = useCallback((peerId: string, hint: string | null) => {
    setPeerDiagnostics((prev) => {
      if (!hint) {
        if (!prev[peerId]) return prev;
        const next = { ...prev };
        delete next[peerId];
        return next;
      }
      if (prev[peerId] === hint) return prev;
      return { ...prev, [peerId]: hint };
    });
  }, []);

  const enqueuePeerTask = useCallback((entry: PeerEntry, task: () => Promise<void>) => {
    entry.queue = entry.queue
      .then(async () => {
        if (entry.pc.signalingState === 'closed' || entry.pc.connectionState === 'closed') return;
        await task();
      })
      .catch((err) => {
        console.warn('[CREW WebRTC] Error en tarea de señalización:', err);
      });
  }, []);

  const attachLocalTracksToPeer = useCallback(
    (entry: PeerEntry, stream: MediaStream | null, ensureBothTransceivers = false) => {
      try {
        const { pc } = entry;
        if (pc.signalingState === 'closed' || pc.connectionState === 'closed') return;
        const transceivers = pc.getTransceivers();
        const tracks = stream ? stream.getTracks() : [];

        for (const kind of ['audio', 'video'] as const) {
          const nextTrack = tracks.find((t) => t.kind === kind) || null;
          const matchingTransceiver = transceivers.find(
            (t) => t.sender.track?.kind === kind || t.receiver.track?.kind === kind
          );

          if (matchingTransceiver) {
            if (nextTrack && matchingTransceiver.direction === 'recvonly') {
              matchingTransceiver.direction = 'sendrecv';
            }
            if (matchingTransceiver.sender.track !== nextTrack) {
              void matchingTransceiver.sender.replaceTrack(nextTrack).catch(() => {});
            }
          } else if (nextTrack && stream) {
            try {
              pc.addTrack(nextTrack, stream);
            } catch {
              // Ignore duplicate addTrack
            }
          } else if (ensureBothTransceivers && typeof pc.addTransceiver === 'function') {
            try {
              pc.addTransceiver(kind, { direction: 'recvonly' });
            } catch {
              // Ignore transceiver creation quirk
            }
          }
        }
      } catch {
        // Never allow track sync failures to crash the room UI
      }
    },
    []
  );

  // Sync newly acquired / toggled mic & camera tracks to ALL active peer connections
  useEffect(() => {
    localStreamRef.current = localStream;
    for (const entry of peersRef.current.values()) {
      // Only attach immediately if this peer is initiator or already received initial offer
      if (!entry.polite || entry.initialOfferReceived) {
        attachLocalTracksToPeer(entry, localStream, false);
      }
    }
  }, [localStream, attachLocalTracksToPeer]);

  const clearEntryTimers = (entry: PeerEntry) => {
    if (entry.fallbackOfferTimer !== null) {
      window.clearTimeout(entry.fallbackOfferTimer);
      entry.fallbackOfferTimer = null;
    }
    if (entry.disconnectRestartTimer !== null) {
      window.clearTimeout(entry.disconnectRestartTimer);
      entry.disconnectRestartTimer = null;
    }
  };

  const closePeer = useCallback((peerSocketId: string) => {
    const entry = peersRef.current.get(peerSocketId);
    if (entry) {
      clearEntryTimers(entry);
      try {
        entry.pc.onicecandidate = null;
        entry.pc.onicecandidateerror = null;
        entry.pc.ontrack = null;
        entry.pc.onnegotiationneeded = null;
        entry.pc.onconnectionstatechange = null;
        entry.pc.oniceconnectionstatechange = null;
        entry.pc.close();
      } catch {
        // Ignore teardown errors
      }
      peersRef.current.delete(peerSocketId);
    }
    failedPeersRef.current.delete(peerSocketId);
    setRemoteStreams((prev) => {
      if (!prev[peerSocketId]) return prev;
      const next = { ...prev };
      delete next[peerSocketId];
      return next;
    });
    setPeerStates((prev) => {
      if (!prev[peerSocketId]) return prev;
      const next = { ...prev };
      delete next[peerSocketId];
      return next;
    });
    setPeerDiagnostics((prev) => {
      if (!prev[peerSocketId]) return prev;
      const next = { ...prev };
      delete next[peerSocketId];
      return next;
    });
  }, []);

  const sendOfferForPeer = useCallback(
    (entry: PeerEntry, options?: RTCOfferOptions) => {
      if (!socket || !roomId) return;
      enqueuePeerTask(entry, async () => {
        const { pc, targetSocketId } = entry;
        if (pc.signalingState !== 'stable' && !options?.iceRestart) return;
        try {
          entry.makingOffer = true;
          const offer = await pc.createOffer(options);
          if (pc.signalingState === 'closed') return;
          await pc.setLocalDescription(offer);
          if (pc.localDescription && socket.connected) {
            socket.emit(
              'webrtc:signal',
              {
                roomId,
                targetSocketId,
                signal: { type: 'description', description: pc.localDescription.toJSON() },
              },
              (ack?: { ok?: boolean; error?: string }) => {
                if (ack && ack.ok === false) {
                  console.warn('[CREW WebRTC] Oferta rechazada por realtime:', ack.error);
                }
              }
            );
          }
        } finally {
          entry.makingOffer = false;
        }
      });
    },
    [socket, roomId, enqueuePeerTask]
  );

  const getOrCreatePeer = useCallback(
    (targetSocketId: string): PeerEntry | null => {
      if (!socket?.id || !roomId || !targetSocketId) return null;
      const existing = peersRef.current.get(targetSocketId);
      if (existing) return existing;
      if (failedPeersRef.current.has(targetSocketId)) return null;

      if (typeof RTCPeerConnection === 'undefined') {
        failedPeersRef.current.add(targetSocketId);
        updatePeerState(targetSocketId, 'failed');
        updatePeerDiagnostic(targetSocketId, 'Este navegador no soporta WebRTC.');
        return null;
      }

      const resolvedIceServers = iceServersRef.current;
      let pc: RTCPeerConnection;
      try {
        pc = new RTCPeerConnection({
          iceServers: resolvedIceServers,
          iceCandidatePoolSize: 2,
        });
      } catch (primaryErr) {
        console.warn('[CREW WebRTC] Error con ICE servers configurados; usando STUN fallback:', primaryErr);
        try {
          pc = new RTCPeerConnection({ iceServers: DEFAULT_STUN_ICE_SERVERS });
        } catch (fallbackErr) {
          console.error('[CREW WebRTC] No se pudo inicializar RTCPeerConnection:', fallbackErr);
          failedPeersRef.current.add(targetSocketId);
          updatePeerState(targetSocketId, 'failed');
          updatePeerDiagnostic(targetSocketId, 'No se pudo inicializar el motor WebRTC.');
          return null;
        }
      }

      const polite = socket.id < targetSocketId;
      const entry: PeerEntry = {
        targetSocketId,
        pc,
        polite,
        makingOffer: false,
        ignoreOffer: false,
        initialOfferReceived: !polite,
        iceRestartCount: 0,
        pendingCandidates: [],
        remoteStream: new MediaStream(),
        gatheredTypes: new Set(),
        lastIceError: null,
        queue: Promise.resolve(),
        fallbackOfferTimer: null,
        disconnectRestartTimer: null,
      };

      updatePeerState(targetSocketId, 'connecting');
      updatePeerDiagnostic(targetSocketId, null);

      pc.onnegotiationneeded = () => {
        // Polite peer waits for initiator's first offer to guarantee 0 glare on room join
        if (entry.polite && !entry.initialOfferReceived) return;
        sendOfferForPeer(entry);
      };

      pc.onicecandidate = (event) => {
        try {
          if (event.candidate && socket.connected) {
            const cType = extractCandidateType(event.candidate.candidate);
            if (cType) entry.gatheredTypes.add(cType);
            socket.emit('webrtc:signal', {
              roomId,
              targetSocketId,
              signal: { type: 'candidate', candidate: event.candidate.toJSON() },
            });
          }
        } catch {
          // Ignore candidate serialization edge cases
        }
      };

      pc.onicecandidateerror = (event) => {
        const iceErr = event as RTCPeerConnectionIceErrorEvent;
        if (iceErr?.errorCode === 401 || iceErr?.errorCode === 403) {
          entry.lastIceError = `TURN rechazó las credenciales (${iceErr.errorCode}). Verifica TURN_USERNAME y TURN_CREDENTIAL en Render.`;
        }
        console.warn(
          '[CREW WebRTC] ICE candidate error:',
          iceErr?.errorCode,
          iceErr?.errorText,
          iceErr?.url
        );
      };

      pc.ontrack = (event) => {
        try {
          const incomingTracks =
            event.streams && event.streams[0]
              ? event.streams[0].getTracks()
              : event.track
                ? [event.track]
                : [];

          for (const track of incomingTracks) {
            const alreadyHas = entry.remoteStream
              .getTracks()
              .some((existingTrack) => existingTrack.id === track.id);
            if (!alreadyHas) {
              entry.remoteStream
                .getTracks()
                .filter((t) => t.kind === track.kind && t.readyState === 'ended')
                .forEach((t) => entry.remoteStream.removeTrack(t));
              entry.remoteStream.addTrack(track);
            }
          }

          const updatedStream = new MediaStream(entry.remoteStream.getTracks());
          setRemoteStreams((prev) => ({ ...prev, [targetSocketId]: updatedStream }));
        } catch {
          // Keep call alive even if track merge hits a browser quirk
        }
      };

      const attemptIceRestart = () => {
        if (entry.pc.signalingState === 'closed') return;
        if (entry.iceRestartCount >= MAX_AUTO_ICE_RESTARTS) {
          updatePeerState(targetSocketId, 'failed');
          updatePeerDiagnostic(targetSocketId, buildDiagnosticHint(entry));
          return;
        }
        entry.iceRestartCount += 1;
        updatePeerState(targetSocketId, 'connecting');
        console.info(
          `[CREW WebRTC] Reintento automático ICE #${entry.iceRestartCount} con ${targetSocketId} (candidatos: ${Array.from(entry.gatheredTypes).join(', ') || 'ninguno'})`
        );
        // Initiator restarts immediately; polite peer waits 1200ms so initiator goes first
        const delayMs = entry.polite ? 1200 : 200;
        window.setTimeout(() => {
          if (
            peersRef.current.get(targetSocketId) === entry &&
            entry.pc.iceConnectionState !== 'connected' &&
            entry.pc.iceConnectionState !== 'completed'
          ) {
            sendOfferForPeer(entry, { iceRestart: true });
          }
        }, delayMs);
      };

      const syncConnectionState = () => {
        const state = pc.connectionState;
        const iceState = pc.iceConnectionState;

        if (state === 'connected' || iceState === 'connected' || iceState === 'completed') {
          if (entry.disconnectRestartTimer !== null) {
            window.clearTimeout(entry.disconnectRestartTimer);
            entry.disconnectRestartTimer = null;
          }
          entry.iceRestartCount = 0;
          updatePeerState(targetSocketId, 'connected');
          updatePeerDiagnostic(targetSocketId, null);
        } else if (state === 'failed' || iceState === 'failed') {
          if (entry.disconnectRestartTimer !== null) {
            window.clearTimeout(entry.disconnectRestartTimer);
            entry.disconnectRestartTimer = null;
          }
          attemptIceRestart();
        } else if (iceState === 'disconnected') {
          updatePeerState(targetSocketId, 'connecting');
          if (entry.disconnectRestartTimer === null) {
            entry.disconnectRestartTimer = window.setTimeout(() => {
              entry.disconnectRestartTimer = null;
              if (
                peersRef.current.get(targetSocketId) === entry &&
                (entry.pc.iceConnectionState === 'disconnected' ||
                  entry.pc.iceConnectionState === 'failed')
              ) {
                attemptIceRestart();
              }
            }, 4000);
          }
        } else if (state === 'closed') {
          closePeer(targetSocketId);
        } else {
          updatePeerState(targetSocketId, 'connecting');
        }
      };

      pc.onconnectionstatechange = syncConnectionState;
      pc.oniceconnectionstatechange = syncConnectionState;

      peersRef.current.set(targetSocketId, entry);

      // Initiator attaches local tracks + ensures both audio & video transceivers -> sends 1 clean Offer
      if (!polite) {
        attachLocalTracksToPeer(entry, localStreamRef.current, true);
        // Kickstart offer explicitly in case browser doesn't fire onnegotiationneeded synchronously
        window.setTimeout(() => {
          if (
            peersRef.current.get(targetSocketId) === entry &&
            entry.pc.signalingState === 'stable' &&
            !entry.pc.localDescription &&
            !entry.makingOffer
          ) {
            sendOfferForPeer(entry);
          }
        }, 80);
      } else {
        // Polite peer waits cleanly for initiator's Offer; 2.5s safety fallback prevents deadlock
        entry.fallbackOfferTimer = window.setTimeout(() => {
          entry.fallbackOfferTimer = null;
          if (
            peersRef.current.get(targetSocketId) === entry &&
            !entry.initialOfferReceived &&
            entry.pc.signalingState === 'stable' &&
            !entry.pc.remoteDescription
          ) {
            entry.initialOfferReceived = true;
            attachLocalTracksToPeer(entry, localStreamRef.current, true);
            sendOfferForPeer(entry);
          }
        }, 2500);
      }

      return entry;
    },
    [
      socket,
      roomId,
      attachLocalTracksToPeer,
      closePeer,
      sendOfferForPeer,
      updatePeerState,
      updatePeerDiagnostic,
    ]
  );

  const processIncomingSignal = useCallback(
    (payload: WebRtcSignalMessage) => {
      if (!payload || payload.roomId !== roomId || !payload.signal || !socket) return;
      const entry = getOrCreatePeer(payload.fromSocketId);
      if (!entry) return;

      enqueuePeerTask(entry, async () => {
        const { pc } = entry;
        if (
          payload.signal.type === 'description' ||
          payload.signal.type === 'offer' ||
          payload.signal.type === 'answer'
        ) {
          const description =
            payload.signal.type === 'description'
              ? payload.signal.description
              : payload.signal.sdp;
          if (!description) return;

          const isOffer = description.type === 'offer';
          const offerCollision =
            isOffer && (entry.makingOffer || pc.signalingState !== 'stable');

          entry.ignoreOffer = !entry.polite && offerCollision;
          if (entry.ignoreOffer) {
            return;
          }

          if (isOffer) {
            entry.initialOfferReceived = true;
            if (entry.fallbackOfferTimer !== null) {
              window.clearTimeout(entry.fallbackOfferTimer);
              entry.fallbackOfferTimer = null;
            }
          }

          // Explicit rollback on polite glare collision before applying remote offer
          if (offerCollision && entry.polite && pc.signalingState !== 'stable') {
            entry.pendingCandidates = [];
            try {
              await pc.setLocalDescription({ type: 'rollback' });
            } catch {
              // Modern Chromium also supports implicit rollback in setRemoteDescription
            }
          }

          // Clear ignoreOffer flag as soon as a valid non-colliding description is accepted
          entry.ignoreOffer = false;

          await pc.setRemoteDescription(description);

          // Flush queued ICE candidates that arrived before remoteDescription was ready
          if (entry.pendingCandidates.length > 0) {
            const queued = entry.pendingCandidates.splice(0);
            for (const cand of queued) {
              try {
                await pc.addIceCandidate(cand);
              } catch {
                // Ignore stale ICE candidate
              }
            }
          }

          if (isOffer) {
            // Attach our local mic/cam BEFORE creating Answer so 1 RTT sends both directions!
            attachLocalTracksToPeer(entry, localStreamRef.current, false);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            if (pc.localDescription && socket.connected) {
              socket.emit('webrtc:signal', {
                roomId,
                targetSocketId: payload.fromSocketId,
                signal: { type: 'description', description: pc.localDescription.toJSON() },
              });
            }
          }
        } else if (payload.signal.type === 'candidate' && payload.signal.candidate) {
          // Drop ICE candidates belonging to an offer we ignored during glare!
          if (entry.ignoreOffer) return;

          if (!pc.remoteDescription) {
            entry.pendingCandidates.push(payload.signal.candidate);
          } else {
            try {
              await pc.addIceCandidate(payload.signal.candidate);
            } catch {
              // Ignore late/stale candidate
            }
          }
        }
      });
    },
    [roomId, socket, getOrCreatePeer, enqueuePeerTask, attachLocalTracksToPeer]
  );

  // Listen for incoming WebRTC SDP descriptions & ICE candidates
  useEffect(() => {
    if (!inCall || !roomId || !socket) {
      earlySignalsRef.current = [];
      for (const peerId of Array.from(peersRef.current.keys())) {
        closePeer(peerId);
      }
      failedPeersRef.current.clear();
      return;
    }

    const handleSignal = (payload: WebRtcSignalMessage) => {
      if (!payload || payload.roomId !== roomId || !payload.signal) return;
      // Buffer any signal arriving before `room:join` ack delivered TURN iceServers
      if (!iceServersReadyRef.current) {
        earlySignalsRef.current.push(payload);
        return;
      }
      processIncomingSignal(payload);
    };

    socket.on('webrtc:signal', handleSignal);
    return () => {
      socket.off('webrtc:signal', handleSignal);
    };
  }, [socket, roomId, inCall, closePeer, processIncomingSignal]);

  // Replay buffered early signals as soon as TURN iceServers arrive from `room:join` ack
  useEffect(() => {
    if (!inCall || !roomId || !socket || !iceServersReady) return;
    if (earlySignalsRef.current.length === 0) return;
    const queued = earlySignalsRef.current.splice(0);
    for (const signal of queued) {
      processIncomingSignal(signal);
    }
  }, [inCall, roomId, socket, iceServersReady, processIncomingSignal]);

  // Create peer connections for everyone in the room & clean up peers who left
  useEffect(() => {
    if (!inCall || !roomId || !socket?.id || !iceServersReady) return;

    const activeIds = new Set(remoteParticipants.map((p) => p.socketId).filter(Boolean));
    for (const peerId of Array.from(peersRef.current.keys())) {
      if (!activeIds.has(peerId)) {
        closePeer(peerId);
      }
    }
    for (const failedId of Array.from(failedPeersRef.current)) {
      if (!activeIds.has(failedId)) {
        failedPeersRef.current.delete(failedId);
      }
    }

    for (const peer of remoteParticipants) {
      if (
        peer.socketId &&
        !peersRef.current.has(peer.socketId) &&
        !failedPeersRef.current.has(peer.socketId)
      ) {
        getOrCreatePeer(peer.socketId);
      }
    }
  }, [remoteParticipants, inCall, roomId, socket, iceServersReady, getOrCreatePeer, closePeer]);

  // Manual retry button handler when a peer shows "Sin enlace P2P"
  const reconnectPeer = useCallback(
    (targetSocketId: string) => {
      if (!targetSocketId || !inCall || !roomId || !socket?.id) return;
      closePeer(targetSocketId);
      const entry = getOrCreatePeer(targetSocketId);
      if (entry) {
        entry.initialOfferReceived = true;
        attachLocalTracksToPeer(entry, localStreamRef.current, true);
        sendOfferForPeer(entry, { iceRestart: true });
      }
    },
    [inCall, roomId, socket, closePeer, getOrCreatePeer, attachLocalTracksToPeer, sendOfferForPeer]
  );

  useEffect(() => {
    return () => {
      earlySignalsRef.current = [];
      for (const peerId of Array.from(peersRef.current.keys())) {
        closePeer(peerId);
      }
    };
  }, [closePeer]);

  return { remoteStreams, peerStates, peerDiagnostics, reconnectPeer };
}
