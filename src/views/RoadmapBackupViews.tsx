import React, {useEffect, useRef, useState} from 'react';
import {WidgetToggleBar} from '../components/WidgetToggleBar';
import {DashboardWidgetKey, ScheduleState} from '../types/schedule';
import {handleTextareaKeyDown} from '../utils/keyboard';
import {
  daysBetween,
  getDefaultState,
  getStorageStats,
  normalizeState,
  pad2,
  todaySL,
  triggerJsonBackupDownload,
} from '../utils/storage';

interface RoadmapViewProps {
  state: ScheduleState;
  isMobile: boolean;
  embedded?: boolean;
  onUpdateRoadmap: (month: string, text: string) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

const ROADMAP_MONTHS = [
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

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  state,
  isMobile,
  embedded = false,
  onUpdateRoadmap,
  onToggleWidget,
}) => {
  const ms: string[] = [];
  for (let i = 0; i < 9; i++) {
    const d = new Date(2026, 11 + i, 1);
    ms.push(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`);
  }
  const cur = todaySL().slice(0, 7);
  const weeksLeft = Math.ceil(
    Math.max(daysBetween(todaySL(), state.exam), 0) / 7,
  );
  const plannedCount = ms.filter((m) => (state.road[m] || '').trim().length > 0).length;
  const plannedPct = Math.round((plannedCount / ms.length) * 100);

  return (
    <>
      {!embedded && <h1>9 මාස Roadmap</h1>}
      <WidgetToggleBar
        widgetKey="road"
        state={state}
        onToggle={onToggleWidget}
      />
      <div className="c">
        <div className="row sp" style={{marginBottom: 4}}>
          <span>
            {state.mode === 'p' || state.mode === 'w' ? 'ඉලක්කයට' : 'විභාගයට'} සති{' '}
            <b style={{fontVariantNumeric: 'tabular-nums'}}>{weeksLeft}</b>ක් ඉතිරියි
          </span>
          <span className="mu" style={{fontVariantNumeric: 'tabular-nums'}}>
            {plannedCount} / {ms.length} මාස සැලසුම් කර ඇත
          </span>
        </div>
        <div className="bar">
          <i style={{width: `${plannedPct}%`}} />
        </div>
      </div>

      <div className="road-grid">
        {ms.map((m) => {
          const [yStr, mStr] = m.split('-');
          const mLabel = ROADMAP_MONTHS[Number(mStr) - 1] || mStr;
          const isCur = m === cur;
          const isPast = m < cur;
          const hasText = (state.road[m] || '').trim().length > 0;
          return (
            <div
              key={m}
              className={`c road-card${isCur ? ' cur' : ''}${isPast ? ' past' : ''}`}
            >
              <div className="road-head">
                <div>
                  <b className="road-title">
                    {yStr} {mLabel}
                  </b>
                  <div className="mu road-sub">
                    {m}
                    {isCur ? ' · දැන් මාසය' : isPast ? ' · පසුගිය' : ''}
                  </div>
                </div>
                {hasText && (
                  <span className="road-filled" title="සටහන් ඇත">
                    ✓
                  </span>
                )}
              </div>
              <textarea
                className="road-ta"
                value={state.road[m] || ''}
                onChange={(e) => onUpdateRoadmap(m, e.target.value)}
                onKeyDown={(e) =>
                  handleTextareaKeyDown(e, {
                    isMobile,
                    value: state.road[m] || '',
                    onChange: (val) => onUpdateRoadmap(m, val),
                  })
                }
                placeholder="මේ මාසයේ ප්‍රධාන ඉලක්ක ලියන්න..."
              />
            </div>
          );
        })}
      </div>
    </>
  );
};

interface BackupViewProps {
  state: ScheduleState;
  isMobile: boolean;
  scrollToImportance?: boolean;
  onDidScrollImportance?: () => void;
  onMarkExported: () => void;
  onReplaceState: (next: ScheduleState) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

export const BackupView: React.FC<BackupViewProps> = ({
  state,
  isMobile,
  scrollToImportance,
  onDidScrollImportance,
  onMarkExported,
  onReplaceState,
  onToggleWidget,
}) => {
  const [jsonText, setJsonText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const importanceRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!scrollToImportance) return;
    const t = window.setTimeout(() => {
      importanceRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
      onDidScrollImportance?.();
    }, 120);
    return () => window.clearTimeout(t);
  }, [scrollToImportance, onDidScrollImportance]);

  const storageStats = getStorageStats();
  const usedKB = (storageStats.usedBytes / 1024).toFixed(1);
  const usedDisplay =
    storageStats.usedBytes >= 1024 * 1024
      ? `${(storageStats.usedBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${usedKB} KB`;
  const healthColor =
    storageStats.percent >= 85
      ? 'var(--rd)'
      : storageStats.percent >= 65
        ? 'var(--am)'
        : 'var(--gn)';

  const handleExport = () => {
    try {
      const payload = triggerJsonBackupDownload(state);
      onMarkExported();
      setJsonText(payload);
      setStatusMsg('Backup JSON ෆයිල් එක බාගත වුණා සහ clipboard එකට copy වුණා.');
    } catch {
      const payload = JSON.stringify({...state, lb: Date.now()});
      onMarkExported();
      setJsonText(payload);
      setStatusMsg('Backup JSON එක පහළ කොටුවේ සකස් කළා.');
    }
  };

  const applyImportedJson = (raw: string) => {
    try {
      const parsed = JSON.parse(raw);
      onReplaceState(normalizeState(parsed));
      setStatusMsg('Import සාර්ථකයි! ඔබගේ සියලු දත්ත ඇප් එකට පූරණය විය.');
    } catch {
      setStatusMsg('JSON format එක වැරදියි. කරුණාකර නිවැරදි UnyZERO backup ෆයිල් එකක් දමන්න.');
    }
  };

  const handleFileUpload = (file: File) => {
    const fr = new FileReader();
    fr.onload = () => {
      const content = String(fr.result || '');
      setJsonText(content);
      applyImportedJson(content);
    };
    fr.readAsText(file);
  };

  const handleWipe = () => {
    if (window.confirm('සියල්ල මැකෙනවා!') && window.confirm('ඇත්තටම?')) {
      onReplaceState(getDefaultState());
      setJsonText('');
      setStatusMsg('සියලු දත්ත මකා දමන ලදී.');
    }
  };

  return (
    <>
      <h1>Settings &amp; Backup</h1>
      <WidgetToggleBar
        widgetKey="bak"
        state={state}
        onToggle={onToggleWidget}
      />

      <div className="c">
        <h2>Backup &amp; GitHub Web ↔ App Sync</h2>
        <p className="mu">
          Export කරලා JSON ෆයිල් එක ආරක්ෂිතව තියාගන්න (මසකට වරක් හෝ නිතර).
          <br />
          <b>unyzero.github.io/schedules/</b> වෙබ් පිටුවෙන් Export කළ{' '}
          <code>.json</code> ෆයිල් එක මෙතනින් Import කළ විට ඔබගේ සියලු දත්ත
          සෘජුවම මේ ඇප් එකට පැමිණේ.
        </p>
        <div className="row">
          <button type="button" className="btn" onClick={handleExport}>
            Export (.json)
          </button>
          <button
            type="button"
            className="btn s"
            onClick={() => fileRef.current?.click()}
          >
            📂 Import File (.json)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileUpload(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn s"
            onClick={() => applyImportedJson(jsonText)}
          >
            Import Text
          </button>
        </div>
        {statusMsg && (
          <p className="mu" style={{color: 'var(--gn)', marginBottom: 8}}>
            {statusMsg}
          </p>
        )}
        <textarea
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          onKeyDown={(e) =>
            handleTextareaKeyDown(e, {
              isMobile,
              value: jsonText,
              onChange: setJsonText,
            })
          }
          placeholder="Backup JSON මෙතනට paste කරන්න..."
          style={{minHeight: 140}}
        />
      </div>

      <div className="c">
        <div className="row sp" style={{marginBottom: 4}}>
          <h2 style={{margin: 0}}>📊 Storage Health</h2>
          <span style={{fontWeight: 700, color: healthColor}}>
            {storageStats.percent}%
          </span>
        </div>
        <div className="row sp" style={{marginBottom: 4}}>
          <span className="mu">භාවිතා වී ඇති ඉඩ: {usedDisplay} / 5.0 MB</span>
          <span className="mu">
            {storageStats.percent >= 85
              ? 'ඉඩ පිරෙමින් පවතී'
              : storageStats.percent >= 65
                ? 'සාමාන්‍යයි (Backup කරන්න)'
                : 'හොඳ මට්ටමේ පවතී'}
          </span>
        </div>
        <div className="bar">
          <i style={{width: `${storageStats.percent}%`, background: healthColor}} />
        </div>
        <p className="mu" style={{marginTop: 8, marginBottom: 0, fontSize: 12.5, lineHeight: 1.55}}>
          මෙවැනි 100% offline ලෙස device එකේම දත්ත රඳවා ගන්නා ඇප් එකකට බ්‍රව්සරයෙන්
          ලැබෙන උපරිම offline storage සීමාව <b>5 MB</b> වේ (පසුබිම් පින්තූර හා
          Custom audio ගොනු ස්වයංක්‍රීයව කුඩා කර සුරකින නිසා මෙම ඉඩ දිගු කාලයක්
          ප්‍රමාණවත් වේ).
        </p>
      </div>

      <div id="backup-importance" ref={importanceRef} className="c">
        <h2>📌 බැකප් කිරීමේ වැදගත්කම</h2>
        <ul
          className="mu"
          style={{
            marginTop: 0,
            marginBottom: 10,
            paddingLeft: 18,
            fontSize: 12.5,
            lineHeight: 1.55,
          }}
        >
          <li>
            ඔබගේ සියලු දත්ත (Syllabus, Calendar, Mistakes, Tricks, Profile)
            සුරැකෙන්නේ ඔබගේ Device එකේ Browser Storage තුළමය (Server එකක නොවේ).
          </li>
          <li>
            Browser data / Cache clear කිරීම, ඇප් Uninstall කිරීම හෝ Device
            reset / මාරුවීම වැනි අවස්ථාවලදී මෙහි දත්ත මැකී යා හැක.
          </li>
          <li>
            මසකට වරක් <code>Export (.json)</code> කර Drive හෝ Telegram වැනි
            තැනක තබාගැනීමෙන් ඕනෑම වෙලාවක සියලු දත්ත ආපසු Import කළ හැක.
          </li>
        </ul>
        <div style={{fontSize: 12.5, lineHeight: 1.55}}>
          <div style={{fontStyle: 'italic', color: 'var(--tx)'}}>
            ප්‍රශ්නය: නව Backup එක Download කළ පසු කලින් තබාගත් පැරණි Backup
            versions ඉවත් කළ හැකිද?
            <br />
            පිළිතුර: ඔව්, පැරණි Backup versions ආරක්ෂිතව ඉවත් (Delete) කරන්න
            පුළුවන්. Export කිරීමෙන් ඇප් එකේ දැනට ඇති දත්ත මැකෙන්නේද නැත.
          </div>
          <div className="mu" style={{marginTop: 5, fontSize: 12.5}}>
            <span style={{fontWeight: 500, color: 'var(--tx)'}}>හේතුව:- </span>
            <span style={{fontWeight: 500}}>
              සෑම නව <code>.json</code> Backup ෆයිල් එකකම එම මොහොත දක්වා ඇති
              සම්පූර්ණ දත්ත (Full Snapshot) අඩංගු වන නිසා පැරණි ෆයිල් තබාගැනීම
              අවශ්‍ය නොවේ.
            </span>
          </div>
        </div>
      </div>

      <div style={{marginTop: 8}}>
        <button type="button" className="btn s btn-wipe" onClick={handleWipe}>
          ⚠ සියලු දත්ත මකන්න
        </button>
      </div>
    </>
  );
};
