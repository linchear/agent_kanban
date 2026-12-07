import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';

const NAV = [
  { href: '/kanban', label: 'Board', match: ['/kanban', '/card'] },
  { href: '/projects', label: 'Projects', match: ['/projects', '/project'] },
];

export default function Layout({ children, live }) {
  const { pathname } = useRouter();
  const isActive = item => item.match.some(m => pathname === m || pathname.startsWith(`${m}/`));

  // The theme lives on <html data-theme>, set before first paint by the script in _document.js.
  // null until mounted, so the server render and the first client render agree.
  const [theme, setTheme] = useState(null);
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    // Until the user picks a theme, keep following the system setting
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = e => {
      try {
        if (window.localStorage.getItem('kanban-theme')) return;
      } catch (err) { /* storage unavailable: follow the system */ }
      const next = e.matches ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      setTheme(next);
    };
    media.addEventListener('change', onSystemChange);
    return () => media.removeEventListener('change', onSystemChange);
  }, []);
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      window.localStorage.setItem('kanban-theme', next);
    } catch (err) { /* ignore */ }
  };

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
          <div className="nav-end">
            {live !== undefined && (
              <span className={`live ${live ? 'on' : 'off'}`} title={live ? 'Receiving live updates' : 'Reconnecting...'}>
                <span className="dot" />
                {live ? 'Live' : 'Reconnecting'}
              </span>
            )}
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? (
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
                </svg>
              )}
            </button>
          </div>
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

        .nav-end {
          margin-left: auto;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .theme-toggle {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          padding: 0;
          border: 1px solid var(--border);
          border-radius: 50%;
          background: transparent;
          color: var(--text-2);
          cursor: pointer;
          transition: background 0.15s, color 0.15s, border-color 0.15s;
        }

        .theme-toggle:hover {
          background: var(--surface-sunken);
          border-color: var(--border-strong);
          color: var(--text);
        }

        .live {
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
