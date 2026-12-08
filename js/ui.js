// Utilidades de presentación compartidas.

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const hhmm = (t) => new Date(t).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function ago(t) {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return 'recién';
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `hace ${h} h ${r} min` : `hace ${h} h`;
}

export const num = (x, d = 1) =>
  Number(x).toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
export const secs = (x) => `${num(x, 1)} s`;

export function dur(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const circle = (fill, inner) =>
  `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="${fill}"/>${inner}</svg>`;
const bang = '<path d="M24 11v16" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/><circle cx="24" cy="36" r="3.4" fill="#fff"/>';

export const ICON = {
  ok: circle('#2E9E5B', '<path d="M13 25l7.5 7.5L35 18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
  revisar: circle('#E8A825', bang),
  alerta: circle('#C0392B', bang),
  phone: circle('#2F5597', '<path d="M17 13c1-.6 2.3-.3 3 .7l2.4 3.6c.6 1 .4 2.2-.5 2.9l-1.7 1.3c1.3 2.9 3.4 5 6.3 6.3l1.3-1.7c.7-.9 2-1.1 2.9-.5l3.6 2.4c1 .7 1.3 2 .7 3l-1.2 2c-.9 1.5-2.7 2.2-4.4 1.7C21.8 33 15 26.2 13.3 18.6c-.4-1.7.2-3.5 1.7-4.4z" fill="#fff"/>'),
  plug: circle('#2F5597', '<path d="M19 12v7M29 12v7M15 19h18v5a9 9 0 0 1-18 0zM24 33v5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  lock: '<svg class="ic-inline" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
};
export const levelIcon = (lvl) => ICON[lvl] || ICON.ok;

// Mantiene la posición de scroll de los contenedores marcados con data-scroll al re-renderizar.
export function keepScroll(root, fn) {
  const pos = {};
  root.querySelectorAll('[data-scroll]').forEach((el) => (pos[el.dataset.scroll] = el.scrollTop));
  fn();
  root.querySelectorAll('[data-scroll]').forEach((el) => {
    if (pos[el.dataset.scroll] != null) el.scrollTop = pos[el.dataset.scroll];
  });
}

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3200);
}
