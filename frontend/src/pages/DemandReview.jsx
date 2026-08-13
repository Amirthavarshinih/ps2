import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import { FileCheck, Check, MessageSquare, Edit3, Send } from 'lucide-react';

export default function DemandReview() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('demand-review').then(res => {
      setData(res?.data || []);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Review ID', accessor: 'review_id' },
    { header: 'Forecast ID', accessor: 'forecast_id' },
    { header: 'SKU ID', accessor: 'sku_id' },
    { header: 'DC ID', accessor: 'dc_id' },
    { header: 'Week', accessor: 'forecast_week' },
    { header: 'Statistical Forecast', accessor: 'original_forecast_units', align: 'right' },
    { header: 'Business Adjustment', accessor: 'business_adjustment_units', align: 'right' },
    { header: 'Adjustment Reason', accessor: 'adjustment_reason' },
    { header: 'Reviewed By', accessor: 'adjusted_by' },
    { header: 'Status', accessor: 'status', render: (v) => <span className="badge badge-pending">{v || 'PENDING'}</span> }
  ];

  if (loading) {
    return <div className="loading-container">Loading Demand Review Workspace...</div>;
  }

  return (
    <div className="module-page">
      <div className="card-toolbar-actions">
        <div className="toolbar-title">
          <h4>Sales & Merchandising Demand Review</h4>
          <p>Enrich statistical ML forecasts with market intelligence, promotions, and commercial feedback.</p>
        </div>
        <div className="action-buttons">
          <button className="btn btn-secondary" disabled>
            <Edit3 size={14} /> Request Adjustment
          </button>
          <button className="btn btn-secondary" disabled>
            <MessageSquare size={14} /> Add Comment
          </button>
          <button className="btn btn-primary" disabled>
            <Check size={14} /> Submit Demand Review
          </button>
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No Demand Review Records Available"
          description="Demand review entries will be populated once Model 1 forecasts are submitted for commercial review."
          notice="Demand Review preserves original ML forecasts while tracking commercial adjustments separately."
        />
      ) : (
        <DataTable
          title="Demand Review Ledger"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
