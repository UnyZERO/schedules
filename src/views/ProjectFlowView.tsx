import React, {useState} from 'react';
import {DashboardWidgetKey, ScheduleState} from '../types/schedule';
import {RoadmapView} from './RoadmapBackupViews';
import {SyllabusView} from './SyllabusView';

interface ProjectFlowViewProps {
  state: ScheduleState;
  isMobile: boolean;
  onUpdateState: (updater: (prev: ScheduleState) => ScheduleState) => void;
  onUpdateRoadmap: (month: string, text: string) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

export const ProjectFlowView: React.FC<ProjectFlowViewProps> = ({
  state,
  isMobile,
  onUpdateState,
  onUpdateRoadmap,
  onToggleWidget,
}) => {
  const [tab, setTab] = useState<'tasks' | 'road'>('tasks');

  return (
    <>
      <h1>Project Flow</h1>
      <div className="tabs" style={{margin: '10px 0 12px'}}>
        <button
          type="button"
          className={tab === 'tasks' ? 'on' : ''}
          onClick={() => setTab('tasks')}
        >
          ✅ Tasks
        </button>
        <button
          type="button"
          className={tab === 'road' ? 'on' : ''}
          onClick={() => setTab('road')}
        >
          🗺 Roadmap
        </button>
      </div>

      {tab === 'tasks' ? (
        <SyllabusView
          state={state}
          embedded
          onUpdateState={onUpdateState}
          onToggleWidget={onToggleWidget}
        />
      ) : (
        <RoadmapView
          state={state}
          isMobile={isMobile}
          embedded
          onUpdateRoadmap={onUpdateRoadmap}
          onToggleWidget={onToggleWidget}
        />
      )}
    </>
  );
};
