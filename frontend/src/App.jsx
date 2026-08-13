import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import DemandForecast from './pages/DemandForecast';
import DemandReview from './pages/DemandReview';
import ConsensusDemand from './pages/ConsensusDemand';
import SupplyReview from './pages/SupplyReview';
import SopOptimization from './pages/SopOptimization';
import ProductionPlan from './pages/ProductionPlan';
import ProcurementPlan from './pages/ProcurementPlan';
import InventoryPlan from './pages/InventoryPlan';
import TransportationPlan from './pages/TransportationPlan';
import Markdown from './pages/Markdown';
import WhatIfScenarios from './pages/WhatIfScenarios';
import SopWorkspace from './pages/SopWorkspace';
import Approvals from './pages/Approvals';
import PlanVersions from './pages/PlanVersions';
import { fetchHealth } from './services/api';
import './App.css';

const TAB_TITLES = {
  dashboard: 'Executive S&OP Dashboard',
  forecasts: 'Demand Forecast (Model 1)',
  'demand-review': 'Demand Review',
  'consensus-demand': 'Consensus Demand Baseline',
  supply: 'Supply & Capacity Review',
  optimization: 'S&OP Optimization (Model 2)',
  production: 'Production Plan Allocation',
  procurement: 'Fabric & Material Procurement Plan',
  inventory: 'Distribution Center Inventory Plan',
  transportation: 'Logistics & Transportation Plan',
  markdown: 'Markdown & Lifecycle Pricing Engine',
  scenarios: 'What-if Scenario Sensitivity Engine',
  sop: 'S&OP Collaboration Workspace',
  approvals: 'Functional Approval Sign-off Workflow',
  plans: 'Plan Version Registry & Traceability'
};

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('trendwear_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [activeTab, setActiveTab] = useState('dashboard');
  const [backendStatus, setBackendStatus] = useState(false);

  useEffect(() => {
    fetchHealth().then((res) => {
      if (res?.status === 'success' || res?.success) {
        setBackendStatus(true);
      } else {
        setBackendStatus(false);
      }
    });
  }, [activeTab]);

  const handleLogout = () => {
    localStorage.removeItem('trendwear_user');
    setUser(null);
  };

  if (!user) {
    return <Login onLoginSuccess={(u) => setUser(u)} />;
  }

  const renderActiveTabContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard />;
      case 'forecasts': return <DemandForecast />;
      case 'demand-review': return <DemandReview />;
      case 'consensus-demand': return <ConsensusDemand />;
      case 'supply': return <SupplyReview />;
      case 'optimization': return <SopOptimization />;
      case 'production': return <ProductionPlan />;
      case 'procurement': return <ProcurementPlan />;
      case 'inventory': return <InventoryPlan />;
      case 'transportation': return <TransportationPlan />;
      case 'markdown': return <Markdown />;
      case 'scenarios': return <WhatIfScenarios />;
      case 'sop': return <SopWorkspace />;
      case 'approvals': return <Approvals />;
      case 'plans': return <PlanVersions />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="app-container">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={handleLogout}
      />

      <main className="main-content">
        <Header
          activeTabLabel={TAB_TITLES[activeTab] || 'S&OP Module'}
          backendStatus={backendStatus}
        />

        <div className="content-body">
          {renderActiveTabContent()}
        </div>
      </main>
    </div>
  );
}
