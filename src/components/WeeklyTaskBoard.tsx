import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {CalBlock, CalendarState, ThemeMode, WeeklyTaskCard} from '../types/schedule';
import {addDays, pad2, todaySL, uid} from '../utils/storage';

export const TASK_BOARD_PALETTE = [
  '#ff5c77',
  '#ffa938',
  '#f2cf3a',
  '#32d88d',
  '#3ebcff',
  '#8c75ff',
  '#ff78ce',
];

const WF = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const WS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const hexToRgb = (h: string) =>
  [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) || 0).join(',');

export const getBrightCardStyle = (
  colorIdx: number,
  theme: ThemeMode,
): React.CSSProperties => {
  if (colorIdx < 0) return {};
  const hex = TASK_BOARD_PALETTE[colorIdx] || TASK_BOARD_PALETTE[0];
  const rgb = hexToRgb(hex);
  if (theme === 'light') {
    return {
      background: `linear-gradient(145deg, rgba(${rgb}, 0.48) 0%, rgba(${rgb}, 0.34) 100%)`,
      borderColor: `rgba(${rgb}, 0.92)`,
      color: '#0f172a',
      boxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 4px 14px rgba(${rgb}, 0.22)`,
    };
  }
  return {
    background: `linear-gradient(145deg, rgba(${rgb}, 0.56) 0%, rgba(${rgb}, 0.40) 100%)`,
    borderColor: `rgba(${rgb}, 0.92)`,
    color: '#ffffff',
    textShadow: '0 1px 2px rgba(0, 0, 0, 0.35)',
    boxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 5px 16px rgba(${rgb}, 0.26)`,
  };
};

interface DisplayCard extends WeeklyTaskCard {
  syntheticFromBlock?: boolean;
}

interface WeeklyTaskBoardProps {
  cal: CalendarState;
  theme: ThemeMode;
  isMobile: boolean;
  weekStart: string;
  onUpdateCal: (
    updater: (prev: CalendarState) => CalendarState,
    recordUndo?: boolean,
  ) => void;
  onOpenDay: (dayKey: string) => void;
}

interface EditorState {
  mode: 'create' | 'edit';
  dayKey: string;
  cardId?: string;
  blockId?: string;
  title: string;
  note: string;
  c: number;
  hasTime: boolean;
  hour: number;
  span: number;
}

export const WeeklyTaskBoard: React.FC<WeeklyTaskBoardProps> = ({
  cal,
  theme,
  isMobile,
  weekStart,
  onUpdateCal,
  onOpenDay,
}) => {
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [selectedMobileDay, setSelectedMobileDay] = useState<string>(() => {
    const today = todaySL();
    for (let i = 0; i < 7; i++) {
      if (addDays(weekStart, i) === today) return today;
    }
    return weekStart;
  });

  useEffect(() => {
    const today = todaySL();
    let found = false;
    for (let i = 0; i < 7; i++) {
      if (addDays(weekStart, i) === today) found = true;
    }
    setSelectedMobileDay(found ? today : weekStart);
  }, [weekStart]);

  // Press-and-hold vertical drag reorder state
  const [dragState, setDragState] = useState<{
    dayKey: string;
    cardId: string;
    overCardId: string | null;
  } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const startPosRef = useRef<{x: number; y: number} | null>(null);
  const dragActiveRef = useRef(false);
  const justDraggedRef = useRef(false);

  const weekDays = useMemo(
    () => Array.from({length: 7}, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );

  const getDayCards = (dayKey: string): DisplayCard[] => {
    const stored = (cal.boardDays?.[dayKey] || [])
      .slice()
      .sort((a, b) => a.order - b.order);
    const linkedBlockIds = new Set(
      stored.map((c) => c.blockId).filter((id): id is string => Boolean(id)),
    );
    const unlinkedBlocks: DisplayCard[] = (cal.days[dayKey] || [])
      .filter((b) => !linkedBlockIds.has(b.id) && (b.a.trim() || b.b.trim()))
      .sort((a, b) => a.s - b.s)
      .map((b, idx) => ({
        id: `blk-${b.id}`,
        title: b.a || b.b,
        note: b.a && b.b ? b.b : '',
        c: b.c,
        order: stored.length + idx,
        hour: b.s,
        span: b.e > b.s ? 2 : 1,
        blockId: b.id,
        syntheticFromBlock: true,
      }));
    return [...stored, ...unlinkedBlocks];
  };

  // Handle press-and-hold vertical drag across PC & Mobile
  useEffect(() => {
    const cancelHold = () => {
      if (holdTimerRef.current) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragActiveRef.current && startPosRef.current) {
        const dx = Math.abs(e.clientX - startPosRef.current.x);
        const dy = Math.abs(e.clientY - startPosRef.current.y);
        if (dx > 8 || dy > 8) {
          cancelHold();
          startPosRef.current = null;
        }
        return;
      }
      if (!dragActiveRef.current) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cardEl = el?.closest('[data-wtcard-id]') as HTMLElement | null;
      if (cardEl) {
        const overId = cardEl.dataset.wtcardId || null;
        const overDay = cardEl.dataset.wtcardDay || null;
        setDragState((prev) => {
          if (!prev || prev.dayKey !== overDay) return prev;
          if (prev.overCardId === overId) return prev;
          return {...prev, overCardId: overId};
        });
      }
    };

    const onPointerUp = () => {
      cancelHold();
      startPosRef.current = null;
      if (!dragActiveRef.current) return;
      dragActiveRef.current = false;
      justDraggedRef.current = true;
      window.setTimeout(() => {
        justDraggedRef.current = false;
      }, 220);

      setDragState((current) => {
        if (!current || !current.overCardId || current.overCardId === current.cardId) {
          return null;
        }
        const {dayKey, cardId, overCardId} = current;
        onUpdateCal((prev) => {
          const existingStored = (prev.boardDays?.[dayKey] || [])
            .slice()
            .sort((a, b) => a.order - b.order);
          const linkedBlockIds = new Set(
            existingStored.map((c) => c.blockId).filter(Boolean),
          );
          const hydrated: WeeklyTaskCard[] = [
            ...existingStored,
            ...(prev.days[dayKey] || [])
              .filter(
                (b) => !linkedBlockIds.has(b.id) && (b.a.trim() || b.b.trim()),
              )
              .sort((a, b) => a.s - b.s)
              .map((b, idx) => ({
                id: `blk-${b.id}`,
                title: b.a || b.b,
                note: b.a && b.b ? b.b : '',
                c: b.c,
                order: existingStored.length + idx,
                hour: b.s,
                span: b.e > b.s ? 2 : 1,
                blockId: b.id,
              })),
          ];

          const fromIdx = hydrated.findIndex((c) => c.id === cardId);
          const toIdx = hydrated.findIndex((c) => c.id === overCardId);
          if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return prev;
          const [moved] = hydrated.splice(fromIdx, 1);
          hydrated.splice(toIdx, 0, moved);
          const normalized = hydrated.map((c, idx) => ({...c, order: idx}));
          return {
            ...prev,
            boardDays: {
              ...(prev.boardDays || {}),
              [dayKey]: normalized,
            },
          };
        }, true);
        return null;
      });
    };

    window.addEventListener('pointermove', onPointerMove, {passive: true});
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      cancelHold();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [onUpdateCal]);

  const startCardHold = (
    e: React.PointerEvent,
    dayKey: string,
    cardId: string,
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    startPosRef.current = {x: e.clientX, y: e.clientY};
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      dragActiveRef.current = true;
      try {
        navigator.vibrate?.(14);
      } catch {
        // ignore vibration unsupported
      }
      setDragState({dayKey, cardId, overCardId: cardId});
    }, 220);
  };

  const openCreateModal = (dayKey: string) => {
    setEditor({
      mode: 'create',
      dayKey,
      title: '',
      note: '',
      c: -1,
      hasTime: false,
      hour: 9,
      span: 1,
    });
  };

  const openEditModal = (dayKey: string, card: DisplayCard) => {
    if (justDraggedRef.current) return;
    setEditor({
      mode: 'edit',
      dayKey,
      cardId: card.id,
      blockId: card.blockId,
      title: card.title,
      note: card.note || '',
      c: card.c ?? -1,
      hasTime: card.hour !== undefined,
      hour: card.hour !== undefined ? card.hour : 9,
      span: card.span || 1,
    });
  };

  const handleSaveCard = () => {
    if (!editor) return;
    const cleanTitle = editor.title.trim();
    if (!cleanTitle) return;
    const cleanNote = editor.note.trim();

    onUpdateCal((prev) => {
      const dayKey = editor.dayKey;
      const prevBoard = [...(prev.boardDays?.[dayKey] || [])];
      const prevBlocks = [...(prev.days[dayKey] || [])];
      let nextBlockId = editor.blockId;

      if (editor.hasTime) {
        const s = Math.max(0, Math.min(23, editor.hour));
        const e = Math.min(23, s + (editor.span === 2 ? 1 : 0));
        if (nextBlockId) {
          const idx = prevBlocks.findIndex((b) => b.id === nextBlockId);
          if (idx >= 0) {
            prevBlocks[idx] = {
              ...prevBlocks[idx],
              s,
              e,
              a: cleanTitle,
              b: cleanNote,
              c: editor.c,
            };
          } else {
            const nb: CalBlock = {
              id: nextBlockId,
              s,
              e,
              a: cleanTitle,
              b: cleanNote,
              c: editor.c,
            };
            prevBlocks.push(nb);
          }
        } else {
          nextBlockId = uid();
          prevBlocks.push({
            id: nextBlockId,
            s,
            e,
            a: cleanTitle,
            b: cleanNote,
            c: editor.c,
          });
        }
      } else if (nextBlockId) {
        // Untimed now — remove linked hourly block
        const idx = prevBlocks.findIndex((b) => b.id === nextBlockId);
        if (idx >= 0) prevBlocks.splice(idx, 1);
        nextBlockId = undefined;
      }

      const cardPayload: WeeklyTaskCard = {
        id: editor.cardId || uid(),
        title: cleanTitle,
        note: cleanNote || undefined,
        c: editor.c,
        order: prevBoard.length,
        ...(editor.hasTime ? {hour: editor.hour, span: editor.span} : {}),
        ...(nextBlockId ? {blockId: nextBlockId} : {}),
      };

      const existingIdx = prevBoard.findIndex((c) => c.id === cardPayload.id);
      if (existingIdx >= 0) {
        prevBoard[existingIdx] = {
          ...cardPayload,
          order: prevBoard[existingIdx].order,
        };
      } else {
        prevBoard.push(cardPayload);
      }

      return {
        ...prev,
        days: {...prev.days, [dayKey]: prevBlocks},
        boardDays: {...(prev.boardDays || {}), [dayKey]: prevBoard},
      };
    }, true);

    setEditor(null);
  };

  const handleDeleteCard = () => {
    if (!editor || editor.mode !== 'edit') return;
    onUpdateCal((prev) => {
      const dayKey = editor.dayKey;
      const nextBoard = (prev.boardDays?.[dayKey] || []).filter(
        (c) => c.id !== editor.cardId,
      );
      const nextBlocks = editor.blockId
        ? (prev.days[dayKey] || []).filter((b) => b.id !== editor.blockId)
        : prev.days[dayKey] || [];
      return {
        ...prev,
        days: {...prev.days, [dayKey]: nextBlocks},
        boardDays: {...(prev.boardDays || {}), [dayKey]: nextBoard},
      };
    }, true);
    setEditor(null);
  };

  const today = todaySL();
  const daysToRender = isMobile ? [selectedMobileDay] : weekDays;

  return (
    <div className="wtb-wrap">
      {isMobile && (
        <div className="wtb-day-strip" role="tablist" aria-label="Week days">
          {weekDays.map((dk) => {
            const w = new Date(dk + 'T00:00:00').getDay();
            const count = getDayCards(dk).length;
            const active = dk === selectedMobileDay;
            return (
              <button
                key={dk}
                type="button"
                className={`wtb-day-pill${active ? ' on' : ''}${
                  dk === today ? ' td' : ''
                }`}
                onClick={() => setSelectedMobileDay(dk)}
              >
                <span>{WS[w]}</span>
                <b>{dk.slice(8)}</b>
                {count > 0 && <i className="wtb-dot">{count}</i>}
              </button>
            );
          })}
        </div>
      )}

      <div className={`wtb-grid${isMobile ? ' mob' : ''}`}>
        {daysToRender.map((dk) => {
          const dt = new Date(dk + 'T00:00:00');
          const w = dt.getDay();
          const cards = getDayCards(dk);
          const isToday = dk === today;

          return (
            <div key={dk} className={`wtb-col${isToday ? ' td' : ''}`}>
              <div className="wtb-col-head">
                <button
                  type="button"
                  className="wtb-col-title"
                  onClick={() => onOpenDay(dk)}
                  title="මෙම දිනයේ සම්පූර්ණ දින සැලසුම අරින්න"
                >
                  <b>{WF[w]}</b>
                  <span>{dk.slice(5)}</span>
                </button>
                <button
                  type="button"
                  className="wtb-add-btn"
                  onClick={() => openCreateModal(dk)}
                  title="වැඩක් එක් කරන්න"
                >
                  ＋
                </button>
              </div>

              <div className="wtb-card-list">
                {cards.length === 0 ? (
                  <button
                    type="button"
                    className="wtb-empty-btn"
                    onClick={() => openCreateModal(dk)}
                  >
                    ＋ වැඩක් දමන්න
                  </button>
                ) : (
                  cards.map((card) => {
                    const isDragging =
                      dragState?.dayKey === dk && dragState?.cardId === card.id;
                    const isDropTarget =
                      dragState?.dayKey === dk &&
                      dragState?.overCardId === card.id &&
                      dragState?.cardId !== card.id;
                    const colorStyle = getBrightCardStyle(card.c, theme);
                    const hasTime = card.hour !== undefined;

                    return (
                      <div
                        key={card.id}
                        role="button"
                        tabIndex={0}
                        data-wtcard-id={card.id}
                        data-wtcard-day={dk}
                        style={colorStyle}
                        className={`wtb-card${card.c >= 0 ? ' has-col' : ''}${
                          isDragging ? ' dragging' : ''
                        }${isDropTarget ? ' drop-over' : ''}`}
                        onPointerDown={(e) => startCardHold(e, dk, card.id)}
                        onClick={() => {
                          if (isMobile) openEditModal(dk, card);
                        }}
                        onDoubleClick={() => {
                          if (!isMobile) openEditModal(dk, card);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openEditModal(dk, card);
                          }
                        }}
                      >
                        <div className="wtb-card-top">
                          <span className="wtb-card-title">{card.title}</span>
                          {!isMobile && (
                            <button
                              type="button"
                              className="wtb-card-edit-ic"
                              aria-label="Edit card"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditModal(dk, card);
                              }}
                            >
                              ✎
                            </button>
                          )}
                        </div>
                        {card.note && (
                          <div className="wtb-card-note">{card.note}</div>
                        )}
                        <div className="wtb-card-foot">
                          {hasTime ? (
                            <span className="wtb-time-badge">
                              ⏱ {pad2(card.hour!)}:00
                              {card.span === 2
                                ? `–${pad2(Math.min(24, card.hour! + 2))}:00`
                                : ''}
                            </span>
                          ) : (
                            <span className="wtb-untimed-lbl">Untimed</span>
                          )}
                          <span className="wtb-grip" aria-hidden="true">
                            ⋮⋮
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {editor &&
        createPortal(
          <div className="mdl" onClick={() => setEditor(null)}>
            <div className="c wtb-modal" onClick={(e) => e.stopPropagation()}>
              <div className="row sp">
                <b>
                  {editor.mode === 'create'
                    ? 'නව වැඩක් එක් කරන්න'
                    : 'වැඩේ සංස්කරණය කරන්න'}
                </b>
                <button
                  type="button"
                  className="ic"
                  onClick={() => setEditor(null)}
                >
                  ✕
                </button>
              </div>
              <div className="mu" style={{marginBottom: 10}}>
                {editor.dayKey} ({WF[new Date(editor.dayKey + 'T00:00:00').getDay()]})
              </div>

              <label className="prof-field" style={{marginBottom: 10}}>
                <span className="mu">වැඩේ නම</span>
                <input
                  autoFocus
                  value={editor.title}
                  onChange={(e) =>
                    setEditor({...editor, title: e.target.value})
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveCard();
                  }}
                  placeholder="උදා: Physics Past Paper 2023"
                />
              </label>

              <label className="prof-field" style={{marginBottom: 10}}>
                <span className="mu">අමතර සටහන (අවශ්‍ය නම්)</span>
                <input
                  value={editor.note}
                  onChange={(e) =>
                    setEditor({...editor, note: e.target.value})
                  }
                  placeholder="උදා: Part II ගැටලු 1–4"
                />
              </label>

              <div style={{marginBottom: 12}}>
                <div className="mu" style={{marginBottom: 6}}>
                  කාඩ් වර්ණය (Bright Full Fill)
                </div>
                <div className="row" style={{marginBottom: 0}}>
                  {TASK_BOARD_PALETTE.map((hex, ci) => (
                    <button
                      key={hex}
                      type="button"
                      className={`pal-dot${editor.c === ci ? ' on' : ''}`}
                      style={{background: hex, width: 24, height: 24}}
                      onClick={() => setEditor({...editor, c: ci})}
                      aria-label={`Color ${ci + 1}`}
                    />
                  ))}
                  <button
                    type="button"
                    className="pal-dot clr"
                    style={{width: 24, height: 24}}
                    onClick={() => setEditor({...editor, c: -1})}
                    title="වර්ණය ඉවත් කරන්න"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="wtb-time-box">
                <label className="row" style={{marginBottom: editor.hasTime ? 8 : 0, cursor: 'pointer'}}>
                  <input
                    type="checkbox"
                    checked={editor.hasTime}
                    onChange={(e) =>
                      setEditor({...editor, hasTime: e.target.checked})
                    }
                  />
                  <b>මේ වැඩේට වෙලාවක් සෙට් කරන්න (Hourly Grid Sync)</b>
                </label>

                {editor.hasTime && (
                  <>
                    <div className="row" style={{marginBottom: 6}}>
                      <label className="mu flex items-center gap-2">
                        ආරම්භක වේලාව:
                        <select
                          value={editor.hour}
                          onChange={(e) =>
                            setEditor({...editor, hour: Number(e.target.value)})
                          }
                        >
                          {Array.from({length: 24}, (_, h) => (
                            <option key={h} value={h}>
                              {pad2(h)}:00
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="mu flex items-center gap-2">
                        කාලය:
                        <select
                          value={editor.span}
                          onChange={(e) =>
                            setEditor({...editor, span: Number(e.target.value)})
                          }
                        >
                          <option value={1}>පැය 1 (1h)</option>
                          <option value={2}>පැය 2 (2h)</option>
                        </select>
                      </label>
                    </div>
                    <div className="mu" style={{fontSize: 12}}>
                      උදා: {pad2(editor.hour)}:00 තේරුවොත් 1h හි {pad2(editor.hour)}.00
                      කොටුවේත්, 2h හි {pad2(Math.floor(editor.hour / 2) * 2)}.00–
                      {pad2(Math.floor(editor.hour / 2) * 2 + 2)}.00 කොටුවේත්
                      ස්වයංක්‍රීයව පෙන්වයි.
                    </div>
                  </>
                )}
              </div>

              <div className="row sp" style={{marginTop: 14, marginBottom: 0}}>
                {editor.mode === 'edit' ? (
                  <button
                    type="button"
                    className="btn s"
                    style={{color: '#ff8a96', borderColor: 'var(--rd)'}}
                    onClick={handleDeleteCard}
                  >
                    🗑 Delete
                  </button>
                ) : (
                  <span />
                )}
                <div className="row" style={{marginBottom: 0}}>
                  <button
                    type="button"
                    className="btn s"
                    onClick={() => setEditor(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={handleSaveCard}
                  >
                    ✔ Save
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
