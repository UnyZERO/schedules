import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {initPWAInstallListener} from './hooks/usePWAInstall.ts';
import './index.css';

document.documentElement.style.setProperty(
  '--hero',
  `url("${import.meta.env.BASE_URL}hero-bg.jpg")`,
);

initPWAInstallListener();

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    const checkForUpdate = () => {
      if (navigator.onLine) {
        void registration.update().catch(() => {});
      }
    };
    window.addEventListener('online', checkForUpdate);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate();
      }
    });
    window.setInterval(checkForUpdate, 60 * 60 * 1000);
  },
});

createRoot(document.getElementById('root')!).render(<App />);
