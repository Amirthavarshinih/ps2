import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import { History, Plus, Lock, Eye, GitCompare } from 'lucide-react';

export default function PlanVersions() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('plans').then(res => {
      setData(res?.data || []);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Plan ID', accessor: 'plan_id' },
    { header: 'Plan Name', accessor: 'plan_name' },
    { header: 'Planning Cycle', accessor: 'planning_cycle' },
    { header: 'Version', accessor: 'version_number', render: (v) => <strong className="text-purple">{v}</strong> },
    { header: 'Start Week', accessor: 'start_week' },
    { header: 'End Week', accessor: 'end_week' },
    { header: 'Status', accessor: 'status', render: (v) => <span className="badge badge-purple">{v || 'DRAFT'}</span> },
    { header: 'Total Cost Objective', accessor: 'total_cost', align: 'right', render: (v) => v ? `$${Number(v).toLocaleString()}` : '$0.00' },
    { header: 'Created At', accessor: 'created_at' },
    {
      header: 'Actions',
      accessor: 'actions',
      render: (_, row) => (
        <div className="table-actions">
          <button className="btn-icon" title="View Plan Detail"><Eye size={14} /></button>
          <button className="btn-icon" title="Compare Version"><GitCompare size={14} /></button>
          <button className="btn-icon danger" title="Lock Plan"><Lock size={14} /></button>
        </div>
      )
    }
  ];

  if (loading) {
    return <div className="loading-container">Loading Plan Version Registry...</div>;
  }

  return (
    <div className="module-page">
      <div className="card-toolbar-actions">
        <div className="toolbar-title">
          <h4>S&OP Plan Version Registry & Traceability</h4>
          <p>Every consensus revision creates a new immutable version record (e.g. SOP-2026-08-V1, V2, V3) without overwriting historical baselines.</p>
        </div>
        <div className="action-buttons">
          <button className="btn btn-secondary" disabled>
            <GitCompare size={14} /> Compare Versions
          </button>
          <button className="btn btn-secondary" disabled>
            <Plus size={14} /> Create New Version
          </button>
          <button className="btn btn-primary" disabled>
            <Lock size={14} /> Lock Consensus Plan
          </button>
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No S&OP Plan Versions Found"
          description="S&OP plan version records (e.g. SOP-2026-08-V1) will be tracked here when S&OP optimization outputs are saved."
          notice="Plan Locking locks the agreed consensus plan for execution across all 5 departments."
        />
      ) : (
        <DataTable
          title="Historical S&OP Plan Versions"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
