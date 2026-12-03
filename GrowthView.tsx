import React, {useState} from 'react';
import {
  DashboardWidgetKey,
  HabitItem,
  PaperItem,
  ScheduleState,
} from '../types/schedule';
import {PapersHabitsView} from './PapersHabitsView';
import {SyllabusView} from './SyllabusView';

interface GrowthViewProps {
  state: ScheduleState;
  onUpdateState: (updater: (prev: ScheduleState) => ScheduleState) => void;
  onAddHabit: (t: string) => void;
  onToggleHabitDay: (id: string, day: string) => void;
  onUpdateHabit: (id: string, patch: Partial<HabitItem>) => void;
  onSoftDeleteHabit: (id: string) => void;
  onRestoreHabit: (id: string) => void;
  onKillHabit: (id: string) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

export const GrowthView: React.FC<GrowthViewProps> = ({
  state,
  onUpdateState,
  onAddHabit,
  onToggleHabitDay,
  onUpdateHabit,
  onSoftDeleteHabit,
  onRestoreHabit,
  onKillHabit,
  onToggleWidget,
}) => {
  const [tab, setTab] = useState<'goals' | 'hab'>('goals');

  return (
    <>
      <h1>Growth</h1>
      <div className="tabs" style={{margin: '10px 0 12px'}}>
        <button
          type="button"
          className={tab === 'goals' ? 'on' : ''}
          onClick={() => setTab('goals')}
        >
          🎯 Goals
        </button>
        <button
          type="button"
          className={tab === 'hab' ? 'on' : ''}
          onClick={() => setTab('hab')}
        >
          🔁 Habits
        </button>
      </div>

      {tab === 'goals' ? (
        <SyllabusView
          state={state}
          embedded
          onUpdateState={onUpdateState}
          onToggleWidget={onToggleWidget}
        />
      ) : (
        <PapersHabitsView
          state={state}
          embedded
          onAddPaper={(_p: Omit<PaperItem, 'id'>) => {}}
          onUpdatePaper={() => {}}
          onSoftDeletePaper={() => {}}
          onRestorePaper={() => {}}
          onKillPaper={() => {}}
          onAddHabit={onAddHabit}
          onToggleHabitDay={onToggleHabitDay}
          onUpdateHabit={onUpdateHabit}
          onSoftDeleteHabit={onSoftDeleteHabit}
          onRestoreHabit={onRestoreHabit}
          onKillHabit={onKillHabit}
          onToggleWidget={onToggleWidget}
        />
      )}
    </>
  );
};
