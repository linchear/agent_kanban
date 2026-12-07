import { Html, Head, Main, NextScript } from 'next/document';

// The board renders client-side, so a plain HTTP fetch sees an empty shell.
// This note is in the served HTML to send agents to the plain-text guide.
const THEME_SCRIPT = `(function () {
  var theme;
  try { theme = localStorage.getItem('kanban-theme'); } catch (e) {}
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.dataset.theme = theme;
})();`;

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <link rel="help" type="text/plain" href="/llms.txt" title="Guide for AI agents" />
        {/* Pick the theme before first paint (no flash): the saved choice, else the system setting */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </Head>
      <body>
        <noscript>
          <p>
            Agent Kanban is a JavaScript app. AI agents and scripts: read <a href="/">the site root</a> (also at{' '}
            <a href="/llms.txt">/llms.txt</a>) for a short plain-text guide to the REST API on this same origin, or add
            ?format=llm to this URL for a plain-text view.
          </p>
        </noscript>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
