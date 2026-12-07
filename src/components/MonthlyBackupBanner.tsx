import React from 'react';
import {ScheduleState} from '../types/schedule';
import {getBackupReminderStatus} from '../utils/storage';

interface MonthlyBackupBannerProps {
  state: ScheduleState;
  onQuickExport: () => void;
  onOpenBackupReason?: () => void;
}

export const MonthlyBackupBanner: React.FC<MonthlyBackupBannerProps> = ({
  state,
  onQuickExport,
  onOpenBackupReason,
}) => {
  const {needsBackup, isStorageHigh, storagePercent} =
    getBackupReminderStatus(state);
  if (!needsBackup) return null;

  return (
    <div className="c backup-reminder-card">
      <div className="row sp" style={{marginBottom: 0, alignItems: 'center'}}>
        <div style={{flex: '1 1 220px', minWidth: 0}}>
          <div>
            මසකට වරක් නව Backup version එක Download කරගන්න.
            {isStorageHigh && (
              <span className="mu"> (Storage {storagePercent}% පිරී ඇත)</span>
            )}
          </div>
          {onOpenBackupReason && (
            <div style={{marginTop: 3}}>
              <button
                type="button"
                className="lnk-reason"
                onClick={onOpenBackupReason}
              >
                හේතුව
              </button>
            </div>
          )}
        </div>
        <button type="button" className="btn s" onClick={onQuickExport}>
          Export (.json)
        </button>
      </div>
    </div>
  );
};
