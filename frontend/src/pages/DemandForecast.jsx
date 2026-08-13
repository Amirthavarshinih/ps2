import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import DataTable from '../components/DataTable';
import EmptyState from '../components/EmptyState';
import { Info, TrendingUp, Filter } from 'lucide-react';

export default function DemandForecast() {
  const [data, setData] = useState([]);
  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(true);
  const [skuFilter, setSkuFilter] = useState('ALL');
  const [dcFilter, setDcFilter] = useState('ALL');
  const [weekFilter, setWeekFilter] = useState('ALL');

  useEffect(() => {
    fetchModuleData('forecasts').then(res => {
      setData(res?.data || []);
      setContract(res?.contract || null);
      setLoading(false);
    });
  }, []);

  const columns = [
    { header: 'Forecast ID', accessor: 'Forecast_ID' },
    { header: 'SKU ID', accessor: 'SKU_ID' },
    { header: 'DC ID', accessor: 'DC_ID' },
    { header: 'Forecast Week', accessor: 'Forecast_Week' },
    { header: 'Forecast Units', accessor: 'Forecast_Units', align: 'right' },
    { header: 'Lower Bound', accessor: 'Lower_Bound', align: 'right' },
    { header: 'Upper Bound', accessor: 'Upper_Bound', align: 'right' },
    { header: 'Confidence', accessor: 'Forecast_Confidence', render: (v) => v ? `${(v * 100).toFixed(1)}%` : '—' },
    { header: 'Model Version', accessor: 'Model_Version' },
    { header: 'Generated At', accessor: 'Generated_At' }
  ];

  if (loading) {
    return <div className="loading-container">Loading Demand Forecast Interface...</div>;
  }

  return (
    <div className="module-page">
      <div className="notice-banner info">
        <Info size={18} style={{ flexShrink: 0 }} />
        <div>
          <strong>Forecast ≠ Production Plan</strong>
          <p>
            Model 1 (XGBoost Regressor) predicts customer demand based on historical signals, price, and sell-through.
            It answers: <em>"How much will customers demand?"</em> It does NOT directly determine plant production quantity, which must account for inventory, capacity, and lead-time constraints.
          </p>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-group">
          <label>Filter by SKU:</label>
          <select value={skuFilter} onChange={e => setSkuFilter(e.target.value)} className="select-input">
            <option value="ALL">All SKUs</option>
          </select>
        </div>

        <div className="filter-group">
          <label>Filter by DC:</label>
          <select value={dcFilter} onChange={e => setDcFilter(e.target.value)} className="select-input">
            <option value="ALL">All Distribution Centers</option>
          </select>
        </div>

        <div className="filter-group">
          <label>Forecast Week:</label>
          <select value={weekFilter} onChange={e => setWeekFilter(e.target.value)} className="select-input">
            <option value="ALL">All Weeks</option>
          </select>
        </div>
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No Forecast Data Available"
          description="Model 1 forecast data will appear here when the XGBoost forecasting pipeline is executed."
          contract={contract}
          notice="Model 1 grain: SKU + DC + Week level predictions."
        />
      ) : (
        <DataTable
          title="Demand Forecast Registry (Model 1 Outputs)"
          columns={columns}
          data={data}
        />
      )}
    </div>
  );
}
