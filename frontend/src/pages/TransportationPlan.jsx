import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';

export default function TransportationPlan() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('transportation').then(res => {
      setData(res?.data || []);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Trans Plan ID', accessor: 'trans_plan_id' },
    { header: 'Plan ID', accessor: 'plan_id' },
    { header: 'SKU ID', accessor: 'sku_id' },
    { header: 'Source (Plant)', accessor: 'plant_id' },
    { header: 'Destination (DC)', accessor: 'dc_id' },
    { header: 'Shipment Week', accessor: 'shipment_week' },
    { header: 'Shipped Units', accessor: 'shipped_units', align: 'right' },
    { header: 'Transit Cost', accessor: 'transit_cost', align: 'right', render: (v) => v ? `$${Number(v).toLocaleString()}` : '—' },
    { header: 'Status', accessor: 'status', render: () => <span className="badge badge-blue">DISPATCH SCHEDULED</span> }
  ];

  if (loading) {
    return <div className="loading-container">Loading Transportation Plan...</div>;
  }

  return (
    <div className="module-page">
      {data.length === 0 ? (
        <EmptyState
          title="No Transportation Plan Records Available"
          description="Plant to distribution center shipment dispatch allocations will appear here after Model 2 optimization."
          notice="Shipment Quantity ≤ Transportation Line Capacity"
        />
      ) : (
        <DataTable
          title="Plant-to-DC Logistics Dispatch Schedule"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
