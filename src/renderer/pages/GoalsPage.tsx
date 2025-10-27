import React, { useState, useEffect } from 'react';
import { Plus, Target, TrendingUp, Calendar, Award, MoreVertical } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export const GoalsPage: React.FC = () => {
  const { appData, loadAppData } = useApp();
  const [goals, setGoals] = useState<any[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    setGoals(appData.goals);
  }, [appData.goals]);

  return (
    <div className="page goals-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Goals</h1>
          <p className="page-subtitle">Set and track your personal and professional goals.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setShowAddForm(true)}>
            <Plus size={16} />
            New Goal
          </button>
        </div>
      </div>

      <div className="goals-grid">
        {goals.length > 0 ? (
          goals.map((goal: any) => (
            <div key={goal.id} className="goal-card">
              <div className="goal-header">
                <div className="goal-icon">
                  <Target size={24} />
                </div>
                <div className="goal-actions">
                  <button className="goal-action-btn">
                    <MoreVertical size={16} />
                  </button>
                </div>
              </div>

              <div className="goal-content">
                <h3 className="goal-title">{goal.title}</h3>
                <p className="goal-description">{goal.description}</p>

                <div className="goal-progress">
                  <div className="progress-info">
                    <span className="progress-text">
                      {goal.currentValue} / {goal.targetValue} {goal.unit}
                    </span>
                    <span className="progress-percentage">
                      {Math.round((goal.currentValue / goal.targetValue) * 100)}%
                    </span>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${(goal.currentValue / goal.targetValue) * 100}%` }}
                    ></div>
                  </div>
                </div>

                <div className="goal-meta">
                  <div className="goal-deadline">
                    <Calendar size={14} />
                    <span>Due {new Date(goal.targetDate).toLocaleDateString()}</span>
                  </div>
                  <div className={`goal-status ${goal.status}`}>
                    {goal.status}
                  </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="empty-state">
            <Target className="empty-state-icon" />
            <div className="empty-state-title">No goals set</div>
            <div className="empty-state-description">
              Define your objectives and track progress towards achieving them.
            </div>
            <button className="empty-state-action" onClick={() => setShowAddForm(true)}>
              <Plus size={16} />
              Create Your First Goal
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
