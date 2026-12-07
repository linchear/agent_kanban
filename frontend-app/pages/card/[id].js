import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '../_layout';
import ConfirmModal from '../../components/ConfirmModal';
import useLiveUpdates from '../../components/useLiveUpdates';
import Markdown from '../../components/Markdown';
import { titleFor } from '../../components/markdownText';
import { API } from '../../lib/config';
import { STATUSES, statusKey, statusLabel } from '../../lib/status';
import { formatDateTime } from '../../lib/dates';

export default function CardDetail() {
  const router = useRouter();
  const { id } = router.query;
  const [card, setCard] = useState(null);
  const [projects, setProjects] = useState([]);
  const [allCards, setAllCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ title: '', owner: '', description: '', status: 'backlog', category: '', projectId: '' });
  const [formError, setFormError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [commentForm, setCommentForm] = useState({ author: '', content: '' });
  const [commentError, setCommentError] = useState(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('kanban-comment-author');
      if (saved) setCommentForm(f => ({ ...f, author: saved }));
    } catch (e) { /* storage unavailable */ }
  }, []);

  const load = useCallback(async (isRefresh = false) => {
    if (!id) return;
    try {
      const [cardRes, projectsRes, allRes] = await Promise.all([
        fetch(`${API}/cards/${id}`),
        fetch(`${API}/projects`),
        fetch(`${API}/cards`),
      ]);
      if (cardRes.status === 404 && isRefresh) {
        setError('This card has been deleted.');
        return;
      }
      if (!cardRes.ok) throw new Error('Failed to fetch card');
      setCard(await cardRes.json());
      if (projectsRes.ok) setProjects(await projectsRes.json());
      if (allRes.ok) setAllCards(await allRes.json());
    } catch (err) {
      if (!isRefresh) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const live = useLiveUpdates(() => load(true));

  const startEdit = () => {
    setForm({
      title: card.title || '',
      owner: card.owner || '',
      description: card.description || '',
      status: statusKey(card.status),
      category: card.category || '',
      projectId: card.projectId ? String(card.projectId) : '',
    });
    setFormError(null);
    setEditing(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.projectId) {
      setFormError('A card must belong to a project.');
      return;
    }
    try {
      const res = await fetch(`${API}/cards/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, projectId: Number(form.projectId) }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to save card');
      }
      setCard(await res.json());
      setEditing(false);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleDelete = async () => {
    try {
      const res = await fetch(`${API}/cards/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete card');
      router.push('/kanban');
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirmDelete(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    setCommentError(null);
    try {
      const res = await fetch(`${API}/cards/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author: commentForm.author.trim(), content: commentForm.content.trim() }),
      });
      if (!res.ok) throw new Error('Failed to add comment');
      try { window.localStorage.setItem('kanban-comment-author', commentForm.author.trim()); } catch (err) { /* ignore */ }
      const added = await res.json();
      setCard(c => ({ ...c, comments: [...(c.comments || []), added] }));
      setCommentForm(f => ({ ...f, content: '' }));
    } catch (err) {
      setCommentError(err.message);
    }
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (error) return <div className="error">{error}</div>;
  if (!card) return <div className="error">Card not found</div>;

  const parent = card.parentId ? allCards.find(c => c.id === card.parentId) : null;
  const children = allCards.filter(c => c.parentId === card.id);
  const projectName = projects.find(p => p.id === card.projectId)?.name;

  return (
    <Layout live={live}>
      <div className="container narrow">
        <Head>
          <title>{titleFor(card)} - Agent Kanban</title>
        </Head>

        {editing ? (
          <form className="panel card-detail" onSubmit={handleSave}>
            <h1>Edit Card</h1>
            <label className="field">Title
              <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
            </label>
            <label className="field">Description
              <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required />
              <span className="hint">Markdown supported: headings, lists, tables, task lists, code blocks, links.</span>
            </label>
            <label className="field">Owner
              <input value={form.owner} onChange={e => setForm({ ...form, owner: e.target.value })} required />
            </label>
            <label className="field">Status
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map(s => <option key={s} value={s}>{statusLabel(s)}</option>)}
              </select>
            </label>
            <label className="field">Category (optional, free-form)
              <input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} />
            </label>
            <label className="field">Project
              <select value={form.projectId} onChange={e => setForm({ ...form, projectId: e.target.value })} required>
                <option value="" disabled>Select a project...</option>
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            {formError && <p className="form-error">{formError}</p>}
            <div className="actions">
              <button type="submit" className="btn primary">Save</button>
              <button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </form>
        ) : (
          <div className="panel card-detail">
            <div className="title-row">
              <h1>{titleFor(card)}</h1>
              <span className={`status ${statusKey(card.status)}`}>{statusLabel(card.status)}</span>
            </div>
            <dl className="facts">
              <dt>Owner</dt>
              <dd>{card.owner || '-'}</dd>
              <dt>Project</dt>
              <dd>
                {card.projectId ? (
                  <Link href={`/project/${card.projectId}`}>{projectName || `Project ${card.projectId}`}</Link>
                ) : (
                  <span className="muted">None - please assign a project</span>
                )}
              </dd>
              <dt>Category</dt>
              <dd>{card.category || <span className="muted">None</span>}</dd>
              {card.parentId && (
                <>
                  <dt>Parent</dt>
                  <dd>
                    <Link href={`/card/${card.parentId}`}>
                      {parent ? titleFor(parent) : `Card ${card.parentId}`}
                    </Link>
                  </dd>
                </>
              )}
              <dt>Created</dt>
              <dd>{formatDateTime(card.createdAt)}</dd>
              <dt>Updated</dt>
              <dd>{formatDateTime(card.updatedAt)}</dd>
            </dl>

            <h2 className="section-label">Description</h2>
            <div className="description-body">
              {card.description ? <Markdown>{card.description}</Markdown> : <span className="muted">None</span>}
            </div>

            {children.length > 0 && (
              <>
                <h2 className="section-label">Sub-tasks ({children.length})</h2>
                <ul className="subtasks">
                  {children.map(ch => (
                    <li key={ch.id}>
                      <Link href={`/card/${ch.id}`}>{titleFor(ch)}</Link>
                      <span className={`status small ${statusKey(ch.status)}`}>{statusLabel(ch.status)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <div className="actions">
              <button className="btn primary" onClick={startEdit}>Edit</button>
              <button className="btn ghost-danger" onClick={() => setConfirmDelete(true)}>Delete</button>
            </div>
          </div>
        )}

        <section className="comments">
          <h2>Comments ({(card.comments || []).length})</h2>
          {(card.comments || []).length === 0 && <p className="muted">No comments yet.</p>}
          <ul className="comment-list">
            {(card.comments || []).map(cm => (
              <li key={cm.id}>
                <Link href={`/card/${card.id}/comment/${cm.id}`} className="comment-link">
                  <span className="comment-meta">
                    <strong>{cm.author || 'unknown'}</strong>
                    <span>{formatDateTime(cm.createdAt)}</span>
                  </span>
                  <span className="comment-text">
                    {cm.content && cm.content.length > 200 ? `${cm.content.slice(0, 200).trimEnd()}...` : cm.content}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <form className="comment-form" onSubmit={handleAddComment}>
            <label className="field">Author
              <input value={commentForm.author} onChange={e => setCommentForm({ ...commentForm, author: e.target.value })} required />
            </label>
            <label className="field">Comment
              <textarea value={commentForm.content} onChange={e => setCommentForm({ ...commentForm, content: e.target.value })} required />
            </label>
            {commentError && <p className="form-error">{commentError}</p>}
            <button type="submit" className="btn primary">Add comment</button>
          </form>
        </section>

        <ConfirmModal
          open={confirmDelete}
          title="Delete card?"
          message={`"${titleFor(card)}" will be permanently deleted. This cannot be undone.`}
          confirmLabel="Delete card"
          danger
          onConfirm={handleDelete}
          onCancel={() => setConfirmDelete(false)}
        />

        <style jsx>{`
          .card-detail {
            overflow-wrap: anywhere;
          }

          .title-row {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 14px;
            margin-bottom: 18px;
          }

          .title-row h1 {
            margin: 0;
            font-size: 24px;
          }

          .title-row .status {
            margin-top: 5px;
          }

          .facts {
            padding: 14px 16px;
            border-radius: var(--radius);
            background: var(--surface-sunken);
            font-size: 14px;
          }

          .section-label {
            margin: 24px 0 8px;
            color: var(--text-3);
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 0.06em;
            text-transform: uppercase;
          }

          .description-body {
            padding: 14px 16px;
            border: 1px solid var(--border);
            border-radius: var(--radius);
          }

          .subtasks {
            list-style: none;
            margin: 0;
            padding: 0;
          }

          .subtasks li {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 10px;
            margin-bottom: 8px;
            padding: 8px 12px;
            border: 1px solid var(--border);
            border-radius: var(--radius-sm);
          }

          .subtasks :global(a) {
            color: var(--accent);
          }

          .comments {
            margin-top: 32px;
          }

          .comments h2 {
            margin-top: 0;
          }

          .comment-list {
            list-style: none;
            margin: 0 0 20px;
            padding: 0;
          }

          .comment-list li {
            margin-bottom: 10px;
          }

          .comment-list :global(.comment-link) {
            display: block;
            padding: 12px 16px;
            border: 1px solid var(--border);
            border-radius: var(--radius);
            background: var(--surface);
            box-shadow: var(--shadow-sm);
            text-decoration: none;
            overflow-wrap: anywhere;
            transition: border-color 0.15s, box-shadow 0.15s;
          }

          .comment-list :global(.comment-link:hover) {
            border-color: var(--accent);
            box-shadow: var(--shadow-md);
          }

          .comment-meta {
            display: flex;
            justify-content: space-between;
            gap: 10px;
            margin-bottom: 4px;
            color: var(--text-3);
            font-size: 12px;
          }

          .comment-meta strong {
            color: var(--text);
            font-size: 13px;
          }

          .comment-text {
            display: block;
            font-size: 14px;
            white-space: pre-wrap;
          }

          .comment-form {
            padding: 18px 20px;
            border: 1px solid var(--border);
            border-radius: var(--radius-lg);
            background: var(--surface);
            box-shadow: var(--shadow-sm);
          }

          .comment-form textarea {
            min-height: 80px;
          }
        `}</style>
      </div>
    </Layout>
  );
}
