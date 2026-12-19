import { useRef } from 'react';
import { AlertTriangle, Loader2, LogOut, Trash2 } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  secondaryNote?: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'logout';
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

/**
 * Centered Confirmation Modal — Jakob Nielsen Heuristic #5 (Error Prevention) & WCAG 2.2 AA.
 * Focuses the safe Cancel button by default and supports Escape to dismiss.
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  secondaryNote,
  confirmLabel,
  cancelLabel = 'Cancelar',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useFocusTrap(
    dialogRef,
    open,
    loading ? undefined : onCancel,
    cancelBtnRef
  );

  if (!open) return null;

  const Icon = variant === 'logout' ? LogOut : variant === 'warning' ? AlertTriangle : Trash2;
  const iconColors =
    variant === 'warning'
      ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
      : 'bg-[#ef4444]/15 border-[#ef4444]/35 text-[#ff7b82]';
  const confirmColors =
    variant === 'warning'
      ? 'bg-amber-500 hover:bg-amber-400 text-[#0b1020]'
      : 'bg-[#dc2626] hover:bg-[#b91c1c] text-white';

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      className="fixed inset-0 z-[95] flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={() => {
          if (!loading) onCancel();
        }}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        className="relative z-10 w-full max-w-[430px] rounded-[14px] bg-[#252830] border border-white/[0.12] shadow-[0_28px_80px_rgba(0,0,0,0.82)] p-6 text-center animate-form-fade"
      >
        <div
          className={`mx-auto w-12 h-12 rounded-full border flex items-center justify-center ${iconColors}`}
        >
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>

        <h2
          id="confirm-dialog-title"
          className="mt-4 text-[19px] font-bold text-white tracking-[-0.01em]"
        >
          {title}
        </h2>

        <p
          id="confirm-dialog-desc"
          className="mt-2 text-[13px] text-[#c2c7d4] leading-relaxed"
        >
          {description}
        </p>

        {secondaryNote && (
          <p className="mt-3 rounded-[8px] bg-[#1a1d24] border border-white/[0.08] px-3.5 py-2.5 text-[11.5px] text-[#9bbcff] leading-relaxed">
            {secondaryNote}
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="h-[41px] rounded-[7px] bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-[13px] font-semibold text-white transition cursor-pointer disabled:opacity-60"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`h-[41px] rounded-[7px] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 ${confirmColors}`}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
