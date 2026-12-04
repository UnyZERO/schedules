import React, {useState} from 'react';
import {
  DashboardWidgetKey,
  MistakeItem,
  ScheduleState,
  TrickItem,
} from '../types/schedule';
import {MistakesMoneyView} from './MistakesMoneyView';
import {TricksView} from './TricksView';

interface StudyVaultViewProps {
  state: ScheduleState;
  isMobile: boolean;
  onAddTrick: (t: Omit<TrickItem, 'id'>) => void;
  onUpdateTrick: (id: string, patch: Partial<TrickItem>) => void;
  onSoftDeleteTrick: (id: string) => void;
  onRestoreTrick: (id: string) => void;
  onKillTrick: (id: string) => void;
  onAddMistake: (m: Omit<MistakeItem, 'id'>) => void;
  onUpdateMistake: (id: string, patch: Partial<MistakeItem>) => void;
  onSoftDeleteMistake: (id: string) => void;
  onRestoreMistake: (id: string) => void;
  onKillMistake: (id: string) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

export const StudyVaultView: React.FC<StudyVaultViewProps> = ({
  state,
  isMobile,
  onAddTrick,
  onUpdateTrick,
  onSoftDeleteTrick,
  onRestoreTrick,
  onKillTrick,
  onAddMistake,
  onUpdateMistake,
  onSoftDeleteMistake,
  onRestoreMistake,
  onKillMistake,
  onToggleWidget,
}) => {
  const [tab, setTab] = useState<'tri' | 'mis'>('tri');

  return (
    <>
      <h1>Study Vault</h1>
      <div className="tabs" style={{margin: '10px 0 12px'}}>
        <button
          type="button"
          className={tab === 'tri' ? 'on' : ''}
          onClick={() => setTab('tri')}
        >
          💡 Tricks &amp; Formulas
        </button>
        <button
          type="button"
          className={tab === 'mis' ? 'on' : ''}
          onClick={() => setTab('mis')}
        >
          ❌ Mistakes
        </button>
      </div>

      {tab === 'tri' ? (
        <TricksView
          state={state}
          isMobile={isMobile}
          embedded
          onAddTrick={onAddTrick}
          onUpdateTrick={onUpdateTrick}
          onSoftDeleteTrick={onSoftDeleteTrick}
          onRestoreTrick={onRestoreTrick}
          onKillTrick={onKillTrick}
          onToggleWidget={onToggleWidget}
        />
      ) : (
        <MistakesMoneyView
          state={state}
          isMobile={isMobile}
          embedded
          onAddMistake={onAddMistake}
          onUpdateMistake={onUpdateMistake}
          onSoftDeleteMistake={onSoftDeleteMistake}
          onRestoreMistake={onRestoreMistake}
          onKillMistake={onKillMistake}
          onAddFinance={() => {}}
          onUpdateFinance={() => {}}
          onSoftDeleteFinance={() => {}}
          onRestoreFinance={() => {}}
          onKillFinance={() => {}}
          onToggleWidget={onToggleWidget}
        />
      )}
    </>
  );
};
