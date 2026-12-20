import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { setupPwa } from './pwa';
import { setupMusic } from './ui/music';
import { applyTextSize } from './prefs';

// 저장된 글자 크기를 그리기 전에 적용
applyTextSize();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

setupPwa();
setupMusic();
