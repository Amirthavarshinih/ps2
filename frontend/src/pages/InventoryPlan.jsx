import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';

export default function InventoryPlan() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('inventory').then(res => {
      setData(res?.data || []);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Inv Plan ID', accessor: 'inv_plan_id' },
    { header: 'Plan ID', accessor: 'plan_id' },
    { header: 'SKU ID', accessor: 'sku_id' },
    { header: 'DC ID', accessor: 'dc_id' },
    { header: 'Week', accessor: 'week_start_date' },
    { header: 'Projected On Hand', accessor: 'projected_on_hand_units', align: 'right' },
    { header: 'Safety Stock Target', accessor: 'safety_stock_target', align: 'right' },
    { header: 'Holding Cost', accessor: 'holding_cost', align: 'right', render: (v) => v ? `$${Number(v).toLocaleString()}` : '—' },
    { header: 'Stock Exception', accessor: 'exception', render: (v) => <span className="badge badge-success">{v || 'NONE'}</span> }
  ];

  if (loading) {
    return <div className="loading-container">Loading Inventory Plan...</div>;
  }

  return (
    <div className="module-page">
      {data.length === 0 ? (
        <EmptyState
          title="No Inventory Plan Records Available"
          description="Projected distribution center stock levels and safety stock targets will appear here after Model 2 optimization."
          notice="Closing Inventory = Opening Inventory + Production/Receipts - Consensus Demand"
        />
      ) : (
        <DataTable
          title="Projected DC Inventory & Safety Stock Balance"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
