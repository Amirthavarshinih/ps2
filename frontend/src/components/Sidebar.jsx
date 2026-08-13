import React from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  FileCheck,
  CheckCircle,
  Factory,
  Cpu,
  Package,
  ShoppingCart,
  Boxes,
  Truck,
  Tag,
  Sliders,
  Users,
  Award,
  History,
  LogOut
} from 'lucide-react';

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }
    ]
  },
  {
    title: 'DEMAND',
    items: [
      { id: 'forecasts', label: 'Demand Forecast', icon: TrendingUp },
      { id: 'demand-review', label: 'Demand Review', icon: FileCheck },
      { id: 'consensus-demand', label: 'Consensus Demand', icon: CheckCircle }
    ]
  },
  {
    title: 'SUPPLY',
    items: [
      { id: 'supply', label: 'Supply Review', icon: Factory },
      { id: 'optimization', label: 'S&OP Optimization', icon: Cpu },
      { id: 'production', label: 'Production Plan', icon: Package },
      { id: 'procurement', label: 'Procurement Plan', icon: ShoppingCart },
      { id: 'inventory', label: 'Inventory Plan', icon: Boxes },
      { id: 'transportation', label: 'Transportation Plan', icon: Truck }
    ]
  },
  {
    title: 'ANALYTICS',
    items: [
      { id: 'markdown', label: 'Markdown', icon: Tag },
      { id: 'scenarios', label: 'What-if Scenarios', icon: Sliders }
    ]
  },
  {
    title: 'S&OP',
    items: [
      { id: 'sop', label: 'S&OP Workspace', icon: Users },
      { id: 'approvals', label: 'Approvals', icon: Award },
      { id: 'plans', label: 'Plan Versions', icon: History }
    ]
  }
];

export default function Sidebar({ activeTab, setActiveTab, user, onLogout }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">TW</div>
        <div className="brand-text">
          <h1>TrendWear P2</h1>
          <span>S&OP Decision System</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="nav-group">
            <div className="nav-section-title">{group.title}</div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => setActiveTab(item.id)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-user">
        <div className="user-info">
          <div className="avatar">A</div>
          <div>
            <div className="user-name">{user?.username || 'admin'}</div>
            <div className="user-role">{user?.role || 'S&OP Planner'}</div>
          </div>
        </div>
        <button className="btn-logout" onClick={onLogout} title="Sign Out">
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}
