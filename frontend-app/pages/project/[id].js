import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Layout from '../_layout';
import useLiveUpdates from '../../components/useLiveUpdates';
import ProjectBriefing from '../../components/ProjectBriefing';
import { API } from '../../lib/config';

export default function ProjectDetail() {
  const router = useRouter();
  const { id } = router.query;
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchProject = useCallback(async (isRefresh = false) => {
    if (!id) return;
    try {
      const res = await fetch(`${API}/projects/${id}`);
      if (res.status === 404 && isRefresh) {
        setError('This project has been deleted.');
        return;
      }
      if (!res.ok) throw new Error('Failed to fetch project');
      setProject(await res.json());
    } catch (err) {
      if (!isRefresh) setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  const live = useLiveUpdates(() => fetchProject(true));

  if (loading) return <div className="loading">Loading...</div>;
  if (error) return <div className="error">{error}</div>;
  if (!project) return <div className="error">Project not found</div>;

  return (
    <Layout live={live}>
      <div className="container">
        <Head>
          <title>{project.name} - Agent Kanban</title>
        </Head>

        <div className="project-detail">
          <h1>{project.name}</h1>
          <p>{project.description}</p>
          <p><strong>Created:</strong> {new Date(project.createdAt).toLocaleString()}</p>
          <p><strong>Last Updated:</strong> {new Date(project.updatedAt).toLocaleString()}</p>
          
          <div className="project-briefing">
            <ProjectBriefing project={project} />
          </div>

          <div className="project-actions">
            <button 
              onClick={() => router.push('/projects')}
              className="back-button"
            >
              Back to Projects
            </button>
          </div>
        </div>

        <style jsx>{`
          .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
          }
          
          .project-detail {
            background: white;
            padding: 30px;
            border-radius: 8px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          }
          
          .project-briefing {
            margin-top: 20px;
          }

          .back-button {
            background: #2196F3;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 16px;
            margin-top: 20px;
          }
          
          .back-button:hover {
            background: #1976D2;
          }
        `}</style>
      </div>
    </Layout>
  );
}