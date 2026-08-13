import React from 'react';
import { Calendar, Database, Layers } from 'lucide-react';

export default function Header({ activeTabLabel, backendStatus }) {
  return (
    <header className="top-header">
      <div className="header-title">
        <h2>{activeTabLabel}</h2>
      </div>

      <div className="header-actions">
        <div className="cycle-badge" title="Current 6-Week Launch Cycle">
          <Calendar size={13} />
          <span>2026-W34 (Cycle 6)</span>
        </div>

        <div className="version-badge" title="Active S&OP Plan Version">
          <Layers size={13} />
          <span>SOP-2026-08-V1</span>
        </div>

        <div className={`backend-badge ${backendStatus ? 'connected' : 'disconnected'}`}>
          <span className="dot"></span>
          <span>{backendStatus ? 'Supabase Backend Connected' : 'Checking Backend...'}</span>
        </div>
      </div>
    </header>
  );
}
