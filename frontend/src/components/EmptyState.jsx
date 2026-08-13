import React from 'react';
import { Database, AlertCircle, Info } from 'lucide-react';

export default function EmptyState({
  title = 'No data available',
  description = 'Model data will appear here when integration execution completes.',
  contract = null,
  notice = null
}) {
  return (
    <div className="empty-state-card">
      <div className="empty-icon">
        <Database size={32} />
      </div>
      <h4>{title}</h4>
      <p>{description}</p>

      {notice && (
        <div className="empty-notice-box">
          <Info size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{notice}</span>
        </div>
      )}

      {contract && (
        <div className="contract-fields">
          <div className="contract-header">
            <span>Model Integration Contract Schema</span>
          </div>
          <pre>{JSON.stringify(contract, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
