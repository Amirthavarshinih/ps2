import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import EmptyState from '../components/EmptyState';
import { Cpu, ArrowRight, Package, ShoppingCart, Boxes, Truck, CheckCircle2, Play } from 'lucide-react';

export default function SopOptimization() {
  const [data, setData] = useState(null);
  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchModuleData('optimization').then(res => {
      setData(res?.data || null);
      setContract(res?.contract || null);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="loading-container">Loading S&OP Optimization Interface...</div>;
  }

  const hasData = Array.isArray(data) && data.length > 0;

  return (
    <div className="module-page">
      <div className="card-toolbar-actions">
        <div className="toolbar-title">
          <h4>Model 2 — MILP Supply Chain Optimization Engine</h4>
          <p>Mixed Integer Linear Programming (PuLP + HiGHS) multi-period cost minimizer under physical constraints.</p>
        </div>
        <div className="action-buttons">
          <button className="btn btn-primary" disabled>
            <Play size={14} /> Run MILP Optimizer (Model 2)
          </button>
        </div>
      </div>

      <div className="flow-card" style={{ marginBottom: '24px' }}>
        <h4>Model 2 Multi-Plan Generation Architecture</h4>
        <div className="opt-flow-grid">
          <div className="opt-node input">Consensus Demand</div>
          <ArrowRight size={18} className="flow-arrow" />
          <div className="opt-node solver">
            <Cpu size={18} />
            <span>MILP Solver (PuLP + HiGHS)</span>
          </div>
          <ArrowRight size={18} className="flow-arrow" />
          <div className="opt-output-group">
            <div className="opt-node output"><Package size={14} /> Production Plan</div>
            <div className="opt-node output"><ShoppingCart size={14} /> Procurement Plan</div>
            <div className="opt-node output"><Boxes size={14} /> Inventory Plan</div>
            <div className="opt-node output"><Truck size={14} /> Transportation Plan</div>
          </div>
        </div>
      </div>

      <div className="metrics-grid-4">
        <div className="metric-card">
          <span className="metric-title">Optimization Status</span>
          <div className="metric-value-sm">{hasData ? data[0].status : 'IDLE'}</div>
          <div className="metric-subtext">Awaiting Solver Trigger</div>
        </div>
        <div className="metric-card">
          <span className="metric-title">Solver Status</span>
          <div className="metric-value-sm">{hasData ? data[0].solver_status : 'Not Run'}</div>
          <div className="metric-subtext">PuLP / HiGHS MILP</div>
        </div>
        <div className="metric-card">
          <span className="metric-title">Feasibility</span>
          <div className="metric-value-sm">{hasData ? (data[0].is_feasible ? 'FEASIBLE' : 'INFEASIBLE') : 'Unknown'}</div>
          <div className="metric-subtext">Physical Constraints</div>
        </div>
        <div className="metric-card">
          <span className="metric-title">Total Cost</span>
          <div className="metric-value-sm">{hasData ? `$${Number(data[0].total_cost).toLocaleString()}` : '$0.00'}</div>
          <div className="metric-subtext">Minimization Objective</div>
        </div>
      </div>

      {!hasData ? (
        <EmptyState
          title="No Optimization Plan Generated"
          description="S&OP multi-period optimization results will appear here when Model 2 (MILP Solver) is executed against Consensus Demand."
          contract={contract}
          notice="Model 2 consumes Consensus Demand, BOM, Capacities, Costs, MOQs, and Transportation limits to generate feasible execution plans."
        />
      ) : (
        <div className="card">
          <h4>Active Optimized S&OP Plan Header</h4>
          <pre>{JSON.stringify(data, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
