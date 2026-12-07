import React, { useEffect, useRef } from 'react';

/**
 * Themed confirmation dialog, used instead of window.confirm().
 * Closes on Escape, backdrop click or Cancel; confirm runs onConfirm.
 */
export default function ConfirmModal({
  open,
  title = 'Are you sure?',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    cancelRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="backdrop" onMouseDown={e => e.target === e.currentTarget && onCancel()}>
      <div className="modal confirm" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">{title}</h2>
        {message && <p className="message">{message}</p>}
        <div className="actions">
          <button ref={cancelRef} type="button" className="btn" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'danger' : 'primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {confirmLabel}
          </button>
        </div>
      </div>

      <style jsx>{`

        .confirm {
          max-width: 420px;
        }

        .confirm h2 {
          margin: 0 0 10px;
          font-size: 19px;
        }

        .message {
          margin: 0;
          color: var(--text-2);
          overflow-wrap: anywhere;
        }

        .actions {
          justify-content: flex-end;
        }
      `}</style>
    </div>
  );
}
