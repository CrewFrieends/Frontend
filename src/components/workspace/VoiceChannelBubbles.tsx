import { Crown, Headphones, Plus } from 'lucide-react';
import type { StudyRoom } from '../../types/auth';

interface VoiceChannelBubblesProps {
  rooms: StudyRoom[];
  activeRoomId: string | null;
  currentUid: string;
  onSelectRoom: (room: StudyRoom) => void;
  onOpenCreateModal: () => void;
}

function getChannelInitials(name: string): string {
  const safe = (name || 'CR').trim();
  const words = safe.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return safe.slice(0, 2).toUpperCase();
}

export default function VoiceChannelBubbles({
  rooms,
  activeRoomId,
  currentUid,
  onSelectRoom,
  onOpenCreateModal,
}: VoiceChannelBubblesProps) {
  // Split voice channels symmetrically around the centered '+' bubble
  const midpoint = Math.ceil(rooms.length / 2);
  const leftRooms = rooms.slice(0, midpoint);
  const rightRooms = rooms.slice(midpoint);

  const renderBubble = (room: StudyRoom) => {
    const isActive = room.id === activeRoomId;
    const isHost = room.hostUid === currentUid;
    const memberCount = Array.isArray(room.participants) ? room.participants.length : 0;

    return (
      <button
        key={room.id}
        type="button"
        onClick={() => onSelectRoom(room)}
        aria-pressed={isActive}
        title={`${room.name} (${memberCount} integrantes)`}
        className={`group relative flex items-center gap-2.5 rounded-full pl-1.5 pr-3.5 py-1.5 border transition-all duration-150 shrink-0 cursor-pointer ${
          isActive
            ? 'bg-[#5865f2]/25 border-[#5865f2] text-white shadow-[0_0_20px_rgba(88,101,242,0.35)]'
            : 'bg-[#1a2030]/85 border-white/[0.1] text-slate-200 hover:border-[#5a9bff]/60 hover:bg-[#222a3f]'
        }`}
      >
        <span
          className={`relative w-[34px] h-[34px] rounded-full flex items-center justify-center text-[11.5px] font-bold shrink-0 ${
            isActive
              ? 'bg-[#5865f2] text-white'
              : 'bg-[#2c3347] text-[#9bbcff] group-hover:bg-[#38425c]'
          }`}
        >
          {getChannelInitials(room.name)}
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#0b1324] border border-white/15 flex items-center justify-center"
          >
            <Headphones className="w-2.5 h-2.5 text-[#4ade80]" />
          </span>
        </span>

        <span className="text-left leading-tight max-w-[130px]">
          <span className="flex items-center gap-1 text-[12px] font-semibold truncate">
            <span className="truncate">{room.name}</span>
            {isHost && (
              <Crown
                className="w-3 h-3 text-amber-400 shrink-0"
                aria-label="Anfitrión"
              />
            )}
          </span>
          <span className="block text-[10px] text-slate-400">
            {memberCount}{' '}
            {memberCount === 1 ? 'miembro' : 'miembros'}
          </span>
        </span>
      </button>
    );
  };

  return (
    <section
      aria-label="Canales de voz"
      className="relative z-30 w-full border-b border-white/[0.08] bg-[#081226]/85 backdrop-blur-md px-4 sm:px-6 py-2.5 shrink-0"
    >
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {/* Left half of voice channel bubbles (aligned toward the center '+') */}
        <div className="flex items-center justify-end gap-2.5 overflow-x-auto no-scrollbar py-0.5">
          {leftRooms.length > 0 ? (
            leftRooms.map(renderBubble)
          ) : (
            <span className="hidden sm:inline text-[11.5px] text-slate-400 pr-2">
              Crea tu primer canal de voz →
            </span>
          )}
        </div>

        {/* Exact CENTER '+' circular bubble to add new voice channels */}
        <button
          type="button"
          onClick={onOpenCreateModal}
          aria-label="Agregar nuevo canal de voz o unirse por código"
          title="Agregar nuevo canal de voz"
          className="w-[46px] h-[46px] rounded-full bg-[#5865f2] hover:bg-[#4c58db] active:scale-95 text-white flex items-center justify-center shadow-[0_0_24px_rgba(88,101,242,0.55)] ring-4 ring-[#5865f2]/20 transition cursor-pointer shrink-0"
        >
          <Plus className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
        </button>

        {/* Right half of voice channel bubbles */}
        <div className="flex items-center justify-start gap-2.5 overflow-x-auto no-scrollbar py-0.5">
          {rightRooms.length > 0 ? (
            rightRooms.map(renderBubble)
          ) : rooms.length === 0 ? (
            <span className="hidden sm:inline text-[11.5px] text-slate-400 pl-2">
              Tus salas aparecerán aquí como burbujas
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
