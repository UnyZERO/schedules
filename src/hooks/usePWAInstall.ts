import {useEffect, useState} from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

let cachedPrompt: BeforeInstallPromptEvent | null = null;
let cachedInstalled = false;
let initialized = false;
const listeners = new Set<() => void>();

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as {standalone?: boolean}).standalone === true
  );
}

function notify() {
  listeners.forEach((fn) => fn());
}

export function initPWAInstallListener(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  cachedInstalled = checkStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    cachedPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    cachedInstalled = true;
    cachedPrompt = null;
    notify();
  });

  const mediaQuery = window.matchMedia('(display-mode: standalone)');
  const onDisplayChange = (ev: MediaQueryListEvent) => {
    if (ev.matches) {
      cachedInstalled = true;
      cachedPrompt = null;
      notify();
    }
  };
  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', onDisplayChange);
  }
}

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    initPWAInstallListener();
    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleUpdate = () => setTick((t) => t + 1);
    listeners.add(handleUpdate);
    return () => {
      listeners.delete(handleUpdate);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!cachedPrompt) return false;
    try {
      await cachedPrompt.prompt();
      const {outcome} = await cachedPrompt.userChoice;
      cachedPrompt = null;
      if (outcome === 'accepted') {
        cachedInstalled = true;
        notify();
        return true;
      }
      notify();
      return false;
    } catch {
      cachedPrompt = null;
      notify();
      return false;
    }
  };

  return {
    isInstallable: !!cachedPrompt,
    isInstalled: cachedInstalled,
    isIOS,
    install,
  };
}
