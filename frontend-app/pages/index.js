import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Layout from './_layout';
import useLiveUpdates from '../components/useLiveUpdates';

export default function Home() {
  const [cards, setCards] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [projectFilter, setProjectFilter] = useState('all');

  const load = useCallback(async (isRefresh = false) => {
    try {
      const [cardsRes, projectsRes] = await Promise.all([
        fetch('http://localhost:8080/api/cards'),
        fetch('http://localhost:8080/api/projects'),
      ]);
      if (!cardsRes.ok || !projectsRes.ok) throw new Error('bad response');
      setCards(await cardsRes.json());
      setProjects(await projectsRes.json());
      setError(null);
    } catch (err) {
      // A failed background refresh keeps showing the last good data
      if (!isRefresh) setError('Failed to load data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const live = useLiveUpdates(() => load(true));

  const LANES = [
    { key: 'backlog', label: 'Backlog' },
    { key: 'todo', label: 'To Do' },
    { key: 'in-progress', label: 'In Progress' },
    { key: 'done', label: 'Done' },
    { key: 'cancel', label: 'Cancelled' },
  ];
  const cardById = id => cards.find(c => c.id === id);
  const childCount = card => cards.filter(c => c.parentId === card.id).length;
  const snippet = (text, max = 200) =>
    text && text.length > max ? `${text.slice(0, max).trimEnd()}...` : text;
  const titleOf = card => card.title || snippet(card.description);
  const laneOf = card => (LANES.some(l => l.key === card.status) ? card.status : 'backlog');
  const visibleCards = cards.filter(card =>
    projectFilter === 'all' ? true
      : projectFilter === 'none' ? !card.projectId
      : card.projectId === Number(projectFilter)
  );

  if (loading) return <div className="loading">Loading...</div>;
  if (error) return <div className="error">{error}</div>;

  return (
    <Layout live={live}>
      <div className="container">
        <Head>
          <title>Agent Kanban System</title>
          <meta name="description" content="Agent Kanban Management System" />
        </Head>

        <div className="header-section">
          <h1>Agent Kanban Dashboard</h1>
        </div>
        
        <div className="stats">
          <div className="stat-card">
            <h2>Total Cards</h2>
            <p>{cards.length}</p>
          </div>
          <div className="stat-card">
            <h2>Total Projects</h2>
            <p>{projects.length}</p>
          </div>
        </div>

        <div className="cards-section">
          <div className="section-header">
            <h2>Active Cards</h2>
            <a href="/projects" className="view-all-link">View All Projects</a>
          </div>
          <div className="filter-bar">
            <label htmlFor="project-filter">Project:</label>
            <select
              id="project-filter"
              value={projectFilter}
              onChange={e => setProjectFilter(e.target.value)}
            >
              <option value="all">All projects</option>
              <option value="none">No project</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <span className="filter-count">{visibleCards.length} cards</span>
          </div>
          <div className="swimlanes">
            {LANES.map(lane => {
              const laneCards = visibleCards.filter(c => laneOf(c) === lane.key);
              return (
                <div key={lane.key} className={`lane lane-${lane.key}`}>
                  <div className="lane-header">
                    <span>{lane.label}</span>
                    <span className="lane-count">{laneCards.length}</span>
                  </div>
                  <div className="lane-body">
                    {laneCards.length === 0 ? (
                      <p className="lane-empty">No cards</p>
                    ) : (
                      laneCards.map(card => (
                        <a key={card.id} href={`/card/${card.id}`} className="card">
                          <h3>{titleOf(card)}</h3>
                          {card.title && <p>{snippet(card.description)}</p>}
                          <p className="owner">{card.owner}</p>
                          {card.parentId && cardById(card.parentId) && (
                            <span className="parent-tag" title="Parent card">
                              &#8627; {titleOf(cardById(card.parentId))}
                            </span>
                          )}
                          {childCount(card) > 0 && (
                            <span className="children-tag">
                              {childCount(card)} sub-task{childCount(card) > 1 ? 's' : ''}
                            </span>
                          )}
                          {card.category && (
                            <span className="category-tag">{card.category}</span>
                          )}
                          {card.projectId && (
                            <span className="project-tag">
                              {projects.find(p => p.id === card.projectId)?.name || 'Unknown'}
                            </span>
                          )}
                        </a>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <style jsx>{`
        .container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }
        
        .header-section {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 30px;
        }
        
        .stats {
          display: flex;
          gap: 20px;
          margin-bottom: 30px;
        }
        
        .stat-card {
          background: #f5f5f5;
          padding: 20px;
          border-radius: 8px;
          flex: 1;
          text-align: center;
        }
        
        .stat-card h2 {
          margin: 0 0 10px 0;
          font-size: 16px;
          color: #666;
        }
        
        .stat-card p {
          margin: 0;
          font-size: 24px;
          font-weight: bold;
          color: #333;
        }
        
        .section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }
        
        .view-all-link {
          color: #2196F3;
          text-decoration: none;
          font-weight: bold;
        }
        
        .view-all-link:hover {
          text-decoration: underline;
        }
        
        .filter-bar {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 16px;
        }

        .filter-bar select {
          padding: 6px 10px;
          border: 1px solid #ccc;
          border-radius: 4px;
        }

        .filter-count {
          color: #666;
          font-size: 14px;
        }

        .swimlanes {
          display: grid;
          grid-template-columns: repeat(5, minmax(220px, 1fr));
          gap: 12px;
          overflow-x: auto;
          align-items: start;
        }

        .lane {
          min-width: 0;
          background: #f5f5f5;
          border-radius: 8px;
          padding: 10px;
          min-height: 200px;
        }

        .lane-header {
          display: flex;
          justify-content: space-between;
          font-weight: bold;
          margin-bottom: 10px;
          padding-bottom: 8px;
          border-bottom: 3px solid #ccc;
        }

        .lane-backlog .lane-header { border-color: #1976d2; }
        .lane-todo .lane-header { border-color: #ef6c00; }
        .lane-in-progress .lane-header { border-color: #ff8f00; }
        .lane-done .lane-header { border-color: #388e3c; }
        .lane-cancel .lane-header { border-color: #9e9e9e; }

        .lane-count {
          background: #e0e0e0;
          border-radius: 10px;
          padding: 0 8px;
          font-size: 12px;
          line-height: 20px;
        }

        .lane-empty {
          color: #999;
          font-size: 13px;
          text-align: center;
        }

        .parent-tag, .children-tag {
          display: block;
          margin-bottom: 6px;
          font-size: 11px;
          color: #555;
          overflow-wrap: anywhere;
        }

        .children-tag {
          font-weight: bold;
        }

        .category-tag {
          display: inline-block;
          background: #f3e5f5;
          color: #7b1fa2;
          border-radius: 4px;
          padding: 2px 6px;
          font-size: 11px;
          margin-right: 6px;
        }

        .owner {
          font-size: 12px;
          color: #888;
        }

        .project-tag {
          display: inline-block;
          background: #e3f2fd;
          color: #1976d2;
          border-radius: 4px;
          padding: 2px 6px;
          font-size: 11px;
        }
        
        .card {
          display: block;
          min-width: 0;
          overflow: hidden;
          overflow-wrap: anywhere;
          text-decoration: none;
          margin-bottom: 10px;
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 12px;
          background: white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        
        .card h3 {
          margin: 0 0 10px 0;
          color: #333;
        }
        
        .card p {
          margin: 5px 0;
          color: #666;
        }
        
        .status {
          display: inline-block;
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: bold;
        }
        
        .status.backlog { background: #e3f2fd; color: #1976d2; }
        .status.todo { background: #fff3e0; color: #ef6c00; }
        .status.in-progress { background: #fff8e1; color: #ff8f00; }
        .status.done { background: #e8f5e9; color: #388e3c; }
        
        @media (max-width: 768px) {
          .header-section {
            flex-direction: column;
            align-items: flex-start;
            gap: 10px;
          }
          
          .stats {
            flex-direction: column;
          }
          
          .swimlanes {
            grid-template-columns: repeat(5, 240px);
          }
        }
      `}</style>
    </Layout>
  );
}