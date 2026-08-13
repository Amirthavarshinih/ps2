import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import { Factory, Boxes, Truck, ShieldAlert, Info } from 'lucide-react';

export default function SupplyReview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('supply').then(res => {
      setData(res?.data || null);
      setLoading(false);
    });
  }, []);

  const capacityColumns = [
    { header: 'Plant ID', accessor: 'plant_id' },
    { header: 'Line ID', accessor: 'production_line_id' },
    { header: 'Week', accessor: 'week_start_date' },
    { header: 'Planned Capacity', accessor: 'planned_capacity_units', align: 'right' },
    { header: 'Utilized Capacity', accessor: 'utilized_capacity_units', align: 'right' },
    { header: 'Utilization %', accessor: 'capacity_utilization_pct', render: (v) => `${v || 0}%` }
  ];

  const inventoryColumns = [
    { header: 'SKU ID', accessor: 'sku_id' },
    { header: 'DC ID', accessor: 'dc_id' },
    { header: 'Week', accessor: 'week_start_date' },
    { header: 'On Hand', accessor: 'on_hand_units', align: 'right' },
    { header: 'In Transit', accessor: 'in_transit_units', align: 'right' },
    { header: 'Min Threshold', accessor: 'min_threshold', align: 'right' },
    { header: 'Max Threshold', accessor: 'max_threshold', align: 'right' },
    { header: 'Status', accessor: 'stock_status', render: (v) => <span className="badge badge-success">{v || 'HEALTHY'}</span> }
  ];

  if (loading) {
    return <div className="loading-container">Loading Supply Review workspace...</div>;
  }

  const capacities = data?.capacities || [];
  const inventory = data?.inventory || [];

  return (
    <div className="module-page">
      <div className="notice-banner info">
        <Info size={18} style={{ flexShrink: 0 }} />
        <div>
          <strong>Constrained Supply Review</strong>
          <p>
            Supply Planning evaluates plant production line capacity, current on-hand & in-transit inventory, fabric lead times (4–6 weeks), supplier MOQs, and logistics limits to determine feasible supply availability.
          </p>
        </div>
      </div>

      <div className="dashboard-grid-2col" style={{ marginBottom: '20px' }}>
        <div className="card">
          <div className="card-header">
            <h4>Plant Production Line Capacity</h4>
            <Factory size={16} className="text-blue" />
          </div>
          {capacities.length === 0 ? (
            <div className="no-data-placeholder">No plant capacity records available.</div>
          ) : (
            <DataTable columns={capacityColumns} data={capacities} />
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h4>Inventory Position & Thresholds</h4>
            <Boxes size={16} className="text-purple" />
          </div>
          {inventory.length === 0 ? (
            <div className="no-data-placeholder">No inventory records available.</div>
          ) : (
            <DataTable columns={inventoryColumns} data={inventory} />
          )}
        </div>
      </div>

      {(capacities.length === 0 && inventory.length === 0) && (
        <EmptyState
          title="No Supply Review Data Available"
          description="Supply constraint records will be loaded when master data for plants, inventory, and materials are populated in Supabase."
          notice="Available Inventory = On Hand + In Transit"
        />
      )}
    </div>
  );
}
