import React from 'react';
import { CheckCircle2, ChevronRight, Lock } from 'lucide-react';

const WORKFLOW_STAGES = [
  { key: 'DRAFT', label: 'Draft' },
  { key: 'DEMAND_REVIEW', label: 'Demand Review' },
  { key: 'SUPPLY_REVIEW', label: 'Supply Review' },
  { key: 'RECONCILIATION', label: 'Reconciliation' },
  { key: 'SCENARIO_ANALYSIS', label: 'Scenarios' },
  { key: 'TEAM_REVIEW', label: 'Team Review' },
  { key: 'UNDER_REVISION', label: 'Revision' },
  { key: 'CONSENSUS', label: 'Consensus' },
  { key: 'PLAN_LOCKED', label: 'Locked', icon: Lock }
];

export default function WorkflowBar({ currentStage = 'DRAFT' }) {
  const currentIndex = WORKFLOW_STAGES.findIndex(s => s.key === currentStage);

  return (
    <div className="workflow-bar">
      <div className="workflow-title">S&OP Workflow Pipeline</div>
      <div className="workflow-steps">
        {WORKFLOW_STAGES.map((stage, idx) => {
          const isPassed = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          let statusClass = 'pending';
          if (isPassed) statusClass = 'passed';
          if (isCurrent) statusClass = 'current';

          return (
            <React.Fragment key={stage.key}>
              <div className={`workflow-step ${statusClass}`}>
                {isPassed ? (
                  <CheckCircle2 size={13} className="step-icon" />
                ) : stage.icon ? (
                  <stage.icon size={13} className="step-icon" />
                ) : (
                  <span className="step-number">{idx + 1}</span>
                )}
                <span className="step-label">{stage.label}</span>
              </div>
              {idx < WORKFLOW_STAGES.length - 1 && (
                <ChevronRight size={14} className="workflow-divider" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
