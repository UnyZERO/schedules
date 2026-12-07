import React, {useState} from 'react';
import {MonthlyBackupBanner} from '../components/MonthlyBackupBanner';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {
  AppMode,
  DashboardWidgetKey,
  ScheduleState,
} from '../types/schedule';
import {
  compressImageFile,
  getAllRoots,
  getLeaves,
  getPaperAverage,
  gradeFromPercent,
  hasNoSubjects,
  isWidgetShown,
  WIDGET_LABELS,
} from '../utils/storage';

const HOWTO_VID = 'https://www.youtube.com/embed/KJF20p87n1s?rel=0';

interface HowToUseViewProps {
  mode: AppMode;
  onOfflinePlayAttempt: () => void;
}

export const HowToUseView: React.FC<HowToUseViewProps> = ({
  mode,
  onOfflinePlayAttempt,
}) => {
  const isOnline = useOnlineStatus();
  const isPersonal = mode === 'p';
  const isPro = mode === 'w';

  const guideItems: Array<[string, string]> = isPro
    ? [
        [
          '🏠 Dashboard & Word Counter',
          'සාරාංශය, ඉක්මන් ටාස්ක්, සහ පහළ තීරුවෙන් Paste කළ text එකක Words/Chars ගණන ක්ෂණිකව බැලීම (save නොවේ).',
        ],
        [
          '📝 Scripts',
          'Rich-text editor: Bold/Headings/Lists, Zoom (50–250%), 📋 Copy, ⬇ .docx (Word) සහ ⬇ PDF export.',
        ],
        [
          '🔗 Links',
          'වැදගත් links එකතු කර 📌 Pin කර තබාගැනීම හා ✎ මගින් Edit / ✔ Save / 🗑 Delete කිරීම.',
        ],
        [
          '💻 Code',
          'Line numbers, Tab indent, Find & Replace (Ctrl+F), Drag & Drop, Live Preview සහ ⬇ .html download.',
        ],
        [
          '📅 Calendar / 🗓 Time Table',
          'දවසක් එබුවාම පැය 24 කාලසටහන: ⇅ ඇද එකතු/කැඩීම, 🎨 පාට, ＋ ටාස්ක් සහ සතිපතා කාලසටහන.',
        ],
        [
          '🧭 Project Flow (Tasks + Roadmap)',
          'Active Projects, Clients, Admin Tasks ගස + මාස 9 Roadmap එකම තැනින්.',
        ],
        [
          '🗒 Scratchpad',
          'අමතර සටහන් (Edit/Save/Delete), 5 MB Storage Cleanup උපදෙස් සහ Saved Scripts/Code කළමනාකරණය.',
        ],
        [
          '💰 Money',
          'ආදායම්/වියදම් සටහන් කිරීම සහ ඉතිරිය auto ගණනය.',
        ],
        [
          '⏱ Clock',
          'රටවල් අනුව Live Clock (ශ්‍රී ලංකාව default), Focus Countdown + Alert tones, Stopwatch, Countdowns, YT Music.',
        ],
        ['⚙ Backup', 'Export/Import JSON ෆයිල් — මසකට වරක් හෝ නිතර ගන්න.'],
        [
          '👤 Edit Profile',
          'නම, ඉලක්ක දිනය, background, glow, widgets සහ Version switch.',
        ],
        [
          '📬 Contact Us!',
          'UnyZERO නිල වෙබ් අඩවි හා Telegram සෘජු සහාය සම්බන්ධතා.',
        ],
      ]
    : [
        [
          '🏠 Dashboard',
          'සාරාංශය, ඉක්මන් ටාස්ක් add/tick, සහ 📍 බොත්තමෙන් widgets එකතු/ඉවත් කිරීම.',
        ],
        [
          '📅 Calendar / 🗓 Time Table',
          'දවසක් එබුවාම පැය 24 කාලසටහන: ⇅ ඇද එකතු/කැඩීම, 🎨 පාට, ＋ ටාස්ක්.',
        ],
        [
          isPersonal ? '🌱 Growth (Goals + Habits)' : '📚 Syllabus',
          isPersonal
            ? 'Goals කළමනාකරණය සහ දින 7 Habits 🔥 streak එකට එකම තැනින්.'
            : '✎ නම/notes/link, ＋ අනු කොටස්, status බොත්තමෙන් 3/7/21d revise.',
        ],
        ['✅ Planner', 'ටාස්ක් එකතු කිරීම. 🗑 රතු ඉර, ↩ ආපහු, ⛔ සදහටම මකන්න.'],
        [
          isPersonal ? '💰 Money' : '📝 Papers',
          isPersonal
            ? 'ආදායම්/වියදම් සටහන් කිරීම සහ ඉතිරිය auto ගණනය.'
            : 'Paper ලකුණු, Grade සහ වර්ධන ප්‍රස්තාරය.',
        ],
        [
          isPersonal ? '🗒 Notes' : '🗄 Study Vault (Tricks + Mistakes)',
          isPersonal
            ? 'ඉක්මන් notes, ideas සහ search.'
            : 'Tricks/Formulas සහ Mistake Notebook එකම තැනකින්.',
        ],
        [
          '⏱ Clock',
          'රටවල් අනුව Live Clock (ශ්‍රී ලංකාව default), Focus Countdown, Stopwatch, Countdowns, YT Music.',
        ],
        ['🗺 Roadmap', 'මාසයෙන් මාසයට 9 මාස ඉලක්ක සටහන්.'],
        ['⚙ Backup', 'Export/Import JSON ෆයිල් — මසකට වරක් හෝ නිතර ගන්න.'],
        [
          '👤 Edit Profile',
          'නම, විභාග/ඉලක්ක දිනය, background, glow, widgets සහ Version switch.',
        ],
        [
          '📬 Contact Us!',
          'UnyZERO නිල වෙබ් අඩවි හා Telegram සෘජු සහාය සම්බන්ධතා.',
        ],
        [
          '📱 Phone menu',
          '☰ එබුවාම menu එක. ඔබාගෙන පහළට ඇද අතහැරියාම ඒ section එක ඇරේ.',
        ],
        [
          '⌨ Keyboard & Save',
          'PC: Enter = Save · Ctrl+Enter = නව පේළියක්. Phone: Enter = නව පේළිය · Save බොත්තම පහළින්.',
        ],
      ];

  const faqItems: Array<[string, string]> = [
    [
      'මගේ දත්ත පිටට (server එකකට) යනවද?',
      'නෑ. ඔයා ලියන/දාන හැම දෙයක්ම save වෙන්නේ ඔයාගේම device එකේ browser/app storage එකේ (localStorage). මේ ඇප් එකට server database එකක් හෝ login එකක් නෑ.',
    ],
    [
      'හදපු කෙනාට (UnyZERO) මගේ දත්ත බලන්න පුළුවන්ද?',
      'නෑ. පාවිච්චි කරන කෙනාගේ device එකේ තියෙන දත්ත කියවන්න කාටවත් ක්‍රමයක් නෑ, ඒවා server එකකට යන්නෙත් නෑ.',
    ],
    [
      'වෙන කෙනෙක්ට මගේ දත්ත බලන්න පුළුවන්ද?',
      'ඒ device එකේ ඒ app/browser profile එක පාවිච්චි කරන කෙනෙක්ට පමණයි. පොදු/වෙන කෙනෙකුගේ පරිගණකයක පාවිච්චි කළොත් අවසානයේ Backup ගෙන දත්ත මකන්න.',
    ],
    [
      'Offline භාවිතය ක්‍රියාත්මක වෙන්නේ කොහොමද?',
      'ඇප් එක Install කළ පසු (හෝ එක් වරක් open කළ පසු) Service Worker මගින් සියලුම පිටු, code සහ අකුරු device එකේ cache වේ. ඉන්පසු data නැතුවම offline ලෙස භාවිතා කළ හැක.',
    ],
    [
      'බාහිර සේවා මොනවද පාවිච්චි කරන්නේ?',
      'Google Fonts (offline cache වේ) සහ YouTube (How to Use වීඩියෝව, Clock පිටුවේ music player — මේ දෙකට පමණක් online සම්බන්ධතාවය අවශ්‍ය වේ). ඔයාගේ Planner/Money/Notes දත්ත පිටට යන්නෙ නෑ.',
    ],
    [
      'ආරක්ෂාව වැඩි කරගන්නේ කොහොමද?',
      'Password හෝ බැංකු අංක වගේ ඉතා රහස් දේවල් මෙහි ලියන්න එපා. Backup JSON ෆයිල් එකේ ඔයාගේ සියලු දත්ත තියෙනවා, ඒක පෞද්ගලිකව තියාගන්න. Device එකට screen lock එකක් දාන්න.',
    ],
    [
      'දත්ත නැති වෙන්නේ කවදාද?',
      'App/Browser data clear කළොත් හෝ ඇප් එක uninstall කළොත්. ඒ නිසා සතියකට සැරයක් Backup Export (.json) එකක් ගන්න. නැවත install කළ විට Backup Import මගින් සියල්ල ගත හැක.',
    ],
  ];

  return (
    <>
      <h1>How to Use</h1>
      <div className="c">
        <h2>How to Use this App Easily</h2>
        <div className="vw">
          {isOnline ? (
            <iframe
              src={HOWTO_VID}
              title="YouTube video player"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              className="vw-offline-btn"
              onClick={onOfflinePlayAttempt}
              aria-label="Play video"
            >
              <span className="vw-play-circle">▶</span>
              <span className="vw-play-label">How to Use — UnyZERO Schedules</span>
            </button>
          )}
        </div>
      </div>

      <div className="c">
        <h2>Offline App Install</h2>
        <p className="mu">
          මෙම ඇප් එක ඔබගේ දුරකථනයේ හෝ පරිගණකයේ Install කරගත් පසු data
          නැතුවම offline ලෙස භාවිතා කළ හැක. (කැමති නම් පමණක් Install කරගන්න.)
        </p>
        <PWAInstallButton showFallbackInfo />
      </div>

      <h2 style={{margin: '14px 0 8px'}}>📘 ඉක්මන් මාර්ගෝපදේශය</h2>
      <div className="guide-grid">
        {guideItems.map(([title, desc]) => (
          <details key={title} className="c guide-compact">
            <summary>
              <b>{title}</b>
            </summary>
            <p className="mu">{desc}</p>
          </details>
        ))}
      </div>

      <h2 style={{margin: '16px 0 10px'}}>
        🔒 Privacy &amp; Safety — ප්‍රශ්න සහ පිළිතුරු
      </h2>
      {faqItems.map(([q, a]) => (
        <details key={q} className="c">
          <summary>
            <b>{q}</b>
          </summary>
          <p className="mu">{a}</p>
        </details>
      ))}

      <h2 style={{margin: '18px 0 10px'}}>📜 Usage Notice</h2>
      <div className="c" style={{borderColor: 'rgba(215, 31, 53, 0.35)'}}>
        <p style={{marginTop: 0, marginBottom: 10, fontSize: 12.5, lineHeight: 1.6}}>
          සත්‍ය වශයෙන්ම ඉගෙනීමට හා වැඩ සැලසුම් කිරීමට මෙය භාවිතා කරන ඔබ සැමට
          UnyZERO Schedules සාදරයෙන් පිළිගනිමු! ඔබේ මිතුරන් සමඟ නිල link එක
          නොමිලේ බෙදාගැනීමට සම්පූර්ණ නිදහස ඇත.
          <br />
          <span style={{color: '#ff8a96', fontWeight: 500}}>
            අවවාදයයි: මෙම වෙබ් අඩවියේ සහ ඇප් එකේ සියලුම නිර්මාණ, කේත (Source
            Code), UI සැලසුම, ලෝගෝ සහ පින්තූර UnyZERO හි සම්පූර්ණ බුද්ධිමය
            දේපළ වේ. ලිඛිත පූර්ව අවසරයකින් තොරව මෙම පිටුව හෝ කේතය පිටපත් කිරීම
            (Copy/Clone), වෙනස් කර නැවත පළ කිරීම, වෙනත් නමකින් බෙදාහැරීම හෝ
            විකිණීම සම්පූර්ණයෙන්ම තහනම්ය.
          </span>
        </p>
        <hr
          style={{
            border: 0,
            borderTop: '1px solid var(--bd)',
            margin: '10px 0',
          }}
        />
        <p className="mu" style={{margin: 0, fontSize: 12.5, lineHeight: 1.55}}>
          Welcome, genuine learners and planners! You are warmly encouraged to
          use UnyZERO Schedules for free and share the official link with
          friends.
          <br />
          <span style={{color: '#ff8a96', fontWeight: 500}}>
            STRICT NOTICE: All source code, design architecture, UI layout,
            logos, and visual assets of UnyZERO Schedules are the exclusive
            intellectual property of UnyZERO. Copying, cloning, scraping,
            rebranding, redistributing, or republishing any part of this page,
            app, or codebase anywhere without explicit prior authorization is
            strictly prohibited.
          </span>
        </p>
      </div>
    </>
  );
};

