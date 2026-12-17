import { useRef } from 'react';
import { Clock, Loader2, PhoneOff, PlusCircle } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface MeetingEndingPromptProps {
  visible: boolean;
  remainingFormatted: string;
  isHost: boolean;
  extending: boolean;
  onExtend30Min: () => void;
  onLetFinish: () => void;
  onEndNow: () => void;
}

/**
 * Centered prompt displayed 5 minutes before scheduled end time.
 * Suggests extending by +30 minutes or ending when the 5 minutes expire.
 */
export default function MeetingEndingPrompt({
  visible,
  remainingFormatted,
  isHost,
  extending,
  onExtend30Min,
  onLetFinish,
  onEndNow,
}: MeetingEndingPromptProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(dialogRef, visible, onLetFinish);

  if (!visible) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="ending-prompt-title"
      className="fixed inset-0 z-[75] flex items-center justify-center p-4"
    >
      <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" aria-hidden="true" />

      <div
        ref={dialogRef}
        className="relative z-10 w-full max-w-[460px] rounded-[14px] bg-[#252830] border border-amber-400/45 shadow-[0_28px_80px_rgba(0,0,0,0.8)] p-6 text-center animate-form-fade"
      >
        <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
          <Clock className="w-6 h-6" aria-hidden="true" />
        </div>

        <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300">
          AVISO DE FINALIZACIÓN · {remainingFormatted} RESTANTES
        </p>
        <h2 id="ending-prompt-title" className="mt-1.5 text-[20px] font-bold text-white">
          La reunión terminará en menos de 5 minutos
        </h2>
        <p className="mt-2 text-[13px] text-[#c2c7d4] leading-relaxed">
          {isHost
            ? '¿Deseas continuar y extender la reunión 30 minutos más, o prefieres finalizarla cuando se cumpla el tiempo?'
            : 'El anfitrión puede extender la sesión 30 minutos más o permitir que finalice al completarse el temporizador.'}
        </p>

        {isHost ? (
          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              disabled={extending}
              onClick={onExtend30Min}
              className="w-full h-[42px] rounded-[7px] bg-[#5865f2] hover:bg-[#4c58db] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              {extending ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Sí, extender 30 minutos más</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onLetFinish}
                className="h-[39px] rounded-[7px] bg-white/[0.08] hover:bg-white/[0.14] text-slate-100 text-[12.5px] font-semibold transition cursor-pointer"
              >
                Acabar en 5 min
              </button>
              <button
                type="button"
                onClick={onEndNow}
                className="h-[39px] rounded-[7px] bg-[#dc2626]/90 hover:bg-[#b91c1c] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Terminar ya</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onLetFinish}
            className="mt-5 w-full h-[40px] rounded-[7px] bg-white/[0.1] hover:bg-white/[0.16] text-white text-[13px] font-semibold transition cursor-pointer"
          >
            Entendido
          </button>
        )}
      </div>
    </div>
  );
}
