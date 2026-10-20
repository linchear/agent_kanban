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
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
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
        .backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.45);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          z-index: 1000;
        }

        .modal {
          background: white;
          border-radius: 8px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
          padding: 24px;
          width: 100%;
          max-width: 420px;
        }

        .modal h2 {
          margin: 0 0 12px 0;
          color: #333;
          font-size: 20px;
        }

        .message {
          margin: 0 0 24px 0;
          color: #666;
          overflow-wrap: anywhere;
        }

        .actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
        }

        .btn {
          padding: 8px 16px;
          border: 1px solid #ccc;
          border-radius: 4px;
          background: white;
          cursor: pointer;
          font: inherit;
        }

        .btn:disabled {
          opacity: 0.6;
          cursor: default;
        }

        .btn.primary {
          background: #2196f3;
          border-color: #2196f3;
          color: white;
        }

        .btn.danger {
          background: #e53935;
          border-color: #e53935;
          color: white;
        }
      `}</style>
    </div>
  );
}
