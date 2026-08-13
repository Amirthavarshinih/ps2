import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';

export default function ProcurementPlan() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('procurement').then(res => {
      setData(res?.data || []);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Procurement ID', accessor: 'procurement_id' },
    { header: 'Plan ID', accessor: 'plan_id' },
    { header: 'Material ID', accessor: 'material_id' },
    { header: 'Supplier Name', accessor: 'supplier_name' },
    { header: 'Order Week', accessor: 'order_week' },
    { header: 'Expected Arrival Week', accessor: 'expected_arrival_week' },
    { header: 'Order Quantity (Units/Meters)', accessor: 'order_quantity_units', align: 'right' },
    { header: 'Total Cost', accessor: 'total_procurement_cost', align: 'right', render: (v) => v ? `$${Number(v).toLocaleString()}` : '—' },
    { header: 'Status', accessor: 'status', render: () => <span className="badge badge-purple">SCHEDULED</span> }
  ];

  if (loading) {
    return <div className="loading-container">Loading Procurement Plan...</div>;
  }

  return (
    <div className="module-page">
      {data.length === 0 ? (
        <EmptyState
          title="No Procurement Plan Records Available"
          description="Fabric and raw material order schedules considering supplier MOQs and 4-6 week lead times will appear here after Model 2 optimization."
          notice="Procurement Plan connects SKU production requirements to fabric supplier lead times via BOM."
        />
      ) : (
        <DataTable
          title="Fabric & Material Procurement Schedule"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
