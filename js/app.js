// Arranque de la PWA: vistas, barra superior, notificaciones, sonido e instalación.

import { store, pkgOf, member } from './state.js';
import { initHub, onDelivered } from './hub.js';
import { renderPanel, bindPanel } from './panel.js';
import { renderApp, bindApp } from './familyApp.js';
import { renderSim, bindSim, renderFlow, renderMetrics, renderPayload } from './simulator.js';
import { ago, hhmm, secs, dur, toast } from './ui.js';

const $ = (sel) => document.querySelector(sel);
const main = $('#main');
const el = {
  panel: $('#panel'), app: $('#app'), sim: $('#sim'), flow: $('#flow'), metrics: $('#metrics'), payload: $('#payload'),
};

const PREFS_KEY = 'atos-home-demo-prefs';
const prefs = Object.assign({ sound: true }, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'));
const savePrefs = () => localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));

// ---------- Vistas ----------
const VIEWS = ['demo', 'panel', 'familia'];
function route() {
  const h = location.hash.slice(1);
  const v = VIEWS.includes(h) ? h : innerWidth < 700 ? 'familia' : 'demo';
  main.dataset.view = v;
  document.querySelectorAll('.topbar [data-view]').forEach((a) => a.classList.toggle('on', a.dataset.view === v));
  setTopbarHeight();
}
window.addEventListener('hashchange', route);

function setTopbarHeight() {
  document.documentElement.style.setProperty('--topbar-h', `${$('.topbar').offsetHeight}px`);
}
window.addEventListener('resize', setTopbarHeight);

// ---------- Render ----------
function render(s) {
  renderPanel(el.panel, s);
  renderApp(el.app, s);
  renderSim(el.sim, s);
  renderFlow(el.flow, s);
  renderMetrics(el.metrics, s);
  renderPayload(el.payload, s);
  const p = pkgOf(s);
  document.querySelectorAll('[data-act="pkg"]').forEach((b) => b.classList.toggle('on', b.dataset.pkg === s.pkg));
  document.querySelectorAll('[data-home]').forEach((n) => (n.textContent = p.home));
  const me = member(s, s.viewer) || s.family[0];
  document.querySelectorAll('[data-viewer]').forEach((n) => (n.textContent = `${me.name}${me.self ? '' : ` (${me.rel})`}`));
  tick();
}

function tick() {
  const now = Date.now();
  const s = store.get();
  document.querySelectorAll('[data-clock]').forEach((n) => (n.textContent = hhmm(now)));
  document.querySelectorAll('[data-ago]').forEach((n) => (n.textContent = ago(+n.dataset.ago)));
  document.querySelectorAll('[data-since]').forEach((n) => (n.textContent = dur(now - +n.dataset.since)));
  const t = document.querySelector('[data-timer]');
  if (t && s.flow?.running) t.textContent = secs((now - s.flow.t0) / 1000);
}

// ---------- Sonido y notificaciones ----------
let audio;
function beep(level) {
  if (!prefs.sound) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const tones = level === 'alerta' ? [880, 660, 880, 660] : [660, 880];
    tones.forEach((f, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      const t0 = audio.currentTime + i * 0.18;
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      o.connect(g).connect(audio.destination);
      o.start(t0);
      o.stop(t0 + 0.17);
    });
  } catch { /* sin audio */ }
}

async function notify(a) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const p = pkgOf(store.get());
  const title = `${a.level === 'alerta' ? 'Alerta' : 'Revisar'} · ${p.home}`;
  const opts = { body: `${a.title}. ${a.detail}`, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: a.id };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, opts);
    else new Notification(title, opts);
  } catch { /* ignorar */ }
}

onDelivered((a) => {
  const s = store.get();
  if (!a.recipients.includes(s.viewer)) return;
  beep(a.level);
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(a.level === 'alerta' ? [250, 120, 250, 120, 250] : [200]);
  notify(a);
});

// ---------- Barra superior ----------
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvt = e;
  $('[data-act="install"]').hidden = false;
});
window.addEventListener('appinstalled', () => {
  $('[data-act="install"]').hidden = true;
  toast('Atos Home quedó instalada como app.');
});

function syncTools() {
  $('[data-act="sound"]').classList.toggle('on', prefs.sound);
  $('[data-act="sound"]').textContent = prefs.sound ? '🔊' : '🔈';
  const n = $('[data-act="notif"]');
  const granted = 'Notification' in window && Notification.permission === 'granted';
  n.classList.toggle('on', granted);
}

$('.topbar').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  switch (b.dataset.act) {
    case 'pkg':
      if (b.dataset.pkg !== store.get().pkg) {
        store.reset(b.dataset.pkg);
        toast(`Paquete ${pkgOf(store.get()).label}: demo reiniciada.`);
      }
      break;
    case 'reset':
      if (confirm('¿Reiniciar la demo? Se borra el historial y los indicadores de esta sesión.')) {
        store.reset();
        toast('Demo reiniciada.');
      }
      break;
    case 'sound':
      prefs.sound = !prefs.sound;
      savePrefs();
      syncTools();
      if (prefs.sound) beep('revisar');
      break;
    case 'notif':
      if (!('Notification' in window)) return toast('Este navegador no permite notificaciones.');
      if (Notification.permission === 'granted') return toast('Las notificaciones ya están activadas.');
      await Notification.requestPermission();
      syncTools();
      toast(Notification.permission === 'granted' ? 'Notificaciones activadas.' : 'Notificaciones no permitidas.');
      break;
    case 'fullscreen':
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.();
      break;
    case 'install':
      if (installEvt) {
        installEvt.prompt();
        await installEvt.userChoice;
        installEvt = null;
        b.hidden = true;
      }
      break;
  }
});

// ---------- Inicio ----------
bindPanel(el.panel);
bindApp(el.app);
bindSim(el.sim);
store.subscribe(render);
route();
render(store.get());
syncTools();
initHub();
setInterval(tick, 250);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
