import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, Hash, Loader2, Lock, Send, X } from 'lucide-react';
import type { ChatMessage, DirectMessage, LiveParticipant } from '../../types/auth';

interface ChatDrawerProps {
  open: boolean;
  activeSubchannel: string;
  activeTab: 'room' | 'dm';
  dmTarget: LiveParticipant | null;
  roomMessages: ChatMessage[];
  directMessages: DirectMessage[];
  currentUid: string;
  roomConnected: boolean;
  loadingHistory?: boolean;
  hasMoreHistory?: boolean;
  onLoadOlderMessages?: () => void;
  onClose: () => void;
  onChangeTab: (tab: 'room' | 'dm') => void;
  onSendRoomMessage: (content: string) => Promise<void>;
  onSendDirectMessage: (target: LiveParticipant, content: string) => Promise<void>;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function ChatDrawer({
  open,
  activeSubchannel,
  activeTab,
  dmTarget,
  roomMessages,
  directMessages,
  currentUid,
  roomConnected,
  loadingHistory = false,
  hasMoreHistory = false,
  onLoadOlderMessages,
  onClose,
  onChangeTab,
  onSendRoomMessage,
  onSendDirectMessage,
}: ChatDrawerProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 639px)').matches
      : false
  );
  const [mobileViewport, setMobileViewport] = useState<{ height: number; top: number } | null>(
    null
  );
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const isNearBottomRef = useRef(true);
  const prevCountRef = useRef(0);

  // Detect mobile viewport cleanly so mobile renders in a top-level Portal above z-40 headers
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const syncMobile = () => setIsMobile(mq.matches);
    syncMobile();
    mq.addEventListener?.('change', syncMobile);
    return () => mq.removeEventListener?.('change', syncMobile);
  }, []);

  // Track visualViewport on mobile so opening the virtual keyboard NEVER breaks dimensions or hides Close
  useEffect(() => {
    if (!open || !isMobile || typeof window === 'undefined') {
      setMobileViewport(null);
      return;
    }

    const vv = window.visualViewport;
    const updateViewport = () => {
      if (vv) {
        setMobileViewport({ height: Math.round(vv.height), top: Math.round(vv.offsetTop) });
      } else {
        setMobileViewport({ height: window.innerHeight, top: 0 });
      }
    };

    updateViewport();
    vv?.addEventListener('resize', updateViewport);
    vv?.addEventListener('scroll', updateViewport);
    window.addEventListener('resize', updateViewport);
    return () => {
      vv?.removeEventListener('resize', updateViewport);
      vv?.removeEventListener('scroll', updateViewport);
      window.removeEventListener('resize', updateViewport);
    };
  }, [open, isMobile]);

  // Allow closing chat with Escape key
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const filteredDms = dmTarget
    ? directMessages.filter(
        (m) =>
          (m.fromUid === currentUid && m.toUid === dmTarget.uid) ||
          (m.fromUid === dmTarget.uid && m.toUid === currentUid)
      )
    : [];

  const activeCount = activeTab === 'room' ? roomMessages.length : filteredDms.length;

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= 64;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setHasNewBelow(false);
    }
  };

  // US-10: Auto-scroll ONLY when near bottom; if reading older messages, show "Mensajes nuevos" pill
  useEffect(() => {
    if (!open) return;
    const grew = activeCount > prevCountRef.current;
    prevCountRef.current = activeCount;

    if (isNearBottomRef.current) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setHasNewBelow(false);
    } else if (grew) {
      setHasNewBelow(true);
    }
  }, [activeCount, activeTab, open]);

  // Reset scroll to bottom when switching subchannel / tab / opening drawer
  useEffect(() => {
    if (!open) return;
    isNearBottomRef.current = true;
    setHasNewBelow(false);
    listEndRef.current?.scrollIntoView({ behavior: 'auto' });
    // Avoid auto-opening mobile keyboard on open (focus close button on mobile, input on desktop)
    const timer = window.setTimeout(() => {
      if (isMobile) {
        closeBtnRef.current?.focus();
      } else {
        document.getElementById('crew-chat-input')?.focus();
      }
    }, 40);
    return () => window.clearTimeout(timer);
  }, [open, activeTab, activeSubchannel, dmTarget?.uid, isMobile]);

  if (!open) return null;

  const scrollToLatest = () => {
    isNearBottomRef.current = true;
    setHasNewBelow(false);
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const text = draft.trim();
    if (!text) return;

    setSending(true);
    try {
      isNearBottomRef.current = true;
      if (activeTab === 'dm') {
        if (!dmTarget) {
          setError('Selecciona un participante abajo a la izquierda para enviarle un mensaje privado.');
          return;
        }
        await onSendDirectMessage(dmTarget, text);
      } else {
        await onSendRoomMessage(text);
      }
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el mensaje.');
    } finally {
      setSending(false);
    }
  };

  const drawerNode = (
    <aside
      role={isMobile ? 'dialog' : undefined}
      aria-modal={isMobile ? true : undefined}
      aria-label="Panel de chat"
      style={
        isMobile && mobileViewport
          ? {
              height: `${mobileViewport.height}px`,
              top: `${mobileViewport.top}px`,
            }
          : undefined
      }
      className={
        isMobile
          ? 'fixed left-0 right-0 z-[85] w-full h-[100dvh] flex flex-col bg-[#171b26] overflow-hidden shadow-[0_0_48px_rgba(0,0,0,0.85)]'
          : 'relative w-[330px] h-full flex flex-col bg-[#171b26]/98 border-l border-white/[0.08] shrink-0 overflow-hidden animate-form-fade'
      }
    >
      {/* Header (always visible & pinned at top) */}
      <div className="px-3.5 sm:px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] sm:pt-3 border-b border-white/[0.08] bg-[#121622] flex items-center justify-between gap-2 shrink-0">
        <div
          role="tablist"
          aria-label="Modo de chat"
          className="flex items-center gap-1.5 rounded-[7px] bg-[#10131c] p-0.5 border border-white/[0.07] min-w-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'room'}
            onClick={() => onChangeTab('room')}
            className={`px-2.5 py-1.5 rounded-[5px] text-[11.5px] font-semibold inline-flex items-center gap-1 transition cursor-pointer min-w-0 ${
              activeTab === 'room'
                ? 'bg-[#5865f2] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Hash className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="max-w-[96px] truncate">{activeSubchannel}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'dm'}
            onClick={() => onChangeTab('dm')}
            className={`px-2.5 py-1.5 rounded-[5px] text-[11.5px] font-semibold inline-flex items-center gap-1 transition cursor-pointer shrink-0 ${
              activeTab === 'dm'
                ? 'bg-[#5865f2] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Privado</span>
          </button>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel de chat"
          className="min-w-[34px] min-h-[34px] px-2.5 sm:px-1.5 py-1.5 rounded-[7px] bg-white/[0.08] sm:bg-transparent hover:bg-white/[0.15] text-slate-100 sm:text-slate-300 hover:text-white transition cursor-pointer inline-flex items-center justify-center gap-1 text-[12px] font-semibold shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span className="sm:hidden">Cerrar</span>
        </button>
      </div>

      {/* Subheader for DM recipient */}
      {activeTab === 'dm' && (
        <div className="px-4 py-2 bg-[#1e2333] border-b border-white/[0.06] text-[11.5px] text-slate-200 shrink-0">
          {dmTarget ? (
            <span>
              Mensaje privado con <strong className="text-[#8f9ef0]">@{dmTarget.username}</strong>
            </span>
          ) : (
            <span className="text-slate-300">
              Selecciona una persona en la barra inferior izquierda para chatear en privado.
            </span>
          )}
        </div>
      )}

      {/* Message stream */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        role="log"
        aria-label={activeTab === 'room' ? `Mensajes de #${activeSubchannel}` : 'Mensajes privados'}
        aria-live="polite"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-3 space-y-2.5"
      >
        {/* US-11: Loading state & option to load older messages */}
        {activeTab === 'room' && loadingHistory && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 py-2 text-[11.5px] text-slate-300"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5a9bff]" aria-hidden="true" />
            <span>Cargando historial de mensajes...</span>
          </div>
        )}

        {activeTab === 'room' && hasMoreHistory && onLoadOlderMessages && !loadingHistory && (
          <div className="flex justify-center pb-1">
            <button
              type="button"
              onClick={onLoadOlderMessages}
              className="px-3 py-1.5 min-h-[28px] rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.1] text-[11px] font-semibold text-slate-200 transition cursor-pointer"
            >
              Cargar mensajes anteriores
            </button>
          </div>
        )}

        {activeTab === 'room' ? (
          roomMessages.length === 0 && !loadingHistory ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <Hash className="w-8 h-8 text-[#5865f2]/60" aria-hidden="true" />
              <p className="mt-2 text-[13px] font-semibold text-white">
                Bienvenido a #{activeSubchannel}
              </p>
              <p className="mt-1 text-[11.5px] text-slate-300">
                Los mensajes enviados aquí se sincronizan en vivo por Socket.IO y se guardan en
                Firestore.
              </p>
            </div>
          ) : (
            roomMessages.map((msg) => {
              const isMine = msg.senderUid === currentUid;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 text-[10.5px] text-slate-300 px-1 mb-0.5">
                    <span className="font-semibold text-slate-200">
                      {isMine ? 'Tú' : `@${msg.senderUsername}`}
                    </span>
                    <span>{formatTime(msg.createdAt)}</span>
                  </div>
                  <div
                    className={`max-w-[85%] rounded-[10px] px-3 py-2 text-[12.5px] leading-relaxed break-words ${
                      isMine
                        ? 'bg-[#5865f2] text-white'
                        : 'bg-[#252a38] text-slate-100 border border-white/[0.07]'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })
          )
        ) : filteredDms.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <Lock className="w-7 h-7 text-[#5a9bff]/70" aria-hidden="true" />
            <p className="mt-2 text-[12.5px] font-semibold text-white">Chat privado directo</p>
            <p className="mt-1 text-[11.5px] text-slate-300">
              {dmTarget
                ? `Envía el primer mensaje privado a @${dmTarget.username}.`
                : 'Haz clic sobre cualquier persona conectada abajo a la izquierda y elige "Enviar mensaje privado".'}
            </p>
          </div>
        ) : (
          filteredDms.map((dm) => {
            const isMine = dm.fromUid === currentUid;
            return (
              <div
                key={dm.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-1.5 text-[10.5px] text-slate-300 px-1 mb-0.5">
                  <span className="font-semibold text-[#8f9ef0]">
                    {isMine ? 'Tú' : `@${dm.fromUsername}`}
                  </span>
                  <span>{formatTime(dm.createdAt)}</span>
                </div>
                <div
                  className={`max-w-[85%] rounded-[10px] px-3 py-2 text-[12.5px] leading-relaxed break-words ${
                    isMine
                      ? 'bg-[#2f6df6] text-white'
                      : 'bg-[#252a38] text-slate-100 border border-[#5a9bff]/25'
                  }`}
                >
                  {dm.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* US-10: Floating indicator when new messages arrive while user is reading older history */}
      {hasNewBelow && (
        <div className="absolute bottom-[70px] left-1/2 -translate-x-1/2 z-10">
          <button
            type="button"
            onClick={scrollToLatest}
            className="px-3 py-1.5 rounded-full bg-[#5865f2] hover:bg-[#4c58db] text-white text-[11.5px] font-semibold shadow-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mensajes nuevos</span>
          </button>
        </div>
      )}

      {/* Composer (16px font on mobile prevents iOS Safari auto-zoom) */}
      <form
        onSubmit={handleSubmit}
        className="p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-3 border-t border-white/[0.08] bg-[#121620] shrink-0"
      >
        {error && (
          <p role="alert" className="mb-2 text-[11px] text-[#ff8088]">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <label htmlFor="crew-chat-input" className="sr-only">
            Escribe un mensaje
          </label>
          <input
            id="crew-chat-input"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={sending || !roomConnected || (activeTab === 'dm' && !dmTarget)}
            placeholder={
              !roomConnected
                ? 'Selecciona una sala para chatear...'
                : activeTab === 'dm'
                  ? dmTarget
                    ? `Mensaje privado a @${dmTarget.username}...`
                    : 'Selecciona un destinatario...'
                  : `Mensaje en #${activeSubchannel}...`
            }
            className="flex-1 min-w-0 h-[40px] sm:h-[38px] rounded-[6px] bg-[#1e1f22] px-3 text-[16px] sm:text-[12.5px] text-white placeholder-[#9ca3b5] border border-white/[0.08] focus:border-[#5865f2] focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={
              sending || !draft.trim() || !roomConnected || (activeTab === 'dm' && !dmTarget)
            }
            aria-label="Enviar mensaje"
            className="w-[40px] h-[40px] sm:w-[38px] sm:h-[38px] rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] disabled:opacity-50 text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </aside>
  );

  if (isMobile && typeof document !== 'undefined') {
    return createPortal(drawerNode, document.body);
  }
  return drawerNode;
}
