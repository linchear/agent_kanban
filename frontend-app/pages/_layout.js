import React from 'react';
import Link from 'next/link';

export default function Layout({ children }) {
  return (
    <div className="app-container">
      <header className="header">
        <nav className="navigation">
          <Link href="/">Dashboard</Link>
          <Link href="/projects">Projects</Link>
        </nav>
      </header>
      
      <main className="main-content">
        {children}
      </main>

      <footer className="footer">
        <p>Agent Kanban System &copy; {new Date().getFullYear()}</p>
      </footer>

      <style jsx>{`
        .app-container {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
        }
        
        .header {
          background: #333;
          color: white;
          padding: 1rem 0;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        
        .navigation {
          max-width: 1200px;
          margin: 0 auto;
          display: flex;
          gap: 20px;
          padding: 0 20px;
        }
        
        .navigation a {
          color: white;
          text-decoration: none;
          padding: 8px 16px;
          border-radius: 4px;
          transition: background 0.3s;
        }
        
        .navigation a:hover {
          background: rgba(255,255,255,0.1);
        }
        
        .main-content {
          flex: 1;
          padding: 20px 0;
        }
        
        .footer {
          background: #f5f5f5;
          text-align: center;
          padding: 20px;
          border-top: 1px solid #ddd;
        }
      `}</style>
    </div>
  );
}