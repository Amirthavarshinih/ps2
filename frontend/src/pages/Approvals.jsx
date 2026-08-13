import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import { Award, CheckCircle, Clock, AlertTriangle, RefreshCw } from 'lucide-react';

export default function Approvals() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('approvals').then(res => {
      setData(res?.data || []);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Approval ID', accessor: 'approval_id' },
    { header: 'Plan ID', accessor: 'plan_id' },
    { header: 'Sales Approved', accessor: 'sales_approved', render: (v) => v ? <span className="badge badge-success">APPROVED</span> : <span className="badge badge-pending">PENDING</span> },
    { header: 'Production Approved', accessor: 'production_approved', render: (v) => v ? <span className="badge badge-success">APPROVED</span> : <span className="badge badge-pending">PENDING</span> },
    { header: 'Inventory Approved', accessor: 'inventory_approved', render: (v) => v ? <span className="badge badge-success">APPROVED</span> : <span className="badge badge-pending">PENDING</span> },
    { header: 'Procurement Approved', accessor: 'procurement_approved', render: (v) => v ? <span className="badge badge-success">APPROVED</span> : <span className="badge badge-pending">PENDING</span> },
    { header: 'Logistics Approved', accessor: 'logistics_approved', render: (v) => v ? <span className="badge badge-success">APPROVED</span> : <span className="badge badge-pending">PENDING</span> },
    { header: 'Overall Consensus', accessor: 'overall_status', render: (v) => <span className="badge badge-purple">{v || 'PENDING_APPROVAL'}</span> }
  ];

  if (loading) {
    return <div className="loading-container">Loading Functional Approvals Workflow...</div>;
  }

  const depts = [
    { name: 'Sales & Merchandising', key: 'sales', role: 'Commercial Review' },
    { name: 'Production Planning', key: 'production', role: 'Plant Capacity Audit' },
    { name: 'Inventory Control', key: 'inventory', role: 'Safety Stock Signoff' },
    { name: 'Procurement', key: 'procurement', role: 'Fabric MOQ Audit' },
    { name: 'Logistics & Distribution', key: 'logistics', role: 'Transit Feasibility' }
  ];

  return (
    <div className="module-page">
      <div className="card-toolbar-actions">
        <div className="toolbar-title">
          <h4>5-Function S&OP Approval Matrix</h4>
          <p>Consensus Plan Lock requires explicit approval sign-off from all five functional groups.</p>
        </div>
      </div>

      <div className="approval-cards-grid">
        {depts.map((d) => (
          <div key={d.key} className="approval-group-card">
            <div className="group-header">
              <span className="group-title">{d.name}</span>
              <span className="badge badge-pending">PENDING</span>
            </div>
            <div className="group-role">{d.role}</div>
            <div className="group-comment">Awaiting consensus review package.</div>
            <div className="group-actions">
              <button className="btn btn-sm btn-secondary" disabled>Needs Revision</button>
              <button className="btn btn-sm btn-primary" disabled>Approve Plan</button>
            </div>
          </div>
        ))}
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No Active Approval Records Found"
          description="Functional approval tracking entries will be instantiated when an optimized S&OP plan is submitted for consensus."
          notice="Consensus Approval requires 5/5 functional sign-offs."
        />
      ) : (
        <DataTable
          title="Consensus Approval Sign-off Ledger"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
