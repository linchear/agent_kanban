import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '../../../_layout';
import useLiveUpdates from '../../../../components/useLiveUpdates';
import { titleFor } from '../../../../components/markdownText';
import { API } from '../../../../lib/config';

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
      <div className="container">
        <Head>
          <title>Comment by {comment.author} - Agent Kanban</title>
        </Head>

        <p className="crumbs">
          <Link href={`/card/${id}`}>&larr; {cardTitle}</Link>
        </p>

        <div className="comment-detail">
          <h1>Comment</h1>
          <p><strong>Author:</strong> {comment.author || 'unknown'}</p>
          <p><strong>Posted:</strong> {new Date(comment.createdAt).toLocaleString()}</p>
          <p><strong>Card:</strong> <Link href={`/card/${id}`}>{cardTitle}</Link></p>
          <div className="content">{comment.content}</div>

          {siblings.length > 1 && (
            <div className="pager">
              {prev ? <Link href={`/card/${id}/comment/${prev.id}`}>&larr; Previous comment</Link> : <span />}
              {next ? <Link href={`/card/${id}/comment/${next.id}`}>Next comment &rarr;</Link> : <span />}
            </div>
          )}
        </div>

        <style jsx>{`
          .container {
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
          }

          .crumbs :global(a) {
            color: #2196F3;
          }

          .comment-detail {
            background: white;
            border: 1px solid #ddd;
            border-radius: 8px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            padding: 20px 24px;
            overflow-wrap: anywhere;
          }

          .comment-detail h1 {
            text-align: left;
            margin-bottom: 16px;
          }

          .comment-detail :global(a) {
            color: #2196F3;
          }

          .content {
            margin-top: 16px;
            padding: 16px;
            background: #f5f5f5;
            border-radius: 4px;
            white-space: pre-wrap;
          }

          .pager {
            display: flex;
            justify-content: space-between;
            margin-top: 20px;
          }
        `}</style>
      </div>
    </Layout>
  );
}
