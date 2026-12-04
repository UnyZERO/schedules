import React, {useEffect, useMemo, useState} from 'react';
import {WidgetToggleBar} from '../components/WidgetToggleBar';
import {YTPlayerInstance} from '../components/YouTubeMiniPlayer';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {
  AlarmToneId,
  CountdownItem,
  DashboardWidgetKey,
  ScheduleState,
} from '../types/schedule';
import {
  BUILTIN_ALARM_TONES,
  playAlarmTone,
  stopAlarmPreview,
} from '../utils/sound';
import {
  formatStopwatch,
  formatTimer,
  pad2,
  todaySL,
} from '../utils/storage';

interface TimerViewProps {
  state: ScheduleState;
  timerLeft: number;
  timerRunning: boolean;
  onSetTimerPreset: (minutes: number, isFocus: boolean) => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  swElapsed: number;
  swRunning: boolean;
  swLaps: number[];
  onToggleSw: () => void;
  onLapSw: () => void;
  onResetSw: () => void;
  onAddSwToStudy: () => void;
  musicMode: 'all' | 'one' | 'shuf';
  playerRef: React.MutableRefObject<YTPlayerInstance | null>;
  onSetMusicUrl: (u: string) => void;
  onCycleMusicMode: () => void;
  onAddCountdown: (n: string, t: string) => void;
  onUpdateCountdown: (id: string, patch: Partial<CountdownItem>) => void;
  onSoftDeleteCountdown: (id: string) => void;
  onRestoreCountdown: (id: string) => void;
  onKillCountdown: (id: string) => void;
  onSetClockTz: (tz: string) => void;
  onSetAlarmTone: (tone: AlarmToneId) => void;
  onSetCustomAlarm: (audioDataUrl?: string, audioName?: string) => void;
  onOfflinePlayAttempt: () => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
}

const MML: Record<'all' | 'one' | 'shuf', string> = {
  all: '🔁 All repeat',
  one: '🔂 Repeat one',
  shuf: '🔀 Shuffle',
};

const CLOCK_ZONES: Array<{tz: string; label: string}> = [
  {tz: 'Asia/Colombo', label: '🇱🇰 Sri Lanka (Colombo)'},
  {tz: 'Asia/Kolkata', label: '🇮🇳 India (IST)'},
  {tz: 'Asia/Dubai', label: '🇦🇪 UAE (Dubai)'},
  {tz: 'Asia/Singapore', label: '🇸🇬 Singapore'},
  {tz: 'Asia/Tokyo', label: '🇯🇵 Japan (Tokyo)'},
  {tz: 'Asia/Seoul', label: '🇰🇷 South Korea (Seoul)'},
  {tz: 'Australia/Sydney', label: '🇦🇺 Australia (Sydney)'},
  {tz: 'Europe/London', label: '🇬🇧 UK (London)'},
  {tz: 'Europe/Paris', label: '🇫🇷 Europe (Paris)'},
  {tz: 'America/New_York', label: '🇺🇸 USA (New York)'},
  {tz: 'America/Los_Angeles', label: '🇺🇸 USA (Los Angeles)'},
  {tz: 'UTC', label: '🌐 UTC'},
];

