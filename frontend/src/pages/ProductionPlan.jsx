import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';

export default function ProductionPlan() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('production').then(res => {
      setData(res?.data || []);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Item ID', accessor: 'plan_item_id' },
    { header: 'Plan ID', accessor: 'plan_id' },
    { header: 'Plant ID', accessor: 'plant_id' },
    { header: 'SKU ID', accessor: 'sku_id' },
    { header: 'Production Week', accessor: 'week_start_date' },
    { header: 'Planned Production Units', accessor: 'planned_production_units', align: 'right' },
    { header: 'Capacity Consumed %', accessor: 'capacity_consumed', align: 'right', render: (v) => v ? `${v}%` : '—' },
    { header: 'Production Cost', accessor: 'production_cost', align: 'right', render: (v) => v ? `$${Number(v).toLocaleString()}` : '—' },
    { header: 'Status', accessor: 'status', render: () => <span className="badge badge-success">OPTIMIZED</span> }
  ];

  if (loading) {
    return <div className="loading-container">Loading Production Plan...</div>;
  }

  return (
    <div className="module-page">
      {data.length === 0 ? (
        <EmptyState
          title="No Production Plan Records Available"
          description="Optimized production allocations will be generated here when Model 2 MILP optimization is executed."
          notice="Production Plan reflects constrained plant allocation, NOT raw Model 1 forecast."
        />
      ) : (
        <DataTable
          title="Optimized Plant Production Allocation Schedule"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
