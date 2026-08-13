import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import { Tag, AlertTriangle, TrendingDown } from 'lucide-react';

export default function Markdown() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('markdown').then(res => {
      setData(res?.data || []);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Rec ID', accessor: 'rec_id' },
    { header: 'SKU ID', accessor: 'sku_id' },
    { header: 'Current Price', accessor: 'current_price', render: (v) => `$${v}` },
    { header: 'Inventory Coverage', accessor: 'inventory_coverage_weeks', render: (v) => `${v} wks` },
    { header: 'Recommended Markdown %', accessor: 'recommended_markdown_pct', render: (v) => `${v}%` },
    { header: 'Recommended Price', accessor: 'recommended_price', render: (v) => `$${v}` },
    { header: 'Start Date', accessor: 'recommended_start_date' },
    { header: 'Recommendation Reason', accessor: 'recommendation_reason' },
    { header: 'Status', accessor: 'status', render: () => <span className="badge badge-amber">RECOMMENDED</span> }
  ];

  if (loading) {
    return <div className="loading-container">Loading Markdown Decision Engine...</div>;
  }

  return (
    <div className="module-page">
      <div className="card-toolbar-actions">
        <div className="toolbar-title">
          <h4>Markdown Decision & Lifecycle Pricing Engine</h4>
          <p>Evaluates inventory coverage, sell-through velocity, and season weeks remaining to suggest optimal price markdowns.</p>
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No Markdown Recommendations Generated"
          description="Markdown recommendations will be computed when inventory coverage exceeds remaining season weeks."
          notice="Inventory Coverage = Current Inventory / Weekly Forecast Demand"
        />
      ) : (
        <DataTable
          title="Price Reduction & Markdown Recommendations"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
