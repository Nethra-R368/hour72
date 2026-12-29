import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './css/tokens.css';
import './css/base.css';
import './css/layout.css';
import './css/views.css';
import './css/floating.css';

try { document.documentElement.style.colorScheme = localStorage.getItem('hour72-theme') ?? ''; } catch { /* blocked storage: follow the device */ }
createRoot(document.getElementById('root')!).render(<App />);
// After the first visit the app opens without a network.
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
