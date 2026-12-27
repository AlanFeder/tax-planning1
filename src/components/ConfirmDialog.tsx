import { useEffect, useRef } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = ref.current;
    if (!dialog) return;
    const val = dialog.returnValue;
    dialog.returnValue = '';
    if (val === 'confirm') {
      onConfirm();
    } else {
      onCancel();
    }
  };

  return (
    <dialog ref={ref} aria-labelledby="confirm-dialog-title" onClose={handleClose}>
      <h1 id="confirm-dialog-title" className="dialog-title">
        {title}
      </h1>
      <p className="dialog-body">{description}</p>
      <form method="dialog" className="dialog-actions">
        <button
          type="submit"
          value="cancel"
          className="btn btn-secondary"
          autoFocus={destructive}
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          value="confirm"
          className={destructive ? 'btn btn-danger' : 'btn btn-primary'}
          autoFocus={!destructive}
        >
          {confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
