import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import Markdown from './Markdown';
import { titleFor } from './markdownText';

const STATUS_LABELS = {
  'needs-feedback': 'Needs Feedback',
  backlog: 'Backlog',
  todo: 'To Do',
  'in-progress': 'In Progress',
  done: 'Done',
  cancel: 'Cancelled',
};

/**
 * Pop-up with the full details of a card (all text, relationships and comments).
 * Closes on Escape, backdrop click or the Close button.
 */
export default function CardDetailsModal({ card, cards = [], projects = [], onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    if (!card) return undefined;
    const onKey = e => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    closeRef.current?.focus({ preventScroll: true });
    return () => document.removeEventListener('keydown', onKey);
  }, [card ? card.id : null, onClose]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!card) return null;

  const status = card.status || 'backlog';
  const project = projects.find(p => p.id === card.projectId);
  const parent = card.parentId ? cards.find(c => c.id === card.parentId) : null;
  const children = cards.filter(c => c.parentId === card.id);
  const comments = card.comments || [];
  const label = titleFor;

  return (
    <div className="backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="details-title">
        <div className="head">
          <h2 id="details-title">{label(card)}</h2>
          <span className={`status ${status}`}>{STATUS_LABELS[status] || status}</span>
        </div>

        <dl className="facts">
          <dt>Owner</dt>
          <dd>{card.owner || '-'}</dd>
          <dt>Project</dt>
          <dd>{project ? project.name : card.projectId ? `Project ${card.projectId}` : '-'}</dd>
          <dt>Category</dt>
          <dd>{card.category || '-'}</dd>
          {card.parentId && (
            <>
              <dt>Parent</dt>
              <dd>
                <Link href={`/card/${card.parentId}`}>{parent ? label(parent) : `Card ${card.parentId}`}</Link>
              </dd>
            </>
          )}
          <dt>Created</dt>
          <dd>{card.createdAt ? new Date(card.createdAt).toLocaleString() : '-'}</dd>
          <dt>Updated</dt>
          <dd>{card.updatedAt ? new Date(card.updatedAt).toLocaleString() : '-'}</dd>
        </dl>

        <h3>Description</h3>
        <div className="description">
          {card.description ? <Markdown>{card.description}</Markdown> : 'No description.'}
        </div>

        {children.length > 0 && (
          <>
            <h3>Sub-tasks ({children.length})</h3>
            <ul className="plain">
              {children.map(ch => (
                <li key={ch.id}>
                  <Link href={`/card/${ch.id}`}>{label(ch)}</Link>
                  <span className={`status small ${ch.status || 'backlog'}`}>{ch.status || 'backlog'}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        <h3>Comments ({comments.length})</h3>
        {comments.length === 0 ? (
          <p className="muted">No comments yet.</p>
        ) : (
          <ul className="plain comments">
            {comments.map(cm => (
              <li key={cm.id}>
                <div className="meta">
                  <strong>{cm.author || 'unknown'}</strong>
                  <span>{cm.createdAt ? new Date(cm.createdAt).toLocaleString() : ''}</span>
                </div>
                <div className="comment-text">{cm.content}</div>
              </li>
            ))}
          </ul>
        )}

        <div className="actions">
          <Link href={`/card/${card.id}`} className="btn primary">Open card page</Link>
          <button ref={closeRef} type="button" className="btn" onClick={onClose}>Close</button>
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
          max-width: 640px;
          max-height: 85vh;
          overflow-y: auto;
          overflow-wrap: anywhere;
        }

        .head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 16px;
        }

        .head h2 {
          margin: 0;
          color: #333;
          font-size: 22px;
        }

        .modal h3 {
          margin: 20px 0 8px;
          color: #555;
          font-size: 15px;
        }

        .facts {
          display: grid;
          grid-template-columns: max-content 1fr;
          gap: 4px 16px;
          margin: 0;
        }

        .facts dt {
          color: #888;
          font-size: 13px;
        }

        .facts dd {
          margin: 0;
        }

        .modal :global(a) {
          color: #2196f3;
        }

        .description {
          background: #f5f5f5;
          border-radius: 4px;
          padding: 12px;
        }

        .plain {
          list-style: none;
          margin: 0;
          padding: 0;
        }

        .plain li {
          margin-bottom: 8px;
        }

        .comments li {
          border: 1px solid #e0e0e0;
          border-radius: 6px;
          padding: 8px 12px;
        }

        .meta {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          font-size: 12px;
          color: #666;
        }

        .comment-text {
          white-space: pre-wrap;
        }

        .muted {
          color: #888;
          margin: 0;
        }

        .status {
          flex-shrink: 0;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: bold;
        }

        .status.small {
          margin-left: 8px;
          font-size: 11px;
          padding: 2px 6px;
        }

        .status.needs-feedback { background: #fce4ec; color: #d81b60; }
        .status.backlog { background: #e3f2fd; color: #1976d2; }
        .status.todo { background: #fff3e0; color: #ef6c00; }
        .status.in-progress { background: #fff8e1; color: #ff8f00; }
        .status.done { background: #e8f5e9; color: #388e3c; }
        .status.cancel { background: #eeeeee; color: #757575; }

        .actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 24px;
        }

        .actions :global(.btn) {
          padding: 8px 16px;
          border: 1px solid #ccc;
          border-radius: 4px;
          background: white;
          color: #333;
          cursor: pointer;
          font: inherit;
          text-decoration: none;
        }

        .actions :global(.btn.primary) {
          background: #2196f3;
          border-color: #2196f3;
          color: white;
        }
      `}</style>
    </div>
  );
}
