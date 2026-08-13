import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import WorkflowBar from '../components/WorkflowBar';
import EmptyState from '../components/EmptyState';
import { Users, MessageSquare, AlertTriangle, CheckCircle, Clock } from 'lucide-react';

export default function SopWorkspace() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('sop').then(res => {
      setData(res?.data || null);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="loading-container">Loading S&OP Collaboration Workspace...</div>;
  }

  const currentStage = data?.currentStage || 'DRAFT';
  const comments = data?.comments || [];

  return (
    <div className="module-page">
      <WorkflowBar currentStage={currentStage} />

      <div className="card-toolbar-actions" style={{ marginTop: '20px' }}>
        <div className="toolbar-title">
          <h4>5-Functional S&OP Collaboration Hub</h4>
          <p>Sales, Production, Inventory, Procurement, and Logistics teams collaborate on a single unified plan.</p>
        </div>
      </div>

      <div className="dashboard-grid-2col">
        <div className="card">
          <div className="card-header">
            <h4>Cross-Functional Review Status</h4>
            <Users size={16} className="text-blue" />
          </div>
          <div className="approval-status-list">
            <div className="approval-status-item">
              <span className="dept-name">1. Sales & Merchandising</span>
              <span className="status-pill pending">Draft Review</span>
            </div>
            <div className="approval-status-item">
              <span className="dept-name">2. Production Planning</span>
              <span className="status-pill pending">Capacity Audit</span>
            </div>
            <div className="approval-status-item">
              <span className="dept-name">3. Inventory Control</span>
              <span className="status-pill pending">Safety Stock Check</span>
            </div>
            <div className="approval-status-item">
              <span className="dept-name">4. Material Procurement</span>
              <span className="status-pill pending">Fabric Lead Time Audit</span>
            </div>
            <div className="approval-status-item">
              <span className="dept-name">5. Logistics & Distribution</span>
              <span className="status-pill pending">Transit Allocation</span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h4>Collaboration Discussion & Comments</h4>
            <MessageSquare size={16} className="text-purple" />
          </div>
          {comments.length === 0 ? (
            <div className="no-data-placeholder">
              <MessageSquare size={24} />
              <span>No discussion threads posted for current cycle.</span>
            </div>
          ) : (
            <div className="comments-list">
              {comments.map((c, idx) => (
                <div key={idx} className="comment-item">
                  <strong>{c.commenter_name} ({c.department})</strong>
                  <p>{c.comment_text}</p>
                  <small>{c.created_at}</small>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
