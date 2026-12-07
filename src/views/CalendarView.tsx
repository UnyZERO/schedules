import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {CalBlock, CalendarState, ScheduleState} from '../types/schedule';
import {handleTextareaKeyDown} from '../utils/keyboard';
import {
  addDays,
  compressImageFile,
  DEFAULT_CAL,
  getDayEndRemainingSL,
  pad2,
  todaySL,
  uid,
} from '../utils/storage';
import {WeeklyTaskBoard} from '../components/WeeklyTaskBoard';

interface CalendarViewProps {
  state: ScheduleState;
  isMobile: boolean;
  onUpdateCal: (
    updater: (prev: CalendarState) => CalendarState,
    recordUndo?: boolean,
  ) => void;
  onUndoCal: () => void;
  canUndo: boolean;
}

const PAL = [
  '#ff6b7d',
  '#ffb347',
  '#ffe066',
  '#5be3a0',
  '#5bc8ff',
  '#8f7bff',
  '#ff8fd8',
];
const WD = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const SM = [
  'ජනවාරි',
  'පෙබරවාරි',
  'මාර්තු',
  'අප්‍රේල්',
  'මැයි',
  'ජූනි',
  'ජූලි',
  'අගෝස්තු',
  'සැප්තැම්බර්',
  'ඔක්තෝබර්',
  'නොවැම්බර්',
  'දෙසැම්බර්',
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
const WS = ['Sun', 'Mon', 'Tues', 'Wed', 'Thurs', 'Fri', 'Sat'];

const hexToRgb = (h: string) =>
  [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) || 0).join(',');

const blockBackground = (
  b: CalBlock | null | undefined,
  fade: number,
): React.CSSProperties => {
  if (!b || b.c == null || b.c < 0) return {};
  const rgb = hexToRgb(PAL[b.c] || PAL[0]);
  return fade
    ? {
        backgroundImage: `radial-gradient(ellipse at 50% 50%, rgba(${rgb}, 0.02) 38%, rgba(${rgb}, 0.16) 76%, rgba(${rgb}, 0.36) 100%)`,
        borderColor: `rgba(${rgb}, 0.56)`,
      }
    : {
        backgroundImage: `linear-gradient(rgba(${rgb}, 0.16), rgba(${rgb}, 0.16))`,
        borderColor: `rgba(${rgb}, 0.5)`,
      };
};

const hourLabel = (h: number) => `${pad2(h)}.00`;
const dsy = (y: number, m: number, d: number) =>
  `${y}-${pad2(m + 1)}-${pad2(d)}`;
