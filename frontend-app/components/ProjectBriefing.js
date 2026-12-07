import React from 'react';
import Markdown from './Markdown';
import { parseTimestamp } from '../lib/dates';

/**
 * The briefing for the human reader, shown above the board: a summary of the outstanding work and the
 * suggested priorities, for one project or (with `board`) for all projects together. Both are markdown
 * written by an agent through PUT /api/projects/{id}/summary or PUT /api/summary (ask your agent to
 * "summarize" or "prioritize" the project, or all projects).
 */
export default function ProjectBriefing({ project, board }) {
  if (!project && !board) return null;
  // `board` is the briefing for all projects together (GET /api/summary); `project` is one project
  const { summary, priorities } = project || board;
  const summaryAuthor = project ? project.summaryAuthor : board.author;
  const summaryUpdatedAt = project ? project.summaryUpdatedAt : board.updatedAt;
  const scope = project ? 'this project' : 'all projects';
  const updated = parseTimestamp(summaryUpdatedAt);

  return (
    <section className="briefing" aria-label={`Summary and suggested priorities for ${project ? project.name : 'all projects'}`}>
      <div className="briefing-panel briefing-summary">
        <h3>Summary</h3>
        {summary ? (
          <Markdown>{summary}</Markdown>
        ) : (
          <p className="briefing-empty">
            No summary yet. Ask your agent to &ldquo;summarize {scope}&rdquo;.
          </p>
        )}
      </div>
      <div className="briefing-panel briefing-priorities">
        <h3>Suggested Priorities</h3>
        {priorities ? (
          <Markdown>{priorities}</Markdown>
        ) : (
          <p className="briefing-empty">
            No priorities yet. Ask your agent to &ldquo;prioritize {scope}&rdquo;.
          </p>
        )}
      </div>
      {updated && (
        <p className="briefing-meta">
          Written{summaryAuthor ? ` by ${summaryAuthor}` : ''} on{' '}
          <time dateTime={updated.toISOString()}>{updated.toLocaleString()}</time>. Cards may have changed since.
        </p>
      )}

      <style jsx>{`

        .briefing {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          margin-bottom: 20px;
        }

        .briefing-panel {
          --tone: var(--accent);
          position: relative;
          min-width: 0;
          padding: 16px 20px 16px 22px;
          border: 1px solid var(--border);
          border-radius: var(--radius-lg);
          background: var(--surface);
          box-shadow: var(--shadow-sm);
          color: var(--text);
          font-size: 14px;
          text-align: left;
          overflow: hidden;
        }

        .briefing-panel::before {
          content: '';
          position: absolute;
          inset: 0 auto 0 0;
          width: 4px;
          background: var(--tone);
        }

        .briefing-priorities {
          --tone: var(--st-in-progress);
        }

        .briefing-panel h3 {
          margin: 0 0 10px;
          color: color-mix(in srgb, var(--tone) 75%, var(--text));
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }

        .briefing-empty {
          margin: 0;
          color: var(--text-3);
        }

        .briefing-meta {
          grid-column: 1 / -1;
          margin: 0;
          color: var(--text-3);
          font-size: 12px;
          text-align: right;
        }

        @media (max-width: 768px) {
          .briefing {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </section>
  );
}
