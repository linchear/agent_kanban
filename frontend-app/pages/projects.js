import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Layout from './_layout';
import useLiveUpdates from '../components/useLiveUpdates';
import ConfirmModal from '../components/ConfirmModal';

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
      const res = await fetch('http://localhost:8080/api/projects');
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
      const res = await fetch('http://localhost:8080/api/projects', {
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
      const res = await fetch(`http://localhost:8080/api/projects/${editingProject.id}`, {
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
      const res = await fetch(`http://localhost:8080/api/projects/${id}`, {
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

        <div className="header-section">
          <h1>Projects</h1>
          <button 
            onClick={() => {
              setShowCreateForm(!showCreateForm);
              if (editingProject) setEditingProject(null);
            }}
            className="create-button"
          >
            {showCreateForm ? 'Cancel' : 'Create New Project'}
          </button>
        </div>

        {showCreateForm && !editingProject && (
          <div className="create-form">
            <h2>Create New Project</h2>
            <form onSubmit={handleCreateProject}>
              <div className="form-group">
                <label htmlFor="name">Project Name:</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={newProject.name}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="description">Description:</label>
                <textarea
                  id="description"
                  name="description"
                  value={newProject.description}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <button type="submit" className="submit-button">Create Project</button>
            </form>
          </div>
        )}

        {editingProject && (
          <div className="create-form">
            <h2>Edit Project</h2>
            <form onSubmit={handleUpdateProject}>
              <div className="form-group">
                <label htmlFor="edit-name">Project Name:</label>
                <input
                  type="text"
                  id="edit-name"
                  name="name"
                  value={editingProject.name}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="edit-description">Description:</label>
                <textarea
                  id="edit-description"
                  name="description"
                  value={editingProject.description}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <button type="submit" className="submit-button">Update Project</button>
              <button type="button" onClick={cancelEdit} className="cancel-button">Cancel</button>
            </form>
          </div>
        )}

        {projects.length === 0 ? (
          <p>No projects available</p>
        ) : (
          <div className="project-grid">
            {projects.map(project => (
              <div key={project.id} className="project-card">
                <h2>{project.name}</h2>
                <p>{project.description}</p>
                <p><strong>Created:</strong> {new Date(project.createdAt).toLocaleDateString()}</p>
                <div className="project-actions">
                  <button 
                    onClick={() => startEdit(project)}
                    className="action-button edit-button"
                  >
                    Edit
                  </button>
                  <button 
                    onClick={() => setProjectToDelete(project)}
                    className="action-button delete-button"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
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
        
        .create-button {
          background: #4CAF50;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 16px;
        }
        
        .create-button:hover {
          background: #45a049;
        }
        
        .create-form {
          background: #f5f5f5;
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 30px;
        }
        
        .form-group {
          margin-bottom: 15px;
        }
        
        .form-group label {
          display: block;
          margin-bottom: 5px;
          font-weight: bold;
        }
        
        .form-group input,
        .form-group textarea {
          width: 100%;
          padding: 8px;
          border: 1px solid #ddd;
          border-radius: 4px;
          box-sizing: border-box;
        }
        
        .submit-button {
          background: #2196F3;
          color: white;
          border: none;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 16px;
          margin-right: 10px;
        }
        
        .submit-button:hover {
          background: #1976D2;
        }
        
        .cancel-button {
          background: #f5f5f5;
          color: #333;
          border: 1px solid #ddd;
          padding: 10px 20px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 16px;
        }
        
        .cancel-button:hover {
          background: #e0e0e0;
        }
        
        .project-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 20px;
        }
        
        .project-card {
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 20px;
          background: white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        
        .project-card h2 {
          margin: 0 0 10px 0;
          color: #333;
        }
        
        .project-actions {
          margin-top: 15px;
          display: flex;
          gap: 10px;
        }
        
        .action-button {
          padding: 6px 12px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-size: 14px;
        }
        
        .edit-button {
          background: #ff9800;
          color: white;
        }
        
        .edit-button:hover {
          background: #f57c00;
        }
        
        .delete-button {
          background: #f44336;
          color: white;
        }
        
        .delete-button:hover {
          background: #d32f2f;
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