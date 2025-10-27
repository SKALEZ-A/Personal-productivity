import React from 'react';
import { TrendingUp, TrendingDown, LucideIcon } from 'lucide-react';
import './StatsCard.css';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  color?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'secondary';
  subtitle?: string;
  onClick?: () => void;
}

const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  icon: Icon,
  trend,
  color = 'primary',
  subtitle,
  onClick
}) => {
  return (
    <div
      className={`stats-card ${color} ${onClick ? 'clickable' : ''}`}
      onClick={onClick}
    >
      <div className="stats-card-content">
        <div className="stats-card-header">
          <div className="stats-icon">
            <Icon size={24} />
          </div>
          {trend && (
            <div className={`stats-trend ${trend.isPositive ? 'positive' : 'negative'}`}>
              {trend.isPositive ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
              <span>{Math.abs(trend.value)}%</span>
            </div>
          )}
        </div>

        <div className="stats-card-body">
          <div className="stats-value">{value}</div>
          <div className="stats-title">{title}</div>
          {subtitle && <div className="stats-subtitle">{subtitle}</div>}
        </div>
      </div>

      <div className="stats-card-decoration">
        <div className="decoration-shape"></div>
      </div>
    </div>
  );
};

export default StatsCard;
