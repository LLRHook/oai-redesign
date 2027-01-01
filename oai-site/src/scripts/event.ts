import { archiveAt, phaseAt, startsAt } from '../data/event';

const root = document.documentElement;
const fields = document.querySelectorAll('#countdown-container .countdown-number');
let timer: number;

function updateEvent() {
  clearTimeout(timer);
  if (document.hidden) return;

  const now = Date.now();
  const phase = phaseAt(now);
  if (root.dataset.event !== phase) root.dataset.event = phase;
  if (phase === 'archive') return;

  const remaining = startsAt - now;
  let delay = phase === 'upcoming' ? remaining : archiveAt - now;
  if (fields.length && phase === 'upcoming') {
    const seconds = Math.floor(remaining / 1000);
    const values = [
      Math.floor(seconds / 86400),
      Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ];
    fields.forEach((field, i) => {
      const value = String(values[i]).padStart(i === 0 ? 1 : 2, '0');
      if (field.textContent !== value) field.textContent = value;
    });
    delay = Math.min(1000, remaining);
  }

  // Long waits on pages without a countdown must fit the browser timer range.
  timer = window.setTimeout(updateEvent, Math.min(delay, 2_147_483_647));
}

document.addEventListener('visibilitychange', updateEvent);
window.addEventListener('pageshow', updateEvent);
updateEvent();
