import React, { useEffect, useState } from 'react';
import { fetchModuleData } from '../services/api';
import EmptyState from '../components/EmptyState';

export default function ModuleView({ tabId, title, description }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    fetchModuleData(tabId).then((res) => {
      if (isMounted) {
        setData(res);
        setLoading(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [tabId]);

  if (loading) {
    return (
      <div>
        <div className="module-header">
          <div>
            <h3>{title}</h3>
            <p>{description}</p>
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
          Loading module integration status...
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="module-header">
        <div>
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>

      <EmptyState
        title={`${title} Module Initialized`}
        description={data?.message || 'Ready for model integration.'}
        contract={data?.contract || null}
        message={data?.module ? `Scope: ${data.module}` : 'Awaiting Data Pipeline'}
      />
    </div>
  );
}
