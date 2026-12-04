import {useEffect, useState} from 'react';

interface NetworkInformationLike extends EventTarget {
  addEventListener: (type: string, listener: EventListener) => void;
  removeEventListener: (type: string, listener: EventListener) => void;
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const sync = () => {
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);

    const conn = (
      navigator as Navigator & {connection?: NetworkInformationLike}
    ).connection;
    conn?.addEventListener?.('change', sync);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
      conn?.removeEventListener?.('change', sync);
    };
  }, []);

  return isOnline;
}
