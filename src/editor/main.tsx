import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '@fontsource/manrope/800.css';
import './editor.css';
import { ItemEditor } from './ItemEditor';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ItemEditor />
  </StrictMode>,
);
