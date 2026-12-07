import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import Markdown from './Markdown';
import { titleFor } from './markdownText';
import { statusKey, statusLabel } from '../lib/status';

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

  const status = statusKey(card.status);
  const project = projects.find(p => p.id === card.projectId);
  const parent = card.parentId ? cards.find(c => c.id === card.parentId) : null;
  const children = cards.filter(c => c.parentId === card.id);
  const comments = card.comments || [];
  const label = titleFor;

  return (
    <div className="backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal details" role="dialog" aria-modal="true" aria-labelledby="details-title">
        <div className="head">
          <h2 id="details-title">{label(card)}</h2>
          <span className={`status ${status}`}>{statusLabel(status)}</span>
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
            <ul className="plain subtasks">
              {children.map(ch => (
                <li key={ch.id}>
                  <Link href={`/card/${ch.id}`}>{label(ch)}</Link>
                  <span className={`status small ${statusKey(ch.status)}`}>{statusLabel(ch.status)}</span>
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

        .details {
          max-width: 660px;
          max-height: 85vh;
          overflow-y: auto;
          overflow-wrap: anywhere;
        }

        .head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 14px;
          margin-bottom: 18px;
        }

        .head h2 {
          margin: 0;
          font-size: 21px;
        }

        .head .status {
          margin-top: 3px;
        }

        .details h3 {
          margin: 22px 0 8px;
          color: var(--text-3);
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }

        .facts {
          padding: 14px 16px;
          border-radius: var(--radius);
          background: var(--surface-sunken);
          font-size: 14px;
        }

        .description {
          padding: 14px 16px;
          border: 1px solid var(--border);
          border-radius: var(--radius);
          font-size: 14px;
        }

        .plain {
          list-style: none;
          margin: 0;
          padding: 0;
        }

        .plain li {
          margin-bottom: 8px;
        }

        .subtasks li {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 10px;
          padding: 8px 12px;
          border: 1px solid var(--border);
          border-radius: var(--radius-sm);
        }

        .subtasks :global(a) {
          color: var(--accent);
        }

        .comments li {
          padding: 10px 14px;
          border: 1px solid var(--border);
          border-radius: var(--radius);
        }

        .meta {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 2px;
          color: var(--text-3);
          font-size: 12px;
        }

        .meta strong {
          color: var(--text);
          font-size: 13px;
        }

        .comment-text {
          font-size: 14px;
          white-space: pre-wrap;
        }

        .muted {
          margin: 0;
        }

        .actions {
          justify-content: flex-end;
        }
      `}</style>
    </div>
  );
}
