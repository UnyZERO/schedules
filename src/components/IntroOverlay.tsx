import React, {useEffect, useRef, useState} from 'react';
import {INTRO_KEY} from '../utils/storage';

interface IntroOverlayProps {
  triggerKey: number;
  force: boolean;
  onMidpoint?: () => void;
  onComplete: () => void;
}

export const IntroOverlay: React.FC<IntroOverlayProps> = ({
  triggerKey,
  force,
  onMidpoint,
  onComplete,
}) => {
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState<'init' | 'in' | 'fly'>('init');
  const [flyTransform, setFlyTransform] = useState<string>('');
  const [flyOpacity, setFlyOpacity] = useState<number>(1);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const onMidRef = useRef(onMidpoint);
  const onDoneRef = useRef(onComplete);
  onMidRef.current = onMidpoint;
  onDoneRef.current = onComplete;

  useEffect(() => {
    if (triggerKey === 0) return;
    if (!force) {
      let last = 0;
      try {
        last = Number(localStorage.getItem(INTRO_KEY) || 0);
      } catch {
        last = 0;
      }
      if (Date.now() - last < 6e5) {
        onMidRef.current?.();
        onDoneRef.current();
        return;
      }
      try {
        localStorage.setItem(INTRO_KEY, String(Date.now()));
      } catch {
        // ignore
      }
    }

    const sideLogo = document.querySelector('#lg img') as HTMLImageElement | null;
    if (!sideLogo) {
      onMidRef.current?.();
      onDoneRef.current();
      return;
    }

    setVisible(true);
    setPhase('init');
    setFlyTransform('');
    setFlyOpacity(1);
    sideLogo.style.visibility = 'hidden';

    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setPhase('in');
      });
    });

    const tMid = window.setTimeout(() => {
      onMidRef.current?.();
    }, 900);

    const tFly = window.setTimeout(() => {
      setPhase('fly');
      const tg = sideLogo.getBoundingClientRect();
      const im = imgRef.current;
      const vis = tg.width > 0 && tg.left >= 0;
      if (vis && im) {
        const r = im.getBoundingClientRect();
        const dx = tg.left + tg.width / 2 - (r.left + r.width / 2);
        const dy = tg.top + tg.height / 2 - (r.top + r.height / 2);
        const sc = tg.width / r.width;
        setFlyTransform(`translate(${dx}px, ${dy}px) scale(${sc})`);
      } else {
        setFlyTransform('scale(1.15)');
        setFlyOpacity(0);
      }
    }, 1500);

    const tEnd = window.setTimeout(() => {
      sideLogo.style.visibility = '';
      setVisible(false);
      onDoneRef.current();
    }, 2650);

    return () => {
      cancelAnimationFrame(raf1);
      clearTimeout(tMid);
      clearTimeout(tFly);
      clearTimeout(tEnd);
      sideLogo.style.visibility = '';
    };
  }, [triggerKey, force]);

  if (!visible) return null;

  return (
    <div
      id="intro"
      style={{
        background: phase === 'fly' ? 'transparent' : '#050507',
        pointerEvents: phase === 'fly' ? 'none' : 'auto',
      }}
    >
      <img
        ref={imgRef}
        src={`${import.meta.env.BASE_URL}unyzero-logo.png`}
        alt="UnyZERO"
        style={
          phase === 'init'
            ? {opacity: 0, transform: 'scale(0.6)'}
            : phase === 'in'
              ? {opacity: 1, transform: 'scale(1)'}
              : {
                  opacity: flyOpacity,
                  transform: flyTransform,
                  transition:
                    'transform 1.1s cubic-bezier(.65,0,.25,1), opacity .8s ease',
                }
        }
      />
    </div>
  );
};
