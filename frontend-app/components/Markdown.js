import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';

// GitHub-flavoured markdown (tables, task lists, strikethrough, autolinks). Single newlines stay line
// breaks, so descriptions written as plain text keep their layout. Raw HTML in the text is NOT rendered
// (react-markdown escapes it) and unsafe URLs such as javascript: are dropped.
const REMARK_PLUGINS = [remarkGfm, remarkBreaks];

const COMPONENTS = {
  a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  img: ({ node, alt, ...props }) => <img {...props} alt={alt || ''} loading="lazy" />,
};

export default function Markdown({ children, className = '' }) {
  return (
    <div className={`md ${className}`.trim()}>
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={COMPONENTS}>
        {children || ''}
      </ReactMarkdown>

      <style jsx global>{`
        .md {
          overflow-wrap: anywhere;
          line-height: 1.55;
        }

        .md > :first-child { margin-top: 0; }
        .md > :last-child { margin-bottom: 0; }

        .md h1, .md h2, .md h3, .md h4, .md h5, .md h6 {
          margin: 1em 0 0.4em;
          color: #333;
          line-height: 1.25;
          text-align: left;
        }
        .md h1 { font-size: 1.45em; padding-bottom: 0.2em; border-bottom: 1px solid #e0e0e0; }
        .md h2 { font-size: 1.25em; padding-bottom: 0.15em; border-bottom: 1px solid #eee; }
        .md h3 { font-size: 1.1em; }
        .md h4, .md h5, .md h6 { font-size: 1em; }

        .md p { margin: 0 0 0.7em; color: inherit; }

        .md ul, .md ol { margin: 0 0 0.7em; padding-left: 1.5em; }
        .md li { margin: 0.15em 0; }
        .md li > p { margin: 0; }
        .md ul.contains-task-list { list-style: none; padding-left: 0.4em; }
        .md li.task-list-item { list-style: none; }
        .md li.task-list-item input { margin: 0 0.45em 0 0; vertical-align: middle; }

        .md a { color: #1976d2; text-decoration: underline; }

        .md code {
          padding: 0.1em 0.35em;
          border-radius: 4px;
          background: rgba(33, 150, 243, 0.1);
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 0.9em;
        }

        .md pre {
          margin: 0 0 0.8em;
          padding: 10px 12px;
          border: 1px solid #e0e0e0;
          border-radius: 6px;
          background: #fafafa;
          overflow-x: auto;
          line-height: 1.4;
        }
        .md pre code {
          padding: 0;
          background: none;
          font-size: 0.85em;
          white-space: pre;
          overflow-wrap: normal;
        }

        .md blockquote {
          margin: 0 0 0.8em;
          padding: 0.1em 0 0.1em 12px;
          border-left: 4px solid #90caf9;
          color: #555;
        }

        .md table {
          display: block;
          max-width: 100%;
          margin: 0 0 0.8em;
          overflow-x: auto;
          border-collapse: collapse;
        }
        .md th, .md td {
          padding: 5px 10px;
          border: 1px solid #ddd;
          text-align: left;
          vertical-align: top;
        }
        .md th { background: #f5f5f5; }

        .md hr { margin: 1em 0; border: 0; border-top: 1px solid #ddd; }
        .md img { max-width: 100%; height: auto; border-radius: 4px; }
        .md del { color: #888; }
      `}</style>
    </div>
  );
}
