import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';

const NAV = [
  { href: '/kanban', label: 'Board', match: ['/kanban', '/card'] },
  { href: '/projects', label: 'Projects', match: ['/projects', '/project'] },
];

export default function Layout({ children, live }) {
  const { pathname } = useRouter();
  const isActive = item => item.match.some(m => pathname === m || pathname.startsWith(`${m}/`));

  return (
    <div className="app-container">
      <header className="header">
        <nav className="navigation" aria-label="Main">
          <Link href="/kanban" className="brand">
            <span className="brand-mark" aria-hidden="true">
              <i /><i /><i />
            </span>
            Agent Kanban
          </Link>
          <div className="nav-links">
            {NAV.map(item => (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${isActive(item) ? 'active' : ''}`}
                aria-current={isActive(item) ? 'page' : undefined}
              >
                {item.label}
              </Link>
            ))}
          </div>
          {live !== undefined && (
            <span className={`live ${live ? 'on' : 'off'}`} title={live ? 'Receiving live updates' : 'Reconnecting...'}>
              <span className="dot" />
              {live ? 'Live' : 'Reconnecting'}
            </span>
          )}
        </nav>
      </header>

      <main className="main-content">
        {children}
      </main>

      <footer className="footer">
        <p>
          Agent Kanban System &copy; {new Date().getFullYear()} &middot; <a href="/llms.txt">Agent guide (llms.txt)</a>
        </p>
      </footer>

      <style jsx>{`
        .app-container {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
        }

        .header {
          position: sticky;
          top: 0;
          z-index: 100;
          background: color-mix(in srgb, var(--surface) 85%, transparent);
          backdrop-filter: saturate(160%) blur(10px);
          border-bottom: 1px solid var(--border);
        }

        .navigation {
          max-width: 1680px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          gap: 24px;
          height: 54px;
          padding: 0 24px;
        }

        .navigation :global(.brand) {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          color: var(--text);
          font-weight: 700;
          letter-spacing: -0.01em;
          text-decoration: none;
        }

        .brand-mark {
          display: inline-flex;
          align-items: flex-start;
          gap: 2px;
          width: 24px;
          height: 24px;
          padding: 5px;
          border-radius: 7px;
          background: var(--accent);
        }

        .brand-mark i {
          flex: 1;
          border-radius: 1.5px;
          background: var(--on-accent);
        }

        .brand-mark i:nth-child(1) { height: 100%; }
        .brand-mark i:nth-child(2) { height: 60%; }
        .brand-mark i:nth-child(3) { height: 80%; }

        .nav-links {
          display: flex;
          gap: 4px;
        }

        .navigation :global(.nav-link) {
          padding: 6px 12px;
          border-radius: var(--radius-sm);
          color: var(--text-2);
          font-size: 14px;
          font-weight: 550;
          text-decoration: none;
          transition: background 0.15s, color 0.15s;
        }

        .navigation :global(.nav-link:hover) {
          background: var(--surface-sunken);
          color: var(--text);
        }

        .navigation :global(.nav-link.active) {
          background: var(--accent-soft);
          color: var(--accent);
        }

        .live {
          margin-left: auto;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 3px 11px 3px 9px;
          border: 1px solid var(--border);
          border-radius: 999px;
          color: var(--text-2);
          font-size: 12px;
          font-weight: 550;
        }

        .dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: var(--text-3);
        }

        .live.on .dot {
          background: var(--ok);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--ok) 25%, transparent);
          animation: pulse 2.4s ease-in-out infinite;
        }

        .live.off .dot {
          background: var(--warn);
        }

        @keyframes pulse {
          50% {
            box-shadow: 0 0 0 5px color-mix(in srgb, var(--ok) 8%, transparent);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .live.on .dot {
            animation: none;
          }
        }

        .main-content {
          flex: 1;
        }

        .footer {
          padding: 18px 24px;
          border-top: 1px solid var(--border);
          color: var(--text-3);
          font-size: 13px;
          text-align: center;
        }

        .footer p {
          margin: 0;
        }

        .footer a {
          color: var(--text-2);
          text-decoration: underline;
        }

        @media (max-width: 600px) {
          .navigation {
            gap: 12px;
            padding: 0 14px;
          }
        }
      `}</style>
    </div>
  );
}
