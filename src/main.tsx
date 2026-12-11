import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './design-system.css'
import './redesign.css'
import './pages/mockup-four.css'
import App from './App.tsx'
import { NARROW } from './lib/viewport.ts'

function liftField(el: HTMLElement) {
  const view = window.visualViewport;
  const rect = el.getBoundingClientRect();
  const visible = view?.height ?? window.innerHeight;
  if (rect.top >= 12 && rect.bottom <= visible - 12) return;
  const delta = rect.top - (visible / 2 - rect.height / 2);
  window.scrollBy({ top: delta, behavior: 'smooth' });
}

document.addEventListener('focusin', (event) => {
  const el = event.target;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) return;
  if (!window.matchMedia(NARROW).matches) return;
  window.setTimeout(() => liftField(el), 280);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
