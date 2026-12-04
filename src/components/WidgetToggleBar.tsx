import React from 'react';
import {DashboardWidgetKey, ScheduleState} from '../types/schedule';
import {isWidgetShown} from '../utils/storage';

interface WidgetToggleBarProps {
  widgetKey: DashboardWidgetKey;
  state: ScheduleState;
  onToggle: (key: DashboardWidgetKey) => void;
}

export const WidgetToggleBar: React.FC<WidgetToggleBarProps> = ({
  widgetKey,
  state,
  onToggle,
}) => {
  const active = isWidgetShown(state, widgetKey);
  return (
    <div className="row">
      <button
        type="button"
        className="st"
        onClick={() => onToggle(widgetKey)}
      >
        {active
          ? '📌 Dashboard එකේ තියෙනවා · ඉවත් කරන්න'
          : '📍 Dashboard එකට ගන්න'}
      </button>
    </div>
  );
};
