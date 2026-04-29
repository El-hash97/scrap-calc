'use client';

interface Props {
  open: boolean;
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function Modal({ open, title, body, confirmLabel = 'Konfirmasi', danger = false, onConfirm, onClose }: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="card w-full max-w-sm flex flex-col gap-4">
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-sm text-fade">{body}</p>
        <div className="flex gap-2 justify-end">
          <button className="btn-secondary btn-sm" onClick={onClose}>Batal</button>
          <button className={danger ? 'btn-danger btn-sm' : 'btn-primary btn-sm'} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
