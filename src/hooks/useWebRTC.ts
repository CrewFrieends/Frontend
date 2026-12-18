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
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  remoteStream: MediaStream;
}

interface UseWebRTCOptions {
  socket: Socket | null;
  roomId: string | null;
  inCall: boolean;
  localStream: MediaStream | null;
  iceServers: RTCIceServer[];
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

/**
 * Sanitizes and validates RTCIceServer entries received from the signaling server.
 * Prevents malformed STUN/TURN environment variables from throwing a synchronous
 * SyntaxError inside `new RTCPeerConnection(...)` when a 2nd participant joins.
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
        if (!validUrls.includes(candidate)) {
          validUrls.push(candidate);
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

/**
 * W3C Perfect Negotiation WebRTC P2P manager over Socket.IO (`webrtc:signal`).
 * Hardened so malformed ICE servers or browser WebRTC exceptions never crash the UI.
 */
export function useWebRTC({
  socket,
  roomId,
  inCall,
  localStream,
  iceServers,
  remoteParticipants,
}: UseWebRTCOptions) {
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const failedPeersRef = useRef<Set<string>>(new Set());
  const localStreamRef = useRef<MediaStream | null>(localStream);
  const iceServersRef = useRef<RTCIceServer[]>(sanitizeIceServers(iceServers));
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [peerStates, setPeerStates] = useState<Record<string, PeerAudioState>>({});

  const updatePeerState = useCallback((peerId: string, nextState: PeerAudioState) => {
    setPeerStates((prev) => (prev[peerId] === nextState ? prev : { ...prev, [peerId]: nextState }));
  }, []);

  // Keep latest sanitized ICE config in a ref so updating ICE servers never tears down signaling listeners
  useEffect(() => {
    iceServersRef.current = sanitizeIceServers(iceServers);
  }, [iceServers]);

  const attachLocalTracksToPeer = useCallback(
    (entry: PeerEntry, stream: MediaStream | null) => {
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
      attachLocalTracksToPeer(entry, localStream);
    }
  }, [localStream, attachLocalTracksToPeer]);

