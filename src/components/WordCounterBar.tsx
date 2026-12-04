import React, {useMemo, useRef, useState} from 'react';

export const WordCounterBar: React.FC = () => {
  // Intentionally transient: never stored in localStorage
  const [text, setText] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const manualInputRef = useRef<HTMLTextAreaElement | null>(null);

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    return {words, chars};
  }, [text]);

  const handlePasteClick = async () => {
    setHint(null);
    if (navigator.clipboard && navigator.clipboard.readText) {
      try {
        const clip = await navigator.clipboard.readText();
        if (clip !== undefined) {
          setText(clip);
          setManualOpen(false);
          if (!clip) {
            setHint('Clipboard හිස්ය — පහළින් paste කරන්න.');
            setManualOpen(true);
            window.setTimeout(() => manualInputRef.current?.focus(), 40);
          }
          return;
        }
      } catch {
        // Browser or iframe blocked direct clipboard read — open inline paste box
      }
    }
    setManualOpen(true);
    setHint('Ctrl+V / Paste කරන්න:');
    window.setTimeout(() => manualInputRef.current?.focus(), 40);
  };

  const handleClear = () => {
    setText('');
    setHint(null);
    setManualOpen(false);
  };

  return (
    <div className="c wc-bar" aria-label="Word Counter">
      <div className="wc-main">
        <button
          type="button"
          className="wc-paste-btn"
          onClick={() => void handlePasteClick()}
        >
          Paste
        </button>

        <div className="wc-metrics">
          <div className="wc-metric">
            <span className="wc-val">{stats.words.toLocaleString()}</span>
            <span className="wc-lbl">Words</span>
          </div>
          <div className="wc-sep" aria-hidden="true" />
          <div className="wc-metric">
            <span className="wc-val">{stats.chars.toLocaleString()}</span>
            <span className="wc-lbl">Chars</span>
          </div>
        </div>

        {text && (
          <div className="wc-preview mu" title={text.slice(0, 120)}>
            {text.replace(/\s+/g, ' ').trim()}
          </div>
        )}

        <div className="wc-actions">
          <button
            type="button"
            className="ic"
            title={manualOpen ? 'Hide box' : 'Type or Paste manually'}
            onClick={() => {
              setManualOpen((v) => !v);
              window.setTimeout(() => manualInputRef.current?.focus(), 40);
            }}
          >
            ✎
          </button>
          {(text || manualOpen) && (
            <button
              type="button"
              className="ic"
              title="Clear"
              onClick={handleClear}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {manualOpen && (
        <div className="wc-manual">
          {hint && <div className="mu wc-hint">{hint}</div>}
          <textarea
            ref={manualInputRef}
            className="wc-ta"
            rows={2}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Text මෙතන paste කරන්න හෝ ලියන්න (save වෙන්නේ නැත)..."
          />
        </div>
      )}
    </div>
  );
};
