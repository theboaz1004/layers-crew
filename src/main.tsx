import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { initLive } from './live';

initLive();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
