import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import ChannelSidebar from '../components/workspace/ChannelSidebar';
import ChatDrawer from '../components/workspace/ChatDrawer';
import CreateChannelModal from '../components/workspace/CreateChannelModal';
import DeviceSettingsModal from '../components/workspace/DeviceSettingsModal';
import MeetingEndingPrompt from '../components/workspace/MeetingEndingPrompt';
import RemoteAudioPlayer from '../components/workspace/RemoteAudioPlayer';
import RoomManageModal, { type ManageTab } from '../components/workspace/RoomManageModal';
import VideoCallStage from '../components/workspace/VideoCallStage';
import VoiceChannelBubbles from '../components/workspace/VoiceChannelBubbles';
import WorkspaceBottomBar from '../components/workspace/WorkspaceBottomBar';
import WorkspaceTopBar from '../components/workspace/WorkspaceTopBar';
import { useAuth } from '../context/AuthContext';
import { useLocalMedia } from '../hooks/useLocalMedia';
import { useWebRTC } from '../hooks/useWebRTC';
import {
  API_BASE_URL,
  createRoom,
  createSubchannel,
  endRoomMeeting,
  extendRoomMeeting,
  fetchRoomMessages,
  joinRoom,
  listRooms,
  listTrashRooms,
  pingFirestoreViaApi,
  REALTIME_BASE_URL,
  reopenRoomMeeting,
  restoreRoom,
  restoreSubchannel,
  softDeleteRoom,
  softDeleteSubchannel,
  updateRoom,
} from '../services/api';
import type {
  ChatMessage,
  CreateRoomPayload,
  DirectMessage,
  LiveParticipant,
  MediaSettingsState,
  ParticipantLocalPrefs,
  SettingsTab,
  StudyRoom,
  SystemPingResult,
  UpdateRoomPayload,
} from '../types/auth';

const DEFAULT_MEDIA_SETTINGS: MediaSettingsState = {
  micEnabled: true,
  camEnabled: false,
  soundEnabled: true,
  micVolume: 85,
  outputVolume: 90,
  noiseSuppression: true,
  echoCancellation: true,
  hdVideo: true,
  selectedMicId: 'default',
  selectedCamId: 'default',
  selectedSpeakerId: 'default',
};

type PendingConfirmation =
  | { type: 'logout' }
  | { type: 'leave-meeting'; room: StudyRoom }
  | { type: 'switch-room'; fromRoom: StudyRoom; toRoom: StudyRoom }
  | { type: 'open-create-modal'; room: StudyRoom }
  | { type: 'join-other-room'; room: StudyRoom; code: string }
  | { type: 'delete-room'; room: StudyRoom }
  | { type: 'delete-subchannel'; roomId: string; subchannelId: string }
  | { type: 'end-meeting'; room: StudyRoom }
  | null;

