import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import { Sliders, Plus, Play, Columns } from 'lucide-react';

export default function WhatIfScenarios() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('scenarios').then(res => {
      setData(res?.data || []);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Scenario ID', accessor: 'scenario_id' },
    { header: 'Scenario Name', accessor: 'scenario_name' },
    { header: 'Description', accessor: 'description' },
    { header: 'Demand Shift', accessor: 'demand_multiplier', render: (v) => v ? `${(v * 100 - 100).toFixed(0)}%` : '0%' },
    { header: 'Capacity Shift', accessor: 'capacity_multiplier', render: (v) => v ? `${(v * 100 - 100).toFixed(0)}%` : '0%' },
    { header: 'Created By', accessor: 'created_by' },
    { header: 'Created At', accessor: 'created_at' },
    { header: 'Status', accessor: 'status', render: (v) => <span className="badge badge-purple">{v || 'SAVED'}</span> }
  ];

  if (loading) {
    return <div className="loading-container">Loading What-if Scenario Simulation Workspace...</div>;
  }

  return (
    <div className="module-page">
      <div className="card-toolbar-actions">
        <div className="toolbar-title">
          <h4>What-If Scenario Simulation Engine</h4>
          <p>Simulate supply chain sensitivity under demand shocks (+20%), capacity downtime (-10%), or lead-time increases (+2w).</p>
        </div>
        <div className="action-buttons">
          <button className="btn btn-secondary" disabled>
            <Plus size={14} /> Create Scenario
          </button>
          <button className="btn btn-secondary" disabled>
            <Play size={14} /> Run Simulation
          </button>
          <button className="btn btn-primary" disabled>
            <Columns size={14} /> Compare Results
          </button>
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No What-if Scenarios Configured"
          description="Scenario simulations allow planners to test supply chain trade-offs without modifying the baseline plan."
          notice="Supported parameters: Demand Multiplier, Capacity Shift, Lead Time Delta, Markdown %"
        />
      ) : (
        <DataTable
          title="Configured Sensitivity Scenarios"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