interface ProfileViewProps {
  state: ScheduleState;
  onOpenStudio: () => void;
  onToggleTheme: () => void;
  onUpdateProfileState: (updater: (prev: ScheduleState) => ScheduleState) => void;
  onToggleWidget: (k: DashboardWidgetKey) => void;
  onQuickBackupExport: () => void;
  onOpenBackupReason: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  state,
  onOpenStudio,
  onToggleTheme,
  onUpdateProfileState,
  onToggleWidget,
  onQuickBackupExport,
  onOpenBackupReason,
}) => {
  const pm = state.mode === 'p';
  const pw = state.mode === 'w';
  const isGoalOrPro = pm || pw;
  const noSubj = hasNoSubjects(state);
  const isLight = state.theme === 'light';
  const P = state.prof;
  const activePapers = state.pap.filter((x) => !x.del);
  const activeScripts = state.scr.filter((x) => !x.del);
  const activeLinks = state.lnk.filter((x) => !x.del);
  const activeCode = state.cod.filter((x) => !x.del);
  const av = getPaperAverage(state);
  const leaves = getAllRoots(state).flatMap(getLeaves);
  const sp = leaves.length
    ? Math.round(
        (leaves.filter((x) => x.st === 2).length / leaves.length) * 100,
      )
    : 0;
  const totalMin = Object.values(state.study).reduce((a, b) => a + b, 0);
  const activeTasks = state.tasks.filter((x) => !x.del);
  const doneTasks = activeTasks.filter((x) => x.done).length;
  const pcts = activePapers.map((x) => (x.s / x.m) * 100);
  const mean = (arr: number[]) => arr.reduce((s, v) => s + v, 0) / arr.length;
  const delta =
    pcts.length >= 4
      ? Math.round(mean(pcts.slice(-3)) - mean(pcts.slice(0, 3)))
      : null;

  const weekBars: number[] = [];
  for (let i = 6; i >= 0; i--) {
    const key = new Date(Date.now() - i * 864e5 + 19800000)
      .toISOString()
      .slice(0, 10);
    weekBars.push(state.study[key] || 0);
  }
  const maxBar = Math.max(...weekBars, 1);

  const [name, setName] = React.useState(P.name || '');
  const [year, setYear] = React.useState(P.year || '');
  const [exactDate, setExactDate] = React.useState(P.exact ? state.exam : '');
  const [exactTime, setExactTime] = React.useState(state.et || '');
  const [tag, setTag] = React.useState(P.tag || '');

  React.useEffect(() => {
    setName(P.name || '');
    setYear(P.year || '');
    setExactDate(P.exact ? state.exam : '');
    setExactTime(state.et || '');
    setTag(P.tag || '');
  }, [P.name, P.year, P.exact, P.tag, state.exam, state.et]);

  const handleSaveProfile = () => {
    onUpdateProfileState((prev) => {
      const nextProf = {...prev.prof, name, tag, year};
      let nextExam = prev.exam;
      if (exactDate) {
        nextExam = exactDate;
        nextProf.exact = 1;
      } else {
        nextProf.exact = 0;
        if (year) nextExam = `${year}-08-05`;
      }
      return {
        ...prev,
        et: exactTime,
        exam: nextExam,
        prof: nextProf,
      };
    });
  };

  const handleBgUpload = async (file: File) => {
    try {
      const dataUrl = await compressImageFile(file);
      onUpdateProfileState((prev) => ({
        ...prev,
        prof: {...prev.prof, bg: dataUrl},
      }));
    } catch {
      window.alert('පින්තූරය සැකසීමේදී දෝෂයක් ඇතිවිය');
    }
  };

  return (
    <>
      <h1>Edit Profile</h1>

      <div className="c">
        <h2>Theme &amp; UnyZERO Studio</h2>
        <div className="row" style={{marginBottom: isLight ? 10 : 0}}>
          <button type="button" className="sw" onClick={onOpenStudio}>
            ✦ UnyZERO Studio
          </button>
          <button type="button" className="btn s" onClick={onToggleTheme}>
            {isLight ? '🌙 Dark Mode' : '☀ Silver Light'}
          </button>
        </div>

        {isLight && (
          <div className="light-tune-box">
            <div className="row sp" style={{marginBottom: 6}}>
              <span className="mu" style={{fontWeight: 600}}>
                ☀ Light Theme පෙනුම සකසන්න (White / Silver-Gray)
              </span>
              <button
                type="button"
                className="rs"
                style={{padding: '2px 6px', fontSize: 12}}
                onClick={() =>
                  onUpdateProfileState((prev) => {
                    const copy = {...prev.prof};
                    delete copy.lightBright;
                    delete copy.lightGray;
                    return {...prev, prof: copy};
                  })
                }
              >
                ↺ Default
              </button>
            </div>
            <div className="row" style={{marginBottom: 8}}>
              {[
                {label: 'Soft Silver', b: 35, g: 60},
                {label: 'Crisp White', b: 96, g: 4},
                {label: 'Cool Ash', b: 18, g: 88},
              ].map((preset) => {
                const curB = P.lightBright ?? 35;
                const curG = P.lightGray ?? 60;
                const active =
                  Math.abs(curB - preset.b) <= 3 &&
                  Math.abs(curG - preset.g) <= 3;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    className={active ? 'btn' : 'btn s'}
                    style={{padding: '4px 10px', fontSize: 12}}
                    onClick={() =>
                      onUpdateProfileState((prev) => ({
                        ...prev,
                        prof: {
                          ...prev.prof,
                          lightBright: preset.b,
                          lightGray: preset.g,
                        },
                      }))
                    }
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <div className="row" style={{marginBottom: 6}}>
              <span className="mu" style={{width: 112, fontSize: 12.5}}>
                සුදු බ්‍රයිට්නස්
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={P.lightBright ?? 35}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateProfileState((prev) => ({
                    ...prev,
                    prof: {...prev.prof, lightBright: val},
                  }));
                }}
                style={{flex: 1}}
              />
              <b style={{minWidth: 28, textAlign: 'right'}}>
                {P.lightBright ?? 35}
              </b>
            </div>
            <div className="row" style={{marginBottom: 0}}>
              <span className="mu" style={{width: 112, fontSize: 12.5}}>
                අළු පැහැති ගතිය
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={P.lightGray ?? 60}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateProfileState((prev) => ({
                    ...prev,
                    prof: {...prev.prof, lightGray: val},
                  }));
                }}
                style={{flex: 1}}
              />
              <b style={{minWidth: 28, textAlign: 'right'}}>
                {P.lightGray ?? 60}
              </b>
            </div>
          </div>
        )}
      </div>

      <MonthlyBackupBanner
        state={state}
        onQuickExport={onQuickBackupExport}
        onOpenBackupReason={onOpenBackupReason}
      />

      <div className="c">
        <h2>ඔයාගේ විස්තර</h2>
        <div className="prof-fields-grid">
          <label className="prof-field">
            <span className="mu">නම</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveProfile();
              }}
              placeholder="නම"
            />
          </label>
          <label className="prof-field">
            <span className="mu">
              {isGoalOrPro ? 'ඉලක්ක අවුරුද්ද' : 'විභාග අවුරුද්ද'}
            </span>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveProfile();
              }}
              placeholder={isGoalOrPro ? 'ඉලක්ක අවුරුද්ද' : 'විභාග අවුරුද්ද'}
            />
          </label>
          <label className="prof-field">
            <span className="mu">
              {isGoalOrPro ? 'ඉලක්ක දිනය' : 'විභාග දිනය'}
            </span>
            <input
              type="date"
              value={exactDate}
              onChange={(e) => setExactDate(e.target.value)}
              title={isGoalOrPro ? 'ඉලක්ක දිනය' : 'විභාග දිනය'}
            />
          </label>
          <label className="prof-field">
            <span className="mu">වෙලාව (අවශ්‍ය නම්)</span>
            <input
              type="time"
              value={exactTime}
              onChange={(e) => setExactTime(e.target.value)}
              title="නියම වෙලාව (අවශ්‍ය නම් පමණක්)"
            />
          </label>
        </div>
        <input
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSaveProfile();
          }}
          placeholder={
            pw
              ? 'Professional · Focus · Delivery'
              : pm
                ? 'Personal · Focus · Growth'
                : noSubj
                  ? 'Study · Focused Track'
                  : `A/L ${state.sub} · ඉලක්කය A`
          }
          style={{width: '100%', marginBottom: 8}}
        />
        <div className="row">
          <label className="btn s" style={{cursor: 'pointer'}}>
            🖼 Background පින්තූරය
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleBgUpload(f);
              }}
            />
          </label>
          <button
            type="button"
            className="btn s"
            onClick={() =>
              onUpdateProfileState((prev) => {
                const copy = {...prev.prof};
                delete copy.bg;
                return {...prev, prof: copy};
              })
            }
          >
            Default background
          </button>
          <button type="button" className="btn" onClick={handleSaveProfile}>
            Save
          </button>
          <button
            type="button"
            className="rs"
            onClick={() => {
              if (!window.confirm('විස්තර Reset කරන්නද?')) return;
              onUpdateProfileState((prev) => {
                const copy = {...prev.prof};
                delete copy.name;
                delete copy.tag;
                delete copy.year;
                delete copy.exact;
                delete copy.bg;
                return {
                  ...prev,
                  prof: copy,
                  exam: isGoalOrPro
                    ? `${new Date().getFullYear()}-12-31`
                    : '2027-08-01',
                  et: '',
                };
              });
            }}
          >
            Reset
          </button>
        </div>
        <p className="mu">
          නියම දිනය දන්නවා නම් දාන්න, නැත්නම් හිස් තියන්න (අවුරුද්ද අනුව
          අගෝස්තු 5 ලෙස ගණන් කරනවා). වෙලාවත් දාන්න පුළුවන්; නැත්නම් ඒ දවස
          පටන්ගන්න වෙලාවට (00.00, ශ්‍රී ලංකා වෙලාව) ගණන් කරනවා. Theme, cover
          පින්තූරය, ලෝගෝ සහ වෙබ් එකේ නම වෙනස් කරන්න බෑ.
        </p>
      </div>

      <div className="c">
        <h2>Glow පාට</h2>
        <div className="row">
          <input
            type="color"
            value={P.glow || '#ffffff'}
            onChange={(e) => {
              const val = e.target.value;
              onUpdateProfileState((prev) => ({
                ...prev,
                prof: {...prev.prof, glow: val},
              }));
            }}
            style={{width: 60, height: 38, padding: 2}}
          />
          <span className="mu" style={{flex: 1}}>
            hover / focus / title glow එකේ පාට
          </span>
          <button
            type="button"
            className="rs"
            onClick={() => {
              if (!window.confirm('Glow පාට Reset කරන්නද?')) return;
              onUpdateProfileState((prev) => {
                const copy = {...prev.prof};
                delete copy.glow;
                return {...prev, prof: copy};
              });
            }}
          >
            Reset
          </button>
        </div>
      </div>

      <div className="c">
        <h2>ප්‍රගති සාරාංශය</h2>
        <div className="g">
          <div className="c">
            <div className="big">{noSubj ? '–' : `${sp}%`}</div>
            <div className="mu">
              {pw
                ? 'Work (සමස්ත)'
                : pm
                  ? 'ඉලක්ක (සමස්ත)'
                  : noSubj
                    ? 'විෂයයන් නොමැත (None)'
                    : 'සිලබස් ප්‍රගතිය'}
            </div>
          </div>
          {pw ? (
            <div className="c">
              <div className="big">{activeScripts.length}</div>
              <div className="mu">
                Scripts · {activeLinks.length} Links · {activeCode.length} Code
              </div>
            </div>
          ) : (
            <div className="c">
              <div className="big">
                {av === null ? '–' : `${av}% ${gradeFromPercent(av)}`}
              </div>
              <div className="mu">
                Papers {activePapers.length}ක සාමාන්‍යය
                {delta === null
                  ? ''
                  : ` · ${delta >= 0 ? '↑' : '↓'}${Math.abs(delta)}%`}
              </div>
            </div>
          )}
          <div className="c">
            <div className="big">{Math.round(totalMin / 6) / 10}h</div>
            <div className="mu">{pw ? 'මුළු Focus කාලය' : 'මුළු පාඩම් කාලය'}</div>
          </div>
          <div className="c">
            <div className="big">
              {doneTasks}/{activeTasks.length}
            </div>
            <div className="mu">ටාස්ක් ඉවරයි</div>
          </div>
        </div>
        <div className="mu" style={{marginTop: 8}}>
          පසුගිය දවස් 7 (min)
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 6,
            height: 70,
          }}
        >
          {weekBars.map((v, idx) => (
            <div
              key={idx}
              title={`${v} min`}
              style={{
                flex: 1,
                background: 'var(--rd)',
                height: `${Math.max(4, (v / maxBar) * 100)}%`,
                borderRadius: 4,
              }}
            />
          ))}
        </div>
      </div>

      <div className="c">
        <h2>Dashboard එකේ පෙන්වන දේවල්</h2>
        {(Object.entries(WIDGET_LABELS) as Array<[DashboardWidgetKey, string]>)
          .filter(([k]) => !(noSubj && (k === 'syl' || k === 'rev')))
          .map(([k, label]) => {
            const active = isWidgetShown(state, k);
            return (
              <div key={k} className="it">
                <span className="tt">{label}</span>
                <button
                  type="button"
                  className="st"
                  style={active ? {color: 'var(--gn)'} : undefined}
                  onClick={() => onToggleWidget(k)}
                >
                  {active
                    ? '✔ පෙන්වයි · ඉවත් කරන්න'
                    : '＋ Dashboard එකට ගන්න'}
                </button>
              </div>
            );
          })}
        <p className="mu">
          හැම section එකකම උඩ තියෙන 📍 බොත්තමෙනුත් Dashboard එකට
          ගන්න/ඉවත් කරන්න පුළුවන්.
        </p>
      </div>

      <div className="c">
        <h2>Background</h2>
        <div className="row">
          <span style={{width: 60}}>Blur</span>
          <input
            type="range"
            min="0"
            max="100"
            value={P.blur || 0}
            onChange={(e) => {
              const val = Number(e.target.value);
              onUpdateProfileState((prev) => ({
                ...prev,
                prof: {...prev.prof, blur: val},
              }));
            }}
            style={{flex: 1}}
          />
          <b style={{minWidth: 32, textAlign: 'right'}}>{P.blur || 0}</b>
        </div>
        <div className="row" style={{alignItems: 'flex-start'}}>
          <span style={{width: 60, paddingTop: 4}}>Dark</span>
          <div className="bg-dark-slider-wrap">
            <input
              type="range"
              min="0"
              max="100"
              list={isLight ? 'light-dark-detent' : undefined}
              value={isLight ? P.darkLight ?? 0 : P.dark ?? 50}
              onChange={(e) => {
                const rawVal = Number(e.target.value);
                if (isLight) {
                  const prevVal = P.darkLight ?? 0;
                  let nextVal = rawVal;
                  if (prevVal !== 50 && Math.abs(rawVal - 50) <= 2) {
                    nextVal = 50;
                  }
                  onUpdateProfileState((prev) => ({
                    ...prev,
                    prof: {...prev.prof, darkLight: nextVal},
                  }));
                } else {
                  onUpdateProfileState((prev) => ({
                    ...prev,
                    prof: {...prev.prof, dark: rawVal},
                  }));
                }
              }}
              style={{width: '100%'}}
            />
            {isLight && (
              <>
                <datalist id="light-dark-detent">
                  <option value="0" />
                  <option value="50" />
                  <option value="100" />
                </datalist>
                <div className="bg-detent-bar">
                  <button
                    type="button"
                    className="bg-detent-mark"
                    title="Normal Photo Look (50)"
                    onClick={() =>
                      onUpdateProfileState((prev) => ({
                        ...prev,
                        prof: {...prev.prof, darkLight: 50},
                      }))
                    }
                  >
                    <span className="bg-detent-tick" />
                    <span
                      className={`bg-detent-lbl${
                        (P.darkLight ?? 0) === 50 ? ' on' : ''
                      }`}
                    >
                      50 · Normal
                    </span>
                  </button>
                  <div className="bg-detent-ends">
                    <span>0 · Bright</span>
                    <span>100 · Dark</span>
                  </div>
                </div>
              </>
            )}
          </div>
          <b style={{minWidth: 32, textAlign: 'right', paddingTop: 3}}>
            {isLight ? P.darkLight ?? 0 : P.dark ?? 50}
          </b>
        </div>
        <div className="row" style={{marginBottom: 0}}>
          <button
            type="button"
            className="rs"
            onClick={() => {
              if (!window.confirm('Background Reset කරන්නද?')) return;
              onUpdateProfileState((prev) => {
                const copy = {...prev.prof};
                delete copy.blur;
                delete copy.dark;
                delete copy.darkLight;
                return {...prev, prof: copy};
              });
            }}
          >
            Reset
          </button>
        </div>
      </div>
    </>
  );
};

