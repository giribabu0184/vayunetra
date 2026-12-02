import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerServiceWorker } from './utils/registerSw';

if (import.meta.env.PROD) {
  registerServiceWorker((applyUpdate) => {
    window.dispatchEvent(new CustomEvent('vayunetra:sw-update', { detail: applyUpdate }));
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
