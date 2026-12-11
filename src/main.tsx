import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';

async function start() {
  // Mock API: every request to /api is answered by Mock Service Worker in the browser.
  // If the browser blocks service workers, requests are answered in the page instead (services/http.ts).
  try {
    const { worker } = await import('./mocks/browser');
    await worker.start({ onUnhandledRequest: 'bypass', quiet: true, serviceWorker: { url: '/mockServiceWorker.js' } });
  } catch {
    // Fall through: the in-page fallback serves the mock API.
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

start();
