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

const STATUSES = ['needs-feedback', 'backlog', 'todo', 'in-progress', 'done', 'cancel'];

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
      status: STATUSES.includes(card.status) ? card.status : 'backlog',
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
      <div className="container">
        <Head>
          <title>{titleFor(card)} - Agent Kanban</title>
        </Head>

        {editing ? (
          <form className="card-detail" onSubmit={handleSave}>
            <h1>Edit Card</h1>
            <label>Title
              <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
            </label>
            <label>Description
              <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required />
              <span className="hint">Markdown supported: headings, lists, tables, task lists, code blocks, links.</span>
            </label>
            <label>Owner
              <input value={form.owner} onChange={e => setForm({ ...form, owner: e.target.value })} required />
            </label>
            <label>Status
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label>Category (optional, free-form)
              <input value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} />
            </label>
            <label>Project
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
          <div className="card-detail">
            <h1>{titleFor(card)}</h1>
            <div className="description">
              <strong>Description:</strong>
              <div className="description-body">
                {card.description ? <Markdown>{card.description}</Markdown> : <span className="muted">None</span>}
              </div>
            </div>
            <p><strong>Owner:</strong> {card.owner}</p>
            <p><strong>Status:</strong>
              <span className={`status ${card.status}`}>{card.status || 'backlog'}</span>
            </p>
            <p><strong>Category:</strong> {card.category || 'None'}</p>
            <p><strong>Project:</strong> {projectName || (card.projectId ? `Project ${card.projectId}` : 'None - please assign a project')}</p>
            {card.parentId && (
              <p><strong>Parent:</strong>{' '}
                <Link href={`/card/${card.parentId}`}>
                  {parent ? titleFor(parent) : `Card ${card.parentId}`}
                </Link>
              </p>
            )}
            {children.length > 0 && (
              <div>
                <strong>Sub-tasks ({children.length}):</strong>
                <ul className="subtasks">
                  {children.map(ch => (
                    <li key={ch.id}>
                      <Link href={`/card/${ch.id}`}>{titleFor(ch)}</Link>
                      <span className={`status ${ch.status}`}>{ch.status || 'backlog'}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p><strong>Created:</strong> {new Date(card.createdAt).toLocaleString()}</p>
            <p><strong>Updated:</strong> {new Date(card.updatedAt).toLocaleString()}</p>
            <div className="actions">
              <button className="btn primary" onClick={startEdit}>Edit</button>
              <button className="btn danger" onClick={() => setConfirmDelete(true)}>Delete</button>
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
                    <span>{new Date(cm.createdAt).toLocaleString()}</span>
                  </span>
                  <span className="comment-text">
                    {cm.content && cm.content.length > 200 ? `${cm.content.slice(0, 200).trimEnd()}...` : cm.content}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <form className="comment-form" onSubmit={handleAddComment}>
            <label>Author
              <input value={commentForm.author} onChange={e => setCommentForm({ ...commentForm, author: e.target.value })} required />
            </label>
            <label>Comment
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
          .container {
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
          }

          .card-detail {
            overflow-wrap: anywhere;
          }

          label {
            display: block;
            margin-bottom: 14px;
            font-weight: bold;
          }

          input, textarea, select {
            display: block;
            width: 100%;
            margin-top: 4px;
            padding: 8px;
            border: 1px solid #ccc;
            border-radius: 4px;
            font: inherit;
            box-sizing: border-box;
          }

          textarea { min-height: 90px; }

          .form-error { color: #c62828; }

          .actions { display: flex; gap: 10px; margin-top: 20px; }

          .comments {
            margin-top: 30px;
          }

          .muted { color: #888; }

          .description-body {
            margin: 6px 0 14px;
            padding: 12px 14px;
            background: white;
            border: 1px solid #e0e0e0;
            border-radius: 6px;
          }

          .hint {
            display: block;
            margin-top: 4px;
            color: #888;
            font-size: 12px;
            font-weight: normal;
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
            background: white;
            border: 1px solid #ddd;
            border-radius: 8px;
            padding: 12px 16px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.05);
            text-decoration: none;
            overflow-wrap: anywhere;
          }

          .comment-list :global(.comment-link:hover) {
            border-color: #2196F3;
          }

          .comment-meta {
            display: flex;
            justify-content: space-between;
            gap: 10px;
            font-size: 13px;
            color: #666;
            margin-bottom: 4px;
          }

          .comment-text {
            display: block;
            white-space: pre-wrap;
          }

          .comment-form {
            background: white;
            border: 1px solid #ddd;
            border-radius: 8px;
            padding: 16px;
          }

          .subtasks {
            margin: 6px 0 16px;
            padding-left: 20px;
          }

          .subtasks li {
            margin-bottom: 6px;
          }

          .btn {
            padding: 8px 16px;
            border: 1px solid #ccc;
            border-radius: 4px;
            background: white;
            cursor: pointer;
          }
          .btn.primary { background: #2196F3; border-color: #2196F3; color: white; }
          .btn.danger { background: #e53935; border-color: #e53935; color: white; }

          .status {
            display: inline-block;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 12px;
            font-weight: bold;
            margin-left: 10px;
          }

          .status.needs-feedback { background: #fce4ec; color: #d81b60; }
          .status.backlog { background: #e3f2fd; color: #1976d2; }
          .status.todo { background: #fff3e0; color: #ef6c00; }
          .status.in-progress { background: #fff8e1; color: #ff8f00; }
          .status.done { background: #e8f5e9; color: #388e3c; }
        `}</style>
      </div>
    </Layout>
  );
}
