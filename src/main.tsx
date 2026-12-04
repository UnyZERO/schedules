import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

document.documentElement.style.setProperty(
  '--hero',
  `url("${import.meta.env.BASE_URL}hero-bg.jpg")`,
);

registerSW({
  immediate: true,
});

createRoot(document.getElementById('root')!).render(<App />);
