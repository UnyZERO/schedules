import React from 'react';

interface TextareaKeyOptions {
  isMobile: boolean;
  value: string;
  onChange: (nextValue: string) => void;
  onSave?: () => void;
}

/**
 * PC:
 *  - Enter saves/commits without adding a stray newline.
 *  - Ctrl+Enter (or Shift+Enter) inserts a newline inside the same textarea box at the cursor.
 * Mobile:
 *  - Enter behaves naturally (inserts newline inside textarea) so the user isn't trapped;
 *    mobile uses the floating #sv Save button cleanly.
 */
export function handleTextareaKeyDown(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  {isMobile, value, onChange, onSave}: TextareaKeyOptions,
) {
  if (e.key !== 'Enter') return;

  if (isMobile) {
    // Allow natural newline on mobile touch keyboards
    return;
  }

  if (e.ctrlKey || e.metaKey || e.shiftKey) {
    e.preventDefault();
    const el = e.currentTarget;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + '\n' + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      try {
        el.selectionStart = el.selectionEnd = start + 1;
      } catch {
        // ignore if element unmounted
      }
    });
    return;
  }

  // Plain Enter on PC saves/commits
  e.preventDefault();
  if (onSave) {
    onSave();
  } else {
    e.currentTarget.blur();
  }
}
