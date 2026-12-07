import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '../_layout';
import useLiveUpdates from '../../components/useLiveUpdates';
import ProjectBriefing from '../../components/ProjectBriefing';
import { API } from '../../lib/config';
import { formatDateTime } from '../../lib/dates';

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

        <p className="crumbs">
          <Link href="/projects">&larr; Projects</Link>
        </p>

        <div className="panel project-detail">
          <h1>{project.name}</h1>
          <p className="project-desc">{project.description}</p>
          <dl className="facts">
            <dt>Created</dt>
            <dd>{formatDateTime(project.createdAt)}</dd>
            <dt>Last updated</dt>
            <dd>{formatDateTime(project.updatedAt)}</dd>
          </dl>
        </div>

        <div className="project-briefing">
          <ProjectBriefing project={project} />
        </div>

        <style jsx>{`

          .project-detail {
            overflow-wrap: anywhere;
          }

          .project-detail h1 {
            margin-bottom: 8px;
          }

          .project-desc {
            margin: 0 0 18px;
            color: var(--text-2);
          }

          .facts {
            font-size: 14px;
          }

          .project-briefing {
            margin-top: 16px;
          }
        `}</style>
      </div>
    </Layout>
  );
}