function normalizeLiveParticipant(raw: Partial<LiveParticipant>): LiveParticipant | null {
  if (!raw || !raw.socketId || !raw.uid) return null;
  const safeUsername = typeof raw.username === 'string' && raw.username.trim() ? raw.username.trim() : 'usuario';
  return {
    socketId: String(raw.socketId),
    uid: String(raw.uid),
    username: safeUsername,
    fullName:
      typeof raw.fullName === 'string' && raw.fullName.trim() ? raw.fullName.trim() : safeUsername,
    avatarUrl: typeof raw.avatarUrl === 'string' ? raw.avatarUrl : '',
    micEnabled: Boolean(raw.micEnabled),
    camEnabled: Boolean(raw.camEnabled),
  };
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

interface DashboardNavState {
  notice?: string;
  noticeType?: 'info' | 'error';
  openCreateModal?: boolean;
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { roomId: routeRoomId } = useParams<{ roomId?: string }>();
  const { profile, getIdToken, loginWithGoogle, logout } = useAuth();

  // Rooms, Trash (30-day soft deletes) & Subchannels
  const [rooms, setRooms] = useState<StudyRoom[]>([]);
  const [trashRooms, setTrashRooms] = useState<StudyRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [activeSubchannel, setActiveSubchannel] = useState('general');
  const [inCall, setInCall] = useState(Boolean(routeRoomId));
  const [pingStatus, setPingStatus] = useState<SystemPingResult | null>(null);

  // Realtime presence, messages, DMs & WebRTC ICE
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [activeSocket, setActiveSocket] = useState<Socket | null>(null);
  const [iceServers, setIceServers] = useState<RTCIceServer[]>([]);
  const [iceServersReady, setIceServersReady] = useState(false);
  const [remoteParticipants, setRemoteParticipants] = useState<LiveParticipant[]>([]);
  const [roomMessages, setRoomMessages] = useState<ChatMessage[]>([]);
  const [historyLimit, setHistoryLimit] = useState(50);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [directMessages, setDirectMessages] = useState<DirectMessage[]>([]);

  // Per-user personal controls (available to ANY user, no host needed!)
  const [pinnedUid, setPinnedUid] = useState<string | null>(null);
  const [localPrefs, setLocalPrefs] = useState<Record<string, ParticipantLocalPrefs>>({});

  // Media settings & optional loopback voice test
  const [mediaSettings, setMediaSettings] = useState<MediaSettingsState>(DEFAULT_MEDIA_SETTINGS);
  const [loopbackTest, setLoopbackTest] = useState(false);

  // Schedule countdown & 5-minute ending prompt
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [endingPromptDismissedForEnd, setEndingPromptDismissedForEnd] = useState<string | null>(null);
  const [extendingMeeting, setExtendingMeeting] = useState(false);

  // UI overlays, modals & centered ConfirmDialog
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatTab, setChatTab] = useState<'room' | 'dm'>('room');
  const [dmTarget, setDmTarget] = useState<LiveParticipant | null>(null);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('mic');
  const [manageOpen, setManageOpen] = useState(false);
  const [manageTab, setManageTab] = useState<ManageTab>('whitelist');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [toast, setToast] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [srAnnouncement, setSrAnnouncement] = useState('');
  const [srUrgentAnnouncement, setSrUrgentAnnouncement] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const chatOpenRef = useRef(chatOpen);
  const activeSubchannelRef = useRef(activeSubchannel);
  const mediaRef = useRef(mediaSettings);
  const autoEndedKeyRef = useRef<string | null>(null);
  const initialRoomsLoadedRef = useRef(false);
  const lastRoomRefreshRef = useRef(0);
  const roomsRef = useRef<StudyRoom[]>(rooms);
  const remoteParticipantsRef = useRef<LiveParticipant[]>(remoteParticipants);
  const activeRoomIdRef = useRef<string | null>(activeRoomId);
  const routeRoomIdRef = useRef<string | undefined>(routeRoomId);
  const navigateRef = useRef(navigate);
  const profileUid = profile?.uid || null;

  useEffect(() => {
    chatOpenRef.current = chatOpen;
  }, [chatOpen]);
  useEffect(() => {
    activeSubchannelRef.current = activeSubchannel;
  }, [activeSubchannel]);
  useEffect(() => {
    mediaRef.current = mediaSettings;
  }, [mediaSettings]);
  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);
  useEffect(() => {
    remoteParticipantsRef.current = remoteParticipants;
  }, [remoteParticipants]);
  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);
  useEffect(() => {
    routeRoomIdRef.current = routeRoomId;
  }, [routeRoomId]);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  const showToast = useCallback((text: string, type: 'info' | 'error' = 'info') => {
    setToast({ type, text });
    if (type === 'error') {
      setSrUrgentAnnouncement(text);
    } else {
      setSrAnnouncement(text);
    }
  }, []);

  // Consume one-shot navigation state (e.g. toast or create modal after leaving a room -> /dashboard)
  useEffect(() => {
    const navState = location.state as DashboardNavState | null;
    if (!navState?.notice && !navState?.openCreateModal) return;
    if (navState.notice) {
      showToast(navState.notice, navState.noticeType || 'info');
    }
    if (navState.openCreateModal) {
      setCreateModalOpen(true);
    }
    navigateRef.current(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, showToast]);

  // Cleanly exits the active voice channel, shuts down mic/cam/WebRTC, and returns to neutral /dashboard URL
  const exitCurrentChannel = useCallback(
    (notice?: string, options?: { openCreateModal?: boolean }) => {
      activeRoomIdRef.current = null;
      setLoopbackTest(false);
      setInCall(false);
      setActiveRoomId(null);
      setActiveSubchannel('general');
      setRemoteParticipants([]);
      setRoomMessages([]);
      setPinnedUid(null);
      setDmTarget(null);
      setChatOpen(false);
      setUnreadChatCount(0);
      setRemainingMs(null);
      if (routeRoomIdRef.current) {
        navigateRef.current('/dashboard', {
          replace: true,
          state:
            notice || options?.openCreateModal
              ? ({
                  notice,
                  openCreateModal: Boolean(options?.openCreateModal),
                } satisfies DashboardNavState)
              : null,
        });
        return;
      }
      if (notice) {
        showToast(notice);
      }
      if (options?.openCreateModal) {
        setCreateModalOpen(true);
      }
    },
    [showToast]
  );

  const exitCurrentChannelRef = useRef(exitCurrentChannel);
  useEffect(() => {
    exitCurrentChannelRef.current = exitCurrentChannel;
  }, [exitCurrentChannel]);

  const emitRoomSync = useCallback((roomId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('room:sync', { roomId });
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) || null,
    [rooms, activeRoomId]
  );

  const isHost = Boolean(activeRoom && profile && activeRoom.hostUid === profile.uid);

  const refreshTrash = useCallback(async () => {
    try {
      const token = await getIdToken();
      const deleted = await listTrashRooms(token);
      setTrashRooms(deleted);
    } catch {
      // Non-blocking
    }
  }, [getIdToken]);

  // 1. Initial & per-account load: Firestore ping + active rooms + soft-deleted trash rooms
  useEffect(() => {
    if (!profileUid) return;
    let active = true;
    initialRoomsLoadedRef.current = false;

    // Immediately clear any stale data from a previous account
    setRooms([]);
    setTrashRooms([]);
    setActiveRoomId(null);
    setRemoteParticipants([]);
    setRoomMessages([]);
    setDirectMessages([]);
    setLocalPrefs({});
    setPinnedUid(null);
    setDmTarget(null);

    pingFirestoreViaApi()
      .then((res) => {
        if (active) setPingStatus(res);
      })
      .catch(() => {});

    getIdToken()
      .then(async (token) => {
        const [loadedRooms, deletedRooms] = await Promise.all([
          listRooms(token),
          listTrashRooms(token).catch(() => []),
        ]);
        if (!active) return;

        let nextRooms = loadedRooms;
        const targetRouteId = routeRoomIdRef.current?.trim() || null;
        // Never auto-enter a room when landing on neutral /dashboard (prevents auto-rejoin after leaving!)
        let initialSelectedId: string | null = null;

        // US-08: Direct link /salas/:roomId auto-joins and selects ONLY the explicitly requested room
        if (targetRouteId) {
          const alreadyMember = loadedRooms.find((r) => r.id === targetRouteId);
          if (alreadyMember) {
            initialSelectedId = alreadyMember.id;
          } else {
            try {
              const joined = await joinRoom(token, targetRouteId);
              if (!active) return;
              nextRooms = [joined, ...loadedRooms];
              initialSelectedId = joined.id;
              showToast(`Ingresaste a la sala "${joined.name}" por enlace directo.`);
            } catch (joinErr) {
              initialSelectedId = null;
              if (active) {
                navigateRef.current('/dashboard', {
                  replace: true,
                  state: {
                    notice:
                      joinErr instanceof Error
                        ? joinErr.message
                        : 'No fue posible abrir la sala del enlace.',
                    noticeType: 'error',
                  } satisfies DashboardNavState,
                });
              }
            }
          }
        }

        setRooms(nextRooms);
        setTrashRooms(deletedRooms);
        lastRoomRefreshRef.current = Date.now();
        initialRoomsLoadedRef.current = true;

        if (initialSelectedId) {
          const selectedRoom = nextRooms.find((r) => r.id === initialSelectedId);
          activeRoomIdRef.current = initialSelectedId;
          setActiveRoomId(initialSelectedId);
          setActiveSubchannel(
            selectedRoom?.subchannels?.find((s) => !s.deletedAt)?.name || 'general'
          );
          setInCall(selectedRoom ? selectedRoom.meetingStatus !== 'ended' : true);
        } else {
          activeRoomIdRef.current = null;
          setActiveRoomId(null);
          setInCall(false);
        }
      })
      .catch((err) => {
        if (active) {
          showToast(
            err instanceof Error ? err.message : 'No se pudieron cargar tus canales de voz.',
            'error'
          );
        }
      });

    return () => {
      active = false;
    };
  }, [profileUid, getIdToken, showToast]);

  // 2. React cleanly when browser URL /salas/:roomId changes (Back/Forward or direct link)
  useEffect(() => {
    if (!initialRoomsLoadedRef.current || !profileUid) return;
    if (!routeRoomId) {
      if (activeRoomIdRef.current) {
        activeRoomIdRef.current = null;
        setLoopbackTest(false);
        setActiveRoomId(null);
        setActiveSubchannel('general');
        setInCall(false);
        setRemoteParticipants([]);
        setRoomMessages([]);
        setPinnedUid(null);
        setDmTarget(null);
        setChatOpen(false);
        setUnreadChatCount(0);
        setRemainingMs(null);
      }
      return;
    }

    const cleanId = routeRoomId.trim();
    if (cleanId === activeRoomIdRef.current) return;

    const existing = roomsRef.current.find((r) => r.id === cleanId);
    if (existing) {
      activeRoomIdRef.current = existing.id;
      setActiveRoomId(existing.id);
      setActiveSubchannel(existing.subchannels?.find((s) => !s.deletedAt)?.name || 'general');
      setInCall(existing.meetingStatus !== 'ended');
      setPinnedUid(null);
      setDmTarget(null);
      return;
    }

    let cancelled = false;
    getIdToken()
      .then((token) => joinRoom(token, cleanId))
      .then((joined) => {
        if (cancelled) return;
        setRooms((prev) =>
          prev.some((r) => r.id === joined.id)
            ? prev.map((r) => (r.id === joined.id ? joined : r))
            : [joined, ...prev]
        );
        activeRoomIdRef.current = joined.id;
        setActiveRoomId(joined.id);
        setActiveSubchannel(joined.subchannels?.find((s) => !s.deletedAt)?.name || 'general');
        setInCall(joined.meetingStatus !== 'ended');
        showToast(`Te uniste al canal "${joined.name}".`);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(
            err instanceof Error ? err.message : 'No fue posible abrir esa sala.',
            'error'
          );
          navigateRef.current('/dashboard', { replace: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routeRoomId, profileUid, getIdToken, showToast]);

  // 3. Auto-refresh rooms list silently when user returns to tab (zero manual reload!)
  useEffect(() => {
    if (!profileUid) return;
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastRoomRefreshRef.current < 15_000) return;
      lastRoomRefreshRef.current = Date.now();
      void getIdToken()
        .then(async (token) => {
          const [freshRooms, freshTrash] = await Promise.all([
            listRooms(token),
            listTrashRooms(token).catch(() => []),
          ]);
          setRooms(freshRooms);
          setTrashRooms(freshTrash);
        })
        .catch(() => {});
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [profileUid, getIdToken]);

  // Reset history page size when switching room or #subchannel
  useEffect(() => {
    setHistoryLimit(50);
  }, [activeRoomId, activeSubchannel]);

  // US-11: Load persisted chat history for active room + #subchannel (supports loading older messages)
  useEffect(() => {
    if (!activeRoomId) {
      setRoomMessages([]);
      setLoadingHistory(false);
      return;
    }

    let active = true;
    setLoadingHistory(true);
    getIdToken()
      .then((token) => fetchRoomMessages(token, activeRoomId, activeSubchannel, historyLimit))
      .then((msgs) => {
        if (active) setRoomMessages(msgs);
      })
      .catch(() => {
        if (active) setRoomMessages([]);
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });

    return () => {
      active = false;
    };
  }, [activeRoomId, activeSubchannel, historyLimit, getIdToken]);

  const handleCameraError = useCallback(
    (msg: string) => {
      showToast(msg, 'error');
      setMediaSettings((prev) => ({ ...prev, camEnabled: false }));
    },
    [showToast]
  );

  const isCallActive = Boolean(activeRoom && inCall && activeRoom.meetingStatus === 'active');

  // Independent real Microphone & Camera acquisition + live voice activity meter
  const {
    localMediaStream,
    localVideoStream,
    micStatus,
    micError,
    micLevel,
    isSpeaking,
    requestMicrophoneAgain,
  } = useLocalMedia({
    active: isCallActive,
    settings: mediaSettings,
    loopbackTest,
    onCameraError: handleCameraError,
  });

  // Keep Render Free Tier awake while an active call is running (every 4 minutes)
  useEffect(() => {
    if (!isCallActive) return;
    const keepAlive = () => {
      void fetch(`${REALTIME_BASE_URL}/health`, { method: 'GET', mode: 'cors' }).catch(() => {});
      void fetch(`${API_BASE_URL}/health`, { method: 'GET', mode: 'cors' }).catch(() => {});
    };
    const timer = window.setInterval(keepAlive, 4 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [isCallActive]);

  // Connect authenticated Socket.IO client while user is actively in a meeting
  // Uses stable primitive deps (`profileUid`) + dynamic fresh-token auth so it NEVER drops randomly!
  useEffect(() => {
    if (!activeRoomId || !profileUid || !inCall || activeRoom?.meetingStatus === 'ended') {
      setRealtimeConnected(false);
      setActiveSocket(null);
      setIceServersReady(false);
      setRemoteParticipants([]);
      return;
    }

    let disposed = false;
    let socket: Socket | null = null;

    getIdToken()
      .then((initialToken) => {
        if (disposed) return;

        socket = io(REALTIME_BASE_URL, {
          transports: ['websocket', 'polling'],
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 5000,
          timeout: 20_000,
          auth: (cb) => {
            getIdToken()
              .then((freshToken) => cb({ token: freshToken }))
              .catch(() => cb({ token: initialToken }));
          },
        });
        socketRef.current = socket;
        setActiveSocket(socket);

        socket.on('connect', () => {
          setRealtimeConnected(true);
          socket?.emit(
            'room:join',
            {
              roomId: activeRoomId,
              micEnabled: mediaRef.current.micEnabled,
              camEnabled: mediaRef.current.camEnabled,
            },
            (ack: {
              ok: boolean;
              error?: string;
              participants?: LiveParticipant[];
              iceServers?: RTCIceServer[];
            }) => {
              if (!ack?.ok) {
                showToast(ack?.error || 'No fue posible conectarse a la sala.', 'error');
                return;
              }
              if (Array.isArray(ack.iceServers)) {
                setIceServers(ack.iceServers);
              }
              setIceServersReady(true);
              if (Array.isArray(ack.participants)) {
                const safePeers = ack.participants
                  .map((p) => normalizeLiveParticipant(p))
                  .filter((p): p is LiveParticipant => Boolean(p && p.uid !== profileUid));
                setRemoteParticipants(safePeers);
              }
            }
          );
        });

        socket.on('connect_error', (err: Error) => {
          setRealtimeConnected(false);
          if (err?.message?.includes('UNAUTHORIZED')) {
            showToast('No se pudo validar tu sesión en el servidor de tiempo real.', 'error');
          }
        });

        socket.on('disconnect', (reason: string) => {
          setRealtimeConnected(false);
          if (!disposed && reason === 'io server disconnect') {
            socket?.connect();
          }
        });

        socket.on('room:user-joined', (payload: { participant: LiveParticipant }) => {
          const normalized = normalizeLiveParticipant(payload?.participant);
          if (!normalized || normalized.uid === profileUid) return;
          setRemoteParticipants((prev) => {
            const filtered = prev.filter(
              (p) => p.uid !== normalized.uid && p.socketId !== normalized.socketId
            );
            return [...filtered, normalized];
          });
          showToast(`@${normalized.username} se unió a la reunión.`);
        });

        socket.on('room:user-left', (payload: { uid: string; socketId: string; username?: string }) => {
          if (!payload || payload.uid === profileUid) return;
          const existingPeer = remoteParticipantsRef.current.find(
            (p) => p.socketId === payload.socketId || p.uid === payload.uid
          );
          const leftUsername = payload.username?.trim() || existingPeer?.username || '';
          setRemoteParticipants((prev) =>
            prev.filter((p) => p.socketId !== payload.socketId && p.uid !== payload.uid)
          );
          if (existingPeer || leftUsername) {
            showToast(
              leftUsername
                ? `@${leftUsername} salió de la reunión.`
                : 'Un integrante salió de la reunión.'
            );
          }
        });

        socket.on(
          'media:state-updated',
          (payload: { uid: string; micEnabled: boolean; camEnabled: boolean }) => {
            setRemoteParticipants((prev) =>
              prev.map((p) =>
                p.uid === payload.uid
                  ? { ...p, micEnabled: payload.micEnabled, camEnabled: payload.camEnabled }
                  : p
              )
            );
          }
        );

        // Live sync of room edits (name, whitelist, subchannels, participant count) across ALL peers
        socket.on('room:updated', (payload: { roomId: string; room?: Partial<StudyRoom> }) => {
          if (!payload?.roomId || !payload.room) return;
          setRooms((prev) =>
            prev.map((existing) =>
              existing.id === payload.roomId ? { ...existing, ...payload.room } : existing
            )
          );
        });

        // Live sync when host ends meeting for EVERYONE (exits current channel immediately)
        socket.on('room:ended', (payload: { roomId: string; reason?: string }) => {
          setRooms((prev) =>
            prev.map((r) =>
              r.id === payload.roomId
                ? { ...r, meetingStatus: 'ended', endedAt: new Date().toISOString() }
                : r
            )
          );
          exitCurrentChannelRef.current(payload.reason || 'El anfitrión finalizó la reunión.');
        });

        // Live sync when host updates schedule or extends +30 minutes!
        socket.on(
          'room:schedule-updated',
          (payload: {
            roomId: string;
            scheduleMode: 'free' | 'scheduled';
            scheduledStartAt: string | null;
            scheduledEndAt: string | null;
            extendedMinutes?: number;
          }) => {
            setRooms((prev) =>
              prev.map((r) =>
                r.id === payload.roomId
                  ? {
                      ...r,
                      scheduleMode: payload.scheduleMode,
                      scheduledStartAt: payload.scheduledStartAt,
                      scheduledEndAt: payload.scheduledEndAt,
                    }
                  : r
              )
            );
            setEndingPromptDismissedForEnd(null);
            if (payload.extendedMinutes) {
              showToast(`El anfitrión extendió la reunión ${payload.extendedMinutes} minutos más.`);
            } else {
              showToast('El anfitrión actualizó el horario de la reunión.');
            }
          }
        );

        socket.on('chat:message', (msg: ChatMessage) => {
          const msgSub = msg.subchannel || 'general';
          if (msgSub === activeSubchannelRef.current) {
            setRoomMessages((prev) =>
              prev.some((existing) => existing.id === msg.id) ? prev : [...prev, msg]
            );
          }
          if (msg.senderUid !== profileUid) {
            setSrAnnouncement(`Nuevo mensaje en #${msgSub} de @${msg.senderUsername}: ${msg.content}`);
          }
          if (!chatOpenRef.current && msg.senderUid !== profileUid) {
            setUnreadChatCount((c) => c + 1);
          }
        });

        socket.on('chat:direct', (dm: DirectMessage) => {
          setDirectMessages((prev) =>
            prev.some((existing) => existing.id === dm.id) ? prev : [...prev, dm]
          );
          if (!chatOpenRef.current) {
            setUnreadChatCount((c) => c + 1);
          }
          showToast(`Mensaje privado de @${dm.fromUsername}: ${dm.content}`);
        });
      })
      .catch(() => {
        if (!disposed) setRealtimeConnected(false);
      });

    return () => {
      disposed = true;
      if (socket) {
        socket.emit('room:leave');
        socket.disconnect();
      }
      socketRef.current = null;
      setActiveSocket(null);
      setRealtimeConnected(false);
      setIceServersReady(false);
      setRemoteParticipants([]);
    };
  }, [activeRoomId, activeRoom?.meetingStatus, inCall, profileUid, getIdToken, showToast]);

  // Real-time WebRTC P2P video/audio hook (Zero-glare negotiation + ICE queueing + auto ICE restart)
  const { remoteStreams, peerStates, peerDiagnostics, reconnectPeer } = useWebRTC({
    socket: activeSocket,
    roomId: activeRoomId,
    inCall: isCallActive,
    localStream: localMediaStream,
    iceServers,
    iceServersReady,
    remoteParticipants,
  });

  // Live Schedule Countdown & 5-minute Warning + Auto-End at 00:00
  const executeEndMeeting = useCallback(
    async (room: StudyRoom, reason?: string) => {
      const token = await getIdToken();
      const updated = await endRoomMeeting(token, room.id);
      setRooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      if (socketRef.current?.connected) {
        socketRef.current.emit('room:end', { roomId: room.id, reason });
      }
      exitCurrentChannel(reason || 'Reunión finalizada para todos los participantes.');
    },
    [getIdToken, exitCurrentChannel]
  );

  useEffect(() => {
    if (
      !activeRoom ||
      !inCall ||
      activeRoom.meetingStatus !== 'active' ||
      activeRoom.scheduleMode !== 'scheduled' ||
      !activeRoom.scheduledEndAt
    ) {
      setRemainingMs(null);
      return;
    }

    const endMs = Date.parse(activeRoom.scheduledEndAt);
    const updateTick = () => {
      const diff = endMs - Date.now();
      setRemainingMs(Math.max(0, diff));

      if (diff <= 0) {
        const endKey = `${activeRoom.id}:${activeRoom.scheduledEndAt}`;
        if (autoEndedKeyRef.current !== endKey) {
          autoEndedKeyRef.current = endKey;
          if (isHost) {
            void executeEndMeeting(
              activeRoom,
              'El tiempo programado de la reunión ha finalizado.'
            ).catch(() => {});
          } else {
            exitCurrentChannel('El tiempo programado de la reunión ha finalizado.');
          }
        }
      }
    };

    updateTick();
    const timer = setInterval(updateTick, 1000);
    return () => clearInterval(timer);
  }, [activeRoom, inCall, isHost, executeEndMeeting, exitCurrentChannel]);

  const FIVE_MINUTES_MS = 5 * 60 * 1000;
  const isEndingSoon =
    remainingMs !== null && remainingMs > 0 && remainingMs <= FIVE_MINUTES_MS;
  const showEndingPrompt = Boolean(
    isEndingSoon &&
      activeRoom?.scheduledEndAt &&
      endingPromptDismissedForEnd !== activeRoom.scheduledEndAt
  );

  const broadcastMediaState = useCallback(
    (micEnabled: boolean, camEnabled: boolean) => {
      if (socketRef.current?.connected && activeRoomId) {
        socketRef.current.emit('media:toggle', {
          roomId: activeRoomId,
          micEnabled,
          camEnabled,
        });
      }
    },
    [activeRoomId]
  );

  const allParticipants = useMemo<LiveParticipant[]>(() => {
    if (!profile || !inCall) return [];
    const selfParticipant: LiveParticipant = {
      socketId: activeSocket?.id || 'local-self',
      uid: profile.uid,
      username: profile.username,
      fullName: profile.fullName,
      avatarUrl: profile.avatarUrl,
      micEnabled: mediaSettings.micEnabled,
      camEnabled: mediaSettings.camEnabled,
      isSelf: true,
      isHost: Boolean(activeRoom && activeRoom.hostUid === profile.uid),
    };

    const peers = remoteParticipants.map((p) => ({
      ...p,
      isHost: Boolean(activeRoom && activeRoom.hostUid === p.uid),
    }));

    return [selfParticipant, ...peers];
  }, [profile, inCall, activeSocket?.id, mediaSettings.micEnabled, mediaSettings.camEnabled, activeRoom, remoteParticipants]);

  const performSelectRoom = useCallback(
    (room: StudyRoom) => {
      activeRoomIdRef.current = room.id;
      setActiveRoomId(room.id);
      const firstActiveSub = room.subchannels?.find((s) => !s.deletedAt)?.name || 'general';
      setActiveSubchannel(firstActiveSub);
      setInCall(room.meetingStatus !== 'ended');
      setPinnedUid(null);
      setDmTarget(null);
      setChatOpen(false);
      navigateRef.current(`/salas/${encodeURIComponent(room.id)}`);
    },
    []
  );

  // Guard bubble click: if already in an active call, require exit confirmation first
  const handleSelectRoom = (room: StudyRoom) => {
    if (isCallActive && activeRoom && room.id === activeRoom.id) return;
    if (isCallActive && activeRoom && room.id !== activeRoom.id) {
      setPendingConfirm({ type: 'switch-room', fromRoom: activeRoom, toRoom: room });
      return;
    }
    performSelectRoom(room);
  };

  // Guard '+' / Create-or-Join modal button: if inside an active call, require confirmation first
  const handleRequestOpenCreateModal = () => {
    if (isCallActive && activeRoom) {
      setPendingConfirm({ type: 'open-create-modal', room: activeRoom });
      return;
    }
    setCreateModalOpen(true);
  };

  const handleCreateChannel = async (payload: CreateRoomPayload) => {
    const token = await getIdToken();
    const created = await createRoom(token, payload);
    setRooms((prev) => [created, ...prev]);
    activeRoomIdRef.current = created.id;
    setActiveRoomId(created.id);
    setActiveSubchannel(created.subchannels?.[0]?.name || 'general');
    setInCall(true);
    navigateRef.current(`/salas/${encodeURIComponent(created.id)}`);
    showToast(`Canal "${created.name}" creado (${created.id}).`);
  };

  const handleJoinChannel = async (code: string) => {
    try {
      const token = await getIdToken();
      const joined = await joinRoom(token, code);
      setRooms((prev) =>
        prev.some((r) => r.id === joined.id)
          ? prev.map((r) => (r.id === joined.id ? joined : r))
          : [joined, ...prev]
      );
      activeRoomIdRef.current = joined.id;
      setActiveRoomId(joined.id);
      setActiveSubchannel(joined.subchannels?.find((s) => !s.deletedAt)?.name || 'general');
      setInCall(joined.meetingStatus !== 'ended');
      navigateRef.current(`/salas/${encodeURIComponent(joined.id)}`);
      showToast(`Te uniste al canal "${joined.name}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No fue posible unirse a la sala.', 'error');
      throw err;
    }
  };

  // Guard sidebar quick-join form so typing another code while in an active call also asks confirmation
  const handleSidebarJoinByCode = async (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setMobileSidebarOpen(false);
    if (isCallActive && activeRoom && clean !== activeRoom.id) {
      setPendingConfirm({ type: 'join-other-room', room: activeRoom, code: clean });
      return;
    }
    await handleJoinChannel(clean);
  };

  const handleUpdateRoom = async (roomId: string, patch: UpdateRoomPayload) => {
    const token = await getIdToken();
    const updated = await updateRoom(token, roomId, patch);
    setRooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    emitRoomSync(updated.id);

    if (
      (patch.scheduleMode !== undefined || patch.scheduledEndAt !== undefined) &&
      socketRef.current?.connected
    ) {
      socketRef.current.emit('room:schedule-update', {
        roomId: updated.id,
        scheduleMode: updated.scheduleMode,
        scheduledStartAt: updated.scheduledStartAt,
        scheduledEndAt: updated.scheduledEndAt,
      });
    }
  };

  const handleExtend30Min = async () => {
    if (!activeRoom) return;
    setExtendingMeeting(true);
    try {
      const token = await getIdToken();
      const updated = await extendRoomMeeting(token, activeRoom.id, 30);
      setRooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setEndingPromptDismissedForEnd(null);
      if (socketRef.current?.connected) {
        socketRef.current.emit('room:schedule-update', {
          roomId: updated.id,
          scheduleMode: updated.scheduleMode,
          scheduledStartAt: updated.scheduledStartAt,
          scheduledEndAt: updated.scheduledEndAt,
          extendedMinutes: 30,
        });
      }
      showToast('Reunión extendida 30 minutos más para todos.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo extender la reunión.', 'error');
    } finally {
      setExtendingMeeting(false);
    }
  };

  const handleReopenMeeting = async () => {
    if (!activeRoom) return;
    try {
      const token = await getIdToken();
      const updated = await reopenRoomMeeting(token, activeRoom.id);
      setRooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setInCall(true);
      showToast('Reunión reabierta.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo reabrir la reunión.', 'error');
    }
  };

  const handleCreateSubchannel = async (name: string) => {
    if (!activeRoomId) return;
    const token = await getIdToken();
    const updatedRoom = await createSubchannel(token, activeRoomId, name);
    setRooms((prev) => prev.map((r) => (r.id === updatedRoom.id ? updatedRoom : r)));
    setActiveSubchannel(name);
    emitRoomSync(updatedRoom.id);
    showToast(`Subcanal #${name} creado.`);
  };

  const handleRestoreRoom = async (roomId: string) => {
    try {
      const token = await getIdToken();
      const restored = await restoreRoom(token, roomId);
      setTrashRooms((prev) => prev.filter((r) => r.id !== roomId));
      setRooms((prev) => [restored, ...prev]);
      activeRoomIdRef.current = restored.id;
      setActiveRoomId(restored.id);
      setInCall(true);
      navigateRef.current(`/salas/${encodeURIComponent(restored.id)}`);
      showToast(`Canal "${restored.name}" restaurado desde la papelera.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo restaurar el canal.', 'error');
    }
  };

  const handleRestoreSubchannel = async (roomId: string, subchannelId: string) => {
    try {
      const token = await getIdToken();
      const updated = await restoreSubchannel(token, roomId, subchannelId);
      setRooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      emitRoomSync(updated.id);
      showToast(`Subcanal #${subchannelId} restaurado.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo restaurar el subcanal.', 'error');
    }
  };

  // Executes centered ConfirmDialog action (Logout, Soft-Delete Room, Soft-Delete Subchannel, End Meeting)
  const handleConfirmPendingAction = async () => {
    if (!pendingConfirm) return;
    setConfirmBusy(true);
    try {
      if (pendingConfirm.type === 'logout') {
        await logout();
        return;
      }

      if (pendingConfirm.type === 'leave-meeting') {
        exitCurrentChannel('Saliste del canal y de la reunión. Tu sesión sigue activa en CREW.');
        return;
      }

      if (pendingConfirm.type === 'switch-room') {
        setLoopbackTest(false);
        performSelectRoom(pendingConfirm.toRoom);
        showToast(`Cambiaste al canal "${pendingConfirm.toRoom.name}".`);
        return;
      }

      if (pendingConfirm.type === 'open-create-modal') {
        exitCurrentChannel('Saliste de la reunión actual. Ahora puedes crear o unirte a otra sala.', {
          openCreateModal: true,
        });
        return;
      }

      if (pendingConfirm.type === 'join-other-room') {
        setLoopbackTest(false);
        await handleJoinChannel(pendingConfirm.code);
        return;
      }

      if (pendingConfirm.type === 'delete-room') {
        const token = await getIdToken();
        const { room: deleted } = await softDeleteRoom(token, pendingConfirm.room.id);
        if (socketRef.current?.connected && activeRoomId === deleted.id) {
          socketRef.current.emit('room:end', {
            roomId: deleted.id,
            reason: 'El anfitrión movió esta sala a la papelera.',
          });
        }
        setRooms((prev) => prev.filter((r) => r.id !== deleted.id));
        setTrashRooms((prev) => [deleted, ...prev]);
        if (activeRoomId === deleted.id) {
          exitCurrentChannel('Canal movido a la papelera (30 días para restaurar).');
        } else {
          showToast('Canal movido a la papelera (30 días para restaurar).');
        }
      }

      if (pendingConfirm.type === 'delete-subchannel') {
        const token = await getIdToken();
        const updated = await softDeleteSubchannel(
          token,
          pendingConfirm.roomId,
          pendingConfirm.subchannelId
        );
        setRooms((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        if (activeSubchannel === pendingConfirm.subchannelId) {
          setActiveSubchannel('general');
        }
        emitRoomSync(updated.id);
        showToast(`Subcanal #${pendingConfirm.subchannelId} movido a la papelera por 30 días.`);
      }

      if (pendingConfirm.type === 'end-meeting') {
        await executeEndMeeting(pendingConfirm.room);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo completar la acción.', 'error');
    } finally {
      setConfirmBusy(false);
      setPendingConfirm(null);
    }
  };

  const handleSendRoomMessage = async (content: string) => {
    if (!activeRoomId || !socketRef.current?.connected) {
      throw new Error('Debes estar dentro de la reunión activa para enviar mensajes en vivo.');
    }
    await new Promise<void>((resolve, reject) => {
      socketRef.current?.emit(
        'chat:send',
        { roomId: activeRoomId, subchannel: activeSubchannel, content },
        (ack: { ok: boolean; error?: string }) => {
          if (ack?.ok) resolve();
          else reject(new Error(ack?.error || 'No se pudo enviar el mensaje.'));
        }
      );
    });
  };

  const handleSendDirectMessage = async (target: LiveParticipant, content: string) => {
    if (!activeRoomId || !socketRef.current?.connected) {
      throw new Error('Debes estar conectado en la sala para enviar mensajes privados.');
    }
    await new Promise<void>((resolve, reject) => {
      socketRef.current?.emit(
        'chat:direct',
        { roomId: activeRoomId, targetSocketId: target.socketId, content },
        (ack: { ok: boolean; message?: DirectMessage; error?: string }) => {
          if (ack?.ok && ack.message) {
            setDirectMessages((prev) => [...prev, ack.message!]);
            resolve();
          } else {
            reject(new Error(ack?.error || 'No se pudo enviar el mensaje privado.'));
          }
        }
      );
    });
  };

  const handleToggleMic = useCallback(() => {
    setMediaSettings((prev) => {
      const nextMic = !prev.micEnabled;
      broadcastMediaState(nextMic, prev.camEnabled);
      setSrAnnouncement(nextMic ? 'Micrófono activado.' : 'Micrófono silenciado.');
      return { ...prev, micEnabled: nextMic };
    });
  }, [broadcastMediaState]);

  const handleToggleCam = useCallback(() => {
    setMediaSettings((prev) => {
      const nextCam = !prev.camEnabled;
      broadcastMediaState(prev.micEnabled, nextCam);
      setSrAnnouncement(nextCam ? 'Cámara encendida.' : 'Cámara apagada.');
      return { ...prev, camEnabled: nextCam };
    });
  }, [broadcastMediaState]);

  const handleToggleSound = useCallback(() => {
    setMediaSettings((prev) => {
      const nextSound = !prev.soundEnabled;
      setSrAnnouncement(nextSound ? 'Sonido de la reunión activado.' : 'Sonido de la reunión silenciado.');
      return { ...prev, soundEnabled: nextSound };
    });
  }, []);

  // WCAG 2.1.1 / 2.1.4: Alt-modified keyboard shortcuts for blind & keyboard-only users (T2/T3)
  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        handleToggleMic();
      } else if (key === 'v') {
        e.preventDefault();
        handleToggleCam();
      } else if (key === 's') {
        e.preventDefault();
        handleToggleSound();
      } else if (key === 'c') {
        e.preventDefault();
        setChatOpen((prev) => {
          const next = !prev;
          if (next) setUnreadChatCount(0);
          setSrAnnouncement(next ? 'Panel de chat abierto.' : 'Panel de chat cerrado.');
          return next;
        });
      } else if (key === 'l' && inCall && activeRoom) {
        e.preventDefault();
        setPendingConfirm({ type: 'leave-meeting', room: activeRoom });
      }
    };

    window.addEventListener('keydown', handleGlobalShortcuts);
    return () => window.removeEventListener('keydown', handleGlobalShortcuts);
  }, [handleToggleMic, handleToggleCam, handleToggleSound, inCall, activeRoom]);

  const handleUpdateSettings = (patch: Partial<MediaSettingsState>) => {
    setMediaSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.micEnabled !== undefined || patch.camEnabled !== undefined) {
        broadcastMediaState(next.micEnabled, next.camEnabled);
      }
      return next;
    });
  };

  const handleToggleMuteForMe = (uid: string) => {
    setLocalPrefs((prev) => {
      const current = prev[uid] || { mutedForMe: false, priority: false };
      const nextMuted = !current.mutedForMe;
      showToast(
        nextMuted
          ? 'Participante silenciado solo para ti.'
          : 'Audio del participante restaurado para ti.'
      );
      return { ...prev, [uid]: { ...current, mutedForMe: nextMuted } };
    });
  };

  const handleTogglePriority = (uid: string) => {
    setLocalPrefs((prev) => {
      const current = prev[uid] || { mutedForMe: false, priority: false };
      const nextPriority = !current.priority;
      showToast(
        nextPriority ? 'Prioridad activada para este participante.' : 'Prioridad desactivada.'
      );
      return { ...prev, [uid]: { ...current, priority: nextPriority } };
    });
  };

  const handleTogglePin = (uid: string) => {
    setPinnedUid((prev) => {
      const next = prev === uid ? null : uid;
      showToast(next ? 'Participante fijado en la pantalla principal.' : 'Pin removido.');
      return next;
    });
  };

  const handleStartDirectMessage = (target: LiveParticipant) => {
    setDmTarget(target);
    setChatTab('dm');
    setChatOpen(true);
    setUnreadChatCount(0);
  };

  const handleSwitchAccount = async () => {
    try {
      exitCurrentChannel();
      const { needsOnboarding } = await loginWithGoogle();
      if (needsOnboarding) {
        navigate('/complete-profile', { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
        showToast('Cuenta cambiada correctamente.');
      }
    } catch {
      await logout();
      navigate('/login', { replace: true });
    }
  };

  const handleCopyInvite = async () => {
    if (!activeRoom) return;
    try {
      await navigator.clipboard.writeText(activeRoom.id);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      showToast(`Código de sala: ${activeRoom.id}`);
    }
  };

  const trashTotalCount =
    trashRooms.length +
    (Array.isArray(activeRoom?.subchannels)
      ? activeRoom.subchannels.filter((s) => Boolean(s.deletedAt)).length
      : 0);

  // Build centered ConfirmDialog copy dynamically
  const confirmProps = useMemo(() => {
    if (!pendingConfirm) return null;
    switch (pendingConfirm.type) {
      case 'logout':
        return {
          title: '¿Deseas cerrar sesión?',
          description:
            'Se cerrará tu sesión actual de CREW y se revocarán tus tokens activos en el servidor.',
          secondaryNote: 'Tus canales, subcanales y mensajes permanecerán guardados de forma segura.',
          confirmLabel: 'Sí, cerrar sesión',
          variant: 'logout' as const,
        };
      case 'leave-meeting':
        return {
          title: `¿Deseas salir de "${pendingConfirm.room.name}"?`,
          description:
            'Se desconectarán tu micrófono, cámara y audio de esta sala, pero tu sesión en CREW seguirá activa.',
          secondaryNote:
            'Podrás volver a entrar desde tus burbujas de voz o con el enlace de la sala cuando quieras.',
          confirmLabel: 'Sí, salir de la sala',
          variant: 'warning' as const,
        };
      case 'switch-room':
        return {
          title: `¿Salir de "${pendingConfirm.fromRoom.name}" y cambiar de sala?`,
          description: `Actualmente estás conectado en "${pendingConfirm.fromRoom.name}". Al confirmar, saldrás de esta reunión y entrarás a "${pendingConfirm.toRoom.name}".`,
          secondaryNote:
            'Tu micrófono y cámara se reconectarán en la nueva sala y el chat anterior quedará guardado.',
          confirmLabel: `Sí, ir a ${pendingConfirm.toRoom.name}`,
          variant: 'warning' as const,
        };
      case 'open-create-modal':
        return {
          title: `¿Salir de "${pendingConfirm.room.name}" para crear o unirte a otra sala?`,
          description:
            'Para evitar salidas accidentales, al confirmar cerrarás tu llamada actual y se abrirá el formulario para crear un canal o unirte por código.',
          secondaryNote: 'Si prefieres continuar en esta llamada, presiona Cancelar.',
          confirmLabel: 'Sí, salir y abrir',
          variant: 'warning' as const,
        };
      case 'join-other-room':
        return {
          title: `¿Salir de "${pendingConfirm.room.name}" y unirte a otra sala?`,
          description: `Estás en una reunión activa. Al confirmar saldrás de esta sala para unirte al código "${pendingConfirm.code}".`,
          secondaryNote: 'El historial y configuración de esta sala permanecerán guardados.',
          confirmLabel: 'Sí, salir y unirme',
          variant: 'warning' as const,
        };
      case 'delete-room':
        return {
          title: `¿Eliminar el canal "${pendingConfirm.room.name}"?`,
          description:
            'La sala dejará de aparecer en los canales activos y se cerrará si estaba en curso.',
          secondaryNote:
            'Eliminado lógico: se guardará en la Papelera durante 30 días para que puedas restaurarla. Pasado 1 mes se eliminará definitivamente.',
          confirmLabel: 'Mover a papelera',
          variant: 'danger' as const,
        };
      case 'delete-subchannel':
        return {
          title: `¿Eliminar el subcanal #${pendingConfirm.subchannelId}?`,
          description: 'El subcanal se ocultará de la lista izquierda de ramas.',
          secondaryNote:
            'Eliminado lógico: podrás restaurarlo desde la Papelera durante los próximos 30 días antes de su eliminación definitiva.',
          confirmLabel: 'Eliminar subcanal',
          variant: 'danger' as const,
        };
      case 'end-meeting':
        return {
          title: '¿Terminar la reunión para todos?',
          description: `Como anfitrión, al confirmar se desconectará en tiempo real a todos los integrantes de "${pendingConfirm.room.name}".`,
          secondaryNote:
            'El historial del chat y los subcanales no se borrarán; podrás reabrir la sala más tarde.',
          confirmLabel: 'Terminar para todos',
          variant: 'warning' as const,
        };
    }
  }, [pendingConfirm]);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#050b17] text-white flex flex-col">
      <a href="#main-workspace" className="skip-link">
        Saltar al contenido principal
      </a>

      <div
        className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat scale-[1.03] blur-[2px] brightness-[0.62]"
        style={{ backgroundImage: "url('/bg-office.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(4, 11, 26, 0.90) 0%, rgba(6, 16, 36, 0.86) 55%, rgba(4, 11, 26, 0.94) 100%)',
        }}
        aria-hidden="true"
      />

      {/* 1. TOP HEADER BAR (Avatar -> /profile | Name -> Modular menu | Logout -> Centered ConfirmDialog) */}
      <WorkspaceTopBar
        profile={profile}
        pingStatus={pingStatus}
        realtimeConnected={realtimeConnected}
        mediaSettings={mediaSettings}
        onOpenSettings={(tab) => {
          setSettingsTab(tab);
          setSettingsOpen(true);
        }}
        onSwitchAccount={handleSwitchAccount}
        onLogout={() => setPendingConfirm({ type: 'logout' })}
        onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)}
      />

      {/* 2. TOP VOICE CHANNEL BUBBLES WITH CENTERED '+' BUTTON */}
      <VoiceChannelBubbles
        rooms={rooms}
        activeRoomId={activeRoomId}
        currentUid={profile?.uid || ''}
        onSelectRoom={handleSelectRoom}
        onOpenCreateModal={handleRequestOpenCreateModal}
      />

      {/* 3. MAIN WORKSPACE BODY */}
      <div id="main-workspace" className="relative z-10 flex-1 min-h-0 flex overflow-hidden">
        <ChannelSidebar
          activeRoom={activeRoom}
          activeSubchannel={activeSubchannel}
          participants={allParticipants}
          currentUid={profile?.uid || ''}
          trashCount={trashTotalCount}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          onSelectSubchannel={(sub) => {
            setActiveSubchannel(sub);
            setChatTab('room');
          }}
          onCreateSubchannel={handleCreateSubchannel}
          onRequestDeleteSubchannel={(subId) => {
            if (activeRoomId) {
              setPendingConfirm({
                type: 'delete-subchannel',
                roomId: activeRoomId,
                subchannelId: subId,
              });
            }
          }}
          onJoinByCode={handleSidebarJoinByCode}
          onRequestDeleteRoom={(room) => setPendingConfirm({ type: 'delete-room', room })}
          onOpenManageRoom={(tab) => {
            setManageTab(tab);
            setManageOpen(true);
            if (tab === 'trash') void refreshTrash();
          }}
          onOpenCreateChannel={handleRequestOpenCreateModal}
        />

        <main className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 flex overflow-hidden">
            <VideoCallStage
              activeRoom={activeRoom}
              activeSubchannel={activeSubchannel}
              inCall={inCall}
              isHost={isHost}
              participants={allParticipants}
              pinnedUid={pinnedUid}
              localPrefs={localPrefs}
              localVideoStream={localVideoStream}
              remoteStreams={remoteStreams}
              peerStates={peerStates}
              peerDiagnostics={peerDiagnostics}
              onRetryPeer={reconnectPeer}
              micStatus={micStatus}
              micError={micError}
              micLevel={micLevel}
              isSpeaking={isSpeaking}
              loopbackTest={loopbackTest}
              remainingLabel={remainingMs !== null ? formatCountdown(remainingMs) : null}
              isEndingSoon={isEndingSoon}
              onTogglePin={handleTogglePin}
              onToggleLoopbackTest={() => {
                setLoopbackTest((prev) => {
                  const next = !prev;
                  showToast(
                    next
                      ? 'Prueba de voz activada: ahora te escucharás a ti mismo por tus altavoces.'
                      : 'Prueba de voz desactivada.'
                  );
                  return next;
                });
              }}
              onRetryMic={requestMicrophoneAgain}
              onLeaveMeeting={() => {
                if (activeRoom) {
                  setPendingConfirm({ type: 'leave-meeting', room: activeRoom });
                } else {
                  exitCurrentChannel('Saliste del canal y de la reunión. Tu sesión sigue activa en CREW.');
                }
              }}
              onRejoinMeeting={() => {
                setInCall(true);
                showToast('Reconectando a la reunión...');
              }}
              onRequestEndMeeting={() => {
                if (activeRoom) {
                  setPendingConfirm({ type: 'end-meeting', room: activeRoom });
                }
              }}
              onReopenMeeting={handleReopenMeeting}
              onOpenManageRoom={(tab) => {
                setManageTab(tab);
                setManageOpen(true);
                if (tab === 'trash') void refreshTrash();
              }}
              onOpenCreateChannel={handleRequestOpenCreateModal}
              copiedInvite={copiedInvite}
              onCopyInvite={handleCopyInvite}
            />

            <ChatDrawer
              open={chatOpen}
              activeSubchannel={activeSubchannel}
              activeTab={chatTab}
              dmTarget={dmTarget}
              roomMessages={roomMessages}
              directMessages={directMessages}
              currentUid={profile?.uid || ''}
              roomConnected={Boolean(activeRoomId && inCall && realtimeConnected)}
              loadingHistory={loadingHistory}
              hasMoreHistory={roomMessages.length >= historyLimit && historyLimit < 100}
              onLoadOlderMessages={() => setHistoryLimit((prev) => Math.min(100, prev + 50))}
              onClose={() => setChatOpen(false)}
              onChangeTab={setChatTab}
              onSendRoomMessage={handleSendRoomMessage}
              onSendDirectMessage={handleSendDirectMessage}
            />
          </div>

          <WorkspaceBottomBar
            participants={allParticipants}
            currentUserIsHost={isHost}
            pinnedUid={pinnedUid}
            localPrefs={localPrefs}
            mediaSettings={mediaSettings}
            chatOpen={chatOpen}
            unreadChatCount={unreadChatCount}
            activeSubchannel={activeSubchannel}
            onToggleMic={handleToggleMic}
            onToggleCam={handleToggleCam}
            onToggleSound={handleToggleSound}
            onChangeOutputVolume={(outputVolume) =>
              handleUpdateSettings({ outputVolume, soundEnabled: outputVolume > 0 })
            }
            onChangeMicVolume={(micVolume) => handleUpdateSettings({ micVolume })}
            onOpenSettings={(tab) => {
              setSettingsTab(tab);
              setSettingsOpen(true);
            }}
            onToggleChat={() => {
              setChatOpen((prev) => {
                if (!prev) setUnreadChatCount(0);
                return !prev;
              });
            }}
            onStartDirectMessage={handleStartDirectMessage}
            onToggleMuteForMe={handleToggleMuteForMe}
            onTogglePriority={handleTogglePriority}
            onTogglePin={handleTogglePin}
            onHostActionNotice={(msg) => showToast(msg)}
          />
        </main>
      </div>

      {/* Dedicated WebRTC Remote <audio> Player (with autoplay unlock banner) */}
      <RemoteAudioPlayer
        participants={allParticipants}
        remoteStreams={remoteStreams}
        localPrefs={localPrefs}
        soundEnabled={mediaSettings.soundEnabled}
        outputVolume={mediaSettings.outputVolume}
        selectedSpeakerId={mediaSettings.selectedSpeakerId}
      />

      {/* Dedicated Screen Reader ARIA Live Regions (WCAG 4.1.3 — polite & assertive) */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {srAnnouncement}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">
        {srUrgentAnnouncement}
      </div>

      {/* Live status toast */}
      {toast && (
        <div
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`fixed top-[128px] right-5 z-50 rounded-[8px] px-4 py-2.5 text-[12px] font-medium shadow-xl border animate-form-fade ${
            toast.type === 'error'
              ? 'bg-[#2e171c]/95 border-[#e04f5f]/60 text-[#ffb3b8]'
              : 'bg-[#172136]/95 border-[#5a9bff]/45 text-slate-100'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* 5-Minute Before-End Prompt (+30 min extension suggestion) */}
      <MeetingEndingPrompt
        visible={showEndingPrompt}
        remainingFormatted={remainingMs !== null ? formatCountdown(remainingMs) : '05:00'}
        isHost={isHost}
        extending={extendingMeeting}
        onExtend30Min={handleExtend30Min}
        onLetFinish={() => {
          if (activeRoom?.scheduledEndAt) {
            setEndingPromptDismissedForEnd(activeRoom.scheduledEndAt);
          }
        }}
        onEndNow={() => {
          if (activeRoom) {
            setEndingPromptDismissedForEnd(activeRoom.scheduledEndAt);
            setPendingConfirm({ type: 'end-meeting', room: activeRoom });
          }
        }}
      />

      {/* Centered Confirmation Dialog (Logout, Soft Deletes, End Meeting) */}
      {confirmProps && (
        <ConfirmDialog
          open={Boolean(pendingConfirm)}
          title={confirmProps.title}
          description={confirmProps.description}
          secondaryNote={confirmProps.secondaryNote}
          confirmLabel={confirmProps.confirmLabel}
          variant={confirmProps.variant}
          loading={confirmBusy}
          onConfirm={handleConfirmPendingAction}
          onCancel={() => setPendingConfirm(null)}
        />
      )}

      {/* Room Management Modal: Whitelist, Live Schedule, 30-day Trash */}
      <RoomManageModal
        open={manageOpen}
        initialTab={manageTab}
        activeRoom={activeRoom}
        trashRooms={trashRooms}
        isHost={isHost}
        onClose={() => setManageOpen(false)}
        onUpdateRoom={handleUpdateRoom}
        onRestoreRoom={handleRestoreRoom}
        onRestoreSubchannel={handleRestoreSubchannel}
      />

      {/* Modular Device & App Settings Modal */}
      <DeviceSettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        settings={mediaSettings}
        onUpdateSettings={handleUpdateSettings}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Create / Join Voice Channel Modal (with Whitelist & Schedule options) */}
      <CreateChannelModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreateChannel={handleCreateChannel}
        onJoinChannel={handleJoinChannel}
      />
    </div>
  );
}