export const ContactView: React.FC = () => {
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const copyLink = (url: string) => {
    try {
      void navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      window.setTimeout(() => setCopiedUrl(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      <h1>Contact Us!</h1>

      <div className="c">
        <h2>🌐 Official Websites</h2>
        <div className="it" style={{flexWrap: 'wrap'}}>
          <div className="tt" style={{minWidth: 180}}>
            <b>UnyZERO Main Website</b>
            <div className="mu">https://unyzero.github.io</div>
          </div>
          <div className="row" style={{marginBottom: 0}}>
            <button
              type="button"
              className="btn s"
              onClick={() => copyLink('https://unyzero.github.io')}
            >
              {copiedUrl === 'https://unyzero.github.io' ? '✔ Copied' : 'Copy'}
            </button>
            <a
              className="btn"
              href="https://unyzero.github.io"
              target="_blank"
              rel="noopener noreferrer"
              style={{textDecoration: 'none'}}
            >
              Visit ↗
            </a>
          </div>
        </div>

        <div className="it" style={{flexWrap: 'wrap', borderBottom: 0}}>
          <div className="tt" style={{minWidth: 180}}>
            <b>UnyZERO Schedules Web Page</b>
            <div className="mu">https://unyzero.github.io/schedules/</div>
          </div>
          <div className="row" style={{marginBottom: 0}}>
            <button
              type="button"
              className="btn s"
              onClick={() => copyLink('https://unyzero.github.io/schedules/')}
            >
              {copiedUrl === 'https://unyzero.github.io/schedules/'
                ? '✔ Copied'
                : 'Copy'}
            </button>
            <a
              className="btn"
              href="https://unyzero.github.io/schedules/"
              target="_blank"
              rel="noopener noreferrer"
              style={{textDecoration: 'none'}}
            >
              Open ↗
            </a>
          </div>
        </div>
      </div>

      <div className="c">
        <h2>✈ Direct Help &amp; Feedback (Telegram)</h2>
        <p className="mu" style={{marginBottom: 10}}>
          යම් ගැටලුවක්, අදහසක් හෝ උදව්වක් අවශ්‍ය නම් Telegram හරහා සෘජුවම
          පණිවිඩයක් එවන්න.
        </p>
        <div
          className="c"
          style={{
            background: 'rgba(215, 31, 53, 0.08)',
            borderColor: 'rgba(215, 31, 53, 0.35)',
            marginBottom: 12,
          }}
        >
          <p style={{margin: 0, fontSize: 13.5}}>
            💬 <b>වැදගත්:</b> Telegram හරහා message කරන විට, ඔබ{' '}
            <b>&quot;UnyZERO Schedule App / Page&quot;</b> හරහා පැමිණි බව
            පණිවිඩයේ මුලින්ම සඳහන් කරන්න (උදා: &quot;From UnyZERO Schedule
            App&quot;). එවිට ඔබව ඉක්මනින් හඳුනාගෙන සහාය ලබාදීමට පහසු වේ.
          </p>
        </div>
        <a
          className="btn"
          href="https://t.me/UnyZERO"
          target="_blank"
          rel="noopener noreferrer"
          style={{textDecoration: 'none'}}
        >
          ✈ Message @UnyZERO on Telegram
        </a>
      </div>
    </>
  );
};
