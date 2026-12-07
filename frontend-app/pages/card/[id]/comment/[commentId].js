import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '../../../_layout';
import useLiveUpdates from '../../../../components/useLiveUpdates';
import { titleFor } from '../../../../components/markdownText';
import { API } from '../../../../lib/config';
import { formatDateTime } from '../../../../lib/dates';

export default function CommentDetail() {
  const router = useRouter();
  const { id, commentId } = router.query;
  const [comment, setComment] = useState(null);
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (isRefresh = false) => {
    if (!id || !commentId) return;
    try {
      const [commentRes, cardRes] = await Promise.all([
        fetch(`${API}/cards/${id}/comments/${commentId}`),
        fetch(`${API}/cards/${id}`),
      ]);
      if (!commentRes.ok) {
        if (isRefresh) setError('This comment has been deleted.');
        else throw new Error('Comment not found');
        return;
      }
      setComment(await commentRes.json());
      if (cardRes.ok) setCard(await cardRes.json());
    } catch (err) {
      if (!isRefresh) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, commentId]);

  useEffect(() => {
    load();
  }, [load]);

  const live = useLiveUpdates(() => load(true));

  if (loading) return <div className="loading">Loading...</div>;
  if (error) return <div className="error">{error}</div>;

  const cardTitle = card ? titleFor(card) : `Card ${id}`;
  const siblings = card?.comments || [];
  const index = siblings.findIndex(c => String(c.id) === String(commentId));
  const prev = index > 0 ? siblings[index - 1] : null;
  const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;

  return (
    <Layout live={live}>
      <div className="container narrow">
        <Head>
          <title>Comment by {comment.author} - Agent Kanban</title>
        </Head>

        <p className="crumbs">
          <Link href={`/card/${id}`}>&larr; {cardTitle}</Link>
        </p>

        <div className="panel comment-detail">
          <h1>Comment</h1>
          <dl className="facts">
            <dt>Author</dt>
            <dd>{comment.author || 'unknown'}</dd>
            <dt>Posted</dt>
            <dd>{formatDateTime(comment.createdAt)}</dd>
            <dt>Card</dt>
            <dd><Link href={`/card/${id}`}>{cardTitle}</Link></dd>
          </dl>
          <div className="content">{comment.content}</div>

          {siblings.length > 1 && (
            <div className="pager">
              {prev ? <Link href={`/card/${id}/comment/${prev.id}`}>&larr; Previous comment</Link> : <span />}
              {next ? <Link href={`/card/${id}/comment/${next.id}`}>Next comment &rarr;</Link> : <span />}
            </div>
          )}
        </div>

        <style jsx>{`

          .comment-detail {
            overflow-wrap: anywhere;
          }

          .comment-detail h1 {
            margin-bottom: 16px;
            font-size: 22px;
          }

          .facts {
            font-size: 14px;
          }

          .content {
            margin-top: 20px;
            padding: 16px 18px;
            border-radius: var(--radius);
            background: var(--surface-sunken);
            white-space: pre-wrap;
          }

          .pager {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            margin-top: 20px;
            font-size: 14px;
          }

          .pager :global(a) {
            color: var(--accent);
          }
        `}</style>
      </div>
    </Layout>
  );
}
