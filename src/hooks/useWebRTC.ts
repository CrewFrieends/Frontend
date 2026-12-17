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

/**
 * W3C Perfect Negotiation WebRTC P2P manager over Socket.IO (`webrtc:signal`).
 * Fixes:
 *  - Automatic SDP renegotiation (`onnegotiationneeded`) when mic/camera tracks are added later
 *  - Early ICE candidate buffering until `remoteDescription` is applied
 *  - Persistent per-peer MediaStream merging audio & video tracks cleanly
 *  - Multiple STUN fallbacks alongside ExpressTURN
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
  const localStreamRef = useRef<MediaStream | null>(localStream);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [peerStates, setPeerStates] = useState<Record<string, PeerAudioState>>({});

  const attachLocalTracksToPeer = useCallback(
    (entry: PeerEntry, stream: MediaStream | null) => {
      const { pc } = entry;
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
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onnegotiationneeded = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.oniceconnectionstatechange = null;
      entry.pc.close();
      peersRef.current.delete(peerSocketId);
    }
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
      if (!socket?.id || !roomId) return null;
      const existing = peersRef.current.get(targetSocketId);
      if (existing) return existing;

      const resolvedIceServers: RTCIceServer[] =
        iceServers.length > 0
          ? iceServers
          : [
              {
                urls: [
                  'stun:free.expressturn.com:3478',
                  'stun:stun.l.google.com:19302',
                  'stun:stun1.l.google.com:19302',
                ],
              },
            ];

      const pc = new RTCPeerConnection({ iceServers: resolvedIceServers });
      const polite = socket.id < targetSocketId;
      const entry: PeerEntry = {
        pc,
        polite,
        makingOffer: false,
        ignoreOffer: false,
        pendingCandidates: [],
        remoteStream: new MediaStream(),
      };

      setPeerStates((prev) => ({ ...prev, [targetSocketId]: 'connecting' }));

      pc.onnegotiationneeded = async () => {
        try {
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
        if (event.candidate && socket.connected) {
          socket.emit('webrtc:signal', {
            roomId,
            targetSocketId,
            signal: { type: 'candidate', candidate: event.candidate.toJSON() },
          });
        }
      };

      pc.ontrack = (event) => {
        // Merge incoming track reliably whether or not event.streams is populated
        const incomingTracks =
          event.streams && event.streams[0]
            ? event.streams[0].getTracks()
            : [event.track];

        for (const track of incomingTracks) {
          const alreadyHas = entry.remoteStream
            .getTracks()
            .some((existingTrack) => existingTrack.id === track.id);
          if (!alreadyHas) {
            // Remove stale tracks of the same kind before adding fresh one
            entry.remoteStream
              .getTracks()
              .filter((t) => t.kind === track.kind && t.readyState === 'ended')
              .forEach((t) => entry.remoteStream.removeTrack(t));
            entry.remoteStream.addTrack(track);
          }
        }

        // Create a fresh wrapper MediaStream reference so React re-binds <audio>/<video>
        const updatedStream = new MediaStream(entry.remoteStream.getTracks());
        setRemoteStreams((prev) => ({ ...prev, [targetSocketId]: updatedStream }));
      };

      const syncConnectionState = () => {
        const state = pc.connectionState;
        const iceState = pc.iceConnectionState;
        if (state === 'connected' || iceState === 'connected' || iceState === 'completed') {
          setPeerStates((prev) => ({ ...prev, [targetSocketId]: 'connected' }));
        } else if (state === 'failed' || iceState === 'failed') {
          setPeerStates((prev) => ({ ...prev, [targetSocketId]: 'failed' }));
        } else if (state === 'closed') {
          closePeer(targetSocketId);
        } else {
          setPeerStates((prev) => ({ ...prev, [targetSocketId]: 'connecting' }));
        }
      };

      pc.onconnectionstatechange = syncConnectionState;
      pc.oniceconnectionstatechange = syncConnectionState;

      peersRef.current.set(targetSocketId, entry);

      // Attach any already-acquired local mic/camera tracks (triggers onnegotiationneeded)
      if (localStreamRef.current && localStreamRef.current.getTracks().length > 0) {
        attachLocalTracksToPeer(entry, localStreamRef.current);
      } else {
        // Ensure receive-only transceivers exist so even a muted listener hears remote peers!
        pc.addTransceiver('audio', { direction: 'recvonly' });
        pc.addTransceiver('video', { direction: 'recvonly' });
      }

      return entry;
    },
    [socket, roomId, iceServers, attachLocalTracksToPeer, closePeer]
  );

  // Listen for incoming WebRTC SDP descriptions & ICE candidates
  useEffect(() => {
    if (!inCall || !roomId || !socket) {
      for (const peerId of Array.from(peersRef.current.keys())) {
        closePeer(peerId);
      }
      return;
    }

    const handleSignal = async (payload: WebRtcSignalMessage) => {
      if (payload.roomId !== roomId) return;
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

    const activeIds = new Set(remoteParticipants.map((p) => p.socketId));
    for (const peerId of Array.from(peersRef.current.keys())) {
      if (!activeIds.has(peerId)) {
        closePeer(peerId);
      }
    }

    for (const peer of remoteParticipants) {
      if (!peersRef.current.has(peer.socketId)) {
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
