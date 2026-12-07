import React, {useState} from 'react';
import {createPortal} from 'react-dom';
import {Download, Smartphone} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  showFallbackInfo?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  showFallbackInfo = false,
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showGeneralGuide, setShowGeneralGuide] = useState(false);

  if (isInstalled) {
    if (showFallbackInfo) {
      return (
        <div className="text-xs text-[var(--gn)]">
          ✔ ඇප් එක දැනටමත් Install කර ඇත (Standalone / Offline Ready)
        </div>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'btn w-full justify-center text-sm'
            : 'btn text-sm shadow-sm'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install App (Offline)</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact ? 'btn s w-full justify-center text-sm' : 'btn s text-sm'
          }
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide &&
          createPortal(
            <div className="mdl" onClick={() => setShowIOSGuide(false)}>
              <div className="c" onClick={(e) => e.stopPropagation()}>
                <div className="row sp">
                  <b>iPhone / iPad හි Install කරන ආකාරය</b>
                  <button
                    type="button"
                    className="ic"
                    onClick={() => setShowIOSGuide(false)}
                  >
                    ✕
                  </button>
                </div>
                <p className="mu" style={{marginBottom: 12}}>
                  1. Safari browser එකේ පහළ (හෝ ඉහළ) ඇති <b>Share</b> (⬆️)
                  බොත්තම ඔබන්න.
                  <br />
                  2. පහළට scroll කර <b>Add to Home Screen</b> තෝරන්න.
                  <br />
                  3. <b>Add</b> එබූ පසු Home Screen එකෙන් data නැතුවම offline
                  පාවිච්චි කළ හැක.
                </p>
                <button
                  type="button"
                  className="btn w-full"
                  onClick={() => setShowIOSGuide(false)}
                >
                  හරි
                </button>
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  }

  if (showFallbackInfo) {
    return (
      <>
        <button
          type="button"
          className="btn s text-sm"
          onClick={() => setShowGeneralGuide(true)}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Install කරන ආකාරය</span>
        </button>

        {showGeneralGuide &&
          createPortal(
            <div className="mdl" onClick={() => setShowGeneralGuide(false)}>
              <div className="c" onClick={(e) => e.stopPropagation()}>
                <div className="row sp">
                  <b>Device එකට Install කරන ආකාරය</b>
                  <button
                    type="button"
                    className="ic"
                    onClick={() => setShowGeneralGuide(false)}
                  >
                    ✕
                  </button>
                </div>
                <p className="mu" style={{marginBottom: 12, lineHeight: 1.65}}>
                  • <b>Android (Chrome):</b> වෙබ් ලිපිනය කෙලින්ම Chrome browser
                  එකේ open කර ඉහළ දකුණේ මෙනුව (⋮) → <b>Install app</b> හෝ{' '}
                  <b>Add to Home screen</b> තෝරන්න.
                  <br />• <b>PC (Chrome / Edge):</b> Address bar එකේ දකුණේ ඇති
                  Install icon එක (⊕ / 🖥️) ඔබන්න — නැතහොත් Browser මෙනුව (⋮ / ⋯)
                  → <b>Install UnyZERO Schedules</b> (හෝ <b>Apps → Install this site as an app</b>)
                  තෝරන්න.
                  <br />• <b>iPhone / iPad (Safari):</b> Share (⬆️) →{' '}
                  <b>Add to Home Screen</b>.
                </p>
                <button
                  type="button"
                  className="btn w-full"
                  onClick={() => setShowGeneralGuide(false)}
                >
                  හරි
                </button>
              </div>
            </div>,
            document.body,
          )}
      </>
    );
  }

  return null;
};
