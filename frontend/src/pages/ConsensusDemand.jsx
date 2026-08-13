import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import { ArrowRight, CheckCircle, TrendingUp, Edit3, ShieldCheck } from 'lucide-react';

export default function ConsensusDemand() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('consensus-demand').then(res => {
      setData(res?.data || []);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Consensus ID', accessor: 'consensus_id' },
    { header: 'SKU ID', accessor: 'sku_id' },
    { header: 'DC ID', accessor: 'dc_id' },
    { header: 'Forecast Week', accessor: 'forecast_week' },
    { header: 'Statistical Forecast', accessor: 'forecast_units', align: 'right' },
    { header: 'Business Adjustment', accessor: 'business_adjustment_units', align: 'right' },
    { header: 'Consensus Demand', accessor: 'consensus_demand_units', align: 'right' },
    { header: 'Status', accessor: 'status', render: (v) => <span className="badge badge-success">{v || 'APPROVED'}</span> }
  ];

  if (loading) {
    return <div className="loading-container">Loading Consensus Demand Registry...</div>;
  }

  return (
    <div className="module-page">
      <div className="flow-card">
        <h4>Consensus Demand Pipeline Flow</h4>
        <div className="flow-diagram">
          <div className="flow-box">
            <TrendingUp size={20} className="text-blue" />
            <span>Model 1 Forecast</span>
          </div>
          <ArrowRight size={18} className="flow-arrow" />
          <div className="flow-box">
            <Edit3 size={20} className="text-purple" />
            <span>Demand Review</span>
          </div>
          <ArrowRight size={18} className="flow-arrow" />
          <div className="flow-box">
            <CheckCircle size={20} className="text-amber" />
            <span>Business Adjustments</span>
          </div>
          <ArrowRight size={18} className="flow-arrow" />
          <div className="flow-box active">
            <ShieldCheck size={20} className="text-green" />
            <span>Consensus Demand</span>
          </div>
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No Consensus Demand Baseline Available"
          description="Consensus demand records will be established here after commercial review approval. This consensus demand serves as the mandatory input for Model 2 MILP optimization."
          notice="Consensus Demand = Statistical Forecast + Business Adjustments"
        />
      ) : (
        <DataTable
          title="Approved Consensus Demand Registry"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
