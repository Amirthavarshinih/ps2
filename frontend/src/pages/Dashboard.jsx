import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import WorkflowBar from '../components/WorkflowBar';
import {
  TrendingUp,
  Factory,
  CheckCircle,
  AlertTriangle,
  Calendar,
  Layers,
  Activity,
  FileSpreadsheet
} from 'lucide-react';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('dashboard').then(res => {
      setData(res?.data || null);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="loading-container">Loading S&OP Dashboard...</div>;
  }

  const metrics = data?.metrics || {};

  return (
    <div className="dashboard-page">
      <WorkflowBar currentStage="DRAFT" />

      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Planning Cycle</span>
            <Calendar size={18} className="metric-icon blue" />
          </div>
          <div className="metric-value">{data?.planningCycle || '2026-W34'}</div>
          <div className="metric-subtext">6-Week Launch Horizon</div>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Plan Version</span>
            <Layers size={18} className="metric-icon purple" />
          </div>
          <div className="metric-value">{data?.currentPlanVersion || 'SOP-2026-08-V1'}</div>
          <div className="metric-subtext">Active Baseline Draft</div>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Demand Status</span>
            <TrendingUp size={18} className="metric-icon green" />
          </div>
          <div className="metric-value-sm">{data?.demandStatus || 'No data available'}</div>
          <div className="metric-subtext">Model 1 Integration Ready</div>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Supply Status</span>
            <Factory size={18} className="metric-icon amber" />
          </div>
          <div className="metric-value-sm">{data?.supplyStatus || 'No data available'}</div>
          <div className="metric-subtext">Model 2 Integration Ready</div>
        </div>
      </div>

      <div className="dashboard-grid-2col">
        <div className="card">
          <div className="card-header">
            <h4>Approval Matrix Status</h4>
            <span className="badge badge-pending">In Review</span>
          </div>
          <div className="approval-status-list">
            <div className="approval-status-item">
              <span className="dept-name">Sales & Merchandising</span>
              <span className="status-pill pending">Pending Review</span>
            </div>
            <div className="approval-status-item">
              <span className="dept-name">Production Planning</span>
              <span className="status-pill pending">Pending Review</span>
            </div>
            <div className="approval-status-item">
              <span className="dept-name">Inventory Management</span>
              <span className="status-pill pending">Pending Review</span>
            </div>
            <div className="approval-status-item">
              <span className="dept-name">Procurement</span>
              <span className="status-pill pending">Pending Review</span>
            </div>
            <div className="approval-status-item">
              <span className="dept-name">Logistics & Distribution</span>
              <span className="status-pill pending">Pending Review</span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h4>Active S&OP Exceptions</h4>
            <AlertTriangle size={16} className="text-amber" />
          </div>
          <div className="exceptions-container">
            {(!data?.activeExceptions || data.activeExceptions.length === 0) ? (
              <div className="no-data-placeholder">
                <AlertTriangle size={24} />
                <span>No active exceptions reported.</span>
              </div>
            ) : (
              <ul>
                {data.activeExceptions.map((exc, idx) => (
                  <li key={idx}>{exc}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: '20px' }}>
        <div className="card-header">
          <h4>Recent Activity Log</h4>
          <Activity size={16} className="text-blue" />
        </div>
        <div className="activity-container">
          {(!data?.recentActivity || data.recentActivity.length === 0) ? (
            <div className="no-data-placeholder">
              <FileSpreadsheet size={24} />
              <span>No activity recorded yet in current cycle.</span>
            </div>
          ) : (
            <ul>
              {data.recentActivity.map((act, idx) => (
                <li key={idx}>{act}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
