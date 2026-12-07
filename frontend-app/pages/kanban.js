import React, { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import Layout from './_layout';
import useLiveUpdates from '../components/useLiveUpdates';
import CardDetailsModal from '../components/CardDetailsModal';
import ProjectBriefing from '../components/ProjectBriefing';
import useFlipAnimation from '../components/useFlipAnimation';
import { excerpt, titleFor } from '../components/markdownText';
import { API } from '../lib/config';

export default function Home() {
  const [cards, setCards] = useState([]);
  const [projects, setProjects] = useState([]);
  const [boardSummary, setBoardSummary] = useState(null); // briefing for all projects together
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [projectFilter, setProjectFilter] = useState('all');
  const [expanded, setExpanded] = useState(() => new Set()); // ids of cards that are rolled down
  const [detailsId, setDetailsId] = useState(null);
  const [hiddenLanes, setHiddenLanes] = useState(() => new Set()); // lanes the user switched off

  // Restore the filter choices from the last visit (read after mount to match the server render)
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('kanban-hidden-lanes') || '[]');
      if (Array.isArray(saved)) setHiddenLanes(new Set(saved));
      const savedProject = window.localStorage.getItem('kanban-project-filter');
      if (savedProject) setProjectFilter(savedProject);
    } catch (e) { /* storage unavailable: use the defaults */ }
  }, []);

  const chooseProject = value => {
    setProjectFilter(value);
    try {
      window.localStorage.setItem('kanban-project-filter', value);
    } catch (e) { /* ignore */ }
  };

  // Functional update so rapid successive toggles never overwrite each other
  const updateHiddenLanes = change =>
    setHiddenLanes(prev => {
      const next = change(prev);
      try {
        window.localStorage.setItem('kanban-hidden-lanes', JSON.stringify([...next]));
      } catch (e) { /* ignore */ }
      return next;
    });
  const toggleLane = key =>
    updateHiddenLanes(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const toggleCard = id =>
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const closeDetails = useCallback(() => setDetailsId(null), []);

  const boardRef = useRef(null);
  const LANE_KEYS = ['needs-feedback', 'backlog', 'todo', 'in-progress', 'done', 'cancel'];
  const laneKeyOf = c => (LANE_KEYS.includes(c.status) ? c.status : 'backlog');
  // Changes whenever a card moves lane, appears or disappears: this is what triggers the animation
  const layoutKey = cards.map(c => `${c.id}:${laneKeyOf(c)}`).join('|') + `#${projectFilter}`;
  const snapshotBoard = useFlipAnimation(boardRef, layoutKey);

  const load = useCallback(async (isRefresh = false) => {
    try {
      const [cardsRes, projectsRes, summaryRes] = await Promise.all([
        fetch(`${API}/cards`),
        fetch(`${API}/projects`),
        fetch(`${API}/summary`).catch(() => null), // optional: the board works without it
      ]);
      if (!cardsRes.ok || !projectsRes.ok) throw new Error('bad response');
      const newCards = await cardsRes.json();
      const newProjects = await projectsRes.json();
      if (isRefresh) snapshotBoard(); // remember where cards are so changes can be animated
      setCards(newCards);
      setProjects(newProjects);
      setBoardSummary(summaryRes && summaryRes.ok ? await summaryRes.json() : null);
      setError(null);
    } catch (err) {
      // A failed background refresh keeps showing the last good data
      if (!isRefresh) setError('Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [snapshotBoard]);

  useEffect(() => {
    load();
  }, [load]);

  const live = useLiveUpdates(() => load(true));

  // A remembered project may have been deleted since: fall back to "All projects"
  useEffect(() => {
    if (loading || projectFilter === 'all' || projectFilter === 'none') return;
    if (!projects.some(p => String(p.id) === projectFilter)) chooseProject('all');
  }, [loading, projects, projectFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const LANES = [
    { key: 'needs-feedback', label: 'Needs Feedback' },
    { key: 'backlog', label: 'Backlog' },
    { key: 'todo', label: 'To Do' },
    { key: 'in-progress', label: 'In Progress' },
    { key: 'done', label: 'Done' },
    { key: 'cancel', label: 'Cancelled' },
  ];
  const cardById = id => cards.find(c => c.id === id);
  const childCount = card => cards.filter(c => c.parentId === card.id).length;
  // Descriptions are markdown: the short views show them as plain text (the details modal renders them)
  const titleOf = titleFor;
  const laneOf = card => (LANES.some(l => l.key === card.status) ? card.status : 'backlog');
  const visibleCards = cards.filter(card =>
    projectFilter === 'all' ? true
      : projectFilter === 'none' ? !card.projectId
      : card.projectId === Number(projectFilter)
  );
  // The board is headed by a summary and suggested priorities: the selected project's, or with
  // "All projects" the board-wide one
  const selectedProject = projects.find(p => String(p.id) === projectFilter) || null;
  const shownLanes = LANES.filter(lane => !hiddenLanes.has(lane.key));

  const laneTotal = key => visibleCards.filter(c => laneOf(c) === key).length;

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
              onChange={e => chooseProject(e.target.value)}
            >
              <option value="all">All projects</option>
              <option value="none">No project</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <span className="filter-count">{visibleCards.length} cards</span>
          </div>
          <ProjectBriefing
            project={selectedProject}
            board={projectFilter === 'all' ? boardSummary || {} : null}
          />
          <div className="lane-toggles" role="group" aria-label="Visible lanes">
            <span className="lane-toggles-label">Lanes:</span>
            {LANES.map(lane => {
              const on = !hiddenLanes.has(lane.key);
              return (
                <button
                  key={lane.key}
                  type="button"
                  className={`lane-chip lane-chip-${lane.key} ${on ? 'on' : 'off'}`}
                  aria-pressed={on}
                  onClick={() => toggleLane(lane.key)}
                  title={on ? `Hide ${lane.label}` : `Show ${lane.label}`}
                >
                  <span className="chip-check" aria-hidden="true">{on ? '\u2713' : ''}</span>
                  {lane.label}
                  <span className="chip-count">{laneTotal(lane.key)}</span>
                </button>
              );
            })}
            {hiddenLanes.size > 0 && (
              <button type="button" className="lane-reset" onClick={() => updateHiddenLanes(() => new Set())}>
                Show all
              </button>
            )}
          </div>
          <div className="swimlanes" ref={boardRef} style={{ '--lane-count': Math.max(shownLanes.length, 1) }}>
            {shownLanes.length === 0 && (
              <p className="no-lanes">All lanes are hidden. Pick a lane above to show it.</p>
            )}
            {shownLanes.map(lane => {
              const laneCards = visibleCards.filter(c => laneOf(c) === lane.key);
              return (
                <div key={lane.key} className={`lane lane-${lane.key}`} data-lane={lane.key}>
                  <div className="lane-header">
                    <span>{lane.label}</span>
                    <span className="lane-count">{laneCards.length}</span>
                  </div>
                  <div className="lane-body">
                    {laneCards.length === 0 ? (
                      <p className="lane-empty">No cards</p>
                    ) : (
                      laneCards.map(card => (
                        <div
                          key={card.id}
                          className={`card ${expanded.has(card.id) ? 'open' : ''}`}
                          data-flip-id={card.id}
                          data-flip-group={lane.key}
                        >
                          <button
                            type="button"
                            className="card-title"
                            aria-expanded={expanded.has(card.id)}
                            aria-controls={`card-body-${card.id}`}
                            onClick={() => toggleCard(card.id)}
                          >
                            <span className="chevron" aria-hidden="true">&#9656;</span>
                            <span className="title-text">{titleOf(card)}</span>
                          </button>
                          <div id={`card-body-${card.id}`} className="card-body">
                            <div className="card-body-inner">
                              {card.title && card.description && <p className="desc">{excerpt(card.description)}</p>}
                              <div className="tags">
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
                              </div>
                              <div className="card-foot">
                                <span className="owner">{card.owner}</span>
                                <button type="button" className="details-btn" onClick={() => setDetailsId(card.id)}>
                                  Details
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <CardDetailsModal
        card={detailsId !== null ? cardById(detailsId) : null}
        cards={cards}
        projects={projects}
        onClose={closeDetails}
      />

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

        .lane-toggles {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin-bottom: 16px;
        }

        .lane-toggles-label {
          color: #666;
          font-size: 14px;
        }

        .lane-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border: 1px solid #ccc;
          border-radius: 16px;
          background: white;
          color: #888;
          font: inherit;
          font-size: 13px;
          cursor: pointer;
          transition: background 0.15s, color 0.15s, border-color 0.15s;
        }

        .lane-chip:hover {
          border-color: #999;
        }

        .lane-chip:focus-visible {
          outline: 2px solid #2196f3;
          outline-offset: 2px;
        }

        .lane-chip.on {
          color: #333;
          font-weight: 600;
        }

        .lane-chip-needs-feedback.on { background: #fce4ec; border-color: #d81b60; }
        .lane-chip-backlog.on { background: #e3f2fd; border-color: #1976d2; }
        .lane-chip-todo.on { background: #fff3e0; border-color: #ef6c00; }
        .lane-chip-in-progress.on { background: #fff8e1; border-color: #ff8f00; }
        .lane-chip-done.on { background: #e8f5e9; border-color: #388e3c; }
        .lane-chip-cancel.on { background: #eeeeee; border-color: #9e9e9e; }

        .chip-check {
          display: inline-block;
          width: 12px;
          text-align: center;
          font-size: 11px;
        }

        .chip-count {
          background: rgba(0, 0, 0, 0.08);
          border-radius: 10px;
          padding: 0 6px;
          font-size: 11px;
          line-height: 18px;
        }

        .lane-reset {
          padding: 4px 8px;
          border: 0;
          background: none;
          color: #2196f3;
          font: inherit;
          font-size: 13px;
          cursor: pointer;
        }

        .lane-reset:hover {
          text-decoration: underline;
        }

        .no-lanes {
          grid-column: 1 / -1;
          margin: 0;
          padding: 24px;
          color: #888;
          text-align: center;
          background: #f5f5f5;
          border-radius: 8px;
        }

        .swimlanes {
          display: grid;
          grid-template-columns: repeat(var(--lane-count, 6), minmax(220px, 1fr));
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

        .lane-needs-feedback .lane-header { border-color: #d81b60; }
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
          overflow-wrap: anywhere;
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
          padding: 0; /* globals.css gives .card 20px padding */
          margin-bottom: 10px;
          border: 1px solid #ddd;
          border-radius: 8px;
          background: white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }

        .card.flash {
          animation: cardFlash 1.4s ease-out;
        }

        @keyframes cardFlash {
          0% {
            background: #e3f2fd;
            box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.55), 0 4px 12px rgba(0, 0, 0, 0.2);
          }
          100% {
            background: white;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .card.flash {
            animation: none;
          }
          .card-body, .chevron {
            transition: none;
          }
        }

        .card.open {
          border-color: #90caf9;
        }

        .card-title {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          width: 100%;
          padding: 10px 12px;
          border: 0;
          background: none;
          color: #333;
          font: inherit;
          font-weight: 600;
          text-align: left;
          cursor: pointer;
        }

        .card-title:hover {
          background: #fafafa;
        }

        .card-title:focus-visible {
          outline: 2px solid #2196f3;
          outline-offset: -2px;
        }

        .chevron {
          flex-shrink: 0;
          color: #888;
          transition: transform 0.25s ease;
        }

        .card.open .chevron {
          transform: rotate(90deg);
        }

        .title-text {
          min-width: 0;
          overflow-wrap: anywhere;
        }

        /* Roll-down: animate the grid row from 0 to its natural height */
        .card-body {
          display: grid;
          grid-template-rows: 0fr;
          transition: grid-template-rows 0.25s ease;
        }

        .card.open .card-body {
          grid-template-rows: 1fr;
        }

        .card-body-inner {
          min-height: 0;
          overflow: hidden;
          padding: 0 12px;
          visibility: hidden; /* keep collapsed content out of the tab order */
          transition: visibility 0s linear 0.25s;
        }

        .card.open .card-body-inner {
          padding-bottom: 12px;
          visibility: visible;
          transition-delay: 0s;
        }

        .tags {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
          margin-top: 8px;
        }

        .tags .parent-tag, .tags .children-tag {
          margin-bottom: 0;
        }

        .tags .category-tag {
          margin-right: 0;
        }

        .card-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-top: 10px;
        }

        .details-btn {
          padding: 4px 12px;
          border: 1px solid #2196f3;
          border-radius: 4px;
          background: white;
          color: #2196f3;
          font: inherit;
          font-size: 12px;
          cursor: pointer;
        }

        .details-btn:hover {
          background: #2196f3;
          color: white;
        }

        .card p {
          margin: 0;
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
            grid-template-columns: repeat(var(--lane-count, 6), 240px);
          }
        }
      `}</style>
    </Layout>
  );
}