import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { initPwa } from './pwa';
import { initTilt } from './ui/fx/tilt';
import { initMagnet } from './ui/fx/magnet';

initPwa();
initTilt();
initMagnet();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
