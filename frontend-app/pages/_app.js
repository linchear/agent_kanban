import '../styles/globals.css';
import Head from 'next/head';

function MyApp({ Component, pageProps }) {
  return (
    <div>
      <Head>
        <title>Agent Kanban System</title>
        <meta name="description" content="Kanban board for agents. AI agents: read / or /llms.txt for the plain-text API guide." />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <Component {...pageProps} />
    </div>
  );
}

export default MyApp;