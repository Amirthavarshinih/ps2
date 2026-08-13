import React, { useState } from 'react';
import { Search, Filter, Database, AlertCircle } from 'lucide-react';

export default function DataTable({
  columns = [],
  data = [],
  title = '',
  searchPlaceholder = 'Search records...',
  emptyMessage = 'No data available',
  emptySubtext = 'Waiting for model execution or business input.'
}) {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredData = Array.isArray(data)
    ? data.filter(row =>
        Object.values(row || {}).some(val =>
          String(val).toLowerCase().includes(searchTerm.toLowerCase())
        )
      )
    : [];

  return (
    <div className="data-table-container">
      <div className="table-toolbar">
        {title && <h4 className="table-title">{title}</h4>}
        <div className="table-controls">
          <div className="search-box">
            <Search size={14} className="search-icon" />
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="table-search-input"
            />
          </div>
        </div>
      </div>

      {filteredData.length === 0 ? (
        <div className="empty-table-state">
          <div className="empty-table-icon">
            <AlertCircle size={32} />
          </div>
          <h5>{emptyMessage}</h5>
          <p>{emptySubtext}</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="enterprise-table">
            <thead>
              <tr>
                {columns.map((col, idx) => (
                  <th key={idx} style={{ textAlign: col.align || 'left' }}>
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredData.map((row, rowIdx) => (
                <tr key={rowIdx}>
                  {columns.map((col, colIdx) => (
                    <td key={colIdx} style={{ textAlign: col.align || 'left' }}>
                      {col.render ? col.render(row[col.accessor], row) : (row[col.accessor] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
