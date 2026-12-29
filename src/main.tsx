import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Fehlergrenze } from './bausteine/Fehlergrenze';
import './design/tokens.css';
import './design/basis.css';
import './design/training.css';

createRoot(document.getElementById('app')!).render(
  <StrictMode><Fehlergrenze><App /></Fehlergrenze></StrictMode>,
);
