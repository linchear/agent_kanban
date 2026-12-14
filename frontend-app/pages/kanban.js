import React, { useState, useEffect, useCallback, useRef } from 'react';
import Head from 'next/head';
import Layout from './_layout';
import useLiveUpdates from '../components/useLiveUpdates';
import CardDetailsModal from '../components/CardDetailsModal';
import ProjectBriefing from '../components/ProjectBriefing';
import useFlipAnimation from '../components/useFlipAnimation';
import { excerpt, titleFor } from '../components/markdownText';
import { API } from '../lib/config';

// Which lanes a card can be dragged to, by the lane it starts in. Lanes not listed here
// (In Progress, Done, Cancelled) are not draggable: those cards are moved by the agents.
const DROP_TARGETS = {
  'needs-feedback': ['backlog', 'todo', 'cancel', 'done'],
  backlog: ['todo', 'done', 'cancel'],
};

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
  const [dragId, setDragId] = useState(null); // id of the card currently being dragged
  const [dropLane, setDropLane] = useState(null); // lane currently highlighted as the drop target
  const [moveError, setMoveError] = useState(null); // shown when a drag-and-drop move fails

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

  // Move a card to another lane. The board updates optimistically so the move is visible
  // right away; the server's change event confirms it, and a failed request reloads the
  // true state from the API.
  const moveCard = useCallback(async (id, status) => {
    snapshotBoard(); // remember the old layout so the move can be animated
    setCards(prev => prev.map(c => (c.id === id ? { ...c, status } : c)));
    try {
      const res = await fetch(`${API}/cards/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'text/plain' },
        body: status,
      });
      if (!res.ok) throw new Error('bad response');
      setMoveError(null);
    } catch (e) {
      setMoveError(`Could not move card #${id}; the move was not saved. Try again.`);
      load(true); // put the board back the way the server has it
    }
  }, [snapshotBoard, load]);

  // A failed-move message clears itself after a few seconds
  useEffect(() => {
    if (!moveError) return undefined;
    const t = setTimeout(() => setMoveError(null), 6000);
    return () => clearTimeout(t);
  }, [moveError]);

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
  // The lane the card being dragged started in, which decides the lanes it can be dropped on
  const draggedCard = dragId !== null ? cards.find(c => c.id === dragId) : null;
  const dropTargets = draggedCard ? DROP_TARGETS[laneOf(draggedCard)] || [] : [];
  const visibleCards = cards.filter(card =>
    projectFilter === 'all' ? true
      : projectFilter === 'none' ? !card.projectId
      : card.projectId === Number(projectFilter)
  );
  // The board is headed by a summary and suggested priorities: the selected project's, or with
  // "All projects" the board-wide one
  const selectedProject = projects.find(p => String(p.id) === projectFilter) || null;
  const shownLanes = LANES.filter(lane => !hiddenLanes.has(lane.key));

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const laneTotal = key => visibleCards.filter(c => laneOf(c) === key).length;

  if (loading) return <div className="loading">Loading...</div>;
  if (error) return <div className="error">{error}</div>;

  return (
    <Layout live={live}>
      <div className="container wide">
        <Head>
          <title>Agent Kanban System</title>
          <meta name="description" content="Agent Kanban Management System" />
        </Head>

        <div className="page-head">
          <div>
            <h1>Board</h1>
            <p className="page-sub">
              {plural(cards.length, 'card')} across {plural(projects.length, 'project')}
            </p>
          </div>
          <div className="filter-bar">
            <label htmlFor="project-filter">Project</label>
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
          </div>
        </div>

        <div className="cards-section">
          <ProjectBriefing
            project={selectedProject}
            board={projectFilter === 'all' ? boardSummary || {} : null}
          />
          {moveError && (
            <p className="move-error" role="alert">{moveError}</p>
          )}
          <div className="lane-toggles" role="group" aria-label="Visible lanes">
            <span className="lane-toggles-label">Lanes</span>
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
                  <span className="chip-dot" aria-hidden="true" />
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
            <span className="filter-count">{plural(visibleCards.length, 'card')} shown</span>
          </div>
          <div className="swimlanes" ref={boardRef} style={{ '--lane-count': Math.max(shownLanes.length, 1) }}>
            {shownLanes.length === 0 && (
              <p className="no-lanes">All lanes are hidden. Pick a lane above to show it.</p>
            )}
            {shownLanes.map(lane => {
              const laneCards = visibleCards.filter(c => laneOf(c) === lane.key);
              const dropActive = dragId !== null && dropTargets.includes(lane.key);
              const dropOver = dropActive && dropLane === lane.key;
              return (
                <div
                  key={lane.key}
                  className={`lane lane-${lane.key} ${dropActive ? 'drop-target' : ''} ${dropOver ? 'drop-over' : ''}`}
                  data-lane={lane.key}
                  onDragOver={dropActive ? e => {
                    e.preventDefault(); // required for the drop to be allowed
                    e.dataTransfer.dropEffect = 'move';
                    if (dropLane !== lane.key) setDropLane(lane.key);
                  } : undefined}
                  onDragLeave={dropActive ? e => {
                    // only clear when the pointer really left the lane, not a child of it
                    if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget)) {
                      if (dropLane === lane.key) setDropLane(null);
                    }
                  } : undefined}
                  onDrop={dropActive ? e => {
                    e.preventDefault();
                    setDragId(null);
                    setDropLane(null);
                    moveCard(dragId, lane.key);
                  } : undefined}
                >
                  <div className="lane-header">
                    <span className="lane-name">
                      <span className="lane-dot" aria-hidden="true" />
                      {lane.label}
                    </span>
                    <span className="lane-count">{laneCards.length}</span>
                  </div>
                  <div className="lane-body">
                    {laneCards.length === 0 ? (
                      <p className="lane-empty">No cards</p>
                    ) : (
                      laneCards.map(card => {
                        // Needs Feedback and Backlog cards can be dragged to the lanes in DROP_TARGETS
                        const draggable = Boolean(DROP_TARGETS[lane.key]);
                        return (
                        <div
                          key={card.id}
                          className={`card ${expanded.has(card.id) ? 'open' : ''} ${draggable ? 'draggable' : ''} ${dragId === card.id ? 'dragging' : ''}`}
                          data-flip-id={card.id}
                          data-flip-group={lane.key}
                          draggable={draggable}
                          onDragStart={draggable ? e => {
                            setDragId(card.id);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', String(card.id)); // Firefox needs data to start a drag
                          } : undefined}
                          onDragEnd={draggable ? () => { setDragId(null); setDropLane(null); } : undefined}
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
                                <button type="button" className="btn small details-btn" onClick={() => setDetailsId(card.id)}>
                                  Details
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                        );
                      })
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
        .filter-bar {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .filter-bar label {
          color: var(--text-2);
          font-size: 13px;
          font-weight: 600;
        }

        .filter-bar select {
          min-width: 180px;
          max-width: 100%;
          padding: 8px 11px;
          border: 1px solid var(--border-strong);
          border-radius: var(--radius-sm);
          background: var(--surface);
          color: var(--text);
          font: inherit;
          font-size: 14px;
          box-shadow: var(--shadow-sm);
          cursor: pointer;
        }

        .filter-bar select:focus {
          outline: none;
          border-color: var(--accent);
          box-shadow: 0 0 0 3px var(--accent-ring);
        }

        .lane-toggles {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin-bottom: 14px;
        }

        .lane-toggles-label {
          margin-right: 2px;
          color: var(--text-3);
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }

        .filter-count {
          margin-left: auto;
          color: var(--text-3);
          font-size: 13px;
        }

        /* Each lane sets --st once; its chip, header dot and count are tinted from it */
        .lane-chip-needs-feedback, .lane-needs-feedback { --st: var(--st-needs-feedback); }
        .lane-chip-backlog, .lane-backlog { --st: var(--st-backlog); }
        .lane-chip-todo, .lane-todo { --st: var(--st-todo); }
        .lane-chip-in-progress, .lane-in-progress { --st: var(--st-in-progress); }
        .lane-chip-done, .lane-done { --st: var(--st-done); }
        .lane-chip-cancel, .lane-cancel { --st: var(--st-cancel); }

        .lane-chip {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 4px 6px 4px 10px;
          border: 1px solid var(--border);
          border-radius: 999px;
          background: transparent;
          color: var(--text-3);
          font: inherit;
          font-size: 13px;
          font-weight: 550;
          cursor: pointer;
          transition: background 0.15s, color 0.15s, border-color 0.15s;
        }

        .lane-chip:hover {
          border-color: var(--border-strong);
          color: var(--text-2);
        }

        .lane-chip.on {
          background: var(--surface);
          border-color: color-mix(in srgb, var(--st) 45%, var(--border));
          color: var(--text);
          box-shadow: var(--shadow-sm);
        }

        .chip-dot {
          width: 8px;
          height: 8px;
          border: 2px solid var(--text-3);
          border-radius: 50%;
        }

        .lane-chip.on .chip-dot {
          border-color: var(--st);
          background: var(--st);
        }

        .chip-count {
          min-width: 22px;
          padding: 0 7px;
          border-radius: 999px;
          background: var(--surface-sunken);
          color: var(--text-2);
          font-size: 11px;
          font-weight: 600;
          line-height: 19px;
          text-align: center;
        }

        .lane-chip.on .chip-count {
          background: color-mix(in srgb, var(--st) 14%, transparent);
          color: color-mix(in srgb, var(--st) 70%, var(--text));
        }

        .lane-reset {
          padding: 4px 8px;
          border: 0;
          background: none;
          color: var(--accent);
          font: inherit;
          font-size: 13px;
          font-weight: 550;
          cursor: pointer;
        }

        .lane-reset:hover {
          text-decoration: underline;
        }

        .no-lanes {
          grid-column: 1 / -1;
          margin: 0;
          padding: 40px 24px;
          border: 1px dashed var(--border-strong);
          border-radius: var(--radius-lg);
          color: var(--text-3);
          text-align: center;
        }

        .swimlanes {
          display: grid;
          grid-template-columns: repeat(var(--lane-count, 6), minmax(230px, 1fr));
          gap: 12px;
          overflow-x: auto;
          align-items: start;
          padding-bottom: 8px;
        }

        .lane {
          min-width: 0;
          min-height: 180px;
          padding: 10px;
          border-radius: var(--radius-lg);
          background: var(--surface-sunken);
        }

        .lane-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 4px 6px 12px;
        }

        .lane-name {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: var(--text);
          font-size: 13px;
          font-weight: 650;
        }

        .lane-dot {
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: var(--st);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--st) 20%, transparent);
        }

        .lane-count {
          min-width: 24px;
          padding: 0 8px;
          border-radius: 999px;
          background: color-mix(in srgb, var(--st) 14%, transparent);
          color: color-mix(in srgb, var(--st) 70%, var(--text));
          font-size: 12px;
          font-weight: 600;
          line-height: 21px;
          text-align: center;
        }

        .lane-empty {
          margin: 0;
          padding: 22px 8px;
          border: 1px dashed var(--border-strong);
          border-radius: var(--radius);
          color: var(--text-3);
          font-size: 13px;
          text-align: center;
        }

        /* Drag and drop: Needs Feedback and Backlog cards move to another lane */
        .card.draggable {
          cursor: grab;
        }

        .card.draggable:active {
          cursor: grabbing;
        }

        .card.dragging {
          opacity: 0.45;
        }

        .lane.drop-target {
          box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--accent) 40%, transparent);
        }

        .lane.drop-over {
          background: color-mix(in srgb, var(--accent) 7%, var(--surface-sunken));
          box-shadow: inset 0 0 0 2px var(--accent);
        }

        .move-error {
          margin: 0 0 12px;
          padding: 10px 14px;
          border-radius: var(--radius);
          background: var(--danger-soft);
          color: var(--danger);
          font-size: 13px;
        }

        .card {
          display: block;
          min-width: 0;
          overflow: hidden;
          overflow-wrap: anywhere;
          margin-bottom: 8px;
          border: 1px solid var(--border);
          border-radius: var(--radius);
          background: var(--surface);
          box-shadow: var(--shadow-sm);
          transition: border-color 0.15s, box-shadow 0.15s;
        }

        .card:last-child {
          margin-bottom: 0;
        }

        .card:hover {
          border-color: var(--border-strong);
          box-shadow: var(--shadow-md);
        }

        .card.open {
          border-color: color-mix(in srgb, var(--accent) 55%, var(--border));
          box-shadow: var(--shadow-md);
        }

        .card.flash {
          animation: cardFlash 1.4s ease-out;
        }

        @keyframes cardFlash {
          0% {
            background: var(--accent-soft);
            box-shadow: 0 0 0 3px var(--accent-ring), var(--shadow-md);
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

        .card-title {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          width: 100%;
          padding: 10px 12px;
          border: 0;
          background: none;
          color: var(--text);
          font: inherit;
          font-size: 14px;
          font-weight: 550;
          line-height: 1.4;
          text-align: left;
          cursor: pointer;
        }

        .card-title:focus-visible {
          outline: 2px solid var(--accent);
          outline-offset: -2px;
          border-radius: var(--radius);
        }

        .chevron {
          flex-shrink: 0;
          color: var(--text-3);
          font-size: 12px;
          line-height: 1.65;
          transition: transform 0.25s ease, color 0.15s;
        }

        .card-title:hover .chevron,
        .card.open .chevron {
          color: var(--accent);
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

        .desc {
          margin: 0;
          color: var(--text-2);
          font-size: 13px;
          line-height: 1.5;
        }

        .tags {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
          margin-top: 10px;
        }

        .tags:empty {
          display: none;
        }

        .parent-tag, .children-tag {
          flex-basis: 100%;
          color: var(--text-2);
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .children-tag {
          font-weight: 600;
        }

        .category-tag, .project-tag {
          display: inline-block;
          padding: 1px 8px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 600;
          line-height: 1.7;
        }

        .category-tag {
          background: color-mix(in srgb, #a855f7 14%, transparent);
          color: color-mix(in srgb, #a855f7 65%, var(--text));
        }

        .project-tag {
          background: var(--accent-soft);
          color: var(--accent);
        }

        .card-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-top: 12px;
          padding-top: 10px;
          border-top: 1px solid var(--border);
        }

        .owner {
          color: var(--text-3);
          font-size: 12px;
          overflow-wrap: anywhere;
        }

        .details-btn {
          flex-shrink: 0;
          color: var(--accent);
        }

        @media (max-width: 768px) {
          .swimlanes {
            grid-template-columns: repeat(var(--lane-count, 6), 250px);
          }

          .filter-count {
            flex-basis: 100%;
            margin-left: 0;
          }
        }
      `}</style>
    </Layout>
  );
}