export const TimerView: React.FC<TimerViewProps> = ({
  state,
  timerLeft,
  timerRunning,
  onSetTimerPreset,
  onToggleTimer,
  onResetTimer,
  swElapsed,
  swRunning,
  swLaps,
  onToggleSw,
  onLapSw,
  onResetSw,
  onAddSwToStudy,
  musicMode,
  playerRef,
  onSetMusicUrl,
  onCycleMusicMode,
  onAddCountdown,
  onUpdateCountdown,
  onSoftDeleteCountdown,
  onRestoreCountdown,
  onKillCountdown,
  onSetClockTz,
  onSetAlarmTone,
  onSetCustomAlarm,
  onOfflinePlayAttempt,
  onToggleWidget,
}) => {
  const isOnline = useOnlineStatus();
  const [tab, setTab] = useState<'cd' | 'sw'>('cd');
  const [hours, setHours] = useState('');
  const [mins, setMins] = useState('');
  const [musicInput, setMusicInput] = useState(state.music || '');
  const [cdName, setCdName] = useState('');
  const [cdTime, setCdTime] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [alarmError, setAlarmError] = useState<string | null>(null);

  const activeTz = state.clockTz || 'Asia/Colombo';
  const activeTone: AlarmToneId = state.alarmTone || 'bell';

  const handleCustomAudioUpload = (file: File) => {
    setAlarmError(null);
    if (file.size > 520 * 1024) {
      setAlarmError('Audio file එක 500 KB ට වඩා කුඩා එකක් තෝරන්න (Storage ඉඩ රැකගැනීමට).');
      return;
    }
    const fr = new FileReader();
    fr.onload = () => {
      const dataUrl = String(fr.result || '');
      if (dataUrl.length > 720 * 1024) {
        setAlarmError('Audio file එක විශාල වැඩියි. කෙටි alert ශබ්දයක් තෝරන්න.');
        return;
      }
      onSetCustomAlarm(dataUrl, file.name);
      onSetAlarmTone('custom');
    };
    fr.readAsDataURL(file);
  };

  useEffect(() => {
    setMusicInput(state.music || '');
  }, [state.music]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const worldClock = useMemo(() => {
    const d = new Date(nowMs);
    try {
      const timeText = new Intl.DateTimeFormat('en-US', {
        timeZone: activeTz,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(d);
      const dateText = new Intl.DateTimeFormat('en-US', {
        timeZone: activeTz,
        weekday: 'long',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(d);
      return {timeText, dateText};
    } catch {
      return {
        timeText: d.toLocaleTimeString(),
        dateText: d.toDateString(),
      };
    }
  }, [nowMs, activeTz]);

  const applyCustomTimer = () => {
    const total = (Number(hours) || 0) * 60 + (Number(mins) || 0);
    if (total > 0) onSetTimerPreset(total, true);
  };

  const getCountdownParts = (targetStr: string) => {
    const targetMs = new Date(`${targetStr}+05:30`).getTime();
    if (isNaN(targetMs)) {
      return {invalid: true, expired: false, days: 0, h: 0, m: 0, s: 0};
    }
    const diffSec = Math.floor((targetMs - nowMs) / 1000);
    if (diffSec <= 0) {
      return {invalid: false, expired: true, days: 0, h: 0, m: 0, s: 0};
    }
    return {
      invalid: false,
      expired: false,
      days: Math.floor(diffSec / 86400),
      h: Math.floor((diffSec % 86400) / 3600),
      m: Math.floor((diffSec % 3600) / 60),
      s: diffSec % 60,
    };
  };

  const submitCountdown = () => {
    if (!cdName.trim() || !cdTime) return;
    onAddCountdown(cdName.trim(), cdTime);
    setCdName('');
    setCdTime('');
  };

  const handlePlayMusic = () => {
    if (!isOnline) {
      onOfflinePlayAttempt();
      return;
    }
    onSetMusicUrl(musicInput);
  };

  const handleTogglePlayPause = () => {
    if (!isOnline) {
      onOfflinePlayAttempt();
      return;
    }
    try {
      if (playerRef.current?.getPlayerState() === 1) {
        playerRef.current.pauseVideo();
      } else {
        playerRef.current?.playVideo();
      }
    } catch {
      // ignore
    }
  };

  return (
    <>
      <h1>Clock</h1>
      <WidgetToggleBar
        widgetKey="tim"
        state={state}
        onToggle={onToggleWidget}
      />

      <div className="c">
        <div className="row sp">
          <h2>🕒 Live Clock</h2>
          <select
            value={activeTz}
            aria-label="Select country timezone"
            onChange={(e) => onSetClockTz(e.target.value)}
            style={{maxWidth: '100%'}}
          >
            {CLOCK_ZONES.map((z) => (
              <option key={z.tz} value={z.tz}>
                {z.label}
              </option>
            ))}
          </select>
        </div>
        <div
          className="tm"
          style={{fontSize: 'clamp(34px, 6vw, 56px)', margin: '6px 0 4px'}}
        >
          {worldClock.timeText}
        </div>
        <div className="mu" style={{textAlign: 'center'}}>
          {worldClock.dateText}
        </div>
      </div>

      <div className="row">
        <button
          type="button"
          className={`btn ${tab === 'cd' ? '' : 's'}`}
          onClick={() => setTab('cd')}
        >
          Countdown
        </button>
        <button
          type="button"
          className={`btn ${tab === 'sw' ? '' : 's'}`}
          onClick={() => setTab('sw')}
        >
          Stopwatch
        </button>
      </div>

      {tab === 'cd' ? (
        <div className="c">
          <div className="row" style={{justifyContent: 'center'}}>
            <button
              type="button"
              className="btn s"
              onClick={() => onSetTimerPreset(25, true)}
            >
              Focus 25
            </button>
            <button
              type="button"
              className="btn s"
              onClick={() => onSetTimerPreset(50, true)}
            >
              Focus 50
            </button>
            <button
              type="button"
              className="btn s"
              onClick={() => onSetTimerPreset(5, false)}
            >
              Break 5
            </button>
            <input
              type="number"
              min="0"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="පැය"
              style={{width: 70}}
            />
            <input
              type="number"
              min="0"
              value={mins}
              onChange={(e) => setMins(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applyCustomTimer();
              }}
              placeholder="මිනිත්තු"
              style={{width: 90}}
            />
            <button type="button" className="btn s" onClick={applyCustomTimer}>
              Set
            </button>
          </div>
          <div className="tm" id="tm">
            {formatTimer(timerLeft)}
          </div>
          <div className="row" style={{justifyContent: 'center'}}>
            <button type="button" className="btn" onClick={onToggleTimer}>
              {timerRunning ? 'Pause' : 'Start'}
            </button>
            <button type="button" className="btn s" onClick={onResetTimer}>
              Reset
            </button>
          </div>
          <p className="mu" style={{textAlign: 'center'}}>
            අද පාඩම්: {state.study[todaySL()] || 0} min · Focus ඉවර වුණාම auto
            එකතු වෙනවා
          </p>
        </div>
      ) : (
        <div className="c">
          <div className="tm" id="sw">
            {formatStopwatch(swElapsed)}
          </div>
          <div className="row" style={{justifyContent: 'center'}}>
            <button type="button" className="btn" onClick={onToggleSw}>
              {swRunning ? 'Pause' : 'Start'}
            </button>
            <button type="button" className="btn s" onClick={onLapSw}>
              Lap
            </button>
            <button type="button" className="btn s" onClick={onResetSw}>
              Reset
            </button>
            <button type="button" className="btn s" onClick={onAddSwToStudy}>
              පාඩම් කාලයට එකතු
            </button>
          </div>
          {swLaps.map((l, i) => (
            <div key={i} className="it">
              <span className="tt">Lap {i + 1}</span>
              <span>{formatStopwatch(l)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="c">
        <h2>🎵 Music (YouTube)</h2>
        <div className="row">
          <input
            value={musicInput}
            onChange={(e) => setMusicInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handlePlayMusic();
            }}
            placeholder="Playlist / video link"
            style={{flex: 1, minWidth: 180}}
          />
          <button
            type="button"
            className="btn"
            onClick={handlePlayMusic}
          >
            Play
          </button>
          <button
            type="button"
            className="btn s"
            onClick={() => {
              setMusicInput('');
              onSetMusicUrl('');
            }}
          >
            Stop
          </button>
          <button
            type="button"
            className="btn s"
            onClick={() => {
              if (!isOnline) {
                onOfflinePlayAttempt();
                return;
              }
              try {
                playerRef.current?.previousVideo();
              } catch {
                // ignore
              }
            }}
          >
            ⏮
          </button>
          <button
            type="button"
            className="btn s"
            onClick={handleTogglePlayPause}
          >
            ⏯
          </button>
          <button
            type="button"
            className="btn s"
            onClick={() => {
              if (!isOnline) {
                onOfflinePlayAttempt();
                return;
              }
              try {
                playerRef.current?.nextVideo();
              } catch {
                // ignore
              }
            }}
          >
            ⏭
          </button>
          <button type="button" className="btn s" onClick={onCycleMusicMode}>
            {MML[musicMode]}
          </button>
          <a
            className="btn s"
            href="https://music.youtube.com"
            target="_blank"
            rel="noopener noreferrer"
            style={{textDecoration: 'none'}}
          >
            Open YT Music
          </a>
        </div>
        <p className="mu">
          YouTube Music හෝම්පේජ් එක කෙලින්ම ඇතුළත දාන්න YouTube ඉඩ දෙන්නෙ නෑ.
          ඔයාගේ playlist link එක paste කළාම පහළ දකුණේ player එකෙන් play
          වෙනවා, පිටු මාරු කළත් නතර වෙන්නෙ නෑ.
        </p>
      </div>

      <div className="c">
        <h2>🔔 Timer Alert Ringtone</h2>
        <div className="row">
          <select
            value={activeTone}
            aria-label="Select timer completion ringtone"
            onChange={(e) => onSetAlarmTone(e.target.value as AlarmToneId)}
            style={{flex: 1, minWidth: 160}}
          >
            {BUILTIN_ALARM_TONES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
            {state.customAlarmAudio && (
              <option value="custom">
                🎵 Custom ({state.customAlarmName || 'My Ringtone'})
              </option>
            )}
          </select>
          <button
            type="button"
            className="btn s"
            onClick={() => playAlarmTone(activeTone, state.customAlarmAudio)}
          >
            ▶ Test
          </button>
          {activeTone === 'custom' && (
            <button type="button" className="btn s" onClick={stopAlarmPreview}>
              ⏹
            </button>
          )}
          <label className="btn s" style={{cursor: 'pointer'}}>
            📁 Custom Audio
            <input
              type="file"
              accept="audio/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleCustomAudioUpload(f);
                e.target.value = '';
              }}
            />
          </label>
          {state.customAlarmAudio && (
            <button
              type="button"
              className="rs"
              onClick={() => {
                stopAlarmPreview();
                onSetCustomAlarm(undefined, undefined);
                if (activeTone === 'custom') onSetAlarmTone('bell');
              }}
            >
              Clear ✕
            </button>
          )}
        </div>
        {alarmError && (
          <p className="mu" style={{color: 'var(--rd)', marginBottom: 6}}>
            {alarmError}
          </p>
        )}
        <p className="mu" style={{margin: 0}}>
          Countdown එක 00:00 වූ විට මෙම ringtone එක 100% offline නාද වේ.
          {state.customAlarmName
            ? ` තෝරාගත් ගොනුව: ${state.customAlarmName}`
            : ' කැමති නම් 500 KB ට අඩු audio file එකක් වුවත් දාගන්න පුළුවන්.'}
        </p>
      </div>

      <div className="c">
        <h2>⏳ My Countdowns</h2>
        <div className="cdn-form">
          <input
            value={cdName}
            onChange={(e) => setCdName(e.target.value)}
            placeholder="නම (උදා: Trip, Interview)"
            style={{flex: '1 1 160px', minWidth: 0}}
          />
          <input
            type="datetime-local"
            value={cdTime}
            onChange={(e) => setCdTime(e.target.value)}
            style={{flex: '1 1 170px', minWidth: 0}}
          />
          <button type="button" className="btn" onClick={submitCountdown}>
            ＋ එකතු
          </button>
        </div>
        {state.cdn.length ? (
          <div className="cdn-grid">
            {state.cdn.map((x) => {
              const isEd = editingId === x.id;
              const parts = getCountdownParts(x.t);
              return (
                <div
                  key={x.id}
                  className={`cdn-card${x.del ? ' del' : ''}${
                    parts.expired && !x.del ? ' done' : ''
                  }`}
                >
                  <div className="cdn-head">
                    <div className="cdn-meta">
                      {!isEd && (
                        <>
                          <b className="cdn-title">{x.n}</b>
                          <div className="mu cdn-date">
                            {x.t ? x.t.replace('T', ' · ') : '–'}
                          </div>
                        </>
                      )}
                    </div>
                    <div className="cdn-actions">
                      {x.del ? (
                        <>
                          <button
                            type="button"
                            className="ic"
                            title="Restore"
                            onClick={() => onRestoreCountdown(x.id)}
                          >
                            ↩
                          </button>
                          <button
                            type="button"
                            className="ic"
                            title="Permanent delete"
                            onClick={() => onKillCountdown(x.id)}
                          >
                            ⛔
                          </button>
                        </>
                      ) : isEd ? (
                        <>
                          <button
                            type="button"
                            className="ic sv2"
                            onClick={() => setEditingId(null)}
                          >
                            ✔ Save
                          </button>
                          <button
                            type="button"
                            className="ic"
                            title="Delete"
                            onClick={() => {
                              setEditingId(null);
                              onSoftDeleteCountdown(x.id);
                            }}
                          >
                            🗑
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="ic"
                          title="Edit"
                          onClick={() => setEditingId(x.id)}
                        >
                          ✎
                        </button>
                      )}
                    </div>
                  </div>

                  {isEd ? (
                    <div className="cdn-edit-fields">
                      <input
                        value={x.n}
                        placeholder="නම"
                        onChange={(e) =>
                          onUpdateCountdown(x.id, {n: e.target.value})
                        }
                      />
                      <input
                        type="datetime-local"
                        value={x.t}
                        onChange={(e) =>
                          onUpdateCountdown(x.id, {t: e.target.value})
                        }
                      />
                    </div>
                  ) : parts.invalid ? (
                    <div className="mu">–</div>
                  ) : parts.expired ? (
                    <div className="cdn-expired">✓ කාලය සම්පූර්ණයි</div>
                  ) : (
                    <div className="cdn-live">
                      <div>
                        <b>{parts.days}</b>
                        <small>දින</small>
                      </div>
                      <i>:</i>
                      <div>
                        <b>{pad2(parts.h)}</b>
                        <small>පැය</small>
                      </div>
                      <i>:</i>
                      <div>
                        <b>{pad2(parts.m)}</b>
                        <small>මිනි</small>
                      </div>
                      <i>:</i>
                      <div>
                        <b>{pad2(parts.s)}</b>
                        <small>තත්</small>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mu">තවම නෑ</div>
        )}
      </div>
    </>
  );
};
