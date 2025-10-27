import React, { useState, useEffect } from 'react';
import { Plus, Folder, Users, Calendar, MoreVertical } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const ProjectsPage: React.FC = () => {
  const { appData, loadAppData } = useApp();
  const [projects, setProjects] = useState<any[]>([]);

  useEffect(() => {
    setProjects(appData.projects);
  }, [appData.projects]);

  return (
    <div className="page projects-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">Manage complex projects with teams, milestones, and timelines.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary">
            <Plus size={16} />
            New Project
          </button>
        </div>
      </div>

      <div className="projects-grid">
        {projects.length > 0 ? (
          projects.map((project: any) => (
            <div key={project.id} className="project-card">
              <div className="project-header">
                <div className="project-icon">
                  <Folder size={24} />
                </div>
                <div className="project-actions">
                  <button className="project-action-btn">
                    <MoreVertical size={16} />
                  </button>
                </div>
              </div>

              <div className="project-content">
                <h3 className="project-title">{project.name}</h3>
                <p className="project-description">{project.description}</p>

                <div className="project-progress">
                  <div className="progress-info">
                    <span className="progress-text">{project.progress}% complete</span>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${project.progress}%` }}
                    ></div>
                  </div>
                </div>

                <div className="project-meta">
                  <div className="project-deadline">
                    <Calendar size={14} />
                    <span>Due {new Date(project.targetDate).toLocaleDateString()}</span>
                  </div>
                  <div className="project-team">
                    <Users size={14} />
                    <span>{project.team?.length || 0} members</span>
                  </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="empty-state">
            <Folder className="empty-state-icon" />
            <div className="empty-state-title">No projects yet</div>
            <div className="empty-state-description">
              Create projects to organize complex tasks and collaborate with teams.
            </div>
            <button className="empty-state-action">
              <Plus size={16} />
              Create Your First Project
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