  const closePeer = useCallback((peerSocketId: string) => {
    const entry = peersRef.current.get(peerSocketId);
    if (entry) {
      try {
        entry.pc.onicecandidate = null;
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
  }, []);

  const getOrCreatePeer = useCallback(
    (targetSocketId: string): PeerEntry | null => {
      if (!socket?.id || !roomId || !targetSocketId) return null;
      const existing = peersRef.current.get(targetSocketId);
      if (existing) return existing;
      if (failedPeersRef.current.has(targetSocketId)) return null;

      if (typeof RTCPeerConnection === 'undefined') {
        failedPeersRef.current.add(targetSocketId);
        updatePeerState(targetSocketId, 'failed');
        return null;
      }

      const resolvedIceServers = iceServersRef.current;
      let pc: RTCPeerConnection;
      try {
        pc = new RTCPeerConnection({ iceServers: resolvedIceServers });
      } catch (primaryErr) {
        console.warn('[CREW WebRTC] Error con ICE servers configurados; usando STUN fallback:', primaryErr);
        try {
          pc = new RTCPeerConnection({ iceServers: DEFAULT_STUN_ICE_SERVERS });
        } catch (fallbackErr) {
          console.error('[CREW WebRTC] No se pudo inicializar RTCPeerConnection:', fallbackErr);
          failedPeersRef.current.add(targetSocketId);
          updatePeerState(targetSocketId, 'failed');
          return null;
        }
      }

      const polite = socket.id < targetSocketId;
      const entry: PeerEntry = {
        pc,
        polite,
        makingOffer: false,
        ignoreOffer: false,
        pendingCandidates: [],
        remoteStream: new MediaStream(),
      };

      updatePeerState(targetSocketId, 'connecting');

      pc.onnegotiationneeded = async () => {
        try {
          if (pc.signalingState === 'closed') return;
          entry.makingOffer = true;
          await pc.setLocalDescription();
          if (pc.localDescription && socket.connected) {
            socket.emit('webrtc:signal', {
              roomId,
              targetSocketId,
              signal: { type: 'description', description: pc.localDescription.toJSON() },
            });
          }
        } catch {
          // Ignore transient signaling errors during teardown
        } finally {
          entry.makingOffer = false;
        }
      };

      pc.onicecandidate = (event) => {
        try {
          if (event.candidate && socket.connected) {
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

      const syncConnectionState = () => {
        const state = pc.connectionState;
        const iceState = pc.iceConnectionState;
        if (state === 'connected' || iceState === 'connected' || iceState === 'completed') {
          updatePeerState(targetSocketId, 'connected');
        } else if (state === 'failed' || iceState === 'failed') {
          updatePeerState(targetSocketId, 'failed');
        } else if (state === 'closed') {
          closePeer(targetSocketId);
        } else {
          updatePeerState(targetSocketId, 'connecting');
        }
      };

      pc.onconnectionstatechange = syncConnectionState;
      pc.oniceconnectionstatechange = syncConnectionState;

      peersRef.current.set(targetSocketId, entry);

      // Attach any already-acquired local mic/camera tracks (triggers onnegotiationneeded)
      try {
        if (localStreamRef.current && localStreamRef.current.getTracks().length > 0) {
          attachLocalTracksToPeer(entry, localStreamRef.current);
        } else if (typeof pc.addTransceiver === 'function') {
          // Ensure receive-only transceivers exist so even a muted listener hears remote peers
          pc.addTransceiver('audio', { direction: 'recvonly' });
          pc.addTransceiver('video', { direction: 'recvonly' });
        }
      } catch {
        // Non-fatal: remote peer can still negotiate media
      }

      return entry;
    },
    [socket, roomId, attachLocalTracksToPeer, closePeer, updatePeerState]
  );

  // Listen for incoming WebRTC SDP descriptions & ICE candidates
  useEffect(() => {
    if (!inCall || !roomId || !socket) {
      for (const peerId of Array.from(peersRef.current.keys())) {
        closePeer(peerId);
      }
      failedPeersRef.current.clear();
      return;
    }

    const handleSignal = async (payload: WebRtcSignalMessage) => {
      if (!payload || payload.roomId !== roomId || !payload.signal) return;
      const entry = getOrCreatePeer(payload.fromSocketId);
      if (!entry) return;
      const { pc } = entry;

      try {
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

          const offerCollision =
            description.type === 'offer' &&
            (entry.makingOffer || pc.signalingState !== 'stable');

          entry.ignoreOffer = !entry.polite && offerCollision;
          if (entry.ignoreOffer) return;

          await pc.setRemoteDescription(new RTCSessionDescription(description));

          // Flush any ICE candidates that arrived before remoteDescription was ready
          if (entry.pendingCandidates.length > 0) {
            const queued = entry.pendingCandidates.splice(0);
            for (const cand of queued) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch {
                // Ignore stale ICE candidate
              }
            }
          }

          if (description.type === 'offer') {
            await pc.setLocalDescription();
            if (pc.localDescription && socket.connected) {
              socket.emit('webrtc:signal', {
                roomId,
                targetSocketId: payload.fromSocketId,
                signal: { type: 'description', description: pc.localDescription.toJSON() },
              });
            }
          }
        } else if (payload.signal.type === 'candidate' && payload.signal.candidate) {
          if (!pc.remoteDescription) {
            entry.pendingCandidates.push(payload.signal.candidate);
          } else {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(payload.signal.candidate));
            } catch {
              if (!entry.ignoreOffer) {
                // Ignore late candidate race
              }
            }
          }
        }
      } catch {
        // Resilient against concurrent renegotiation races
      }
    };

    socket.on('webrtc:signal', handleSignal);
    return () => {
      socket.off('webrtc:signal', handleSignal);
    };
  }, [socket, roomId, inCall, getOrCreatePeer, closePeer]);

  // Create peer connections for everyone in the room & clean up peers who left
  useEffect(() => {
    if (!inCall || !roomId || !socket?.id) return;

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
  }, [remoteParticipants, inCall, roomId, socket, getOrCreatePeer, closePeer]);

  useEffect(() => {
    return () => {
      for (const peerId of Array.from(peersRef.current.keys())) {
        closePeer(peerId);
      }
    };
  }, [closePeer]);

  return { remoteStreams, peerStates };
}
