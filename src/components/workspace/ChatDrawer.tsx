import { useEffect, useRef, useState, type FormEvent } from 'react';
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
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const prevCountRef = useRef(0);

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
    window.setTimeout(() => {
      document.getElementById('crew-chat-input')?.focus();
    }, 40);
  }, [open, activeTab, activeSubchannel, dmTarget?.uid]);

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

  return (
    <aside
      aria-label="Panel de chat"
      className="fixed inset-0 z-[70] sm:relative sm:inset-auto sm:z-auto w-full sm:w-[330px] h-[100dvh] sm:h-full flex flex-col bg-[#171b26] sm:bg-[#171b26]/98 border-l border-white/[0.08] shrink-0 animate-form-fade"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Modo de chat"
          className="flex items-center gap-1.5 rounded-[7px] bg-[#10131c] p-0.5 border border-white/[0.07]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'room'}
            onClick={() => onChangeTab('room')}
            className={`px-2.5 py-1.5 rounded-[5px] text-[11.5px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
              activeTab === 'room'
                ? 'bg-[#5865f2] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Hash className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="max-w-[90px] truncate">{activeSubchannel}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'dm'}
            onClick={() => onChangeTab('dm')}
            className={`px-2.5 py-1.5 rounded-[5px] text-[11.5px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
              activeTab === 'dm'
                ? 'bg-[#5865f2] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Lock className="w-3 h-3" aria-hidden="true" />
            <span>Privado</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel de chat"
          className="min-w-[28px] min-h-[28px] p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/[0.08] transition cursor-pointer flex items-center justify-center"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Subheader for DM recipient */}
      {activeTab === 'dm' && (
        <div className="px-4 py-2 bg-[#1e2333] border-b border-white/[0.06] text-[11.5px] text-slate-200">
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
        className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5"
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

      {/* Composer */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-white/[0.08] bg-[#121620]">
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
            className="flex-1 min-w-0 h-[38px] rounded-[6px] bg-[#1e1f22] px-3 text-[12.5px] text-white placeholder-[#9ca3b5] border border-white/[0.08] focus:border-[#5865f2] focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={
              sending || !draft.trim() || !roomConnected || (activeTab === 'dm' && !dmTarget)
            }
            aria-label="Enviar mensaje"
            className="w-[38px] h-[38px] rounded-[6px] bg-[#5865f2] hover:bg-[#4c58db] disabled:opacity-50 text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </aside>
  );
}
