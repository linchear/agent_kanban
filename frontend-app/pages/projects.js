import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Layout from './_layout';
import useLiveUpdates from '../components/useLiveUpdates';
import ConfirmModal from '../components/ConfirmModal';
import { API } from '../lib/config';
import { formatDate } from '../lib/dates';

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [newProject, setNewProject] = useState({
    name: '',
    description: ''
  });

  const fetchProjects = useCallback(async (isRefresh = false) => {
    try {
      const res = await fetch(`${API}/projects`);
      if (!res.ok) throw new Error('Failed to fetch projects');
      setProjects(await res.json());
    } catch (err) {
      if (!isRefresh) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const live = useLiveUpdates(() => fetchProjects(true));

  const handleCreateProject = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API}/projects`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newProject),
      });
      
      if (!res.ok) throw new Error('Failed to create project');
      
      const createdProject = await res.json();
      setProjects([...projects, createdProject]);
      setNewProject({ name: '', description: '' });
      setShowCreateForm(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateProject = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API}/projects/${editingProject.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(editingProject),
      });
      
      if (!res.ok) throw new Error('Failed to update project');
      
      const updatedProject = await res.json();
      setProjects(projects.map(p => p.id === updatedProject.id ? updatedProject : p));
      setEditingProject(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteProject = async (id) => {
    try {
      const res = await fetch(`${API}/projects/${id}`, {
        method: 'DELETE',
      });
      
      if (!res.ok) throw new Error('Failed to delete project');
      
      setProjects(projects.filter(p => p.id !== id));
    } catch (err) {
      setError(err.message);
    } finally {
      setProjectToDelete(null);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (editingProject) {
      setEditingProject(prev => ({
        ...prev,
        [name]: value
      }));
    } else {
      setNewProject(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const startEdit = (project) => {
    setEditingProject(project);
  };

  const cancelEdit = () => {
    setEditingProject(null);
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (error) return <div className="error">{error}</div>;

  return (
    <Layout live={live}>
      <div className="container">
        <Head>
          <title>Projects - Agent Kanban</title>
        </Head>

        <div className="page-head">
          <div>
            <h1>Projects</h1>
            <p className="page-sub">{projects.length} project{projects.length === 1 ? '' : 's'}</p>
          </div>
          <button
            onClick={() => {
              setShowCreateForm(!showCreateForm);
              if (editingProject) setEditingProject(null);
            }}
            className={`btn ${showCreateForm ? '' : 'primary'}`}
          >
            {showCreateForm ? 'Cancel' : '+ New project'}
          </button>
        </div>

        {showCreateForm && !editingProject && (
          <div className="panel create-form">
            <h2>New project</h2>
            <form onSubmit={handleCreateProject}>
              <div className="field">
                <label htmlFor="name">Project name</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={newProject.name}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div className="field">
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  name="description"
                  value={newProject.description}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div className="actions">
                <button type="submit" className="btn primary">Create project</button>
              </div>
            </form>
          </div>
        )}

        {editingProject && (
          <div className="panel create-form">
            <h2>Edit project</h2>
            <form onSubmit={handleUpdateProject}>
              <div className="field">
                <label htmlFor="edit-name">Project name</label>
                <input
                  type="text"
                  id="edit-name"
                  name="name"
                  value={editingProject.name}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div className="field">
                <label htmlFor="edit-description">Description</label>
                <textarea
                  id="edit-description"
                  name="description"
                  value={editingProject.description}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div className="actions">
                <button type="submit" className="btn primary">Save changes</button>
                <button type="button" onClick={cancelEdit} className="btn">Cancel</button>
              </div>
            </form>
          </div>
        )}

        {projects.length === 0 ? (
          <p className="empty">No projects yet. Create one to start tracking work.</p>
        ) : (
          <div className="project-grid">
            {projects.map(project => (
              <div key={project.id} className="project-card">
                <h2>
                  <Link href={`/project/${project.id}`}>{project.name}</Link>
                </h2>
                <p className="project-desc">{project.description}</p>
                <div className="project-foot">
                  <span className="created">Created {formatDate(project.createdAt)}</span>
                  <div className="project-actions">
                    <button onClick={() => startEdit(project)} className="btn small">
                      Edit
                    </button>
                    <button onClick={() => setProjectToDelete(project)} className="btn small ghost-danger">
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <style jsx>{`

        .create-form {
          max-width: 640px;
          margin-bottom: 28px;
        }

        .create-form h2 {
          margin: 0 0 18px;
        }

        .empty {
          padding: 48px 24px;
          border: 1px dashed var(--border-strong);
          border-radius: var(--radius-lg);
          color: var(--text-3);
          text-align: center;
        }

        .project-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 16px;
        }

        .project-card {
          display: flex;
          flex-direction: column;
          min-width: 0;
          padding: 20px 22px 16px;
          border: 1px solid var(--border);
          border-radius: var(--radius-lg);
          background: var(--surface);
          box-shadow: var(--shadow-sm);
          overflow-wrap: anywhere;
          transition: border-color 0.15s, box-shadow 0.15s;
        }

        .project-card:hover {
          border-color: var(--border-strong);
          box-shadow: var(--shadow-md);
        }

        .project-card h2 {
          margin: 0 0 8px;
          font-size: 17px;
        }

        .project-card h2 :global(a:hover) {
          color: var(--accent);
          text-decoration: none;
        }

        .project-desc {
          flex: 1;
          margin: 0 0 16px;
          color: var(--text-2);
          font-size: 14px;
        }

        .project-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding-top: 12px;
          border-top: 1px solid var(--border);
        }

        .created {
          color: var(--text-3);
          font-size: 12px;
        }

        .project-actions {
          display: flex;
          gap: 8px;
        }
      `}</style>
      <ConfirmModal
        open={projectToDelete !== null}
        title="Delete project?"
        message={projectToDelete && `"${projectToDelete.name}" and ALL of its cards will be permanently deleted. This cannot be undone.`}
        confirmLabel="Delete project"
        danger
        onConfirm={() => handleDeleteProject(projectToDelete.id)}
        onCancel={() => setProjectToDelete(null)}
      />
    </Layout>
  );
}