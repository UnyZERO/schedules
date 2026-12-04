import React from 'react';
import {AppMode, MODE_REGISTRY} from '../types/schedule';

interface ModeSwitchModalProps {
  open: boolean;
  currentMode: AppMode;
  onSelect: (mode: AppMode) => void;
  onClose: () => void;
}

export const ModeSwitchModal: React.FC<ModeSwitchModalProps> = ({
  open,
  currentMode,
  onSelect,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="mdl" id="swm" onClick={onClose}>
      <div className="c" onClick={(e) => e.stopPropagation()}>
        <div className="row sp">
          <b>Version තෝරන්න</b>
          <button type="button" className="ic" onClick={onClose}>
            ✕
          </button>
        </div>
        {MODE_REGISTRY.map((mode) => (
          <button
            key={mode.id}
            type="button"
            className="btn s"
            style={{
              display: 'block',
              width: '100%',
              marginBottom: 8,
              borderColor:
                currentMode === mode.id ? 'var(--rd)' : undefined,
            }}
            onClick={() => onSelect(mode.id)}
          >
            {mode.label}
          </button>
        ))}
      </div>
    </div>
  );
};