const formatDateTitle = (k: string) => {
  const [y, m, d] = k.split('-');
  return `${y} ${SM[+m - 1]} ${d}`;
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  state,
  isMobile,
  onUpdateCal,
  onUndoCal,
  canUndo,
}) => {
  const [calMode, setCalMode] = useState<'m' | 'd'>('m');
  const [tab, setTab] = useState<'c' | 't'>('c');
  const [selectedDay, setSelectedDay] = useState<string>(todaySL());
  const [weekAnchor, setWeekAnchor] = useState<string | null>(null);
  const [taskModalTarget, setTaskModalTarget] = useState<{
    hour: number;
    cell: 'a' | 'b';
  } | null>(null);
  const [colorPickerHour, setColorPickerHour] = useState<number | null>(null);
  const [showWeekColorBar, setShowWeekColorBar] = useState(false);
  const [dayRemaining, setDayRemaining] = useState(getDayEndRemainingSL());
  const [dragRange, setDragRange] = useState<{
    a: number;
    b: number;
    x: number;
  } | null>(null);
  const [draftCells, setDraftCells] = useState<Record<string, string>>({});
  const [selectedWeekSlots, setSelectedWeekSlots] = useState<string[]>([]);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  const dgRef = useRef<HTMLDivElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showCopyNotice = (msg: string) => {
    setCopyNotice(msg);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setCopyNotice(null);
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const C = state.cal;
  const u = C.hu === 1 ? 1 : 2;
  const calM = C.m || todaySL().slice(0, 7);

  useEffect(() => {
    setDraftCells({});
    setColorPickerHour(null);
  }, [selectedDay, calMode]);

  useEffect(() => {
    setSelectedWeekSlots([]);
    setShowWeekColorBar(false);
  }, [weekAnchor, tab, calMode]);

  useEffect(() => {
    if (calMode !== 'd') return;
    const id = window.setInterval(() => {
      setDayRemaining(getDayEndRemainingSL());
    }, 1000);
    return () => clearInterval(id);
  }, [calMode]);

  useEffect(() => {
    const onPop = () => {
      if (calMode === 'd') setCalMode('m');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [calMode]);

  useEffect(() => {
    const g = dgRef.current;
    if (g && tab !== 't' && calMode === 'd' && u === 1) {
      g.style.gridTemplateRows = `auto repeat(24, ${Math.max(
        40,
        (g.clientHeight - 44) / 12,
      )}px)`;
    } else if (g) {
      g.style.gridTemplateRows = `auto repeat(${24 / u}, minmax(34px, 1fr))`;
    }
  }, [calMode, tab, u, selectedDay]);

  const timeLabel = (h: number) =>
    C.tf ? `${hourLabel(h)}-${hourLabel(h + u)}` : hourLabel(h);

  const rws = (blocks: CalBlock[]) => {
    const cov: Array<CalBlock | null> = Array(24 / u).fill(null);
    blocks.forEach((b) => {
      for (let r = Math.floor(b.s / u); r <= Math.floor(b.e / u); r++) {
        if (!cov[r]) cov[r] = b;
      }
    });
    return cov;
  };

  const ensureDayBlock = (
    prev: CalendarState,
    d: string,
    h: number,
  ): {nextDays: Record<string, CalBlock[]>; block: CalBlock} => {
    const list = [...(prev.days[d] || [])];
    let idx = list.findIndex((x) => h >= x.s && h <= x.e);
    if (idx === -1) {
      const nb: CalBlock = {
        id: uid(),
        s: h,
        e: Math.min(23, h + u - 1),
        a: '',
        b: '',
        c: -1,
      };
      list.push(nb);
      idx = list.length - 1;
    } else {
      list[idx] = {...list[idx]};
    }
    return {nextDays: {...prev.days, [d]: list}, block: list[idx]};
  };

  const commitCell = (h: number, cell: 'a' | 'b', value: string) => {
    const existing = (C.days[selectedDay] || []).find(
      (x) => h >= x.s && h <= x.e,
    );
    if ((existing ? existing[cell] : '') === value) return;
    onUpdateCal((prev) => {
      const {nextDays, block} = ensureDayBlock(prev, selectedDay, h);
      block[cell] = value;
      nextDays[selectedDay] = nextDays[selectedDay].filter(
        (x) => x.a || x.b || x.c >= 0 || x.m,
      );
      return {...prev, days: nextDays};
    }, true);
  };

  // Drag-to-merge / split hourly blocks
  useEffect(() => {
    if (!dragRange) return;
    const onMove = (e: PointerEvent) => {
      const el = document.elementFromPoint(dragRange.x, e.clientY);
      const hd = el?.closest('.hd') as HTMLElement | null;
      if (hd && hd.dataset.hd !== undefined) {
        setDragRange((prev) =>
          prev ? {...prev, b: Number(hd.dataset.hd)} : null,
        );
      }
    };
    const onUp = () => {
      const lo = Math.min(dragRange.a, dragRange.b);
      const hi = Math.max(dragRange.a, dragRange.b);
      setDragRange(null);
      if (lo === hi) return;
      const h0 = lo * u;
      const h1 = hi * u + u - 1;
      const bl = C.days[selectedDay] || [];
      const sp = bl.find((x) => x.m && x.s <= h0 && x.e >= h1);
      if (sp) {
        onUpdateCal((prev) => {
          const filtered = (prev.days[selectedDay] || []).filter(
            (x) => x.id !== sp.id,
          );
          if (sp.a || sp.b || sp.c >= 0) {
            filtered.push({
              id: uid(),
              s: sp.s,
              e: Math.min(23, sp.s + u - 1),
              a: sp.a,
              b: sp.b,
              c: sp.c,
            });
          }
          return {...prev, days: {...prev.days, [selectedDay]: filtered}};
        }, true);
        return;
      }
      if (
        window.confirm(
          `පැය ${hourLabel(h0)} - ${hourLabel(h1 + 1)} එකට එකතු කරන්නද?`,
        )
      ) {
        onUpdateCal((prev) => {
          const cur = prev.days[selectedDay] || [];
          const ov = cur.filter((x) => !(x.e < h0 || x.s > h1));
          const nb: CalBlock = {
            id: uid(),
            m: 1,
            s: Math.min(h0, ...ov.map((x) => x.s)),
            e: Math.max(h1, ...ov.map((x) => x.e)),
            a: ov
              .map((x) => x.a)
              .filter(Boolean)
              .join('\n'),
            b: ov
              .map((x) => x.b)
              .filter(Boolean)
              .join('\n'),
            c: (ov.find((x) => x.c >= 0) || {c: -1}).c,
          };
          const merged = cur.filter((x) => x.e < h0 || x.s > h1).concat(nb);
          return {...prev, days: {...prev.days, [selectedDay]: merged}};
        }, true);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragRange, C.days, selectedDay, u, onUpdateCal]);

  const handleImageUpload = async (file: File) => {
    try {
      const dataUrl = await compressImageFile(file);
      onUpdateCal((prev) => ({...prev, bgi: dataUrl}), true);
    } catch {
      window.alert('පින්තූරය upload කිරීමට අසමත් විය');
    }
  };

  const handleCopyDayToTomorrow = () => {
    const srcBlocks = C.days[selectedDay] || [];
    if (!srcBlocks.length) {
      showCopyNotice('මෙම දිනයේ Copy කිරීමට සටහන් නැත.');
      return;
    }
    const tomorrow = addDays(selectedDay, 1);
    const dstBlocks = C.days[tomorrow] || [];
    if (
      dstBlocks.length > 0 &&
      !window.confirm(
        `${formatDateTitle(tomorrow)} දිනයේ දැනටමත් සටහන් ඇත. ඒවා වෙනුවට මෙම දිනය Copy කරන්නද?`,
      )
    ) {
      return;
    }
    const cloned = srcBlocks.map((b) => ({
      ...b,
      id: uid(),
      tk: b.tk ? [...b.tk] : undefined,
    }));
    onUpdateCal(
      (prev) => ({
        ...prev,
        days: {...prev.days, [tomorrow]: cloned},
      }),
      true,
    );
    showCopyNotice(`✅ ${formatDateTitle(tomorrow)} වෙත Copy වුණා.`);
  };

  const handleCopySingleBlockToTomorrow = (h0: number, b: CalBlock | null) => {
    const aText =
      draftCells[`${h0}-a`] !== undefined ? draftCells[`${h0}-a`] : b?.a || '';
    const bText =
      draftCells[`${h0}-b`] !== undefined ? draftCells[`${h0}-b`] : b?.b || '';
    const cVal = b?.c ?? -1;
    const s = b ? b.s : h0;
    const e = b ? b.e : Math.min(23, h0 + u - 1);

    if (!aText && !bText && cVal < 0 && !b?.m) {
      showCopyNotice('මෙම කොටුවේ Copy කිරීමට සටහන් නැත.');
      return;
    }

    const tomorrow = addDays(selectedDay, 1);
    const dstList = C.days[tomorrow] || [];
    const hasOverlap = dstList.some((x) => !(x.e < s || x.s > e));
    if (
      hasOverlap &&
      !window.confirm(
        `${formatDateTitle(tomorrow)} (${hourLabel(s)} - ${hourLabel(e + 1)}) තුළ දැනටමත් සටහන් ඇත. Replace කර Copy කරන්නද?`,
      )
    ) {
      return;
    }

    const newBlock: CalBlock = {
      id: uid(),
      s,
      e,
      a: aText,
      b: bText,
      c: cVal,
      ...(b?.m ? {m: b.m} : {}),
      ...(b?.cl ? {cl: b.cl} : {}),
      ...(b?.tk ? {tk: [...b.tk]} : {}),
    };

    onUpdateCal(
      (prev) => ({
        ...prev,
        days: {
          ...prev.days,
          [tomorrow]: (prev.days[tomorrow] || [])
            .filter((x) => x.e < s || x.s > e)
            .concat(newBlock),
        },
      }),
      true,
    );
    showCopyNotice(`✅ ${hourLabel(s)} - ${hourLabel(e + 1)} කොටස හෙටට Copy වුණා.`);
  };

  const toggleWeekSlot = (slotKey: string) => {
    setSelectedWeekSlots((prev) =>
      prev.includes(slotKey)
        ? prev.filter((k) => k !== slotKey)
        : [...prev, slotKey],
    );
  };

  const handleCopySelectedSlotsToNextWeek = () => {
    const parsed = selectedWeekSlots.map((k) => {
      const [dayKey, sStr, eStr] = k.split('|');
      return {dayKey, s: Number(sStr), e: Number(eStr)};
    });

    const matches = parsed
      .map((slot) => ({
        ...slot,
        dstDay: addDays(slot.dayKey, 7),
        blocks: (C.days[slot.dayKey] || []).filter(
          (x) => !(x.e < slot.s || x.s > slot.e),
        ),
      }))
      .filter((item) => item.blocks.length > 0);

    if (!matches.length) {
      showCopyNotice('තෝරාගත් කොටු වල Copy කිරීමට සටහන් නැත.');
      return;
    }

    const hasDstOverlap = matches.some((item) =>
      (C.days[item.dstDay] || []).some(
        (x) => !(x.e < item.s || x.s > item.e),
      ),
    );

    if (
      hasDstOverlap &&
      !window.confirm(
        'ඊළඟ සතියේ තෝරාගත් වේලාවන් කිහිපයක දැනටමත් සටහන් ඇත. ඒවා Replace කර Copy කරන්නද?',
      )
    ) {
      return;
    }

    onUpdateCal((prev) => {
      const nextDays = {...prev.days};
      matches.forEach((item) => {
        const currentDst = nextDays[item.dstDay] || [];
        const withoutOverlap = currentDst.filter(
          (x) => x.e < item.s || x.s > item.e,
        );
        const cloned = item.blocks.map((b) => ({
          ...b,
          id: uid(),
          tk: b.tk ? [...b.tk] : undefined,
        }));
        nextDays[item.dstDay] = withoutOverlap.concat(cloned);
      });
      return {...prev, days: nextDays};
    }, true);

    setSelectedWeekSlots([]);
    showCopyNotice(`✅ තෝරාගත් කොටස් ${matches.length}ක් ඊළඟ සතියට Copy වුණා.`);
  };

  const applyBlockColor = (h0: number, colorIdx: number) => {
    onUpdateCal((prev) => {
      const {nextDays, block} = ensureDayBlock(prev, selectedDay, h0);
      block.c = colorIdx;
      nextDays[selectedDay] = nextDays[selectedDay].filter(
        (x) => x.a || x.b || x.c >= 0 || x.m,
      );
      return {...prev, days: nextDays};
    }, true);
    setColorPickerHour(null);
  };

  const handleClearCellOrBlock = (
    h0: number,
    cellKey: 'a' | 'b',
    b: CalBlock | null,
  ) => {
    setDraftCells((prev) => {
      const next = {...prev};
      delete next[`${h0}-${cellKey}`];
      return next;
    });
    if (!b) return;
    const otherKey: 'a' | 'b' = cellKey === 'a' ? 'b' : 'a';
    const otherVal = (
      draftCells[`${h0}-${otherKey}`] !== undefined
        ? draftCells[`${h0}-${otherKey}`]
        : b[otherKey]
    ).trim();
    const curVal = (
      draftCells[`${h0}-${cellKey}`] !== undefined
        ? draftCells[`${h0}-${cellKey}`]
        : b[cellKey]
    ).trim();

    onUpdateCal((prev) => {
      const list = prev.days[selectedDay] || [];
      if (otherVal && curVal) {
        return {
          ...prev,
          days: {
            ...prev.days,
            [selectedDay]: list.map((x) =>
              x.id === b.id
                ? {
                    ...x,
                    [cellKey]: '',
                    ...(cellKey === 'a' ? {tk: undefined} : {}),
                  }
                : x,
            ),
          },
        };
      }
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDay]: list.filter((x) => x.id !== b.id),
        },
      };
    }, true);
  };

  const applyWeekSlotColor = (colorIdx: number) => {
    if (!selectedWeekSlots.length) return;
    const parsed = selectedWeekSlots.map((k) => {
      const [dayKey, sStr, eStr] = k.split('|');
      return {dayKey, s: Number(sStr), e: Number(eStr)};
    });

    onUpdateCal((prev) => {
      const nextDays = {...prev.days};
      parsed.forEach(({dayKey, s, e}) => {
        const list = [...(nextDays[dayKey] || [])];
        const overlapping = list.filter((x) => !(x.e < s || x.s > e));
        if (overlapping.length > 0) {
          nextDays[dayKey] = list
            .map((x) => (!(x.e < s || x.s > e) ? {...x, c: colorIdx} : x))
            .filter((x) => x.a || x.b || x.c >= 0 || x.m);
        } else if (colorIdx >= 0) {
          list.push({
            id: uid(),
            s,
            e,
            a: '',
            b: '',
            c: colorIdx,
          });
          nextDays[dayKey] = list;
        }
      });
      return {...prev, days: nextDays};
    }, true);

    setShowWeekColorBar(false);
    setSelectedWeekSlots([]);
    showCopyNotice(
      colorIdx < 0
        ? '✅ තෝරාගත් කොටු වල වර්ණය ඉවත් කළා.'
        : '✅ තෝරාගත් කොටු වලට වර්ණය යෙදුවා.',
    );
  };

  const handleCopyWeekToNextWeek = (weekStart: string) => {
    let hasAnySrc = false;
    let hasAnyDst = false;
    for (let i = 0; i < 7; i++) {
      const src = addDays(weekStart, i);
      const dst = addDays(weekStart, i + 7);
      if (
        (C.days[src] || []).length > 0 ||
        (C.boardDays?.[src] || []).length > 0
      ) {
        hasAnySrc = true;
      }
      if (
        (C.days[dst] || []).length > 0 ||
        (C.boardDays?.[dst] || []).length > 0
      ) {
        hasAnyDst = true;
      }
    }
    if (!hasAnySrc) {
      showCopyNotice('මෙම සතියේ Copy කිරීමට සටහන් නැත.');
      return;
    }
    if (
      hasAnyDst &&
      !window.confirm(
        'ඊළඟ සතියේ දැනටමත් සටහන් කිහිපයක් ඇත. ඒවා වෙනුවට මේ සතිය Copy කරන්නද?',
      )
    ) {
      return;
    }
    onUpdateCal((prev) => {
      const nextDays = {...prev.days};
      const nextBoardDays = {...(prev.boardDays || {})};
      for (let i = 0; i < 7; i++) {
        const src = addDays(weekStart, i);
        const dst = addDays(weekStart, i + 7);
        const list = prev.days[src] || [];
        const boardList = prev.boardDays?.[src] || [];
        const idMap = new Map<string, string>();
        if (list.length > 0) {
          nextDays[dst] = list.map((b) => {
            const newId = uid();
            idMap.set(b.id, newId);
            return {
              ...b,
              id: newId,
              tk: b.tk ? [...b.tk] : undefined,
            };
          });
        } else {
          delete nextDays[dst];
        }
        if (boardList.length > 0) {
          nextBoardDays[dst] = boardList.map((card) => ({
            ...card,
            id: uid(),
            blockId: card.blockId ? idMap.get(card.blockId) : undefined,
          }));
        } else {
          delete nextBoardDays[dst];
        }
      }
      return {...prev, days: nextDays, boardDays: nextBoardDays};
    }, true);
    showCopyNotice(
      `✅ ${addDays(weekStart, 7)} → ${addDays(weekStart, 13)} සතියට Copy වුණා.`,
    );
  };

  const renderBgAndHistoryControls = (showUndoSave: boolean) => (
    <>
      <label className="mu flex items-center gap-1">
        ✦ glow{' '}
        <input
          type="color"
          value={C.bgc || '#ffffff'}
          onChange={(e) =>
            onUpdateCal((prev) => ({...prev, bgc: e.target.value}), true)
          }
          style={{width: 34, height: 26, padding: 1}}
        />
      </label>
      <label className="btn s" title="Calendar background" style={{cursor: 'pointer'}}>
        🖼
        <input
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleImageUpload(f);
            e.target.value = '';
          }}
        />
      </label>
      <button
        type="button"
        className="rs"
        onClick={() =>
          onUpdateCal((prev) => {
            const copy = {...prev};
            delete copy.bgi;
            delete copy.bgc;
            return copy;
          }, true)
        }
      >
        bg ✕
      </button>
      {showUndoSave && (
        <>
          <button
            type="button"
            className="btn s"
            title="Undo"
            disabled={!canUndo}
            onClick={onUndoCal}
          >
            ↶
          </button>
          <button
            type="button"
            className="btn s"
            onClick={() => {
              const active = document.activeElement as HTMLTextAreaElement | null;
              if (active && active.dataset && active.dataset.cell) {
                active.blur();
              }
            }}
          >
            Save
          </button>
          <button
            type="button"
            className="rs"
            onClick={() => {
              if (
                window.confirm(
                  'Calendar එක සම්පූර්ණයෙන්ම Reset කරන්නද? (↶ වලින් ආපහු ගන්න පුළුවන්)',
                )
              ) {
                onUpdateCal(() => ({...DEFAULT_CAL, days: {}}), true);
              }
            }}
          >
            Reset
          </button>
        </>
      )}
    </>
  );

  const openDay = (k: string) => {
    setSelectedDay(k);
    setCalMode('d');
    try {
      window.history.pushState({c: 1}, '');
    } catch {
      // ignore
    }
  };

  const renderTabs = () => (
    <div className="tabs">
      <button
        type="button"
        className={tab !== 't' ? 'on' : ''}
        onClick={() => {
          setTab('c');
          setCalMode('m');
        }}
      >
        📅 Calendar
      </button>
      <button
        type="button"
        className={tab === 't' ? 'on' : ''}
        onClick={() => {
          setTab('t');
          setCalMode('m');
        }}
      >
        🗓 Time Table
      </button>
    </div>
  );

  const cwStyle = C.bgc
    ? ({'--cgl': C.bgc} as React.CSSProperties)
    : undefined;

  if (calMode === 'd') {
    const n = 24 / u;
    const cov = rws(C.days[selectedDay] || []);
    const dt = new Date(selectedDay + 'T00:00:00');
    const pendingTasks = state.tasks.filter((x) => !x.del && !x.done);

    const rows: React.ReactNode[] = [];
    for (let r = 0; r < n; r++) {
      const b = cov[r];
      const hs = r * u;
      const gr = r + 2;
      const first = !b || cov[r - 1] !== b;
      let re = r;
      if (b) {
        while (cov[re + 1] === b) re++;
      }
      const inDrag =
        dragRange &&
        r >= Math.min(dragRange.a, dragRange.b) &&
        r <= Math.max(dragRange.a, dragRange.b);

      rows.push(
        <i
          key={`hd-${r}`}
          className={`hd${inDrag ? ' sel' : ''}`}
          data-hd={r}
          style={{gridRow: gr, gridColumn: 2}}
          onPointerDown={(e) => {
            e.preventDefault();
            const rect = e.currentTarget.getBoundingClientRect();
            setDragRange({a: r, b: r, x: rect.left + 3});
          }}
        >
          ⇅
        </i>,
      );

      if (b && b.cl) {
        if (first) {
          rows.push(
            <button
              key={`tl-${r}`}
              type="button"
              className="tl"
              style={{gridRow: `${gr} / ${re + 3}`, gridColumn: 1}}
              onClick={() =>
                onUpdateCal((prev) => ({
                  ...prev,
                  days: {
                    ...prev.days,
                    [selectedDay]: (prev.days[selectedDay] || []).map((x) =>
                      x.id === b.id ? {...x, cl: !x.cl} : x,
                    ),
                  },
                }), true)
              }
            >
              {hourLabel(b.s)} - {hourLabel(b.e + 1)}
            </button>,
          );
        }
      } else {
        rows.push(
          <button
            key={`tl-${r}`}
            type="button"
            className="tl"
            style={{gridRow: gr, gridColumn: 1}}
            onClick={() => {
              if (!b) return;
              onUpdateCal((prev) => ({
                ...prev,
                days: {
                  ...prev.days,
                  [selectedDay]: (prev.days[selectedDay] || []).map((x) =>
                    x.id === b.id ? {...x, cl: !x.cl} : x,
                  ),
                },
              }), true);
            }}
          >
            {timeLabel(hs)}
          </button>,
        );
      }

      if (first) {
        const h0 = b ? b.s : hs;
        const rowSpan = `${gr} / ${re + 3}`;
        (['a', 'b'] as const).forEach((cellKey, ci) => {
          const dKey = `${h0}-${cellKey}`;
          const val =
            draftCells[dKey] !== undefined ? draftCells[dKey] : b ? b[cellKey] : '';
          const otherKey: 'a' | 'b' = cellKey === 'a' ? 'b' : 'a';
          const showClearBtn =
            val.length > 0 ||
            Boolean(b && cellKey === 'a' && !b[otherKey] && (b.c >= 0 || b.m));
          rows.push(
            <div
              key={`cl-${r}-${cellKey}`}
              className="cl-wrap"
              style={{gridRow: rowSpan, gridColumn: 3 + ci}}
            >
              <textarea
                className="cl"
                data-cell={cellKey}
                data-h={h0}
                value={val}
                style={blockBackground(b, C.fade)}
                onChange={(e) =>
                  setDraftCells((prev) => ({...prev, [dKey]: e.target.value}))
                }
                onBlur={(e) => commitCell(h0, cellKey, e.target.value)}
                onKeyDown={(e) =>
                  handleTextareaKeyDown(e, {
                    isMobile,
                    value: val,
                    onChange: (nextVal) =>
                      setDraftCells((prev) => ({...prev, [dKey]: nextVal})),
                    onSave: () => {
                      commitCell(h0, cellKey, e.currentTarget.value);
                      e.currentTarget.blur();
                    },
                  })
                }
              />
              <div className="cl-corner">
                <button
                  type="button"
                  className="cl-act"
                  title={`Add task (${cellKey === 'a' ? C.ha : C.hb})`}
                  onClick={() => setTaskModalTarget({hour: h0, cell: cellKey})}
                >
                  ＋
                </button>
                {showClearBtn && (
                  <button
                    type="button"
                    className="cl-act del"
                    title="මකන්න"
                    onClick={() => handleClearCellOrBlock(h0, cellKey, b)}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>,
          );
        });

        const hasPaletteOpen = colorPickerHour === h0;
        const activeColor = b && b.c >= 0 ? PAL[b.c] : undefined;
        rows.push(
          <div
            key={`tools-${r}`}
            className="tools"
            style={{gridRow: rowSpan, gridColumn: 5}}
          >
            <button
              type="button"
              className={`ic${activeColor ? ' has-c' : ''}`}
              title="පාට තෝරන්න / ඉවත් කරන්න"
              style={
                activeColor
                  ? {borderBottom: `2px solid ${activeColor}`}
                  : undefined
              }
              onClick={() =>
                setColorPickerHour((prev) => (prev === h0 ? null : h0))
              }
            >
              🎨
            </button>
            {(b ||
              Boolean(draftCells[`${h0}-a`]) ||
              Boolean(draftCells[`${h0}-b`])) && (
              <button
                type="button"
                className="ic"
                title="මෙම කොටස පමණක් හෙටට Copy කරන්න"
                onClick={() => handleCopySingleBlockToTomorrow(h0, b)}
              >
                ⏭
              </button>
            )}
            {hasPaletteOpen && (
              <div
                className="cal-pal-pop"
                onClick={(e) => e.stopPropagation()}
              >
                {PAL.map((hex, ci) => (
                  <button
                    key={hex}
                    type="button"
                    className={`pal-dot${b?.c === ci ? ' on' : ''}`}
                    style={{background: hex}}
                    title="වර්ණය යොදන්න"
                    onClick={() => applyBlockColor(h0, ci)}
                  />
                ))}
                <button
                  type="button"
                  className="pal-dot clr"
                  title="වර්ණය ඉවත් කරන්න"
                  onClick={() => applyBlockColor(h0, -1)}
                >
                  ✕
                </button>
              </div>
            )}
          </div>,
        );
      }
    }

    return (
      <div className="cw" style={cwStyle}>
        <div className="cbar">
          <div className="row">
            <button
              type="button"
              className="btn s"
              onClick={() => setCalMode('m')}
            >
              ← Calendar
            </button>
            <button
              type="button"
              className="btn s"
              onClick={() => setSelectedDay(addDays(selectedDay, -1))}
            >
              ‹
            </button>
            <b className="dt">{formatDateTitle(selectedDay)}</b>
            <button
              type="button"
              className="btn s"
              onClick={() => setSelectedDay(addDays(selectedDay, 1))}
            >
              ›
            </button>
            <span className="mu">{WF[dt.getDay()]}</span>
            {selectedDay === todaySL() && (
              <b id="dl" className="dl">
                ⏳ අද ඉවර වෙන්න {dayRemaining}
              </b>
            )}
            <label className="mu flex items-center gap-1">
              <input
                type="checkbox"
                checked={Boolean(C.fade)}
                onChange={(e) =>
                  onUpdateCal(
                    (prev) => ({...prev, fade: e.target.checked ? 1 : 0}),
                    true,
                  )
                }
              />
              Fade
            </label>
            <button
              type="button"
              className="btn s"
              title="මෙම දිනය හෙට දිනයට Copy කරන්න"
              onClick={handleCopyDayToTomorrow}
            >
              📋 Copy → හෙට
            </button>
            {renderBgAndHistoryControls(true)}
          </div>
          {copyNotice && (
            <div className="mu" style={{color: 'var(--gn)'}}>
              {copyNotice}
            </div>
          )}
        </div>

        <div
          ref={dgRef}
          className="dg"
          style={{gridTemplateRows: `auto repeat(${n}, minmax(34px, 1fr))`}}
        >
          <span
            style={{
              gridRow: 1,
              gridColumn: 1,
              display: 'flex',
              gap: 2,
              justifyContent: 'center',
            }}
          >
            <button
              type="button"
              className="ic"
              title="00.00 ⇄ 00.00-01.00"
              onClick={() =>
                onUpdateCal(
                  (prev) => ({...prev, tf: prev.tf ? 0 : 1}),
                  true,
                )
              }
            >
              ⌚
            </button>
            <button
              type="button"
              className="ic"
              title="පැය 1 / 2 බැගින්"
              onClick={() =>
                onUpdateCal(
                  (prev) => ({...prev, hu: prev.hu === 1 ? 2 : 1}),
                  true,
                )
              }
            >
              {u}h
            </button>
          </span>
          <span style={{gridRow: 1, gridColumn: 2}} />
          <input
            className="ch"
            value={C.ha}
            onChange={(e) =>
              onUpdateCal((prev) => ({...prev, ha: e.target.value}), false)
            }
            style={{gridRow: 1, gridColumn: 3}}
          />
          <input
            className="ch"
            value={C.hb}
            onChange={(e) =>
              onUpdateCal((prev) => ({...prev, hb: e.target.value}), false)
            }
            style={{gridRow: 1, gridColumn: 4}}
          />
          <span style={{gridRow: 1, gridColumn: 5}} />
          {rows}
        </div>

        {taskModalTarget !== null &&
          createPortal(
            <div className="mdl" onClick={() => setTaskModalTarget(null)}>
              <div className="c" onClick={(e) => e.stopPropagation()}>
                <div className="row sp">
                  <b>
                    Task එකක් තෝරන්න ({taskModalTarget.cell === 'a' ? C.ha : C.hb})
                  </b>
                  <button
                    type="button"
                    className="ic"
                    onClick={() => setTaskModalTarget(null)}
                  >
                    ✕
                  </button>
                </div>
                {pendingTasks.length ? (
                  pendingTasks.map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      className="btn s"
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        marginBottom: 6,
                      }}
                      onClick={() => {
                        const {hour: targetHour, cell: targetCell} =
                          taskModalTarget;
                        onUpdateCal((prev) => {
                          const {nextDays, block} = ensureDayBlock(
                            prev,
                            selectedDay,
                            targetHour,
                          );
                          block[targetCell] =
                            (block[targetCell] ? `${block[targetCell]}\n` : '') +
                            `• ${x.t}`;
                          block.tk = (block.tk || []).concat(x.id);
                          return {...prev, days: nextDays};
                        }, true);
                        setTaskModalTarget(null);
                      }}
                    >
                      {x.t} <span className="mu">{x.d}</span>
                    </button>
                  ))
                ) : (
                  <div className="mu">Planner එකේ ටාස්ක් නෑ</div>
                )}
              </div>
            </div>,
            document.body,
          )}
      </div>
    );
  }

  if (tab === 't') {
    const n = 24 / u;
    const ws = C.ws;
    const anchor = weekAnchor || todaySL();
    const s0 = addDays(
      anchor,
      -((new Date(anchor + 'T00:00:00').getDay() - ws + 7) % 7),
    );
    const jan = new Date(+s0.slice(0, 4), 0, 1);
    const wk =
      Math.floor(
        (Math.round(
          (new Date(s0 + 'T00:00:00').getTime() - jan.getTime()) / 864e5,
        ) +
          ((jan.getDay() - ws + 7) % 7)) /
          7,
      ) + 1;

    const wtMode: 'grid' | 'board' = C.wtView === 'board' ? 'board' : 'grid';
    const activeTheme = state.theme === 'light' ? 'light' : 'dark';

    const gridCols: React.ReactNode[] = [
      <span key="corner" style={{gridRow: 1, gridColumn: 1}} />,
    ];

    for (let i = 0; i < 7; i++) {
      const k = addDays(s0, i);
      const w = new Date(k + 'T00:00:00').getDay();
      const dayBlocks = (C.days[k] || []).slice().sort((a, b) => a.s - b.s);
      const cov = rws(dayBlocks);
      gridCols.push(
        <button
          key={`dh-${i}`}
          type="button"
          className={`ch dh${k === todaySL() ? ' td' : ''}`}
          style={{gridRow: 1, gridColumn: i + 2}}
          onClick={() => openDay(k)}
        >
          {(isMobile ? WS : WF)[w]}
          <small>{k.slice(5)}</small>
        </button>,
      );

      for (let r = 0; r < n; r++) {
        const bk = cov[r];
        if (!bk || cov[r - 1] !== bk) {
          let re = r;
          if (bk) {
            while (cov[re + 1] === bk) re++;
          }
          const hStart = bk ? bk.s : r * u;
          const hEnd = bk ? bk.e : re * u + u - 1;
          const slotKey = `${k}|${hStart}|${hEnd}`;
          const isSelected = selectedWeekSlots.includes(slotKey);
          const rowBlocks = dayBlocks.filter(
            (x) => Math.floor(x.s / u) === r,
          );
          const showMultiInBucket = u === 2 && rowBlocks.length > 1;

          gridCols.push(
            <button
              key={`tc-${i}-${r}`}
              type="button"
              className={`tc2${isSelected ? ' sel' : ''}`}
              aria-pressed={isSelected}
              style={{
                gridRow: `${r + 2} / ${re + 3}`,
                gridColumn: i + 2,
                ...(!showMultiInBucket ? blockBackground(bk, C.fade) : {}),
              }}
              onClick={() => toggleWeekSlot(slotKey)}
            >
              {isSelected && <span className="tc2-chk">✓</span>}
              {showMultiInBucket ? (
                <div className="tc2-stack">
                  {rowBlocks.map((item) => (
                    <div
                      key={item.id}
                      className="tc2-mini"
                      style={blockBackground(item, C.fade)}
                    >
                      <span className="tc2-hour-tag">{pad2(item.s)}:00</span>
                      <b>{item.a || item.b}</b>
                    </div>
                  ))}
                </div>
              ) : bk ? (
                <>
                  {u === 2 && (bk.s % 2 === 1 || bk.s === bk.e) && (
                    <span className="tc2-hour-tag">{pad2(bk.s)}:00</span>
                  )}
                  <b>{bk.a}</b>
                  {bk.b ? <small>{bk.b}</small> : null}
                </>
              ) : null}
            </button>,
          );
        }
      }
    }

    for (let r = 0; r < n; r++) {
      gridCols.push(
        <span
          key={`wtl-${r}`}
          className="tl"
          style={{
            gridRow: r + 2,
            gridColumn: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
          }}
        >
          {timeLabel(r * u)}
        </span>,
      );
    }

    return (
      <div className="cw" style={cwStyle}>
        <div className="cbar">
          <div className="wt-head-bar">
            {renderTabs()}
            <div
              className="wt-mode-pill"
              role="group"
              aria-label="Time Table Style"
            >
              <button
                type="button"
                className={wtMode === 'grid' ? 'on' : ''}
                onClick={() =>
                  onUpdateCal((prev) => ({...prev, wtView: 'grid'}), false)
                }
              >
                ⏱ Hourly
              </button>
              <button
                type="button"
                className={wtMode === 'board' ? 'on' : ''}
                onClick={() =>
                  onUpdateCal((prev) => ({...prev, wtView: 'board'}), false)
                }
              >
                🗂 Task Board
              </button>
            </div>
          </div>

          <div className="row">
            <button
              type="button"
              className="btn s"
              onClick={() => setWeekAnchor(addDays(anchor, -7))}
            >
              ‹
            </button>
            <b className="dt">Week {pad2(wk)}</b>
            <span className="mu">
              {s0} → {addDays(s0, 6)}
            </span>
            <button
              type="button"
              className="btn s"
              onClick={() => setWeekAnchor(addDays(anchor, 7))}
            >
              ›
            </button>
            <button
              type="button"
              className="btn s"
              onClick={() => setWeekAnchor(null)}
            >
              මේ සතිය
            </button>
            {wtMode === 'grid' && (
              <button
                type="button"
                className="btn s"
                title="00.00 ⇄ 00.00-01.00"
                onClick={() =>
                  onUpdateCal((prev) => ({...prev, tf: prev.tf ? 0 : 1}), true)
                }
              >
                ⌚
              </button>
            )}
            <button
              type="button"
              className="btn s"
              title="පැය 1 / පැය 2 කාල පරාස මාරු කරන්න"
              onClick={() =>
                onUpdateCal(
                  (prev) => ({...prev, hu: prev.hu === 1 ? 2 : 1}),
                  true,
                )
              }
            >
              {u}h Grid
            </button>
            <button
              type="button"
              className={selectedWeekSlots.length ? 'btn' : 'btn s'}
              title="ඊළඟ සතියට Copy කරන්න"
              onClick={() =>
                selectedWeekSlots.length && wtMode === 'grid'
                  ? handleCopySelectedSlotsToNextWeek()
                  : handleCopyWeekToNextWeek(s0)
              }
            >
              {selectedWeekSlots.length && wtMode === 'grid'
                ? `📋 Copy Selected (${selectedWeekSlots.length}) → ඊළඟ සතිය`
                : '📋 Copy Week → ඊළඟ සතිය'}
            </button>
            {wtMode === 'grid' && selectedWeekSlots.length > 0 && (
              <>
                <button
                  type="button"
                  className="btn s"
                  title="තෝරාගත් කොටු වල පාට වෙනස් කරන්න හෝ ඉවත් කරන්න"
                  onClick={() => setShowWeekColorBar((v) => !v)}
                >
                  🎨 Color
                </button>
                <button
                  type="button"
                  className="btn s"
                  onClick={() => {
                    setSelectedWeekSlots([]);
                    setShowWeekColorBar(false);
                  }}
                >
                  ✕ Clear
                </button>
              </>
            )}
            {canUndo && (
              <button
                type="button"
                className="btn s"
                title="Undo"
                onClick={onUndoCal}
              >
                ↶
              </button>
            )}
            {renderBgAndHistoryControls(false)}
          </div>
          {wtMode === 'grid' && selectedWeekSlots.length > 0 && showWeekColorBar && (
            <div className="row" style={{marginTop: 2}}>
              <span className="mu">වර්ණය:</span>
              {PAL.map((hex, ci) => (
                <button
                  key={hex}
                  type="button"
                  className="pal-dot"
                  style={{background: hex}}
                  title="වර්ණය යොදන්න"
                  onClick={() => applyWeekSlotColor(ci)}
                />
              ))}
              <button
                type="button"
                className="btn s"
                style={{padding: '2px 8px', fontSize: 12}}
                onClick={() => applyWeekSlotColor(-1)}
              >
                ✕ වර්ණය ඉවත් කරන්න
              </button>
            </div>
          )}
          <div className="mu">
            {wtMode === 'board'
              ? isMobile
                ? 'කාඩ් එක තට්ටු කර Edit/වෙලාව දමන්න · ඔබාගෙන ඉඳ උඩ/යට ඇද පිළිවෙල වෙනස් කරන්න'
                : 'Double-Click කර Edit/වෙලාව දමන්න · ඔබාගෙන ඉඳ උඩ/යට ඇද පිළිවෙල වෙනස් කරන්න'
              : 'දවස ඇතුළට යාමට උඩ දිනය (උදා: Friday 12-04) ඔබන්න · Copy/වර්ණ සඳහා කොටු තෝරන්න'}
          </div>
          {copyNotice && (
            <div className="mu" style={{color: 'var(--gn)'}}>
              {copyNotice}
            </div>
          )}
        </div>

        {wtMode === 'board' ? (
          <WeeklyTaskBoard
            cal={C}
            theme={activeTheme}
            isMobile={isMobile}
            weekStart={s0}
            onUpdateCal={onUpdateCal}
            onOpenDay={openDay}
          />
        ) : (
          <div
            className="dg wg"
            style={{
              gridTemplateColumns: isMobile
                ? '58px repeat(7, minmax(76px, 1fr))'
                : '84px repeat(7, minmax(96px, 1fr))',
              gridTemplateRows: `auto repeat(${n}, minmax(34px, 1fr))`,
            }}
          >
            {gridCols}
          </div>
        )}
      </div>
    );
  }

  // Multi-month Calendar View
  const [y0, m0] = calM.split('-').map(Number);
  const months: React.ReactNode[] = [];
  const today = todaySL();

  for (let i = 0; i < C.n; i++) {
    const dt = new Date(y0, m0 - 1 + i, 1);
    const y = dt.getFullYear();
    const m = dt.getMonth();
    const ws = C.ws;
    const off = (new Date(y, m, 1).getDay() - ws + 7) % 7;
    const dim = new Date(y, m + 1, 0).getDate();

    const blanks = Array.from({length: off}, (_, bi) => <i key={`b-${bi}`} />);
    const dayButtons = Array.from({length: dim}, (_, di) => {
      const d = di + 1;
      const k = dsy(y, m, d);
      const w = new Date(y, m, d).getDay();
      const has =
        (C.days[k] || []).length > 0 ||
        state.tasks.some((x) => x.d === k && !x.del);
      return (
        <button
          key={k}
          type="button"
          className={`dc${k === today ? ' td' : ''}${has ? ' hs' : ''}${
            C.wt && (w === 0 || w === 6) ? ' we' : ''
          }${k === state.exam ? ' ex' : ''}`}
          onClick={() => openDay(k)}
        >
          {d}
        </button>
      );
    });

    months.push(
      <div key={`${y}-${m}`} className="mc">
        <div className="mt">
          {y} · {SM[m]}
        </div>
        <div className="mg wk">
          {[0, 1, 2, 3, 4, 5, 6].map((wi) => (
            <span key={wi}>{WD[(wi + ws) % 7]}</span>
          ))}
        </div>
        <div className="mg">
          {blanks}
          {dayButtons}
        </div>
      </div>,
    );
  }

  const layout = isMobile
    ? (() => {
        const a: number[] = [];
        for (let i = 0; i < C.n; i += 2) a.push(Math.min(2, C.n - i));
        return a;
      })()
    : [[1], [2], [2, 1], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4]][C.n - 1];
  const mx = Math.max(...layout);
  let cursor = 0;

  return (
    <div className="cw" style={cwStyle}>
      <div className="cbar">
        {renderTabs()}
        <div className="row">
          <button
            type="button"
            className="btn s"
            onClick={() => {
              const d = new Date(y0, m0 - 1 - C.n, 1);
              onUpdateCal(
                (prev) => ({
                  ...prev,
                  m: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`,
                }),
                false,
              );
            }}
          >
            ‹
          </button>
          <input
            type="month"
            value={calM}
            onChange={(e) => {
              if (e.target.value) {
                onUpdateCal((prev) => ({...prev, m: e.target.value}), true);
              }
            }}
          />
          <button
            type="button"
            className="btn s"
            onClick={() => {
              const d = new Date(y0, m0 - 1 + C.n, 1);
              onUpdateCal(
                (prev) => ({
                  ...prev,
                  m: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`,
                }),
                false,
              );
            }}
          >
            ›
          </button>
          <button
            type="button"
            className="btn s"
            onClick={() =>
              onUpdateCal((prev) => {
                const copy = {...prev};
                delete copy.m;
                return copy;
              }, false)
            }
          >
            අද
          </button>
          <span className="mu">මාස</span>
          <button
            type="button"
            className="btn s"
            onClick={() =>
              onUpdateCal(
                (prev) => ({...prev, n: Math.max(1, prev.n - 1)}),
                true,
              )
            }
          >
            −
          </button>
          <b>{C.n}</b>
          <button
            type="button"
            className="btn s"
            onClick={() =>
              onUpdateCal(
                (prev) => ({...prev, n: Math.min(8, prev.n + 1)}),
                true,
              )
            }
          >
            ＋
          </button>
          <label className="mu flex items-center gap-1">
            සතිය{' '}
            <select
              value={C.ws}
              onChange={(e) =>
                onUpdateCal(
                  (prev) => ({...prev, ws: Number(e.target.value)}),
                  true,
                )
              }
            >
              <option value={0}>Sun</option>
              <option value={1}>Mon</option>
            </select>
          </label>
          <label className="mu flex items-center gap-1">
            <input
              type="checkbox"
              checked={Boolean(C.wt)}
              onChange={(e) =>
                onUpdateCal(
                  (prev) => ({...prev, wt: e.target.checked ? 1 : 0}),
                  true,
                )
              }
            />
            සති අන්ත
          </label>
          {renderBgAndHistoryControls(true)}
        </div>
      </div>

      <div className="cg">
        {layout.map((count, ri) => {
          const slice = months.slice(cursor, cursor + count);
          cursor += count;
          return (
            <div
              key={ri}
              className="cr"
              style={{'--mc': mx} as React.CSSProperties}
            >
              {slice}
            </div>
          );
        })}
      </div>
    </div>
  );
};
